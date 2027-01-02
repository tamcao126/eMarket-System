'use strict';

const SupermarketDAO = require('../dao/SupermarketDAO');
const InventoryDAO = require('../dao/InventoryDAO');
const CartDAO = require('../dao/CartDAO');
const CartItemDAO = require('../dao/CartItemDAO');
const SalesController = require('./SalesController');

const ACTIVE_STATUS = 'Active';
const DISCONTINUED_STATUS = 'Discontinued';

class CartController {
  constructor(deps = {}) {
    this.supermarketDAO = deps.supermarketDAO || new SupermarketDAO();
    this.inventoryDAO = deps.inventoryDAO || new InventoryDAO();
    this.cartDAO = deps.cartDAO || new CartDAO();
    this.cartItemDAO = deps.cartItemDAO || new CartItemDAO();
    this.salesController = deps.salesController || new SalesController(deps);
    this.productDAO = deps.productDAO || null;
  }

  _getProductDAO() {
    if (!this.productDAO) {
      const ProductDAO = require('../../module3_catalog/dao/ProductDAO');
      this.productDAO = new ProductDAO();
    }
    return this.productDAO;
  }

  async _buildCartResponse(cartId) {
    const estimatedTotal = await this.cartDAO.calculateEstimatedTotal(cartId);
    const rawItems = await this.cartItemDAO.getItemsWithProduct(cartId);
    const items = rawItems.map((item) => ({
      ...item,
      quantity: Number(item.quantity),
      appliedUnitPrice: Number(item.appliedUnitPrice),
      subTotal: Number(item.subTotal),
    }));
    return { cartId, estimatedTotal, items };
  }

  /**
   * Thêm sản phẩm vào giỏ hàng:
   * - Yêu cầu đăng nhập khi bấm mua (khách vãng lai chỉ xem giá trước).
   * - Chặn sản phẩm ngừng kinh doanh (Discontinued).
   * - C04: Tối đa 1 Cart Active theo khách/chi nhánh.
   * - C05: quantity >= 1 và không vượt tồn kho.
   */
  async addToCart({ supermarketId, productId, quantity = 1, customerId = null, sessionId = null }) {
    if (!customerId) {
      return {
        ok: false,
        status: 401,
        requireLogin: true,
        error: 'Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng.',
      };
    }

    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      return { ok: false, status: 400, error: 'Số lượng phải là số nguyên lớn hơn hoặc bằng 1.' };
    }

    if (!supermarketId) {
      return { ok: false, status: 400, error: 'Vui lòng chọn chi nhánh siêu thị.' };
    }

    const supermarket = await this.supermarketDAO.getSupermarketById(supermarketId);
    if (!supermarket || supermarket.status !== ACTIVE_STATUS) {
      return { ok: false, status: 400, error: 'Siêu thị không tồn tại hoặc đang ngừng hoạt động.' };
    }

    const product = await this._getProductDAO().getProductInfo(productId);
    if (!product || product.status === DISCONTINUED_STATUS) {
      return {
        ok: false,
        status: 404,
        error: 'Sản phẩm không tồn tại hoặc đã ngừng kinh doanh.',
      };
    }

    const availableQty = await this.inventoryDAO.checkAvailableStock(supermarketId, productId);
    if (availableQty < qty) {
      return {
        ok: false,
        status: 400,
        error: `Không đủ tồn kho (hiện còn ${availableQty}).`,
      };
    }

    const cart = await this.cartDAO.getOrCreateCart({ supermarketId, customerId, sessionId });
    const priceResult = await this.salesController.determineSellingPrice({
      productId,
      supermarketId,
      customerId,
    });
    if (!priceResult.ok) {
      return priceResult;
    }

    const unitPrice = priceResult.data.appliedPrice;
    const existing = await this.cartItemDAO.getItem(cart.cartId, productId);

    if (existing) {
      const newQty = Number(existing.quantity) + qty;
      if (availableQty < newQty) {
        return {
          ok: false,
          status: 400,
          error: `Tổng số lượng trong giỏ (${newQty}) vượt tồn kho (còn ${availableQty}).`,
        };
      }
      await this.cartItemDAO.updateItem(cart.cartId, productId, newQty, unitPrice);
    } else {
      await this.cartItemDAO.addItem(cart.cartId, productId, qty, unitPrice);
    }

    const data = await this._buildCartResponse(cart.cartId);
    return { ok: true, status: 200, data };
  }

  /**
   * C05:
   * - newQuantity <= 0 -> xóa sản phẩm khỏi Cart.
   * - newQuantity > 0 -> kiểm tra tồn kho trước khi cập nhật.
   */
  async updateCartItem({ cartId, supermarketId = null, productId, newQuantity }) {
    const cart = await this.cartDAO.getCartById(cartId);
    if (!cart || cart.status !== ACTIVE_STATUS) {
      return { ok: false, status: 404, error: 'Giỏ hàng không tồn tại hoặc đã được đặt.' };
    }

    const qty = Number(newQuantity);
    if (qty <= 0) {
      await this.cartItemDAO.removeItem(cartId, productId);
    } else {
      if (!Number.isInteger(qty)) {
        return { ok: false, status: 400, error: 'Số lượng phải là số nguyên.' };
      }
      const targetSupermarketId = supermarketId || cart.supermarketId;
      const availableQty = await this.inventoryDAO.checkAvailableStock(targetSupermarketId, productId);
      if (availableQty < qty) {
        return {
          ok: false,
          status: 400,
          error: `Không đủ tồn kho (hiện còn ${availableQty}).`,
        };
      }
      await this.cartItemDAO.updateItem(cartId, productId, qty);
    }

    const data = await this._buildCartResponse(cartId);
    return { ok: true, status: 200, data };
  }

  async getCart(cartId) {
    const cart = await this.cartDAO.getCartById(cartId);
    if (!cart) {
      return { ok: false, status: 404, error: 'Không tìm thấy giỏ hàng.' };
    }
    const data = await this._buildCartResponse(cartId);
    return { ok: true, status: 200, data: { ...data, status: cart.status } };
  }
}

module.exports = CartController;
