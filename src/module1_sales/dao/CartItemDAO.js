'use strict';

function getDefaultDb() {
  return require('../../common/config/DBConnection');
}

class CartItemDAO {
  constructor(db = null) {
    this.db = db;
  }

  _conn(conn) {
    return conn || this.db || getDefaultDb();
  }

  async getItemsByCartId(cartId, conn = null) {
    const db = this._conn(conn);
    const [rows] = await db.execute(
      `SELECT cartId, productId, quantity, appliedUnitPrice,
              (quantity * appliedUnitPrice) AS subTotal
       FROM CartItem
       WHERE cartId = ?`,
      [cartId]
    );
    return rows;
  }

  async getItemsWithProduct(cartId, conn = null) {
    const db = this._conn(conn);
    const [rows] = await db.execute(
      `SELECT ci.cartId, ci.productId, p.productName, p.unit, p.status AS productStatus,
              ci.quantity, ci.appliedUnitPrice, (ci.quantity * ci.appliedUnitPrice) AS subTotal
       FROM CartItem ci
       JOIN Product p ON ci.productId = p.productId
       WHERE ci.cartId = ?`,
      [cartId]
    );
    return rows;
  }

  async getItem(cartId, productId, conn = null) {
    const db = this._conn(conn);
    const [rows] = await db.execute(
      `SELECT cartId, productId, quantity, appliedUnitPrice
       FROM CartItem
       WHERE cartId = ? AND productId = ?
       LIMIT 1`,
      [cartId, productId]
    );
    return rows[0] || null;
  }

  async addItem(cartId, productId, quantity, appliedUnitPrice, conn = null) {
    const db = this._conn(conn);
    await db.execute(
      `INSERT INTO CartItem (cartId, productId, quantity, appliedUnitPrice)
       VALUES (?, ?, ?, ?)`,
      [cartId, productId, quantity, appliedUnitPrice]
    );
  }

  async updateItem(cartId, productId, quantity, appliedUnitPrice = null, conn = null) {
    const db = this._conn(conn);
    if (appliedUnitPrice !== null && appliedUnitPrice !== undefined) {
      await db.execute(
        `UPDATE CartItem
         SET quantity = ?, appliedUnitPrice = ?
         WHERE cartId = ? AND productId = ?`,
        [quantity, appliedUnitPrice, cartId, productId]
      );
    } else {
      await db.execute(
        `UPDATE CartItem
         SET quantity = ?
         WHERE cartId = ? AND productId = ?`,
        [quantity, cartId, productId]
      );
    }
  }

  async removeItem(cartId, productId, conn = null) {
    const db = this._conn(conn);
    const [result] = await db.execute(
      `DELETE FROM CartItem WHERE cartId = ? AND productId = ?`,
      [cartId, productId]
    );
    return result.affectedRows > 0;
  }
}

module.exports = CartItemDAO;
