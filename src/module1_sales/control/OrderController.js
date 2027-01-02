'use strict';

const crypto = require('crypto');
const CartDAO = require('../dao/CartDAO');
const CartItemDAO = require('../dao/CartItemDAO');
const InventoryDAO = require('../dao/InventoryDAO');
const OrderDAO = require('../dao/OrderDAO');
const OrderDetailDAO = require('../dao/OrderDetailDAO');
const PaymentDAO = require('../dao/PaymentDAO');
const SupermarketStaffDAO = require('../dao/SupermarketStaffDAO');
const NotificationDAO = require('../dao/NotificationDAO');

const VALID_PAYMENT_METHODS = new Set(['COD', 'Card', 'BankTransfer']);
const VALID_ORDER_STATUSES = new Set([
  'Pending',
  'Preparing',
  'Completed',
  'Cancelled',
  'IssueReported',
]);
const ALLOWED_STATUS_TRANSITIONS = {
  Pending: new Set(['Preparing', 'Completed', 'Cancelled', 'IssueReported']),
  Preparing: new Set(['Completed', 'Cancelled', 'IssueReported']),
  IssueReported: new Set(['Preparing', 'Completed', 'Cancelled']),
  Completed: new Set(),
  Cancelled: new Set(),
};

class OrderController {
  constructor(deps = {}) {
    this.db = deps.db || null;
    this.cartDAO = deps.cartDAO || new CartDAO();
    this.cartItemDAO = deps.cartItemDAO || new CartItemDAO();
    this.inventoryDAO = deps.inventoryDAO || new InventoryDAO();
    this.orderDAO = deps.orderDAO || new OrderDAO();
    this.orderDetailDAO = deps.orderDetailDAO || new OrderDetailDAO();
    this.paymentDAO = deps.paymentDAO || new PaymentDAO();
    this.staffDAO = deps.staffDAO || new SupermarketStaffDAO();
    this.notificationDAO = deps.notificationDAO || new NotificationDAO();
  }

  async _withTransaction(fn) {
    if (this.db && typeof this.db.getConnection === 'function') {
      const conn = await this.db.getConnection();
      try {
        await conn.beginTransaction();
        const result = await fn(conn);
        if (result.ok) {
          await conn.commit();
        } else {
          await conn.rollback();
        }
        return result;
      } catch (err) {
        await conn.rollback();
        return { ok: false, status: 500, error: err.message };
      } finally {
        conn.release();
      }
    }
    try {
      return await fn(null);
    } catch (err) {
      return { ok: false, status: 500, error: err.message };
    }
  }

  /**
   * C06: Kiểm tra tồn kho toàn bộ Cart lần cuối (FOR UPDATE), tạo Orders + OrderDetail,
   * trừ kho ngay lập tức và chuyển Cart sang CheckedOut.
   */
  async confirmOrder({ cartId, receiverName, receiverPhone, shippingAddress }) {
    if (!receiverName || !receiverPhone || !shippingAddress) {
      return {
        ok: false,
        status: 400,
        error: 'Vui lòng nhập đầy đủ tên người nhận, số điện thoại và địa chỉ giao hàng.',
      };
    }

    return this._withTransaction(async (conn) => {
      const cart = await this.cartDAO.getCartById(cartId, conn);
      if (!cart || cart.status !== 'Active') {
        return { ok: false, status: 404, error: 'Giỏ hàng không tồn tại hoặc đã thanh toán.' };
      }

      if (!cart.customerId) {
        return {
          ok: false,
          status: 401,
          requireLogin: true,
          error: 'Vui lòng đăng nhập khách hàng trước khi đặt đơn.',
        };
      }

      const items = await this.cartItemDAO.getItemsByCartId(cartId, conn);
      if (!items.length) {
        return { ok: false, status: 400, error: 'Giỏ hàng đang trống.' };
      }

      for (const item of items) {
        const available = await this.inventoryDAO.checkAvailableStock(
          cart.supermarketId,
          item.productId,
          { forUpdate: true },
          conn
        );
        if (available < Number(item.quantity)) {
          return {
            ok: false,
            status: 400,
            error: `Sản phẩm ${item.productId} không đủ tồn kho (hiện còn ${available}).`,
          };
        }
      }

      const totalAmount = await this.cartDAO.calculateEstimatedTotal(cartId, conn);
      const orderId = `ORD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

      await this.orderDAO.createOrder(
        {
          orderId,
          receiverName: receiverName.trim(),
          receiverPhone: receiverPhone.trim(),
          shippingAddress: shippingAddress.trim(),
          totalAmount,
          customerId: cart.customerId,
          supermarketId: cart.supermarketId,
        },
        conn
      );

      await this.orderDetailDAO.saveOrderDetails(orderId, items, conn);

      for (const item of items) {
        await this.inventoryDAO.deductStock(
          cart.supermarketId,
          item.productId,
          Number(item.quantity),
          conn
        );
      }

      await this.cartDAO.updateStatus(cartId, 'CheckedOut', conn);

      return {
        ok: true,
        status: 201,
        data: { orderId, totalAmount, orderStatus: 'Pending', paymentStatus: 'Unpaid' },
      };
    });
  }

  /**
   * C07:
   * - COD -> Payment.transactionStatus = Pending, Orders.paymentStatus = PendingPayment.
   * - Card / BankTransfer thành công -> Success / Paid.
   * - Card / BankTransfer thất bại -> Failed / PaymentFailed (cho phép thử lại).
   * - Chặn thanh toán đơn đã Paid hoặc đã Cancelled.
   */
  async processPayment({ orderId, paymentMethod, simulateSuccess = true }) {
    if (!VALID_PAYMENT_METHODS.has(paymentMethod)) {
      return { ok: false, status: 400, error: 'Phương thức thanh toán không hợp lệ.' };
    }

    return this._withTransaction(async (conn) => {
      const order = await this.orderDAO.getOrderInfo(orderId, conn);
      if (!order) {
        return { ok: false, status: 404, error: 'Không tìm thấy đơn hàng.' };
      }

      if (order.orderStatus === 'Cancelled') {
        return { ok: false, status: 400, error: 'Không thể thanh toán đơn hàng đã bị hủy.' };
      }

      if (order.paymentStatus === 'Paid') {
        return { ok: false, status: 400, error: 'Đơn hàng này đã được thanh toán.' };
      }

      const transactionId = `TX-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const amount = Number(order.totalAmount);
      let transactionStatus;
      let paymentStatus;
      let message;

      if (paymentMethod === 'COD') {
        transactionStatus = 'Pending';
        paymentStatus = 'PendingPayment';
        message = 'Xác nhận đơn hàng thành công (COD).';
      } else if (simulateSuccess) {
        transactionStatus = 'Success';
        paymentStatus = 'Paid';
        message = 'Thanh toán trực tuyến thành công.';
      } else {
        transactionStatus = 'Failed';
        paymentStatus = 'PaymentFailed';
        message = 'Thanh toán thất bại, vui lòng thử lại.';
      }

      await this.paymentDAO.recordPayment(
        { transactionId, paymentMethod, amount, transactionStatus, orderId },
        conn
      );
      await this.orderDAO.updatePaymentStatus(orderId, paymentStatus, conn);

      return {
        ok: true,
        status: 200,
        data: {
          transactionId,
          orderId,
          paymentMethod,
          transactionStatus,
          paymentStatus,
          message,
          canRetry: transactionStatus === 'Failed',
        },
      };
    });
  }

  /**
   * C08: Nhân viên chỉ được xử lý đơn của chi nhánh mình.
   * C09: Bắt buộc ghi nhận handledBy.
   * C10: Tự động tạo Notification khi Completed / IssueReported / Cancelled.
   * Hoàn kho tự động khi chuyển sang Cancelled.
   */
  async updateOrderStatus({ orderId, staffId, newStatus }) {
    if (!VALID_ORDER_STATUSES.has(newStatus)) {
      return { ok: false, status: 400, error: `Trạng thái '${newStatus}' không hợp lệ.` };
    }

    return this._withTransaction(async (conn) => {
      const order = await this.orderDAO.getOrderInfo(orderId, conn);
      if (!order) {
        return { ok: false, status: 404, error: 'Không tìm thấy đơn hàng.' };
      }

      const staff = await this.staffDAO.getStaffInfo(staffId, conn);
      if (!staff || staff.supermarketId !== order.supermarketId) {
        return {
          ok: false,
          status: 403,
          error: 'Nhân viên không thuộc chi nhánh của đơn hàng này.',
        };
      }

      const currentStatus = order.orderStatus;
      if (
        newStatus !== currentStatus &&
        !ALLOWED_STATUS_TRANSITIONS[currentStatus]?.has(newStatus)
      ) {
        return {
          ok: false,
          status: 400,
          error: `Không thể chuyển trạng thái từ '${currentStatus}' sang '${newStatus}'.`,
        };
      }

      await this.orderDAO.updateOrderStatus(orderId, staffId, newStatus, conn);

      let stockRestored = false;
      if (newStatus === 'Cancelled' && currentStatus !== 'Cancelled') {
        const details = await this.orderDetailDAO.getDetailsByOrderId(orderId, conn);
        for (const item of details) {
          await this.inventoryDAO.restoreStock(
            order.supermarketId,
            item.productId,
            Number(item.quantity),
            conn
          );
        }
        stockRestored = true;
      }

      let notificationCreated = false;
      if (newStatus === 'Completed' || newStatus === 'IssueReported' || newStatus === 'Cancelled') {
        const notifMap = {
          Completed: {
            type: 'OrderCompleted',
            title: `Đơn hàng ${orderId} đã hoàn tất`,
            contents: `Đơn hàng ${orderId} đã được hoàn tất bởi nhân viên ${staffId}.`,
          },
          IssueReported: {
            type: 'OrderIssue',
            title: `Đơn hàng ${orderId} gặp sự cố`,
            contents: `Đơn hàng ${orderId} đang gặp sự cố, bộ phận siêu thị sẽ liên hệ bạn sớm.`,
          },
          Cancelled: {
            type: 'StatusUpdated',
            title: `Đơn hàng ${orderId} đã bị hủy`,
            contents: `Đơn hàng ${orderId} đã được hủy và hoàn lại số lượng tồn kho.`,
          },
        };
        const notif = notifMap[newStatus];
        await this.notificationDAO.createNotification(
          {
            customerId: order.customerId,
            orderId,
            type: notif.type,
            title: notif.title,
            contents: notif.contents,
          },
          conn
        );
        notificationCreated = true;
      }

      return {
        ok: true,
        status: 200,
        data: {
          orderId,
          newStatus,
          handledBy: staffId,
          stockRestored,
          notificationCreated,
        },
      };
    });
  }

  async getOrdersBySupermarket(supermarketId) {
    const orders = await this.orderDAO.getOrdersBySupermarket(supermarketId);
    return orders.map((o) => ({ ...o, totalAmount: Number(o.totalAmount) }));
  }

  async getOrdersByCustomer(customerId) {
    const orders = await this.orderDAO.getOrdersByCustomer(customerId);
    return orders.map((o) => ({ ...o, totalAmount: Number(o.totalAmount) }));
  }

  async getOrderDetails(orderId) {
    const order = await this.orderDAO.getOrderInfo(orderId);
    if (!order) return null;
    const details = await this.orderDetailDAO.getDetailsByOrderId(orderId);
    return {
      ...order,
      totalAmount: Number(order.totalAmount),
      details: details.map((d) => ({
        ...d,
        quantity: Number(d.quantity),
        unitPrice: Number(d.unitPrice),
        subTotal: Number(d.subTotal),
      })),
    };
  }

  async getNotificationsByCustomer(customerId) {
    return this.notificationDAO.getNotificationsByCustomer(customerId);
  }

  async markNotificationRead(notificationId) {
    const updated = await this.notificationDAO.markAsRead(notificationId);
    if (!updated) {
      return { ok: false, status: 404, error: 'Không tìm thấy thông báo.' };
    }
    return { ok: true, status: 200, data: { notificationId, isRead: true } };
  }
}

module.exports = OrderController;
