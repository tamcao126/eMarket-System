'use strict';

function getDefaultDb() {
  return require('../../common/config/DBConnection');
}

class SupermarketStaffDAO {
  constructor(db = null) {
    this.db = db;
  }

  _conn(conn) {
    return conn || this.db || getDefaultDb();
  }

  async getStaffInfo(staffId, conn = null) {
    const db = this._conn(conn);
    const [rows] = await db.execute(
      `SELECT staffId, fullName, role, supermarketId
       FROM SupermarketStaff
       WHERE staffId = ?
       LIMIT 1`,
      [staffId]
    );
    return rows[0] || null;
  }

  async getStaffBySupermarket(supermarketId = null, conn = null) {
    const db = this._conn(conn);
    if (supermarketId) {
      const [rows] = await db.execute(
        `SELECT staffId, fullName, role, supermarketId
         FROM SupermarketStaff
         WHERE supermarketId = ?
         ORDER BY staffId ASC`,
        [supermarketId]
      );
      return rows;
    }
    const [rows] = await db.execute(
      `SELECT staffId, fullName, role, supermarketId
       FROM SupermarketStaff
       ORDER BY staffId ASC`
    );
    return rows;
  }
}

module.exports = SupermarketStaffDAO;
