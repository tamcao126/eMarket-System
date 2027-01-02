'use strict';

function getDefaultDb() {
  return require('../../common/config/DBConnection');
}

class CustomPriceDAO {
  constructor(db = null) {
    this.db = db;
  }

  _conn(conn) {
    return conn || this.db || getDefaultDb();
  }

  /**
   * C02: Tìm giá ưu đãi CustomPrice đang còn hiệu lực theo sản phẩm, siêu thị và loại khách hàng.
   */
  async getValidCustomPrice(productId, supermarketId, customerTypeId, currentDate = null, conn = null) {
    const db = this._conn(conn);
    const dateStr = currentDate || new Date().toISOString().slice(0, 10);
    const [rows] = await db.execute(
      `SELECT priceId, customerTypeId, appliedPrice, validFrom, validTo, productId, supermarketId
       FROM CustomPrice
       WHERE productId = ?
         AND supermarketId = ?
         AND customerTypeId = ?
         AND validFrom <= ?
         AND validTo >= ?
       LIMIT 1`,
      [productId, supermarketId, customerTypeId, dateStr, dateStr]
    );
    return rows[0] || null;
  }
}

module.exports = CustomPriceDAO;
