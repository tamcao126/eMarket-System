'use strict';

const crypto = require('crypto');

function getDefaultDb() {
  return require('../../common/config/DBConnection');
}

class OrderDetailDAO {
  constructor(db = null) {
    this.db = db;
  }

  _conn(conn) {
    return conn || this.db || getDefaultDb();
  }

  async saveOrderDetails(orderId, items, conn = null) {
    const db = this._conn(conn);
    for (const item of items) {
      const orderDetailId = `OD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      await db.execute(
        `INSERT INTO OrderDetail (orderDetailId, orderId, productId, quantity, unitPrice)
         VALUES (?, ?, ?, ?, ?)`,
        [orderDetailId, orderId, item.productId, item.quantity, item.appliedUnitPrice]
      );
    }
  }

  async getDetailsByOrderId(orderId, conn = null) {
    const db = this._conn(conn);
    const [rows] = await db.execute(
      `SELECT od.orderDetailId, od.orderId, od.productId, p.productName, p.unit,
              od.quantity, od.unitPrice, (od.quantity * od.unitPrice) AS subTotal
       FROM OrderDetail od
       JOIN Product p ON od.productId = p.productId
       WHERE od.orderId = ?`,
      [orderId]
    );
    return rows;
  }
}

module.exports = OrderDetailDAO;
