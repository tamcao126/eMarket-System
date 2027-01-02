'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const SalesController = require('./control/SalesController');
const CartController = require('./control/CartController');
const OrderController = require('./control/OrderController');
const SalesUI = require('./boundary/SalesUI');
const CartUI = require('./boundary/CartUI');
const CheckoutUI = require('./boundary/CheckoutUI');
const OrderManagementUI = require('./boundary/OrderManagementUI');

/**
 * In-memory mock store mô phỏng eMarketDB phục vụ Unit Test độc lập cho Module 1 (Phát).
 */
function createMockEnv() {
  const state = {
    supermarkets: new Map([
      ['ST01', { supermarketId: 'ST01', supermarketName: 'eMarket Hà Đông', status: 'Active' }],
      ['ST02', { supermarketId: 'ST02', supermarketName: 'eMarket Cầu Giấy', status: 'Active' }],
      ['ST03', { supermarketId: 'ST03', supermarketName: 'eMarket Đóng Cửa', status: 'Inactive' }],
    ]),
    customers: new Map([
      ['KH001', { customerId: 'KH001', fullName: 'Khách VIP', customerTypeId: 'VIP' }],
      ['KH002', { customerId: 'KH002', fullName: 'Khách Thường', customerTypeId: 'REGULAR' }],
    ]),
    staff: new Map([
      ['NV001', { staffId: 'NV001', fullName: 'Nhân viên ST01', supermarketId: 'ST01' }],
      ['NV002', { staffId: 'NV002', fullName: 'Nhân viên ST02', supermarketId: 'ST02' }],
    ]),
    products: new Map([
      ['SP01', { productId: 'SP01', productName: 'Sữa tươi 1L', unit: 'Hộp', listedPrice: 40000, status: 'Available' }],
      ['SP02', { productId: 'SP02', productName: 'Gạo ST25 5kg', unit: 'Túi', listedPrice: 150000, status: 'Available' }],
      ['SP03', { productId: 'SP03', productName: 'Hàng ngừng bán', unit: 'Cái', listedPrice: 20000, status: 'Discontinued' }],
    ]),
    inventory: new Map([
      ['ST01:SP01', 10],
      ['ST01:SP02', 5],
      ['ST02:SP01', 3],
    ]),
    customPrices: [
      {
        priceId: 'CP01',
        productId: 'SP01',
        supermarketId: 'ST01',
        customerTypeId: 'VIP',
        appliedPrice: 32000,
        validFrom: '2026-01-01',
        validTo: '2028-12-31',
      },
    ],
    sessions: new Map(),
    carts: new Map(),
    cartItems: new Map(),
    orders: new Map(),
    orderDetails: new Map(),
    payments: [],
    notifications: [],
  };

  let seq = 1;
  const supermarketDAO = {
    async getSupermarketList() {
      return [...state.supermarkets.values()].filter((s) => s.status === 'Active');
    },
    async getSupermarketById(id) {
      return state.supermarkets.get(id) || null;
    },
  };
  const shoppingSessionDAO = {
    async assignSupermarket(supermarketId, customerId, sessionId) {
      const id = sessionId || `SES-${seq++}`;
      const record = { sessionId: id, supermarketId, customerId };
      state.sessions.set(id, record);
      return record;
    },
  };
  const customPriceDAO = {
    async getValidCustomPrice(productId, supermarketId, customerTypeId, dateStr) {
      const today = dateStr || '2027-01-02';
      return (
        state.customPrices.find(
          (cp) =>
            cp.productId === productId &&
            cp.supermarketId === supermarketId &&
            cp.customerTypeId === customerTypeId &&
            cp.validFrom <= today &&
            cp.validTo >= today
        ) || null
      );
    },
  };
  const inventoryDAO = {
    async checkAvailableStock(supermarketId, productId) {
      return state.inventory.get(`${supermarketId}:${productId}`) || 0;
    },
    async deductStock(supermarketId, productId, qty) {
      const key = `${supermarketId}:${productId}`;
      const cur = state.inventory.get(key) || 0;
      if (cur < qty) return false;
      state.inventory.set(key, cur - qty);
      return true;
    },
    async restoreStock(supermarketId, productId, qty) {
      const key = `${supermarketId}:${productId}`;
      state.inventory.set(key, (state.inventory.get(key) || 0) + qty);
      return true;
    },
  };
  const customerDAO = {
    async getCustomerInfo(id) {
      return state.customers.get(id) || null;
    },
  };
  const productDAO = {
    async searchProducts(keyword = '') {
      return [...state.products.values()].filter((p) =>
        p.productName.toLowerCase().includes(keyword.toLowerCase())
      );
    },
    async getProductInfo(id) {
      return state.products.get(id) || null;
    },
  };
  const cartDAO = {
    async getCartById(cartId) {
      return state.carts.get(cartId) || null;
    },
    async getOrCreateCart({ supermarketId, customerId, sessionId }) {
      const found = [...state.carts.values()].find(
        (c) => c.supermarketId === supermarketId && c.customerId === customerId && c.status === 'Active'
      );
      if (found) return found;
      const cartId = `CART-${seq++}`;
      const cart = { cartId, supermarketId, customerId, sessionId, status: 'Active', estimatedTotal: 0 };
      state.carts.set(cartId, cart);
      state.cartItems.set(cartId, []);
      return cart;
    },
    async calculateEstimatedTotal(cartId) {
      const items = state.cartItems.get(cartId) || [];
      const total = items.reduce((sum, it) => sum + it.quantity * it.appliedUnitPrice, 0);
      const cart = state.carts.get(cartId);
      if (cart) cart.estimatedTotal = total;
      return total;
    },
    async updateStatus(cartId, status) {
      const cart = state.carts.get(cartId);
      if (!cart) return false;
      cart.status = status;
      return true;
    },
  };
  const cartItemDAO = {
    async getItemsByCartId(cartId) {
      return (state.cartItems.get(cartId) || []).map((i) => ({ ...i }));
    },
    async getItemsWithProduct(cartId) {
      return (state.cartItems.get(cartId) || []).map((i) => ({
        ...i,
        productName: state.products.get(i.productId)?.productName || i.productId,
        subTotal: i.quantity * i.appliedUnitPrice,
      }));
    },
    async getItem(cartId, productId) {
      return (state.cartItems.get(cartId) || []).find((i) => i.productId === productId) || null;
    },
    async addItem(cartId, productId, quantity, appliedUnitPrice) {
      state.cartItems.get(cartId).push({ cartId, productId, quantity, appliedUnitPrice });
    },
    async updateItem(cartId, productId, quantity, appliedUnitPrice = null) {
      const item = (state.cartItems.get(cartId) || []).find((i) => i.productId === productId);
      if (item) {
        item.quantity = quantity;
        if (appliedUnitPrice !== null) item.appliedUnitPrice = appliedUnitPrice;
      }
    },
    async removeItem(cartId, productId) {
      state.cartItems.set(
        cartId,
        (state.cartItems.get(cartId) || []).filter((i) => i.productId !== productId)
      );
      return true;
    },
  };
  const orderDAO = {
    async createOrder(payload) {
      const order = { ...payload, orderStatus: 'Pending', paymentStatus: 'Unpaid', handledBy: null };
      state.orders.set(payload.orderId, order);
      return order;
    },
    async getOrderInfo(orderId) {
      return state.orders.get(orderId) || null;
    },
    async updatePaymentStatus(orderId, paymentStatus) {
      const order = state.orders.get(orderId);
      if (!order) return false;
      order.paymentStatus = paymentStatus;
      return true;
    },
    async updateOrderStatus(orderId, staffId, newStatus) {
      const order = state.orders.get(orderId);
      if (!order) return false;
      order.orderStatus = newStatus;
      order.handledBy = staffId;
      return true;
    },
    async getOrdersBySupermarket(supermarketId) {
      return [...state.orders.values()].filter((o) => o.supermarketId === supermarketId);
    },
    async getOrdersByCustomer(customerId) {
      return [...state.orders.values()].filter((o) => o.customerId === customerId);
    },
  };
  const orderDetailDAO = {
    async saveOrderDetails(orderId, items) {
      state.orderDetails.set(
        orderId,
        items.map((i) => ({
          orderDetailId: `OD-${seq++}`,
          orderId,
          productId: i.productId,
          quantity: i.quantity,
          unitPrice: i.appliedUnitPrice,
          subTotal: i.quantity * i.appliedUnitPrice,
        }))
      );
    },
    async getDetailsByOrderId(orderId) {
      return state.orderDetails.get(orderId) || [];
    },
  };
  const paymentDAO = {
    async recordPayment(p) {
      state.payments.push(p);
      return p;
    },
  };
  const staffDAO = {
    async getStaffInfo(staffId) {
      return state.staff.get(staffId) || null;
    },
  };
  const notificationDAO = {
    async createNotification(n) {
      const notif = { notificationId: `NOTIF-${seq++}`, isRead: false, ...n };
      state.notifications.push(notif);
      return notif;
    },
    async getNotificationsByCustomer(customerId) {
      return state.notifications.filter((n) => n.customerId === customerId);
    },
    async markAsRead(notificationId) {
      const found = state.notifications.find((n) => n.notificationId === notificationId);
      if (!found) return false;
      found.isRead = true;
      return true;
    },
  };

  const deps = {
    supermarketDAO,
    shoppingSessionDAO,
    customPriceDAO,
    inventoryDAO,
    customerDAO,
    productDAO,
    cartDAO,
    cartItemDAO,
    orderDAO,
    orderDetailDAO,
    paymentDAO,
    staffDAO,
    notificationDAO,
  };

  const salesController = new SalesController(deps);
  const cartController = new CartController({ ...deps, salesController });
  const orderController = new OrderController(deps);

  return { state, salesController, cartController, orderController };
}

test('UT1: Khách vãng lai xem giá niêm yết & ẩn SP ngừng kinh doanh; chặn chọn siêu thị Inactive (C01)', async () => {
  const { salesController } = createMockEnv();

  const badSession = await salesController.assignSupermarketSession({ supermarketId: 'ST03' });
  assert.equal(badSession.ok, false);

  const guestRes = await salesController.searchProducts({
    keyword: '',
    supermarketId: 'ST01',
    customerId: null,
    currentDate: '2027-01-02',
  });
  assert.equal(guestRes.ok, true);
  assert.equal(guestRes.data.length, 2); // SP03 Discontinued bị loại
  const sp01Guest = guestRes.data.find((p) => p.productId === 'SP01');
  assert.equal(sp01Guest.appliedPrice, 40000);
  assert.equal(sp01Guest.isVipPrice, false);

  // Khách VIP KH001 thấy giá ưu đãi CustomPrice
  const vipRes = await salesController.searchProducts({
    keyword: 'Sữa',
    supermarketId: 'ST01',
    customerId: 'KH001',
    currentDate: '2027-01-02',
  });
  assert.equal(vipRes.data[0].appliedPrice, 32000);
  assert.equal(vipRes.data[0].isVipPrice, true);
});

test('UT2: Bắt đăng nhập khi mua; chặn mua sản phẩm ngừng kinh doanh', async () => {
  const { cartController } = createMockEnv();

  const guestAdd = await cartController.addToCart({
    supermarketId: 'ST01',
    productId: 'SP01',
    quantity: 1,
    customerId: null,
  });
  assert.equal(guestAdd.ok, false);
  assert.equal(guestAdd.requireLogin, true);

  const discontinuedAdd = await cartController.addToCart({
    supermarketId: 'ST01',
    productId: 'SP03',
    quantity: 1,
    customerId: 'KH001',
  });
  assert.equal(discontinuedAdd.ok, false);
  assert.equal(discontinuedAdd.status, 404);
});

test('UT3: Chặn mua vượt tồn kho khi thêm giỏ & cập nhật số lượng (C05)', async () => {
  const { cartController } = createMockEnv();

  const overAdd = await cartController.addToCart({
    supermarketId: 'ST01',
    productId: 'SP02',
    quantity: 99,
    customerId: 'KH001',
  });
  assert.equal(overAdd.ok, false);
  assert.match(overAdd.error, /Không đủ tồn kho/);

  const okAdd = await cartController.addToCart({
    supermarketId: 'ST01',
    productId: 'SP02',
    quantity: 2,
    customerId: 'KH001',
  });
  assert.equal(okAdd.ok, true);
  const cartId = okAdd.data.cartId;

  const overUpdate = await cartController.updateCartItem({
    cartId,
    supermarketId: 'ST01',
    productId: 'SP02',
    newQuantity: 6,
  });
  assert.equal(overUpdate.ok, false);

  const removeRes = await cartController.updateCartItem({
    cartId,
    supermarketId: 'ST01',
    productId: 'SP02',
    newQuantity: 0,
  });
  assert.equal(removeRes.ok, true);
  assert.equal(removeRes.data.items.length, 0);
});

test('UT4: Đặt hàng trừ kho (C06) + thanh toán lỗi -> cho phép thử lại -> thành công (C07)', async () => {
  const { state, cartController, orderController } = createMockEnv();

  const cartRes = await cartController.addToCart({
    supermarketId: 'ST01',
    productId: 'SP01',
    quantity: 4,
    customerId: 'KH001',
  });
  const confirmRes = await orderController.confirmOrder({
    cartId: cartRes.data.cartId,
    receiverName: 'Nguyễn Minh',
    receiverPhone: '0901234567',
    shippingAddress: 'Hà Đông, Hà Nội',
  });
  assert.equal(confirmRes.ok, true);
  assert.equal(confirmRes.data.totalAmount, 128000); // 4 * 32000 giá VIP
  assert.equal(state.inventory.get('ST01:SP01'), 6); // 10 - 4 = 6

  // Thanh toán online thất bại
  const failPay = await orderController.processPayment({
    orderId: confirmRes.data.orderId,
    paymentMethod: 'Card',
    simulateSuccess: false,
  });
  assert.equal(failPay.ok, true);
  assert.equal(failPay.data.paymentStatus, 'PaymentFailed');
  assert.equal(failPay.data.canRetry, true);

  // Thử lại thanh toán thành công
  const retryPay = await orderController.processPayment({
    orderId: confirmRes.data.orderId,
    paymentMethod: 'BankTransfer',
    simulateSuccess: true,
  });
  assert.equal(retryPay.ok, true);
  assert.equal(retryPay.data.paymentStatus, 'Paid');

  // Chặn thanh toán lặp khi đã Paid
  const dupPay = await orderController.processPayment({
    orderId: confirmRes.data.orderId,
    paymentMethod: 'COD',
  });
  assert.equal(dupPay.ok, false);
});

test('UT5: Nhân viên sai chi nhánh bị chặn (C08); chốt đơn tạo Notification (C09, C10); hủy đơn hoàn kho', async () => {
  const { state, cartController, orderController } = createMockEnv();

  // Đơn 1: Chốt hoàn tất
  const c1 = await cartController.addToCart({
    supermarketId: 'ST01',
    productId: 'SP01',
    quantity: 3,
    customerId: 'KH001',
  });
  const o1 = await orderController.confirmOrder({
    cartId: c1.data.cartId,
    receiverName: 'Khách A',
    receiverPhone: '0901234567',
    shippingAddress: 'Hà Đông',
  });
  // Nhân viên ST02 không được xử lý đơn của ST01
  const wrongStaff = await orderController.updateOrderStatus({
    orderId: o1.data.orderId,
    staffId: 'NV002',
    newStatus: 'Completed',
  });
  assert.equal(wrongStaff.ok, false);
  assert.equal(wrongStaff.status, 403);

  // Nhân viên ST01 chốt đơn Completed -> tạo Notification
  const okComplete = await orderController.updateOrderStatus({
    orderId: o1.data.orderId,
    staffId: 'NV001',
    newStatus: 'Completed',
  });
  assert.equal(okComplete.ok, true);
  assert.equal(okComplete.data.handledBy, 'NV001');
  assert.equal(okComplete.data.notificationCreated, true);
  assert.equal(state.notifications.length, 1);

  // Đơn 2: Hủy đơn -> hoàn kho
  const beforeStock = state.inventory.get('ST01:SP02');
  const c2 = await cartController.addToCart({
    supermarketId: 'ST01',
    productId: 'SP02',
    quantity: 2,
    customerId: 'KH002',
  });
  const o2 = await orderController.confirmOrder({
    cartId: c2.data.cartId,
    receiverName: 'Khách B',
    receiverPhone: '0902345678',
    shippingAddress: 'Hà Đông',
  });
  assert.equal(state.inventory.get('ST01:SP02'), beforeStock - 2);

  const cancelRes = await orderController.updateOrderStatus({
    orderId: o2.data.orderId,
    staffId: 'NV001',
    newStatus: 'Cancelled',
  });
  assert.equal(cancelRes.ok, true);
  assert.equal(cancelRes.data.stockRestored, true);
  assert.equal(state.inventory.get('ST01:SP02'), beforeStock); // Hoàn kho về đúng ban đầu
});

test('UT6: Boundary UI render chuẩn giao diện & validate form inline (không dùng alert)', () => {
  const salesUI = new SalesUI();
  const cartUI = new CartUI();
  const checkoutUI = new CheckoutUI();
  const adminUI = new OrderManagementUI();

  const htmlSales = salesUI.render({ supermarkets: [], products: [] });
  assert.match(htmlSales, /#059669/);
  assert.match(htmlSales, /eMarket/);

  const htmlCart = cartUI.render({ cart: { items: [], estimatedTotal: 0 } });
  assert.match(htmlCart, /Giỏ hàng của tôi/);

  const invalidForm = checkoutUI.validateShippingForm({
    receiverName: '',
    receiverPhone: 'abc',
    shippingAddress: '',
  });
  assert.equal(invalidForm.isValid, false);
  assert.ok(invalidForm.fieldErrors.receiverName);
  assert.ok(invalidForm.fieldErrors.receiverPhone);
  assert.ok(invalidForm.fieldErrors.shippingAddress);

  const htmlAdmin = adminUI.render({ orders: [] });
  assert.match(htmlAdmin, /#0F172A/);
  assert.match(htmlAdmin, /Quản lý đơn hàng/);
});
