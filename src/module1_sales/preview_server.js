'use strict';

const http = require('node:http');
const { URL } = require('node:url');
const SalesController = require('./control/SalesController');
const CartController = require('./control/CartController');
const OrderController = require('./control/OrderController');

const PORT = Number(process.env.PORT || 3000);

// --- In-memory mock DB (giống hệt tài khoản & dữ liệu mẫu trong tài liệu nhóm) ---
function createDemoEnv() {
  const state = {
    supermarkets: new Map([
      ['ST01', { supermarketId: 'ST01', supermarketName: 'eMarket Hà Đông', address: 'Hà Đông, Hà Nội', status: 'Active' }],
      ['ST02', { supermarketId: 'ST02', supermarketName: 'eMarket Cầu Giấy', address: 'Cầu Giấy, Hà Nội', status: 'Active' }],
      ['ST03', { supermarketId: 'ST03', supermarketName: 'eMarket Đống Đa (Tạm nghỉ)', address: 'Đống Đa, Hà Nội', status: 'Inactive' }],
    ]),
    customers: new Map([
      ['KH001', { customerId: 'KH001', fullName: 'Nguyễn Minh Anh', phoneNumber: '0901234567', customerTypeId: 'VIP' }],
      ['KH002', { customerId: 'KH002', fullName: 'Trần Văn Nam', phoneNumber: '0902345678', customerTypeId: 'REGULAR' }],
    ]),
    staff: new Map([
      ['NV001', { staffId: 'NV001', fullName: 'Nguyễn Văn An', supermarketId: 'ST01' }],
      ['NV002', { staffId: 'NV002', fullName: 'Trần Thị Bình', supermarketId: 'ST02' }],
    ]),
    products: new Map([
      ['SP01', { productId: 'SP01', productName: 'Sữa tươi Vinamilk 1L', unit: 'Hộp', listedPrice: 40000, status: 'Available' }],
      ['SP02', { productId: 'SP02', productName: 'Gạo ST25 Đặc sản 5kg', unit: 'Túi', listedPrice: 150000, status: 'Available' }],
      ['SP03', { productId: 'SP03', productName: 'Nước suối Aquafina (Thùng 24)', unit: 'Thùng', listedPrice: 95000, status: 'Available' }],
      ['SP04', { productId: 'SP04', productName: 'Dầu ăn Simply 2L', unit: 'Chai', listedPrice: 112000, status: 'Available' }],
      ['SP05', { productId: 'SP05', productName: 'Bánh quy (Ngừng kinh doanh)', unit: 'Hộp', listedPrice: 55000, status: 'Discontinued' }],
    ]),
    inventory: new Map([
      ['ST01:SP01', 12],
      ['ST01:SP02', 5],
      ['ST01:SP03', 3],
      ['ST01:SP04', 0],
      ['ST02:SP01', 8],
      ['ST02:SP02', 10],
      ['ST02:SP03', 6],
      ['ST02:SP04', 7],
    ]),
    customPrices: [
      { priceId: 'CP01', productId: 'SP01', supermarketId: 'ST01', customerTypeId: 'VIP', appliedPrice: 32000, validFrom: '2025-01-01', validTo: '2029-12-31' },
      { priceId: 'CP02', productId: 'SP02', supermarketId: 'ST01', customerTypeId: 'VIP', appliedPrice: 135000, validFrom: '2025-01-01', validTo: '2029-12-31' },
      { priceId: 'CP03', productId: 'SP04', supermarketId: 'ST02', customerTypeId: 'VIP', appliedPrice: 99000, validFrom: '2025-01-01', validTo: '2029-12-31' },
    ],
    sessions: new Map(),
    carts: new Map(),
    cartItems: new Map(),
    orders: new Map(),
    orderDetails: new Map(),
    payments: [],
    notifications: [],
  };

  let seq = 1;
  const supermarketDAO = {
    async getSupermarketList() { return [...state.supermarkets.values()].filter((s) => s.status === 'Active'); },
    async getSupermarketById(id) { return state.supermarkets.get(id) || null; },
  };
  const shoppingSessionDAO = {
    async assignSupermarket(supermarketId, customerId, sessionId) {
      const id = sessionId || `SES-${String(seq++).padStart(4, '0')}`;
      const record = { sessionId: id, supermarketId, customerId };
      state.sessions.set(id, record);
      return record;
    },
  };
  const customPriceDAO = {
    async getValidCustomPrice(productId, supermarketId, customerTypeId, dateStr) {
      const today = dateStr || new Date().toISOString().slice(0, 10);
      return state.customPrices.find(
        (cp) =>
          cp.productId === productId &&
          cp.supermarketId === supermarketId &&
          cp.customerTypeId === customerTypeId &&
          cp.validFrom <= today &&
          cp.validTo >= today
      ) || null;
    },
  };
  const inventoryDAO = {
    async checkAvailableStock(supermarketId, productId) {
      return state.inventory.get(`${supermarketId}:${productId}`) || 0;
    },
    async deductStock(supermarketId, productId, qty) {
      const key = `${supermarketId}:${productId}`;
      const cur = state.inventory.get(key) || 0;
      if (cur < qty) return false;
      state.inventory.set(key, cur - qty);
      return true;
    },
    async restoreStock(supermarketId, productId, qty) {
      const key = `${supermarketId}:${productId}`;
      state.inventory.set(key, (state.inventory.get(key) || 0) + qty);
      return true;
    },
  };
  const customerDAO = {
    async getCustomerInfo(id) { return state.customers.get(id) || null; },
  };
  const productDAO = {
    async searchProducts(keyword = '') {
      return [...state.products.values()].filter((p) =>
        p.productName.toLowerCase().includes(keyword.toLowerCase())
      );
    },
    async getProductInfo(id) { return state.products.get(id) || null; },
  };
  const cartDAO = {
    async getCartById(cartId) { return state.carts.get(cartId) || null; },
    async getOrCreateCart({ supermarketId, customerId, sessionId }) {
      const found = [...state.carts.values()].find(
        (c) => c.supermarketId === supermarketId && c.customerId === customerId && c.status === 'Active'
      );
      if (found) return found;
      const cartId = `CART-${String(seq++).padStart(4, '0')}`;
      const cart = { cartId, supermarketId, customerId, sessionId, status: 'Active', estimatedTotal: 0 };
      state.carts.set(cartId, cart);
      state.cartItems.set(cartId, []);
      return cart;
    },
    async calculateEstimatedTotal(cartId) {
      const items = state.cartItems.get(cartId) || [];
      const total = items.reduce((sum, it) => sum + it.quantity * it.appliedUnitPrice, 0);
      const cart = state.carts.get(cartId);
      if (cart) cart.estimatedTotal = total;
      return total;
    },
    async updateStatus(cartId, status) {
      const cart = state.carts.get(cartId);
      if (!cart) return false;
      cart.status = status;
      return true;
    },
  };
  const cartItemDAO = {
    async getItemsByCartId(cartId) { return (state.cartItems.get(cartId) || []).map((i) => ({ ...i })); },
    async getItemsWithProduct(cartId) {
      return (state.cartItems.get(cartId) || []).map((i) => ({
        ...i,
        productName: state.products.get(i.productId)?.productName || i.productId,
        subTotal: i.quantity * i.appliedUnitPrice,
      }));
    },
    async getItem(cartId, productId) {
      return (state.cartItems.get(cartId) || []).find((i) => i.productId === productId) || null;
    },
    async addItem(cartId, productId, quantity, appliedUnitPrice) {
      state.cartItems.get(cartId).push({ cartId, productId, quantity, appliedUnitPrice });
    },
    async updateItem(cartId, productId, quantity, appliedUnitPrice = null) {
      const item = (state.cartItems.get(cartId) || []).find((i) => i.productId === productId);
      if (item) {
        item.quantity = quantity;
        if (appliedUnitPrice !== null) item.appliedUnitPrice = appliedUnitPrice;
      }
    },
    async removeItem(cartId, productId) {
      state.cartItems.set(cartId, (state.cartItems.get(cartId) || []).filter((i) => i.productId !== productId));
      return true;
    },
  };
  const orderDAO = {
    async createOrder(payload) {
      const order = {
        ...payload,
        orderDate: new Date().toISOString(),
        orderStatus: 'Pending',
        paymentStatus: 'Unpaid',
        handledBy: null,
      };
      state.orders.set(payload.orderId, order);
      return order;
    },
    async getOrderInfo(orderId) { return state.orders.get(orderId) || null; },
    async updatePaymentStatus(orderId, paymentStatus) {
      const order = state.orders.get(orderId);
      if (!order) return false;
      order.paymentStatus = paymentStatus;
      return true;
    },
    async updateOrderStatus(orderId, staffId, newStatus) {
      const order = state.orders.get(orderId);
      if (!order) return false;
      order.orderStatus = newStatus;
      order.handledBy = staffId;
      return true;
    },
    async getOrdersBySupermarket(supermarketId) {
      return [...state.orders.values()].filter((o) => o.supermarketId === supermarketId).reverse();
    },
    async getOrdersByCustomer(customerId) {
      return [...state.orders.values()].filter((o) => o.customerId === customerId).reverse();
    },
  };
  const orderDetailDAO = {
    async saveOrderDetails(orderId, items) {
      state.orderDetails.set(orderId, items.map((i) => ({
        orderDetailId: `OD-${seq++}`,
        orderId,
        productId: i.productId,
        productName: state.products.get(i.productId)?.productName || i.productId,
        quantity: i.quantity,
        unitPrice: i.appliedUnitPrice,
        subTotal: i.quantity * i.appliedUnitPrice,
      })));
    },
    async getDetailsByOrderId(orderId) { return state.orderDetails.get(orderId) || []; },
  };
  const paymentDAO = {
    async recordPayment(p) { state.payments.push(p); return p; },
  };
  const staffDAO = {
    async getStaffInfo(staffId) { return state.staff.get(staffId) || null; },
  };
  const notificationDAO = {
    async createNotification(n) {
      const notif = { notificationId: `NOTIF-${seq++}`, isRead: false, sentDate: new Date().toISOString(), ...n };
      state.notifications.unshift(notif);
      return notif;
    },
    async getNotificationsByCustomer(customerId) {
      return state.notifications.filter((n) => n.customerId === customerId);
    },
    async markAsRead(notificationId) {
      const found = state.notifications.find((n) => n.notificationId === notificationId);
      if (!found) return false;
      found.isRead = true;
      return true;
    },
  };

  const deps = {
    supermarketDAO,
    shoppingSessionDAO,
    customPriceDAO,
    inventoryDAO,
    customerDAO,
    productDAO,
    cartDAO,
    cartItemDAO,
    orderDAO,
    orderDetailDAO,
    paymentDAO,
    staffDAO,
    notificationDAO,
  };

  return {
    state,
    salesController: new SalesController(deps),
    cartController: new CartController(deps),
    orderController: new OrderController(deps),
  };
}

const env = createDemoEnv();

function readJson(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); } catch { resolve({}); }
    });
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function sendHtml(res, html) {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

// --- Giao diện Khách hàng (WinMart style: Header 64px, #059669, Inter + JetBrains Mono) ---
const CUSTOMER_HTML = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>eMarket Module 1 — Giao diện Khách hàng</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --primary: #059669; --primary-hover: #047857; --primary-soft: #ECFDF5;
      --bg: #F8FAFC; --card: #FFFFFF; --border: #E2E8F0;
      --text: #0F172A; --muted: #64748B;
      --ok: #16A34A; --ok-bg: #DCFCE7;
      --warn: #D97706; --warn-bg: #FEF3C7;
      --err: #DC2626; --err-bg: #FEE2E2;
      --vip: #2563EB; --vip-bg: #DBEAFE;
    }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--bg); color: var(--text); font-family: 'Inter', 'Segoe UI', sans-serif; font-size: 14px; }
    .mono { font-family: 'JetBrains Mono', monospace; }
    header { position: sticky; top: 0; z-index: 30; height: 64px; background: var(--card); border-bottom: 1px solid var(--border); padding: 0 24px; display: flex; align-items: center; gap: 14px; justify-content: space-between; }
    .brand { display: flex; align-items: center; gap: 10px; font-size: 20px; font-weight: 700; color: var(--primary); }
    .brand-dot { width: 32px; height: 32px; border-radius: 9px; background: var(--primary); color: #fff; display: grid; place-items: center; font-size: 16px; }
    .hdr-mid { display: flex; align-items: center; gap: 10px; flex: 1; max-width: 680px; }
    select, input { height: 40px; border: 1px solid var(--border); border-radius: 8px; padding: 0 12px; font-family: inherit; font-size: 14px; background: #fff; color: var(--text); }
    select:focus, input:focus { outline: none; border-color: var(--primary); box-shadow: 0 0 0 3px rgba(5,150,105,.12); }
    button { height: 40px; padding: 0 14px; border: none; border-radius: 8px; background: var(--primary); color: #fff; font-weight: 600; font-size: 14px; cursor: pointer; font-family: inherit; transition: .15s; white-space: nowrap; }
    button:hover { background: var(--primary-hover); }
    button.sec { background: #F1F5F9; color: var(--text); border: 1px solid var(--border); }
    button.sec:hover { background: #E2E8F0; }
    button.err { background: var(--err-bg); color: var(--err); }
    button.sm { height: 32px; padding: 0 10px; font-size: 12px; }
    button:disabled { background: #CBD5E1; color: #64748B; cursor: not-allowed; }
    .nav-btn { text-decoration: none; height: 36px; display: inline-flex; align-items: center; padding: 0 12px; border-radius: 8px; background: #0F172A; color: #fff; font-size: 13px; font-weight: 600; }
    .wrap { max-width: 1320px; margin: 20px auto 48px; padding: 0 24px; display: grid; grid-template-columns: minmax(0, 1.85fr) minmax(340px, 1fr); gap: 20px; align-items: start; }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 20px; margin-bottom: 18px; }
    .card h2 { margin: 0 0 14px; font-size: 16px; font-weight: 600; display: flex; justify-content: space-between; align-items: center; }
    .products { display: grid; grid-template-columns: repeat(auto-fill, minmax(225px, 1fr)); gap: 14px; }
    .p-card { border: 1px solid var(--border); border-radius: 12px; padding: 14px; display: flex; flex-direction: column; gap: 8px; background: #fff; }
    .p-card:hover { border-color: #94A3B8; }
    .badge { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 12px; font-weight: 600; }
    .b-ok { background: var(--ok-bg); color: var(--ok); }
    .b-warn { background: var(--warn-bg); color: var(--warn); }
    .b-err { background: var(--err-bg); color: var(--err); }
    .b-vip { background: var(--vip-bg); color: var(--vip); }
    .price { font-family: 'JetBrains Mono', monospace; font-size: 15px; font-weight: 700; color: var(--primary); }
    .old-price { font-family: 'JetBrains Mono', monospace; font-size: 12px; color: #94A3B8; text-decoration: line-through; }
    .field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; }
    .field label { font-size: 13px; font-weight: 500; }
    .req { color: var(--err); }
    .field-err { color: var(--err); font-size: 12px; min-height: 15px; }
    .msg { padding: 10px 12px; border-radius: 8px; font-size: 13px; margin-top: 10px; display: none; }
    .msg.ok { display: block; background: var(--ok-bg); color: var(--ok); }
    .msg.err { display: block; background: var(--err-bg); color: var(--err); }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 10px; border-bottom: 1px solid var(--border); }
    th { font-size: 12px; text-transform: uppercase; color: var(--muted); background: #F8FAFC; }
    .side { position: sticky; top: 84px; }
    .pay-box { display: none; margin-top: 14px; padding: 14px; background: var(--primary-soft); border: 1px solid #A7F3D0; border-radius: 10px; }
    .notif { padding: 10px 12px; border: 1px solid var(--border); border-radius: 8px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center; gap: 10px; }
    .notif.unread { background: var(--primary-soft); border-color: #6EE7B7; }
    @media (max-width: 980px) { .wrap { grid-template-columns: 1fr; } .side { position: static; } }
  </style>
</head>
<body>
  <header>
    <div class="brand"><div class="brand-dot">e</div><span>eMarket</span></div>
    <div class="hdr-mid">
      <select id="smSel" onchange="changeContext()"></select>
      <input id="kw" type="text" placeholder="Tìm sản phẩm..." style="flex:1;" onkeydown="if(event.key==='Enter') loadProducts()" />
      <button onclick="loadProducts()">Tìm</button>
    </div>
    <div style="display:flex;align-items:center;gap:10px;">
      <select id="custSel" onchange="changeContext()">
        <option value="">Khách vãng lai (Xem giá)</option>
        <option value="KH001">KH001 — VIP (CustomPrice)</option>
        <option value="KH002">KH002 — Thường</option>
      </select>
      <a class="nav-btn" href="/admin">Trang Nhân viên →</a>
    </div>
  </header>

  <main class="wrap">
    <div>
      <section class="card">
        <h2><span>Sản phẩm tại chi nhánh</span><span class="badge b-ok" id="pCount">0 SP</span></h2>
        <div id="globalErr" class="msg err"></div>
        <div id="productGrid" class="products"></div>
      </section>

      <section class="card">
        <h2><span>Đơn hàng của tôi</span><button class="sec sm" onclick="loadOrders()">Làm mới</button></h2>
        <div id="ordersBox"></div>
      </section>

      <section class="card">
        <h2><span>Thông báo tự động (C10)</span><button class="sec sm" onclick="loadNotifs()">Tải thông báo</button></h2>
        <div id="notifsBox"></div>
      </section>
    </div>

    <aside class="side">
      <section class="card">
        <h2><span>Giỏ hàng (C04 · C05)</span><span class="badge b-ok" id="cCount">0 món</span></h2>
        <div id="cartBox" style="color:var(--muted);font-size:13px;">Chưa có sản phẩm trong giỏ.</div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin:12px 0;padding-top:12px;border-top:1px solid var(--border);">
          <span>Tổng tạm tính</span>
          <strong class="mono" style="font-size:18px;color:var(--primary);" id="cTotal">0 đ</strong>
        </div>
        <div id="cartMsg" class="msg"></div>

        <h2 style="margin-top:18px;">Đặt hàng &amp; Thanh toán</h2>
        <div class="field">
          <label>Tên người nhận <span class="req">*</span></label>
          <input id="rName" type="text" value="Nguyễn Minh Anh" />
          <div class="field-err" id="errName"></div>
        </div>
        <div class="field">
          <label>Số điện thoại <span class="req">*</span></label>
          <input id="rPhone" type="text" value="0901234567" />
          <div class="field-err" id="errPhone"></div>
        </div>
        <div class="field">
          <label>Địa chỉ giao hàng <span class="req">*</span></label>
          <input id="rAddr" type="text" value="Hà Đông, Hà Nội" />
          <div class="field-err" id="errAddr"></div>
        </div>
        <button style="width:100%;" onclick="confirmOrder()">Xác nhận đặt hàng</button>

        <div id="payBox" class="pay-box">
          <div style="margin-bottom:8px;">Đơn vừa tạo: <strong class="mono" id="curOrderId"></strong></div>
          <select id="payMethod" style="width:100%;margin-bottom:8px;">
            <option value="COD">COD — Thanh toán khi nhận hàng</option>
            <option value="Card">Thẻ ngân hàng (Online)</option>
            <option value="BankTransfer">Chuyển khoản (Online)</option>
          </select>
          <label style="display:flex;align-items:center;gap:6px;font-size:12px;margin-bottom:10px;">
            <input type="checkbox" id="simOk" checked style="height:auto;" /> Giả lập thanh toán online thành công
          </label>
          <button style="width:100%;" onclick="payOrder()">Thanh toán ngay</button>
        </div>
        <div id="orderMsg" class="msg"></div>
      </section>
    </aside>
  </main>

  <script>
    const fmt = (n) => Number(n || 0).toLocaleString('vi-VN') + ' đ';
    let sessionId = null, cartId = null, curOrderId = null;

    function showMsg(id, text, ok = true) {
      const el = document.getElementById(id);
      el.textContent = text;
      el.className = 'msg ' + (ok ? 'ok' : 'err');
    }

    async function init() {
      const res = await fetch('/api/supermarkets');
      const list = await res.json();
      document.getElementById('smSel').innerHTML = list.map(s =>
        '<option value="' + s.supermarketId + '">' + s.supermarketId + ' — ' + s.supermarketName + '</option>'
      ).join('');
      await changeContext();
    }

    async function changeContext() {
      const supermarketId = document.getElementById('smSel').value;
      const customerId = document.getElementById('custSel').value || null;
      const res = await fetch('/api/session', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ supermarketId, customerId, sessionId })
      });
      const json = await res.json();
      if (json.ok) sessionId = json.data.sessionId;
      cartId = null;
      document.getElementById('cartBox').innerHTML = '<div style="color:var(--muted);font-size:13px;">Chưa có sản phẩm trong giỏ.</div>';
      document.getElementById('cTotal').textContent = '0 đ';
      document.getElementById('cCount').textContent = '0 món';
      await loadProducts();
      await loadOrders();
      await loadNotifs();
    }

    async function loadProducts() {
      const sm = document.getElementById('smSel').value;
      const cid = document.getElementById('custSel').value;
      const kw = document.getElementById('kw').value.trim();
      const res = await fetch('/api/products?supermarketId=' + encodeURIComponent(sm) + '&customerId=' + encodeURIComponent(cid) + '&keyword=' + encodeURIComponent(kw));
      const json = await res.json();
      const list = json.data || [];
      document.getElementById('pCount').textContent = list.length + ' SP';
      document.getElementById('productGrid').innerHTML = list.map(p => {
        const out = p.availableQuantity <= 0;
        return '<div class="p-card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;">' +
            '<span class="mono" style="font-size:12px;color:var(--muted);">' + p.productId + '</span>' +
            '<div style="display:flex;gap:4px;">' +
              (p.isVipPrice ? '<span class="badge b-vip">Giá VIP</span>' : '') +
              '<span class="badge ' + (out ? 'b-err' : 'b-ok') + '">' + (out ? 'Hết hàng' : 'Còn ' + p.availableQuantity) + '</span>' +
            '</div>' +
          '</div>' +
          '<strong>' + p.productName + '</strong>' +
          '<span style="font-size:12px;color:var(--muted);">Đơn vị: ' + p.unit + '</span>' +
          '<div style="display:flex;gap:8px;align-items:baseline;">' +
            '<span class="price">' + fmt(p.appliedPrice) + '</span>' +
            (p.isVipPrice ? '<span class="old-price">' + fmt(p.listedPrice) + '</span>' : '') +
          '</div>' +
          '<div class="field-err" id="perr-' + p.productId + '"></div>' +
          '<div style="display:flex;gap:6px;margin-top:auto;">' +
            '<input type="number" min="1" value="1" id="pq-' + p.productId + '" style="width:62px;text-align:center;" ' + (out ? 'disabled' : '') + ' />' +
            '<button style="flex:1;" onclick="addCart(\\'' + p.productId + '\\')" ' + (out ? 'disabled' : '') + '>' + (out ? 'Hết hàng' : (cid ? 'Thêm giỏ' : 'Mua (Cần ĐN)')) + '</button>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    async function addCart(productId) {
      document.querySelectorAll('[id^="perr-"]').forEach(e => e.textContent = '');
      const res = await fetch('/api/cart/add', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({
          supermarketId: document.getElementById('smSel').value,
          customerId: document.getElementById('custSel').value || null,
          sessionId,
          productId,
          quantity: Number(document.getElementById('pq-' + productId).value || 1)
        })
      });
      const json = await res.json();
      if (!json.ok) {
        document.getElementById('perr-' + productId).textContent = json.error;
        showMsg('cartMsg', json.error, false);
        return;
      }
      renderCart(json.data);
      showMsg('cartMsg', 'Đã thêm vào giỏ hàng.', true);
    }

    async function updQty(productId, newQuantity) {
      const res = await fetch('/api/cart/update', {
        method: 'PUT', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ cartId, supermarketId: document.getElementById('smSel').value, productId, newQuantity })
      });
      const json = await res.json();
      if (!json.ok) return showMsg('cartMsg', json.error, false);
      renderCart(json.data);
    }

    function renderCart(cart) {
      cartId = cart.cartId;
      document.getElementById('cTotal').textContent = fmt(cart.estimatedTotal);
      const count = cart.items.reduce((s, i) => s + i.quantity, 0);
      document.getElementById('cCount').textContent = count + ' món';
      if (!cart.items.length) {
        document.getElementById('cartBox').innerHTML = '<div style="color:var(--muted);font-size:13px;">Giỏ hàng trống.</div>';
        return;
      }
      document.getElementById('cartBox').innerHTML = '<table><tbody>' + cart.items.map(i =>
        '<tr>' +
          '<td style="text-align:left;"><strong>' + i.productName + '</strong><div class="mono" style="font-size:11px;color:var(--muted);">' + fmt(i.appliedUnitPrice) + ' × ' + i.quantity + '</div></td>' +
          '<td style="text-align:right;" class="mono"><strong>' + fmt(i.subTotal) + '</strong></td>' +
          '<td style="text-align:center;white-space:nowrap;">' +
            '<button class="sec sm" onclick="updQty(\\'' + i.productId + '\\',' + (i.quantity - 1) + ')">-</button> ' +
            '<button class="sec sm" onclick="updQty(\\'' + i.productId + '\\',' + (i.quantity + 1) + ')">+</button> ' +
            '<button class="err sm" onclick="updQty(\\'' + i.productId + '\\',0)">×</button>' +
          '</td>' +
        '</tr>'
      ).join('') + '</tbody></table>';
    }

    async function confirmOrder() {
      ['errName','errPhone','errAddr'].forEach(id => document.getElementById(id).textContent = '');
      const receiverName = document.getElementById('rName').value.trim();
      const receiverPhone = document.getElementById('rPhone').value.trim();
      const shippingAddress = document.getElementById('rAddr').value.trim();
      let ok = true;
      if (!receiverName) { document.getElementById('errName').textContent = 'Vui lòng nhập tên người nhận.'; ok = false; }
      if (!/^(0|\\+84)[0-9]{9,10}$/.test(receiverPhone)) { document.getElementById('errPhone').textContent = 'Số điện thoại không hợp lệ.'; ok = false; }
      if (!shippingAddress) { document.getElementById('errAddr').textContent = 'Vui lòng nhập địa chỉ.'; ok = false; }
      if (!ok) return;
      if (!cartId) return showMsg('orderMsg', 'Giỏ hàng đang trống.', false);

      const res = await fetch('/api/orders/confirm', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ cartId, receiverName, receiverPhone, shippingAddress })
      });
      const json = await res.json();
      if (!json.ok) return showMsg('orderMsg', json.error, false);
      curOrderId = json.data.orderId;
      cartId = null;
      document.getElementById('cartBox').innerHTML = '<div style="color:var(--muted);font-size:13px;">Đã chuyển thành đơn hàng.</div>';
      document.getElementById('cTotal').textContent = '0 đ';
      document.getElementById('cCount').textContent = '0 món';
      document.getElementById('curOrderId').textContent = curOrderId;
      document.getElementById('payBox').style.display = 'block';
      showMsg('orderMsg', 'Tạo đơn ' + curOrderId + ' thành công! Đã trừ tồn kho (C06).', true);
      await loadProducts();
      await loadOrders();
    }

    async function payOrder() {
      const res = await fetch('/api/orders/pay', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({
          orderId: curOrderId,
          paymentMethod: document.getElementById('payMethod').value,
          simulateSuccess: document.getElementById('simOk').checked
        })
      });
      const json = await res.json();
      if (!json.ok) return showMsg('orderMsg', json.error, false);
      showMsg('orderMsg', json.data.message + ' (' + json.data.paymentStatus + ')', json.data.transactionStatus !== 'Failed');
      await loadOrders();
    }

    async function loadOrders() {
      const cid = document.getElementById('custSel').value;
      const box = document.getElementById('ordersBox');
      if (!cid) { box.innerHTML = '<div style="color:var(--muted);font-size:13px;">Chọn KH001 hoặc KH002 để xem lịch sử đơn.</div>'; return; }
      const res = await fetch('/api/customers/' + encodeURIComponent(cid) + '/orders');
      const list = await res.json();
      if (!list.length) { box.innerHTML = '<div style="color:var(--muted);font-size:13px;">Chưa có đơn hàng nào.</div>'; return; }
      box.innerHTML = '<table><thead><tr><th style="text-align:left;">Mã đơn</th><th style="text-align:right;">Tổng tiền</th><th style="text-align:center;">Thanh toán</th><th style="text-align:center;">Trạng thái</th></tr></thead><tbody>' +
        list.map(o => '<tr>' +
          '<td class="mono" style="text-align:left;">' + o.orderId + '</td>' +
          '<td class="mono" style="text-align:right;"><strong>' + fmt(o.totalAmount) + '</strong></td>' +
          '<td style="text-align:center;"><span class="badge ' + (o.paymentStatus === 'Paid' ? 'b-ok' : (o.paymentStatus === 'PaymentFailed' ? 'b-err' : 'b-warn')) + '">' + o.paymentStatus + '</span></td>' +
          '<td style="text-align:center;"><span class="badge ' + (o.orderStatus === 'Completed' ? 'b-ok' : (o.orderStatus === 'Cancelled' || o.orderStatus === 'IssueReported' ? 'b-err' : 'b-warn')) + '">' + o.orderStatus + '</span></td>' +
        '</tr>').join('') + '</tbody></table>';
    }

    async function loadNotifs() {
      const cid = document.getElementById('custSel').value;
      const box = document.getElementById('notifsBox');
      if (!cid) { box.innerHTML = '<div style="color:var(--muted);font-size:13px;">Chọn KH001 hoặc KH002 để xem thông báo.</div>'; return; }
      const res = await fetch('/api/customers/' + encodeURIComponent(cid) + '/notifications');
      const list = await res.json();
      if (!list.length) { box.innerHTML = '<div style="color:var(--muted);font-size:13px;">Chưa có thông báo nào.</div>'; return; }
      box.innerHTML = list.map(n =>
        '<div class="notif ' + (n.isRead ? '' : 'unread') + '">' +
          '<div><strong>' + n.title + '</strong><div style="font-size:12px;color:var(--muted);">' + n.contents + '</div></div>' +
          (n.isRead ? '<span class="badge b-ok">Đã đọc</span>' : '<button class="sec sm" onclick="readNotif(\\'' + n.notificationId + '\\')">Đã đọc</button>') +
        '</div>'
      ).join('');
    }

    async function readNotif(id) {
      await fetch('/api/notifications/' + encodeURIComponent(id) + '/read', { method: 'PUT' });
      await loadNotifs();
    }

    init();
  </script>
</body>
</html>`;

// --- Giao diện Nhân viên (KiotViet style: Sidebar 250px #0F172A + Top Header 64px) ---
const ADMIN_HTML = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>eMarket Admin — Xử lý đơn hàng (Module 1)</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root { --primary:#059669; --primary-h:#047857; --bg:#F8FAFC; --card:#FFFFFF; --border:#E2E8F0; --text:#0F172A; --muted:#64748B; }
    * { box-sizing:border-box; }
    body { margin:0; display:flex; min-height:100vh; background:var(--bg); color:var(--text); font-family:'Inter','Segoe UI',sans-serif; font-size:14px; }
    aside { width:250px; background:#0F172A; color:#fff; padding:20px; flex-shrink:0; display:flex; flex-direction:column; gap:20px; }
    .logo { font-size:20px; font-weight:700; color:#10B981; }
    aside a { display:block; padding:10px 12px; border-radius:8px; color:#CBD5E1; text-decoration:none; font-weight:500; }
    aside a.active { background:var(--primary); color:#fff; font-weight:600; }
    .main { flex:1; display:flex; flex-direction:column; min-width:0; }
    header { height:64px; background:#fff; border-bottom:1px solid var(--border); padding:0 24px; display:flex; align-items:center; justify-content:space-between; }
    header h1 { margin:0; font-size:22px; font-weight:700; }
    .content { padding:24px; }
    .card { background:#fff; border:1px solid var(--border); border-radius:12px; padding:20px; }
    .toolbar { display:flex; gap:12px; flex-wrap:wrap; align-items:center; margin-bottom:16px; }
    select, button { height:38px; border-radius:8px; font-family:inherit; font-size:13.5px; }
    select { border:1px solid var(--border); padding:0 10px; background:#fff; }
    button { border:none; padding:0 14px; background:var(--primary); color:#fff; font-weight:600; cursor:pointer; }
    button:hover { background:var(--primary-h); }
    button.sm { height:30px; padding:0 10px; font-size:12px; }
    button.err { background:#FEE2E2; color:#DC2626; }
    button.warn { background:#FEF3C7; color:#D97706; }
    .msg { padding:10px 14px; border-radius:8px; margin-bottom:14px; display:none; font-size:13px; font-weight:500; }
    .msg.ok { display:block; background:#DCFCE7; color:#16A34A; }
    .msg.err { display:block; background:#FEE2E2; color:#DC2626; }
    table { width:100%; border-collapse:collapse; font-size:13.5px; }
    th, td { padding:11px 12px; border-bottom:1px solid var(--border); }
    th { background:#F8FAFC; font-size:12px; text-transform:uppercase; color:var(--muted); }
    .mono { font-family:'JetBrains Mono',monospace; font-size:13px; }
    .badge { padding:3px 9px; border-radius:999px; font-size:12px; font-weight:600; }
    .b-ok { background:#DCFCE7; color:#16A34A; }
    .b-warn { background:#FEF3C7; color:#D97706; }
    .b-err { background:#FEE2E2; color:#DC2626; }
  </style>
</head>
<body>
  <aside>
    <div class="logo">eMarket Admin</div>
    <nav>
      <a class="active" href="/admin">Xử lý đơn hàng</a>
      <a href="/">← Trang Khách hàng</a>
    </nav>
  </aside>
  <div class="main">
    <header>
      <h1>Quản lý đơn hàng theo chi nhánh</h1>
      <span style="color:var(--muted);font-size:13px;">Module 1 · Phát (C08 · C09 · C10)</span>
    </header>
    <div class="content">
      <div class="card">
        <div class="toolbar">
          <label><strong>Chi nhánh xem đơn:</strong></label>
          <select id="smSel" onchange="loadOrders()">
            <option value="ST01">ST01 — eMarket Hà Đông</option>
            <option value="ST02">ST02 — eMarket Cầu Giấy</option>
          </select>
          <label><strong>Nhân viên thao tác:</strong></label>
          <select id="staffSel">
            <option value="NV001">NV001 — Nguyễn Văn An (ST01)</option>
            <option value="NV002">NV002 — Trần Thị Bình (ST02)</option>
          </select>
          <button onclick="loadOrders()">Tải lại</button>
        </div>
        <div id="msg" class="msg"></div>
        <table>
          <thead>
            <tr>
              <th style="text-align:left;">Mã đơn</th>
              <th style="text-align:left;">Người nhận</th>
              <th style="text-align:right;">Tổng tiền</th>
              <th style="text-align:center;">Thanh toán</th>
              <th style="text-align:center;">Người xử lý</th>
              <th style="text-align:center;">Trạng thái</th>
              <th style="text-align:center;">Thao tác</th>
            </tr>
          </thead>
          <tbody id="tbody"></tbody>
        </table>
      </div>
    </div>
  </div>
  <script>
    const fmt = (n) => Number(n || 0).toLocaleString('vi-VN') + ' đ';
    function showMsg(t, ok = true) {
      const el = document.getElementById('msg');
      el.textContent = t;
      el.className = 'msg ' + (ok ? 'ok' : 'err');
    }
    async function loadOrders() {
      const sm = document.getElementById('smSel').value;
      const res = await fetch('/api/staff/orders?supermarketId=' + encodeURIComponent(sm));
      const list = await res.json();
      const tbody = document.getElementById('tbody');
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:24px;">Chưa có đơn hàng ở ' + sm + '. Hãy đặt đơn ở Trang Khách hàng!</td></tr>';
        return;
      }
      tbody.innerHTML = list.map(o =>
        '<tr>' +
          '<td class="mono" style="text-align:left;">' + o.orderId + '</td>' +
          '<td style="text-align:left;"><strong>' + o.receiverName + '</strong><div style="font-size:12px;color:var(--muted);">' + o.customerId + ' · ' + o.receiverPhone + '</div></td>' +
          '<td class="mono" style="text-align:right;"><strong>' + fmt(o.totalAmount) + '</strong></td>' +
          '<td style="text-align:center;"><span class="badge ' + (o.paymentStatus === 'Paid' ? 'b-ok' : (o.paymentStatus === 'PaymentFailed' ? 'b-err' : 'b-warn')) + '">' + o.paymentStatus + '</span></td>' +
          '<td class="mono" style="text-align:center;">' + (o.handledBy || '—') + '</td>' +
          '<td style="text-align:center;"><span class="badge ' + (o.orderStatus === 'Completed' ? 'b-ok' : (o.orderStatus === 'Cancelled' || o.orderStatus === 'IssueReported' ? 'b-err' : 'b-warn')) + '">' + o.orderStatus + '</span></td>' +
          '<td style="text-align:center;white-space:nowrap;">' +
            '<button class="sm" onclick="upd(\\'' + o.orderId + '\\',\\'Completed\\')">Hoàn tất</button> ' +
            '<button class="warn sm" onclick="upd(\\'' + o.orderId + '\\',\\'IssueReported\\')">Sự cố</button> ' +
            '<button class="err sm" onclick="upd(\\'' + o.orderId + '\\',\\'Cancelled\\')">Hủy (Hoàn kho)</button>' +
          '</td>' +
        '</tr>'
      ).join('');
    }
    async function upd(orderId, newStatus) {
      const staffId = document.getElementById('staffSel').value;
      const res = await fetch('/api/staff/orders/' + encodeURIComponent(orderId) + '/status', {
        method: 'PUT', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ staffId, newStatus })
      });
      const json = await res.json();
      if (!json.ok) return showMsg(json.error, false);
      let note = 'Cập nhật ' + orderId + ' → ' + newStatus + ' thành công.';
      if (json.data.stockRestored) note += ' Đã hoàn lại tồn kho!';
      if (json.data.notificationCreated) note += ' Đã tự động gửi thông báo (C10)!';
      showMsg(note, true);
      loadOrders();
    }
    loadOrders();
  </script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;

  try {
    if (req.method === 'GET' && p === '/') return sendHtml(res, CUSTOMER_HTML);
    if (req.method === 'GET' && p === '/admin') return sendHtml(res, ADMIN_HTML);

    if (req.method === 'GET' && p === '/api/supermarkets') {
      return sendJson(res, 200, await env.salesController.getSupermarketList());
    }
    if (req.method === 'POST' && p === '/api/session') {
      const body = await readJson(req);
      const out = await env.salesController.assignSupermarketSession(body);
      return sendJson(res, out.status, out);
    }
    if (req.method === 'GET' && p === '/api/products') {
      const out = await env.salesController.searchProducts({
        keyword: url.searchParams.get('keyword') || '',
        supermarketId: url.searchParams.get('supermarketId'),
        customerId: url.searchParams.get('customerId') || null,
      });
      return sendJson(res, out.status, out);
    }
    if (req.method === 'POST' && p === '/api/cart/add') {
      const out = await env.cartController.addToCart(await readJson(req));
      return sendJson(res, out.status, out);
    }
    if (req.method === 'PUT' && p === '/api/cart/update') {
      const out = await env.cartController.updateCartItem(await readJson(req));
      return sendJson(res, out.status, out);
    }
    if (req.method === 'POST' && p === '/api/orders/confirm') {
      const out = await env.orderController.confirmOrder(await readJson(req));
      return sendJson(res, out.status, out);
    }
    if (req.method === 'POST' && p === '/api/orders/pay') {
      const out = await env.orderController.processPayment(await readJson(req));
      return sendJson(res, out.status, out);
    }
    if (req.method === 'GET' && p === '/api/staff/orders') {
      const sm = url.searchParams.get('supermarketId');
      return sendJson(res, 200, await env.orderController.getOrdersBySupermarket(sm));
    }
    const statusMatch = p.match(/^\/api\/staff\/orders\/([^/]+)\/status$/);
    if (req.method === 'PUT' && statusMatch) {
      const body = await readJson(req);
      const out = await env.orderController.updateOrderStatus({
        orderId: decodeURIComponent(statusMatch[1]),
        staffId: body.staffId,
        newStatus: body.newStatus,
      });
      return sendJson(res, out.status, out);
    }
    const custOrdersMatch = p.match(/^\/api\/customers\/([^/]+)\/orders$/);
    if (req.method === 'GET' && custOrdersMatch) {
      return sendJson(res, 200, await env.orderController.getOrdersByCustomer(decodeURIComponent(custOrdersMatch[1])));
    }
    const custNotifsMatch = p.match(/^\/api\/customers\/([^/]+)\/notifications$/);
    if (req.method === 'GET' && custNotifsMatch) {
      return sendJson(res, 200, await env.orderController.getNotificationsByCustomer(decodeURIComponent(custNotifsMatch[1])));
    }
    const readNotifMatch = p.match(/^\/api\/notifications\/([^/]+)\/read$/);
    if (req.method === 'PUT' && readNotifMatch) {
      const out = await env.orderController.markNotificationRead(decodeURIComponent(readNotifMatch[1]));
      return sendJson(res, out.status, out);
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    sendJson(res, 500, { error: err.message });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`eMarket Module 1 (Phát) preview server running:`);
  console.log(`  - Giao diện Khách hàng: http://127.0.0.1:${PORT}/`);
  console.log(`  - Giao diện Nhân viên:  http://127.0.0.1:${PORT}/admin`);
});
