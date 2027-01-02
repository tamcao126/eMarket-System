'use strict';

function getDefaultDb() {
  return require('../../common/config/DBConnection');
}

class OrderDAO {
  constructor(db = null) {
    this.db = db;
  }

  _conn(conn) {
    return conn || this.db || getDefaultDb();
  }

  async createOrder(
    {
      orderId,
      receiverName,
      receiverPhone,
      shippingAddress,
      totalAmount,
      customerId,
      supermarketId,
    },
    conn = null
  ) {
    const db = this._conn(conn);
    await db.execute(
      `INSERT INTO Orders
         (orderId, receiverName, receiverPhone, shippingAddress,
          totalAmount, orderStatus, paymentStatus, customerId, supermarketId, handledBy)
       VALUES (?, ?, ?, ?, ?, 'Pending', 'Unpaid', ?, ?, NULL)`,
      [
        orderId,
        receiverName,
        receiverPhone,
        shippingAddress,
        totalAmount,
        customerId,
        supermarketId,
      ]
    );
    return this.getOrderInfo(orderId, db);
  }

  async getOrderInfo(orderId, conn = null) {
    const db = this._conn(conn);
    const [rows] = await db.execute(
      `SELECT orderId, receiverName, receiverPhone, shippingAddress, orderDate,
              totalAmount, orderStatus, paymentStatus, customerId, supermarketId, handledBy
       FROM Orders
       WHERE orderId = ?
       LIMIT 1`,
      [orderId]
    );
    return rows[0] || null;
  }

  async updatePaymentStatus(orderId, paymentStatus, conn = null) {
    const db = this._conn(conn);
    const [result] = await db.execute(
      `UPDATE Orders SET paymentStatus = ? WHERE orderId = ?`,
      [paymentStatus, orderId]
    );
    return result.affectedRows > 0;
  }

  async getOrdersBySupermarket(supermarketId, conn = null) {
    const db = this._conn(conn);
    const [rows] = await db.execute(
      `SELECT orderId, receiverName, receiverPhone, shippingAddress, orderDate,
              totalAmount, orderStatus, paymentStatus, customerId, supermarketId, handledBy
       FROM Orders
       WHERE supermarketId = ?
       ORDER BY orderDate DESC`,
      [supermarketId]
    );
    return rows;
  }

  async getOrdersByCustomer(customerId, conn = null) {
    const db = this._conn(conn);
    const [rows] = await db.execute(
      `SELECT orderId, receiverName, receiverPhone, shippingAddress, orderDate,
              totalAmount, orderStatus, paymentStatus, customerId, supermarketId, handledBy
       FROM Orders
       WHERE customerId = ?
       ORDER BY orderDate DESC`,
      [customerId]
    );
    return rows;
  }

  /**
   * C09: Ghi nhận nhân viên xử lý (handledBy) khi chuyển trạng thái đơn hàng.
   */
  async updateOrderStatus(orderId, staffId, newStatus, conn = null) {
    const db = this._conn(conn);
    const [result] = await db.execute(
      `UPDATE Orders
       SET orderStatus = ?, handledBy = ?
       WHERE orderId = ?`,
      [newStatus, staffId, orderId]
    );
    return result.affectedRows > 0;
  }
}

module.exports = OrderDAO;
