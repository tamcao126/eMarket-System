'use strict';

const CartController = require('../control/CartController');

function formatVnd(amount) {
  return `${Number(amount || 0).toLocaleString('vi-VN')} đ`;
}

/**
 * CartUI (Boundary)
 * Chức năng: Quản lý giỏ hàng, cập nhật số lượng, xóa món và cảnh báo hết hàng inline.
 */
class CartUI {
  constructor(cartController = null) {
    this.cartController = cartController || new CartController();
  }

  async loadCart(cartId) {
    return this.cartController.getCart(cartId);
  }

  async onUpdateQuantity({ cartId, supermarketId, productId, newQuantity }) {
    return this.cartController.updateCartItem({
      cartId,
      supermarketId,
      productId,
      newQuantity,
    });
  }

  render({ cart = { items: [], estimatedTotal: 0 }, errors = {} } = {}) {
    const rows = (cart.items || []).length
      ? cart.items
          .map(
            (item) => `
          <tr data-product-id="${item.productId}" style="border-bottom:1px solid #E2E8F0;">
            <td style="text-align:left;padding:12px;font-family:'JetBrains Mono',monospace;font-size:13px;">${item.productId}</td>
            <td style="text-align:left;padding:12px;">
              <strong>${item.productName}</strong>
              ${
                errors[item.productId]
                  ? `<div style="color:#DC2626;font-size:12px;margin-top:4px;">${errors[item.productId]}</div>`
                  : ''
              }
            </td>
            <td style="text-align:right;padding:12px;font-family:'JetBrains Mono',monospace;font-size:13px;">${formatVnd(item.appliedUnitPrice)}</td>
            <td style="text-align:right;padding:12px;">
              <div style="display:inline-flex;gap:4px;align-items:center;">
                <button class="btn-qty-minus" data-product-id="${item.productId}" style="width:28px;height:28px;border:1px solid #E2E8F0;background:#FFFFFF;border-radius:6px;cursor:pointer;">-</button>
                <span style="min-width:24px;text-align:center;font-family:'JetBrains Mono',monospace;">${item.quantity}</span>
                <button class="btn-qty-plus" data-product-id="${item.productId}" style="width:28px;height:28px;border:1px solid #E2E8F0;background:#FFFFFF;border-radius:6px;cursor:pointer;">+</button>
              </div>
            </td>
            <td style="text-align:right;padding:12px;font-family:'JetBrains Mono',monospace;font-weight:600;color:#059669;">${formatVnd(item.subTotal)}</td>
            <td style="text-align:center;padding:12px;">
              <button class="btn-remove-item" data-product-id="${item.productId}" style="padding:4px 10px;border:none;border-radius:6px;background:#FEE2E2;color:#DC2626;font-weight:600;cursor:pointer;">Xóa</button>
            </td>
          </tr>`
          )
          .join('')
      : `<tr><td colspan="6" style="padding:24px;text-align:center;color:#64748B;">Giỏ hàng của bạn đang trống.</td></tr>`;

    return `
      <section class="emarket-cart-ui" style="font-family:'Inter',sans-serif;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;padding:20px;">
        <h2 style="font-size:16px;font-weight:600;margin:0 0 14px;color:#0F172A;">Giỏ hàng của tôi</h2>
        <div style="overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:14px;">
            <thead>
              <tr style="background:#F8FAFC;border-bottom:1px solid #E2E8F0;font-size:12px;text-transform:uppercase;color:#475569;">
                <th style="text-align:left;padding:10px 12px;">Mã SP</th>
                <th style="text-align:left;padding:10px 12px;">Tên sản phẩm</th>
                <th style="text-align:right;padding:10px 12px;">Đơn giá</th>
                <th style="text-align:right;padding:10px 12px;">Số lượng</th>
                <th style="text-align:right;padding:10px 12px;">Thành tiền</th>
                <th style="text-align:center;padding:10px 12px;">Thao tác</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:16px;padding-top:14px;border-top:1px solid #E2E8F0;">
          <span style="font-size:14px;color:#475569;">Tổng tạm tính</span>
          <strong style="font-family:'JetBrains Mono',monospace;font-size:18px;color:#059669;">${formatVnd(cart.estimatedTotal)}</strong>
        </div>
      </section>`;
  }
}

module.exports = CartUI;
