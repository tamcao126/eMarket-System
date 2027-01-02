'use strict';

const OrderController = require('../control/OrderController');

const PHONE_REGEX = /^(0|\+84)[0-9]{9,10}$/;

/**
 * CheckoutUI (Boundary)
 * Chức năng: Nhập thông tin nhận hàng (báo lỗi inline màu đỏ dưới ô, không dùng alert()),
 * xác nhận đặt hàng và thanh toán COD / Card / BankTransfer (có nút Thử lại khi lỗi).
 */
class CheckoutUI {
  constructor(orderController = null) {
    this.orderController = orderController || new OrderController();
  }

  validateShippingForm({ receiverName = '', receiverPhone = '', shippingAddress = '' }) {
    const fieldErrors = {};
    if (!receiverName.trim()) {
      fieldErrors.receiverName = 'Vui lòng nhập tên người nhận.';
    }
    if (!receiverPhone.trim()) {
      fieldErrors.receiverPhone = 'Vui lòng nhập số điện thoại.';
    } else if (!PHONE_REGEX.test(receiverPhone.trim())) {
      fieldErrors.receiverPhone = 'Số điện thoại không hợp lệ (10-11 chữ số).';
    }
    if (!shippingAddress.trim()) {
      fieldErrors.shippingAddress = 'Vui lòng nhập địa chỉ giao hàng.';
    }
    return {
      isValid: Object.keys(fieldErrors).length === 0,
      fieldErrors,
    };
  }

  async onConfirmOrder(payload) {
    const validation = this.validateShippingForm(payload);
    if (!validation.isValid) {
      return { ok: false, status: 400, fieldErrors: validation.fieldErrors };
    }
    return this.orderController.confirmOrder(payload);
  }

  async onPayOrder({ orderId, paymentMethod, simulateSuccess = true }) {
    return this.orderController.processPayment({ orderId, paymentMethod, simulateSuccess });
  }

  render({ form = {}, fieldErrors = {}, order = null, paymentResult = null } = {}) {
    const paymentBadge = paymentResult
      ? paymentResult.transactionStatus === 'Failed'
        ? `<div style="background:#FEE2E2;color:#DC2626;padding:10px 14px;border-radius:8px;margin-top:12px;">
             ${paymentResult.message}
             <button id="btnRetryPayment" style="margin-left:10px;padding:4px 10px;border:none;border-radius:6px;background:#DC2626;color:#FFFFFF;cursor:pointer;">Thử lại thanh toán</button>
           </div>`
        : `<div style="background:#DCFCE7;color:#16A34A;padding:10px 14px;border-radius:8px;margin-top:12px;">
             ${paymentResult.message} (${paymentResult.paymentStatus})
           </div>`
      : '';

    return `
      <section class="emarket-checkout-ui" style="font-family:'Inter',sans-serif;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;padding:20px;max-width:560px;">
        <h2 style="font-size:16px;font-weight:600;margin:0 0 16px;color:#0F172A;">Đặt hàng &amp; Thanh toán</h2>
        <div style="display:flex;flex-direction:column;gap:14px;">
          <div>
            <label style="display:block;font-size:14px;font-weight:500;margin-bottom:4px;">Tên người nhận <span style="color:#DC2626;">*</span></label>
            <input id="receiverName" type="text" value="${form.receiverName || ''}" style="width:100%;height:40px;border:1px solid #E2E8F0;border-radius:8px;padding:0 12px;" />
            <div style="color:#DC2626;font-size:12px;margin-top:4px;">${fieldErrors.receiverName || ''}</div>
          </div>
          <div>
            <label style="display:block;font-size:14px;font-weight:500;margin-bottom:4px;">Số điện thoại <span style="color:#DC2626;">*</span></label>
            <input id="receiverPhone" type="text" value="${form.receiverPhone || ''}" style="width:100%;height:40px;border:1px solid #E2E8F0;border-radius:8px;padding:0 12px;" />
            <div style="color:#DC2626;font-size:12px;margin-top:4px;">${fieldErrors.receiverPhone || ''}</div>
          </div>
          <div>
            <label style="display:block;font-size:14px;font-weight:500;margin-bottom:4px;">Địa chỉ giao hàng <span style="color:#DC2626;">*</span></label>
            <input id="shippingAddress" type="text" value="${form.shippingAddress || ''}" style="width:100%;height:40px;border:1px solid #E2E8F0;border-radius:8px;padding:0 12px;" />
            <div style="color:#DC2626;font-size:12px;margin-top:4px;">${fieldErrors.shippingAddress || ''}</div>
          </div>
          <button id="btnConfirmOrder" style="height:40px;border:none;border-radius:8px;background:#059669;color:#FFFFFF;font-weight:600;cursor:pointer;">Xác nhận đặt hàng</button>
        </div>
        ${
          order
            ? `<div style="margin-top:18px;padding:14px;background:#ECFDF5;border:1px solid #A7F3D0;border-radius:10px;">
                 <div style="margin-bottom:10px;font-size:14px;">Đơn hàng <strong style="font-family:'JetBrains Mono',monospace;">${order.orderId}</strong></div>
                 <label style="display:block;font-size:13px;font-weight:500;margin-bottom:4px;">Phương thức thanh toán</label>
                 <select id="paymentMethod" style="width:100%;height:40px;border:1px solid #E2E8F0;border-radius:8px;padding:0 12px;margin-bottom:10px;">
                   <option value="COD">COD — Thanh toán khi nhận hàng</option>
                   <option value="Card">Thẻ ngân hàng (Online)</option>
                   <option value="BankTransfer">Chuyển khoản (Online)</option>
                 </select>
                 <button id="btnPayOrder" style="width:100%;height:40px;border:none;border-radius:8px;background:#059669;color:#FFFFFF;font-weight:600;cursor:pointer;">Thanh toán ngay</button>
               </div>`
            : ''
        }
        ${paymentBadge}
      </section>`;
  }
}

module.exports = CheckoutUI;
