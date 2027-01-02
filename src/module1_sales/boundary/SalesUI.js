'use strict';

const SalesController = require('../control/SalesController');
const CartController = require('../control/CartController');

function formatVnd(amount) {
  return `${Number(amount || 0).toLocaleString('vi-VN')} đ`;
}

/**
 * SalesUI (Boundary — Kiểu WinMart, Header cố định 64px)
 * Chức năng: Chọn chi nhánh siêu thị, tìm kiếm sản phẩm, hiển thị giá niêm yết vs giá VIP.
 * Khách vãng lai được xem giá trước; bấm thêm vào giỏ mới yêu cầu đăng nhập.
 */
class SalesUI {
  constructor(salesController = null, cartController = null) {
    this.salesController = salesController || new SalesController();
    this.cartController = cartController || new CartController({ salesController: this.salesController });
  }

  async loadSupermarkets() {
    return this.salesController.getSupermarketList();
  }

  async selectSupermarket(supermarketId, customerId = null, sessionId = null) {
    return this.salesController.assignSupermarketSession({ supermarketId, customerId, sessionId });
  }

  async searchProducts(keyword, supermarketId, customerId = null) {
    return this.salesController.searchProducts({ keyword, supermarketId, customerId });
  }

  async onAddToCart({ supermarketId, productId, quantity, customerId, sessionId }) {
    return this.cartController.addToCart({
      supermarketId,
      productId,
      quantity,
      customerId,
      sessionId,
    });
  }

  render({ supermarkets = [], products = [], selectedSupermarketId = '', customer = null, error = '' } = {}) {
    const branchOptions = supermarkets
      .map(
        (s) =>
          `<option value="${s.supermarketId}" ${s.supermarketId === selectedSupermarketId ? 'selected' : ''}>
            ${s.supermarketId} — ${s.supermarketName}
          </option>`
      )
      .join('');

    const productCards = products.length
      ? products
          .map((p) => {
            const isOut = p.availableQuantity <= 0;
            const vipBadge = p.isVipPrice
              ? `<span class="badge-vip" style="background:#DBEAFE;color:#2563EB;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600;">Giá VIP</span>`
              : '';
            const stockBadge = isOut
              ? `<span style="background:#FEE2E2;color:#DC2626;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600;">Hết hàng</span>`
              : `<span style="background:#DCFCE7;color:#16A34A;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600;">Còn ${p.availableQuantity}</span>`;
            return `
              <article class="product-card" data-product-id="${p.productId}" style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;padding:16px;display:flex;flex-direction:column;gap:8px;">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <span style="font-family:'JetBrains Mono',monospace;font-size:12px;color:#64748B;">${p.productId}</span>
                  <div style="display:flex;gap:6px;">${vipBadge}${stockBadge}</div>
                </div>
                <h3 style="margin:0;font-size:15px;font-weight:600;color:#0F172A;">${p.productName}</h3>
                <div style="font-size:13px;color:#64748B;">Đơn vị: ${p.unit || 'Cái'}</div>
                <div style="display:flex;align-items:baseline;gap:8px;">
                  <span style="font-family:'JetBrains Mono',monospace;font-size:15px;font-weight:700;color:#059669;">${formatVnd(p.appliedPrice)}</span>
                  ${
                    p.isVipPrice
                      ? `<span style="font-family:'JetBrains Mono',monospace;font-size:12px;color:#94A3B8;text-decoration:line-through;">${formatVnd(p.listedPrice)}</span>`
                      : ''
                  }
                </div>
                <div class="inline-error" data-error-for="${p.productId}" style="color:#DC2626;font-size:12px;min-height:16px;"></div>
                <div style="display:flex;gap:8px;margin-top:auto;">
                  <input type="number" min="1" value="1" class="qty-input" data-qty-for="${p.productId}"
                    style="width:68px;height:40px;border:1px solid #E2E8F0;border-radius:8px;text-align:center;" ${isOut ? 'disabled' : ''} />
                  <button class="btn-add-cart" data-product-id="${p.productId}" ${isOut ? 'disabled' : ''}
                    style="flex:1;height:40px;border:none;border-radius:8px;background:${isOut ? '#CBD5E1' : '#059669'};color:#FFFFFF;font-weight:600;cursor:${isOut ? 'not-allowed' : 'pointer'};">
                    ${isOut ? 'Hết hàng' : customer ? 'Thêm vào giỏ' : 'Đăng nhập để mua'}
                  </button>
                </div>
              </article>`;
          })
          .join('')
      : `<div style="padding:24px;text-align:center;color:#64748B;">Không có sản phẩm phù hợp.</div>`;

    return `
      <section class="emarket-sales-ui" style="font-family:'Inter',sans-serif;background:#F8FAFC;min-height:100vh;">
        <header style="position:sticky;top:0;height:64px;background:#FFFFFF;border-bottom:1px solid #E2E8F0;padding:0 24px;display:flex;align-items:center;justify-content:space-between;gap:16px;">
          <strong style="font-size:20px;color:#059669;">eMarket</strong>
          <select id="supermarketSelect" style="height:40px;border:1px solid #E2E8F0;border-radius:8px;padding:0 12px;">${branchOptions}</select>
          <input id="productSearchInput" type="text" placeholder="Tìm sản phẩm..." style="flex:1;max-width:420px;height:40px;border:1px solid #E2E8F0;border-radius:8px;padding:0 12px;" />
          <div style="display:flex;gap:12px;align-items:center;font-size:14px;">
            <a href="#cart" style="color:#0F172A;text-decoration:none;font-weight:600;">Giỏ hàng</a>
            <a href="#orders" style="color:#0F172A;text-decoration:none;font-weight:600;">Đơn mua &amp; Điểm</a>
            <span style="color:${customer ? '#2563EB' : '#64748B'};font-weight:600;">
              ${customer ? customer.fullName : 'Khách vãng lai'}
            </span>
          </div>
        </header>
        <main style="max-width:1280px;margin:0 auto;padding:24px;">
          <h1 style="font-size:22px;font-weight:700;margin:0 0 16px;color:#0F172A;">Sản phẩm tại chi nhánh</h1>
          ${error ? `<div style="background:#FEE2E2;color:#DC2626;padding:10px 14px;border-radius:8px;margin-bottom:16px;font-size:14px;">${error}</div>` : ''}
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:16px;">
            ${productCards}
          </div>
        </main>
      </section>`;
  }
}

module.exports = SalesUI;
