'use strict';

const crypto = require('crypto');

function getDefaultDb() {
  return require('../../common/config/DBConnection');
}

class CartDAO {
  constructor(db = null) {
    this.db = db;
  }

  _conn(conn) {
    return conn || this.db || getDefaultDb();
  }

  async getCartById(cartId, conn = null) {
    const db = this._conn(conn);
    const [rows] = await db.execute(
      `SELECT cartId, createdAt, status, estimatedTotal, sessionId, customerId, supermarketId
       FROM Cart
       WHERE cartId = ?
       LIMIT 1`,
      [cartId]
    );
    return rows[0] || null;
  }

  /**
   * C04: Mỗi phiên/khách hàng tại một siêu thị chỉ có tối đa một Cart Active.
   */
  async getOrCreateCart({ supermarketId, customerId = null, sessionId = null }, conn = null) {
    const db = this._conn(conn);
    let rows;

    if (customerId) {
      [rows] = await db.execute(
        `SELECT cartId, createdAt, status, estimatedTotal, sessionId, customerId, supermarketId
         FROM Cart
         WHERE customerId = ? AND supermarketId = ? AND status = 'Active'
         LIMIT 1`,
        [customerId, supermarketId]
      );
    } else {
      [rows] = await db.execute(
        `SELECT cartId, createdAt, status, estimatedTotal, sessionId, customerId, supermarketId
         FROM Cart
         WHERE sessionId = ? AND supermarketId = ? AND status = 'Active'
         LIMIT 1`,
        [sessionId, supermarketId]
      );
    }

    if (rows[0]) {
      return rows[0];
    }

    const cartId = `CART-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    await db.execute(
      `INSERT INTO Cart (cartId, status, estimatedTotal, sessionId, customerId, supermarketId)
       VALUES (?, 'Active', 0, ?, ?, ?)`,
      [cartId, sessionId, customerId, supermarketId]
    );
    return this.getCartById(cartId, db);
  }

  async calculateEstimatedTotal(cartId, conn = null) {
    const db = this._conn(conn);
    const [rows] = await db.execute(
      `SELECT COALESCE(SUM(quantity * appliedUnitPrice), 0) AS total
       FROM CartItem
       WHERE cartId = ?`,
      [cartId]
    );
    const total = Number(rows[0]?.total || 0);
    await db.execute(
      `UPDATE Cart SET estimatedTotal = ? WHERE cartId = ?`,
      [total, cartId]
    );
    return total;
  }

  async updateStatus(cartId, status, conn = null) {
    const db = this._conn(conn);
    const [result] = await db.execute(
      `UPDATE Cart SET status = ? WHERE cartId = ?`,
      [status, cartId]
    );
    return result.affectedRows > 0;
  }
}

module.exports = CartDAO;
