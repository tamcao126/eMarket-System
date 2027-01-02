'use strict';

function getDefaultDb() {
  return require('../../common/config/DBConnection');
}

class InventoryDAO {
  constructor(db = null) {
    this.db = db;
  }

  _conn(conn) {
    return conn || this.db || getDefaultDb();
  }

  /**
   * C03: Truy vấn tồn kho duy nhất theo (supermarketId, productId).
   */
  async checkAvailableStock(supermarketId, productId, options = {}, conn = null) {
    const db = this._conn(conn);
    const lockClause = options.forUpdate ? ' FOR UPDATE' : '';
    const [rows] = await db.execute(
      `SELECT availableQuantity
       FROM Inventory
       WHERE supermarketId = ? AND productId = ?${lockClause}`,
      [supermarketId, productId]
    );
    return rows[0] ? Number(rows[0].availableQuantity) : 0;
  }

  /**
   * C06: Trừ tồn kho khi chốt đơn hàng.
   */
  async deductStock(supermarketId, productId, quantity, conn = null) {
    const db = this._conn(conn);
    const [result] = await db.execute(
      `UPDATE Inventory
       SET availableQuantity = availableQuantity - ?
       WHERE supermarketId = ? AND productId = ? AND availableQuantity >= ?`,
      [quantity, supermarketId, productId, quantity]
    );
    return result.affectedRows > 0;
  }

  /**
   * Hoàn kho khi nhân viên hủy đơn hàng (Cancelled).
   */
  async restoreStock(supermarketId, productId, quantity, conn = null) {
    const db = this._conn(conn);
    const [result] = await db.execute(
      `UPDATE Inventory
       SET availableQuantity = availableQuantity + ?
       WHERE supermarketId = ? AND productId = ?`,
      [quantity, supermarketId, productId]
    );
    return result.affectedRows > 0;
  }
}

module.exports = InventoryDAO;
