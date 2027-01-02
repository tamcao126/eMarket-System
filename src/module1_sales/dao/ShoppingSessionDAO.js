'use strict';

const crypto = require('crypto');

function getDefaultDb() {
  return require('../../common/config/DBConnection');
}

class ShoppingSessionDAO {
  constructor(db = null) {
    this.db = db;
  }

  _conn(conn) {
    return conn || this.db || getDefaultDb();
  }

  async getById(sessionId, conn = null) {
    const db = this._conn(conn);
    const [rows] = await db.execute(
      `SELECT sessionId, createdAt, lastActivityTime, supermarketId, customerId
       FROM ShoppingSession
       WHERE sessionId = ?
       LIMIT 1`,
      [sessionId]
    );
    return rows[0] || null;
  }

  async assignSupermarket(supermarketId, customerId = null, sessionId = null, conn = null) {
    const db = this._conn(conn);
    const existing = sessionId ? await this.getById(sessionId, db) : null;

    if (!existing) {
      const newSessionId = `SES-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      await db.execute(
        `INSERT INTO ShoppingSession (sessionId, supermarketId, customerId)
         VALUES (?, ?, ?)`,
        [newSessionId, supermarketId, customerId]
      );
      return { sessionId: newSessionId, supermarketId, customerId };
    }

    await db.execute(
      `UPDATE ShoppingSession
       SET supermarketId = ?, customerId = ?, lastActivityTime = NOW()
       WHERE sessionId = ?`,
      [supermarketId, customerId, sessionId]
    );
    return { sessionId, supermarketId, customerId };
  }

  async attachCustomer(sessionId, customerId, conn = null) {
    const db = this._conn(conn);
    await db.execute(
      `UPDATE ShoppingSession
       SET customerId = ?, lastActivityTime = NOW()
       WHERE sessionId = ?`,
      [customerId, sessionId]
    );
    return this.getById(sessionId, db);
  }
}

module.exports = ShoppingSessionDAO;
