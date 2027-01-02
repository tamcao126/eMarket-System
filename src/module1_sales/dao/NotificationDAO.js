'use strict';

const crypto = require('crypto');

function getDefaultDb() {
  return require('../../common/config/DBConnection');
}

class NotificationDAO {
  constructor(db = null) {
    this.db = db;
  }

  _conn(conn) {
    return conn || this.db || getDefaultDb();
  }

  /**
   * C10: Tạo thông báo tự động khi đơn chuyển Completed / IssueReported / Cancelled.
   */
  async createNotification({ customerId, orderId, type, title, contents }, conn = null) {
    const db = this._conn(conn);
    const notificationId = `NOTIF-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    await db.execute(
      `INSERT INTO Notification
         (notificationId, title, contents, type, isRead, customerId, orderId)
       VALUES (?, ?, ?, ?, FALSE, ?, ?)`,
      [notificationId, title, contents, type, customerId, orderId]
    );
    return { notificationId, title, contents, type, isRead: false, customerId, orderId };
  }

  async getNotificationsByCustomer(customerId, conn = null) {
    const db = this._conn(conn);
    const [rows] = await db.execute(
      `SELECT notificationId, title, contents, type, isRead, sentDate, customerId, orderId
       FROM Notification
       WHERE customerId = ?
       ORDER BY sentDate DESC`,
      [customerId]
    );
    return rows;
  }

  async markAsRead(notificationId, conn = null) {
    const db = this._conn(conn);
    const [result] = await db.execute(
      `UPDATE Notification SET isRead = TRUE WHERE notificationId = ?`,
      [notificationId]
    );
    return result.affectedRows > 0;
  }
}

module.exports = NotificationDAO;
