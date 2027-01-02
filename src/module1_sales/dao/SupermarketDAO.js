'use strict';

function getDefaultDb() {
  return require('../../common/config/DBConnection');
}

class SupermarketDAO {
  constructor(db = null) {
    this.db = db;
  }

  _conn(conn) {
    return conn || this.db || getDefaultDb();
  }

  async getSupermarketList(conn = null) {
    const db = this._conn(conn);
    const [rows] = await db.execute(
      `SELECT supermarketId, supermarketName, address, phoneNumber, status
       FROM Supermarket
       WHERE status = 'Active'
       ORDER BY supermarketId ASC`
    );
    return rows;
  }

  async getSupermarketById(supermarketId, conn = null) {
    const db = this._conn(conn);
    const [rows] = await db.execute(
      `SELECT supermarketId, supermarketName, address, phoneNumber, status
       FROM Supermarket
       WHERE supermarketId = ?
       LIMIT 1`,
      [supermarketId]
    );
    return rows[0] || null;
  }
}

module.exports = SupermarketDAO;
