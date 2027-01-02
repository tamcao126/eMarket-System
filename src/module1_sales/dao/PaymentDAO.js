'use strict';

function getDefaultDb() {
  return require('../../common/config/DBConnection');
}

class PaymentDAO {
  constructor(db = null) {
    this.db = db;
  }

  _conn(conn) {
    return conn || this.db || getDefaultDb();
  }

  async recordPayment(
    { transactionId, paymentMethod, amount, transactionStatus, orderId },
    conn = null
  ) {
    const db = this._conn(conn);
    await db.execute(
      `INSERT INTO Payment (transactionId, paymentMethod, amount, transactionStatus, orderId)
       VALUES (?, ?, ?, ?, ?)`,
      [transactionId, paymentMethod, amount, transactionStatus, orderId]
    );
    return { transactionId, paymentMethod, amount, transactionStatus, orderId };
  }

  async updatePaymentStatus(transactionId, transactionStatus, conn = null) {
    const db = this._conn(conn);
    const [result] = await db.execute(
      `UPDATE Payment SET transactionStatus = ? WHERE transactionId = ?`,
      [transactionStatus, transactionId]
    );
    return result.affectedRows > 0;
  }

  async getPaymentsByOrderId(orderId, conn = null) {
    const db = this._conn(conn);
    const [rows] = await db.execute(
      `SELECT transactionId, paymentMethod, amount, transactionStatus, transactionDate, orderId
       FROM Payment
       WHERE orderId = ?
       ORDER BY transactionDate DESC`,
      [orderId]
    );
    return rows;
  }
}

module.exports = PaymentDAO;
