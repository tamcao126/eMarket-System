'use strict';

const OrderController = require('../control/OrderController');

function formatVnd(amount) {
  return `${Number(amount || 0).toLocaleString('vi-VN')} đ`;
}

function statusBadgeStyle(status) {
  switch (status) {
    case 'Completed':
    case 'Paid':
      return 'background:#DCFCE7;color:#16A34A;';
    case 'Pending':
    case 'PendingPayment':
    case 'Preparing':
      return 'background:#FEF3C7;color:#D97706;';
    case 'Cancelled':
    case 'IssueReported':
    case 'PaymentFailed':
      return 'background:#FEE2E2;color:#DC2626;';
    default:
      return 'background:#E2E8F0;color:#475569;';
  }
}

/**
 * OrderManagementUI (Boundary — Kiểu KiotViet: Sidebar 250px #0F172A + Top Header 64px)
 * Chức năng: Nhân viên chi nhánh xem danh sách đơn theo supermarketId, chốt/báo sự cố/hủy đơn.
 */
class OrderManagementUI {
  constructor(orderController = null) {
    this.orderController = orderController || new OrderController();
  }

  async loadOrdersBySupermarket(supermarketId) {
    return this.orderController.getOrdersBySupermarket(supermarketId);
  }

  async onUpdateOrderStatus({ orderId, staffId, newStatus }) {
    return this.orderController.updateOrderStatus({ orderId, staffId, newStatus });
  }

  render({ orders = [], staff = null, message = '', isError = false } = {}) {
    const rows = orders.length
      ? orders
          .map(
            (o) => `
          <tr style="border-bottom:1px solid #E2E8F0;">
            <td style="text-align:left;padding:12px;font-family:'JetBrains Mono',monospace;font-size:13px;">${o.orderId}</td>
            <td style="text-align:left;padding:12px;">${o.receiverName}</td>
            <td style="text-align:right;padding:12px;font-family:'JetBrains Mono',monospace;font-weight:600;">${formatVnd(o.totalAmount)}</td>
            <td style="text-align:center;padding:12px;">
              <span style="padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;${statusBadgeStyle(o.paymentStatus)}">${o.paymentStatus}</span>
            </td>
            <td style="text-align:center;padding:12px;">
              <span style="padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;${statusBadgeStyle(o.orderStatus)}">${o.orderStatus}</span>
            </td>
            <td style="text-align:center;padding:12px;">
              <button class="btn-complete" data-order-id="${o.orderId}" style="padding:5px 10px;border:none;border-radius:6px;background:#059669;color:#FFFFFF;cursor:pointer;margin-right:4px;">Hoàn tất</button>
              <button class="btn-cancel" data-order-id="${o.orderId}" style="padding:5px 10px;border:none;border-radius:6px;background:#FEE2E2;color:#DC2626;cursor:pointer;">Hủy đơn</button>
            </td>
          </tr>`
          )
          .join('')
      : `<tr><td colspan="6" style="padding:24px;text-align:center;color:#64748B;">Chưa có đơn hàng tại chi nhánh này.</td></tr>`;

    return `
      <div class="emarket-admin-layout" style="font-family:'Inter',sans-serif;display:flex;min-height:100vh;background:#F8FAFC;">
        <aside style="width:250px;background:#0F172A;color:#FFFFFF;padding:20px;flex-shrink:0;">
          <div style="font-size:18px;font-weight:700;color:#10B981;margin-bottom:24px;">eMarket Admin</div>
          <nav style="display:flex;flex-direction:column;gap:8px;font-size:14px;">
            <a href="#orders" style="padding:10px 12px;border-radius:8px;background:#059669;color:#FFFFFF;text-decoration:none;font-weight:600;">Xử lý đơn hàng</a>
          </nav>
        </aside>
        <div style="flex:1;display:flex;flex-direction:column;">
          <header style="height:64px;background:#FFFFFF;border-bottom:1px solid #E2E8F0;padding:0 24px;display:flex;align-items:center;justify-content:space-between;">
            <h1 style="font-size:22px;font-weight:700;margin:0;color:#0F172A;">Quản lý đơn hàng</h1>
            <span style="font-size:14px;color:#475569;">
              ${staff ? `${staff.staffId} — ${staff.fullName} (${staff.supermarketId})` : 'Chưa chọn nhân viên'}
            </span>
          </header>
          <main style="padding:24px;">
            ${
              message
                ? `<div style="padding:10px 14px;border-radius:8px;margin-bottom:14px;background:${isError ? '#FEE2E2' : '#DCFCE7'};color:${isError ? '#DC2626' : '#16A34A'};">${message}</div>`
                : ''
            }
            <div style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow-x:auto;">
              <table style="width:100%;border-collapse:collapse;font-size:14px;">
                <thead>
                  <tr style="background:#F8FAFC;border-bottom:1px solid #E2E8F0;font-size:12px;text-transform:uppercase;color:#475569;">
                    <th style="text-align:left;padding:12px;">Mã đơn</th>
                    <th style="text-align:left;padding:12px;">Người nhận</th>
                    <th style="text-align:right;padding:12px;">Tổng tiền</th>
                    <th style="text-align:center;padding:12px;">Thanh toán</th>
                    <th style="text-align:center;padding:12px;">Trạng thái</th>
                    <th style="text-align:center;padding:12px;">Thao tác</th>
                  </tr>
                </thead>
                <tbody>${rows}</tbody>
              </table>
            </div>
          </main>
        </div>
      </div>`;
  }
}

module.exports = OrderManagementUI;
