'use strict';

const SupermarketDAO = require('../dao/SupermarketDAO');
const ShoppingSessionDAO = require('../dao/ShoppingSessionDAO');
const CustomPriceDAO = require('../dao/CustomPriceDAO');
const InventoryDAO = require('../dao/InventoryDAO');

const ACTIVE_STATUS = 'Active';
const DISCONTINUED_STATUS = 'Discontinued';

class SalesController {
  constructor(deps = {}) {
    this.supermarketDAO = deps.supermarketDAO || new SupermarketDAO();
    this.shoppingSessionDAO = deps.shoppingSessionDAO || new ShoppingSessionDAO();
    this.customPriceDAO = deps.customPriceDAO || new CustomPriceDAO();
    this.inventoryDAO = deps.inventoryDAO || new InventoryDAO();
    // Tái sử dụng DAO từ module2_customers và module3_catalog (không tạo trùng DAO)
    this.customerDAO = deps.customerDAO || null;
    this.productDAO = deps.productDAO || null;
  }

  _getCustomerDAO() {
    if (!this.customerDAO) {
      const CustomerDAO = require('../../module2_customers/dao/CustomerDAO');
      this.customerDAO = new CustomerDAO();
    }
    return this.customerDAO;
  }

  _getProductDAO() {
    if (!this.productDAO) {
      const ProductDAO = require('../../module3_catalog/dao/ProductDAO');
      this.productDAO = new ProductDAO();
    }
    return this.productDAO;
  }

  async getSupermarketList() {
    return this.supermarketDAO.getSupermarketList();
  }

  /**
   * C01: Mỗi phiên làm việc bắt buộc gắn với một Supermarket đang Active.
   */
  async assignSupermarketSession({ supermarketId, customerId = null, sessionId = null }) {
    if (!supermarketId) {
      return { ok: false, status: 400, error: 'Vui lòng chọn chi nhánh siêu thị.' };
    }

    const supermarket = await this.supermarketDAO.getSupermarketById(supermarketId);
    if (!supermarket || supermarket.status !== ACTIVE_STATUS) {
      return {
        ok: false,
        status: 400,
        error: 'Siêu thị không tồn tại hoặc đang ngừng hoạt động.',
      };
    }

    const session = await this.shoppingSessionDAO.assignSupermarket(
      supermarketId,
      customerId,
      sessionId
    );
    return { ok: true, status: 200, data: session };
  }

  /**
   * C02: Khách vãng lai xem giá niêm yết (listedPrice).
   * Khách đã đăng nhập có CustomPrice còn hiệu lực tại siêu thị đang chọn -> lấy appliedPrice.
   * Bỏ qua sản phẩm Discontinued (đồng bộ từ Module 3).
   */
  async searchProducts({ keyword = '', supermarketId, customerId = null, currentDate = null }) {
    if (!supermarketId) {
      return { ok: false, status: 400, error: 'Vui lòng chọn chi nhánh siêu thị trước khi tra cứu.' };
    }

    let customerTypeId = null;
    if (customerId) {
      const customer = await this._getCustomerDAO().getCustomerInfo(customerId);
      if (customer) {
        customerTypeId = customer.customerTypeId || customer.customerType || null;
      }
    }

    const rawProducts = await this._getProductDAO().searchProducts(keyword);
    const results = [];

    for (const product of rawProducts) {
      if (product.status === DISCONTINUED_STATUS) {
        continue;
      }

      const listedPrice = Number(product.listedPrice);
      let appliedPrice = listedPrice;
      let isVipPrice = false;

      if (customerTypeId) {
        const customPrice = await this.customPriceDAO.getValidCustomPrice(
          product.productId,
          supermarketId,
          customerTypeId,
          currentDate
        );
        if (customPrice && Number(customPrice.appliedPrice) < listedPrice) {
          appliedPrice = Number(customPrice.appliedPrice);
          isVipPrice = true;
        }
      }

      const availableQuantity = await this.inventoryDAO.checkAvailableStock(
        supermarketId,
        product.productId
      );

      results.push({
        ...product,
        listedPrice,
        appliedPrice,
        isVipPrice,
        availableQuantity,
      });
    }

    return { ok: true, status: 200, data: results };
  }

  async determineSellingPrice({ productId, supermarketId, customerId = null, currentDate = null }) {
    const product = await this._getProductDAO().getProductInfo(productId);
    if (!product || product.status === DISCONTINUED_STATUS) {
      return {
        ok: false,
        status: 404,
        error: 'Sản phẩm không tồn tại hoặc đã ngừng kinh doanh.',
      };
    }

    const listedPrice = Number(product.listedPrice);
    if (!customerId) {
      return {
        ok: true,
        status: 200,
        data: { productId, listedPrice, appliedPrice: listedPrice, isVipPrice: false },
      };
    }

    const customer = await this._getCustomerDAO().getCustomerInfo(customerId);
    const customerTypeId = customer ? customer.customerTypeId || customer.customerType : null;
    if (!customerTypeId) {
      return {
        ok: true,
        status: 200,
        data: { productId, listedPrice, appliedPrice: listedPrice, isVipPrice: false },
      };
    }

    const customPrice = await this.customPriceDAO.getValidCustomPrice(
      productId,
      supermarketId,
      customerTypeId,
      currentDate
    );
    const appliedPrice = customPrice ? Number(customPrice.appliedPrice) : listedPrice;

    return {
      ok: true,
      status: 200,
      data: {
        productId,
        listedPrice,
        appliedPrice,
        isVipPrice: appliedPrice < listedPrice,
      },
    };
  }
}

module.exports = SalesController;
