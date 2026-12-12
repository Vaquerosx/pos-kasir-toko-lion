// =========================================================
// KONFIGURASI API GOOGLE APPS SCRIPT
// Paste URL Web App (.../exec) di sini jika ingin otomatis untuk semua perangkat:
// =========================================================
const DEFAULT_API_URL = 'https://script.google.com/macros/s/AKfycbyXPkIhu_4R9lR10vmdtjhTz_7qsDf2XIg7pJD-0a3B-G9gn2SXsWBFIA82jREuc0jc/exec';
const STORAGE_KEY_API = 'lion_pos_api_url';

// =========================================================
// STATE APLIKASI
// =========================================================
const state = {
  apiUrl: DEFAULT_API_URL || localStorage.getItem(STORAGE_KEY_API) || '',
  token: null,
  user: null,
  config: {},
  menu: [],
  analytics: null,
  users: [],
  cart: [],
  activeTab: 'pos',
  activeCategory: 'Semua',
  stockFilter: 'all',
  paymentMethod: 'Cash',
  cashPaid: 0,
  unlockedTabs: { pos: true, stock: true, dashboard: false, config: false },
  pendingTab: null,
  receiptTrx: null,
  receiptStep: 1,
  lastTrx: null,
  salesChart: null,
};

const FALLBACK_IMG = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160">' +
  '<rect width="240" height="160" fill="#e2e8f0"/>' +
  '<text x="50%" y="52%" dominant-baseline="middle" text-anchor="middle" fill="#64748b" font-family="sans-serif" font-size="14" font-weight="bold">TOKO LION</text></svg>'
);

// =========================================================
// API CLIENT (FETCH KE GOOGLE APPS SCRIPT)
// =========================================================
async function apiCall(action, payload) {
  const url = (state.apiUrl || '').trim();
  if (!url) {
    openApiModal();
    throw new Error('URL Server Apps Script belum diatur.');
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    redirect: 'follow',
    body: JSON.stringify(Object.assign({ action: action }, payload || {})),
  });

  if (!res.ok) {
    throw new Error('Server merespons HTTP ' + res.status);
  }

  const data = await res.json();
  if (data && data.ok === false && data.error) {
    return data;
  }
  return data;
}

function updateApiStatusUI() {
  const dot = document.getElementById('api-status-dot');
  const text = document.getElementById('api-status-text');
  if (!dot || !text) return;
  if (state.apiUrl) {
    dot.className = 'w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0';
    text.textContent = 'Terhubung ke Google Sheets API';
  } else {
    dot.className = 'w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0';
    text.textContent = 'Server Google Sheets belum diatur';
  }
}

function openApiModal() {
  document.getElementById('api-url-input').value = state.apiUrl || '';
  document.getElementById('api-url-error').classList.add('hidden');
  document.getElementById('api-url-modal').classList.remove('hidden');
}

function closeApiModal() {
  document.getElementById('api-url-modal').classList.add('hidden');
}

async function saveApiUrlForm(e) {
  e.preventDefault();
  const input = document.getElementById('api-url-input').value.trim();
  const errEl = document.getElementById('api-url-error');
  const btn = document.getElementById('api-url-save-btn');
  errEl.classList.add('hidden');

  if (!input.startsWith('https://script.google.com/')) {
    errEl.textContent = 'URL harus diawali https://script.google.com/...';
    errEl.classList.remove('hidden');
    return;
  }
  if (input.endsWith('/dev')) {
    errEl.textContent = 'Jangan pakai URL /dev. Gunakan URL yang berakhiran /exec dari menu Terapkan.';
    errEl.classList.remove('hidden');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Mengetes...';
  const prevUrl = state.apiUrl;
  state.apiUrl = input;

  try {
    const res = await apiCall('ping');
    if (!res || !res.ok) throw new Error((res && res.error) || 'API tidak merespons benar.');
    localStorage.setItem(STORAGE_KEY_API, input);
    updateApiStatusUI();
    closeApiModal();
    showToast('Terhubung ke: ' + (res.nama_toko || 'Google Sheets'), 'success');
  } catch (err) {
    state.apiUrl = prevUrl;
    const msg = String((err && err.message) || '');
    errEl.textContent = msg.includes('Failed to fetch')
      ? 'Ditolak/CORS: Pastikan Code.gs terbaru sudah di-Deploy (Versi baru), akses diset "Siapa saja", dan URL berakhiran /exec.'
      : (msg || 'Gagal terhubung ke URL tersebut.');
    errEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Tes & Simpan';
  }
}

// =========================================================
// HELPERS
// =========================================================
function esc(str) {
  return String(str === undefined || str === null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRp(num) {
  const n = Math.round(Number(num) || 0);
  const prefix = n < 0 ? '-Rp ' : 'Rp ';
  return prefix + Math.abs(n).toLocaleString('id-ID');
}

function showToast(msg, type) {
  const box = document.getElementById('toast-box');
  const el = document.createElement('div');
  const styles = {
    success: 'bg-emerald-600 text-white',
    error: 'bg-rose-600 text-white',
    warning: 'bg-amber-500 text-slate-950',
    info: 'bg-slate-900 text-white',
  };
  el.className = 'pointer-events-auto px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold animate-slide-up ' + (styles[type] || styles.info);
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s';
    setTimeout(() => el.remove(), 220);
  }, 3000);
}

function getLowLimit() {
  return Math.max(1, Number(state.config.low_stock_limit) || 10);
}

function hasRoleTabAccess(tabName) {
  if (!state.user) return false;
  if (state.user.role === 'Owner') return true;
  const allowed = String(state.user.akses_tabs || '').split(',').map((s) => s.trim());
  return allowed.includes(tabName);
}

// =========================================================
// LOGIN & LOGOUT
// =========================================================
function appendLoginPin(d) {
  const inp = document.getElementById('login-pin');
  if (inp.value.length < 10) inp.value += d;
}
function clearLoginPin() {
  document.getElementById('login-pin').value = '';
}
function backspaceLoginPin() {
  const inp = document.getElementById('login-pin');
  inp.value = inp.value.slice(0, -1);
}

async function handleLogin(e) {
  e.preventDefault();
  const pin = document.getElementById('login-pin').value.trim();
  const errEl = document.getElementById('login-error');
  const btn = document.getElementById('login-submit-btn');
  errEl.classList.add('hidden');
  if (!pin) {
    errEl.textContent = 'Masukkan passcode terlebih dahulu.';
    errEl.classList.remove('hidden');
    return;
  }

  btn.disabled = true;
  btn.innerHTML = '<span>Memeriksa...</span>';

  try {
    const res = await apiCall('login', { passcode: pin });
    if (!res || !res.ok) {
      errEl.textContent = (res && res.error) || 'Login gagal.';
      errEl.classList.remove('hidden');
      return;
    }
    state.token = res.token;
    state.user = res.user;
    state.unlockedTabs = { pos: true, stock: true, dashboard: false, config: false };
    applyAppData(res.data);

    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');
    document.getElementById('header-user-name').textContent = state.user.nama;
    document.getElementById('header-user-role').textContent = state.user.role;
    document.getElementById('login-pin').value = '';

    setPaymentMethod('Cash');
    activateTabUI('pos');
    showToast('Selamat datang, ' + state.user.nama + '!', 'success');
  } catch (err) {
    errEl.textContent = err.message || 'Gagal terhubung ke server.';
    errEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<span>Masuk ke Aplikasi</span>';
  }
}

function logout() {
  state.token = null;
  state.user = null;
  state.cart = [];
  state.cashPaid = 0;
  state.unlockedTabs = { pos: true, stock: true, dashboard: false, config: false };
  document.getElementById('app-shell').classList.add('hidden');
  document.getElementById('login-screen').classList.remove('hidden');
}

// =========================================================
// APPLY DATA & SYNC
// =========================================================
function applyAppData(data) {
  if (!data) return;
  state.config = data.config || {};
  state.menu = data.menu || [];
  state.analytics = data.analytics || null;
  state.users = data.users || [];

  document.getElementById('header-store-name').textContent = state.config.nama_toko || 'Toko Lion Cirebon';
  document.getElementById('stock-limit-label').textContent = getLowLimit();

  renderCategories();
  renderMenuGrid();
  renderCart();
  renderStockTab();
  renderDashboardTab();
  populateConfigTab();
  renderRBACUsers();
  updateLowStockBadges();
}

async function refreshServerData() {
  if (!state.token) return;
  const icon = document.getElementById('sync-icon');
  icon.classList.add('animate-spin');
  try {
    const res = await apiCall('getAppData', { token: state.token });
    if (!res || !res.ok) throw new Error((res && res.error) || 'Gagal sinkronisasi.');
    applyAppData(res.data);
    showToast('Data berhasil disinkronkan.', 'success');
  } catch (err) {
    showToast(err.message || 'Gagal sinkronisasi.', 'error');
  } finally {
    icon.classList.remove('animate-spin');
  }
}

// =========================================================
// NAVIGATION & PASSCODE POPUP SEKALI PER SESI
// =========================================================
function switchTab(tabName) {
  if (!hasRoleTabAccess(tabName)) {
    showToast('Akses ditolak untuk role ' + state.user.role + '.', 'error');
    return;
  }

  if ((tabName === 'dashboard' || tabName === 'config') && !state.unlockedTabs[tabName]) {
    state.pendingTab = tabName;
    document.getElementById('tab-modal-title').textContent =
      tabName === 'dashboard' ? 'Passcode Tab Penjualan' : 'Passcode Tab Config & RBAC';
    document.getElementById('tab-modal-pin').value = '';
    document.getElementById('tab-modal-error').classList.add('hidden');
    document.getElementById('tab-passcode-modal').classList.remove('hidden');
    setTimeout(() => document.getElementById('tab-modal-pin').focus(), 80);
    return;
  }

  activateTabUI(tabName);
}

function closeTabPasscodeModal() {
  state.pendingTab = null;
  document.getElementById('tab-passcode-modal').classList.add('hidden');
}

async function submitTabPasscode(e) {
  e.preventDefault();
  const targetTab = state.pendingTab;
  if (!targetTab) return;
  const pin = document.getElementById('tab-modal-pin').value.trim();
  const errEl = document.getElementById('tab-modal-error');
  const btn = document.getElementById('tab-modal-submit');
  errEl.classList.add('hidden');

  if (!pin) {
    errEl.textContent = 'Passcode wajib diisi.';
    errEl.classList.remove('hidden');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Cek...';
  try {
    const res = await apiCall('verifyTabPasscode', { token: state.token, tabName: targetTab, passcode: pin });
    if (!res || !res.ok) {
      errEl.textContent = (res && res.error) || 'Passcode salah.';
      errEl.classList.remove('hidden');
      return;
    }
    state.unlockedTabs[targetTab] = true;
    closeTabPasscodeModal();
    activateTabUI(targetTab);
  } catch (err) {
    errEl.textContent = err.message || 'Terjadi kesalahan.';
    errEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Buka Tab';
  }
}

function activateTabUI(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll('.tab-panel').forEach((el) => el.classList.add('hidden'));
  document.getElementById('tab-' + tabName).classList.remove('hidden');

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    const active = btn.getAttribute('data-nav') === tabName;
    btn.className = active
      ? 'nav-btn px-3.5 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition bg-white text-blue-700 shadow-sm'
      : 'nav-btn px-3.5 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition text-slate-600 hover:text-slate-900';
  });

  document.querySelectorAll('.nav-btn-mobile').forEach((btn) => {
    const active = btn.getAttribute('data-nav') === tabName;
    btn.className = active
      ? 'nav-btn-mobile relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold text-blue-700'
      : 'nav-btn-mobile relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-slate-500';
  });

  const mobileBar = document.getElementById('mobile-cart-bar');
  if (tabName === 'pos' && state.cart.length > 0) {
    mobileBar.classList.remove('hidden');
  } else {
    mobileBar.classList.add('hidden');
  }

  if (tabName === 'dashboard') {
    renderDashboardTab();
  }
}

// =========================================================
// TAB 1: POS KASIR
// =========================================================
function renderCategories() {
  const cats = ['Semua'];
  state.menu.forEach((m) => {
    if (m.kategori && !cats.includes(m.kategori)) cats.push(m.kategori);
  });
  const wrap = document.getElementById('pos-categories');
  wrap.innerHTML = cats.map((cat) => {
    const active = state.activeCategory === cat;
    return `<button type="button" onclick="setCategory('${esc(cat)}')" class="shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
      active ? 'bg-blue-700 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
    }">${esc(cat)}</button>`;
  }).join('');
}

function setCategory(cat) {
  state.activeCategory = cat;
  renderCategories();
  renderMenuGrid();
}

function renderMenuGrid() {
  const query = (document.getElementById('pos-search').value || '').toLowerCase().trim();
  const limit = getLowLimit();
  const filtered = state.menu.filter((m) => {
    const matchCat = state.activeCategory === 'Semua' || m.kategori === state.activeCategory;
    const matchQ = !query || m.nama_menu.toLowerCase().includes(query) || m.kategori.toLowerCase().includes(query);
    return matchCat && matchQ;
  });

  const grid = document.getElementById('pos-menu-grid');
  if (filtered.length === 0) {
    grid.innerHTML = '<div class="col-span-full bg-white rounded-2xl p-8 text-center text-sm text-slate-500 border border-slate-200">Produk tidak ditemukan.</div>';
    return;
  }

  grid.innerHTML = filtered.map((m) => {
    const inCart = state.cart.find((c) => c.id_produk === m.id_produk);
    const qtyInCart = inCart ? inCart.qty : 0;
    const isOut = m.stok <= 0;
    const isLow = m.stok > 0 && m.stok < limit;

    let badgeHtml = `<span class="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-bold">Stok: ${m.stok}</span>`;
    if (isOut) {
      badgeHtml = `<span class="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-extrabold">Habis</span>`;
    } else if (isLow) {
      badgeHtml = `<span class="px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[10px] font-extrabold">Sisa Sedikit (${m.stok})</span>`;
    }

    const imgSrc = m.url_foto ? esc(m.url_foto) : FALLBACK_IMG;

    return `
      <button type="button" ${isOut ? 'disabled' : `onclick="addToCart('${esc(m.id_produk)}')"`}
        class="group text-left bg-white rounded-2xl border ${qtyInCart > 0 ? 'border-blue-600 ring-2 ring-blue-600/20' : 'border-slate-200/90'} overflow-hidden shadow-sm hover:shadow-md active:scale-[0.98] transition flex flex-col ${isOut ? 'opacity-60 cursor-not-allowed' : ''}">
        <div class="relative aspect-[4/3] bg-slate-100 overflow-hidden w-full">
          <img src="${imgSrc}" alt="${esc(m.nama_menu)}" onerror="this.src='${FALLBACK_IMG}'" loading="lazy"
            class="w-full h-full object-cover group-hover:scale-105 transition duration-300">
          <span class="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/75 text-white text-[10px] font-semibold backdrop-blur-sm">${esc(m.kategori)}</span>
          ${qtyInCart > 0 ? `<span class="absolute top-2 right-2 w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-extrabold flex items-center justify-center shadow tabular-nums">${qtyInCart}</span>` : ''}
        </div>
        <div class="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-2 w-full">
          <h4 class="text-xs sm:text-sm font-bold text-slate-900 line-clamp-2 leading-snug">${esc(m.nama_menu)}</h4>
          <div class="flex items-center justify-between gap-1 flex-wrap">
            <span class="text-xs sm:text-sm font-extrabold text-blue-700 tabular-nums">${formatRp(m.harga)}</span>
            ${badgeHtml}
          </div>
        </div>
      </button>`;
  }).join('');
}

function addToCart(idProduk) {
  const prod = state.menu.find((m) => m.id_produk === idProduk);
  if (!prod || prod.stok <= 0) return;

  const existing = state.cart.find((c) => c.id_produk === idProduk);
  if (existing) {
    if (existing.qty >= prod.stok) {
      showToast('Stok maksimal tercapai (' + prod.stok + ').', 'warning');
      return;
    }
    existing.qty += 1;
  } else {
    state.cart.push({
      id_produk: prod.id_produk,
      nama_menu: prod.nama_menu,
      kategori: prod.kategori,
      harga: prod.harga,
      qty: 1,
    });
  }
  renderMenuGrid();
  renderCart();
}

function changeCartQty(idProduk, delta) {
  const idx = state.cart.findIndex((c) => c.id_produk === idProduk);
  if (idx === -1) return;
  const prod = state.menu.find((m) => m.id_produk === idProduk);
  const maxStok = prod ? prod.stok : 9999;

  const nextQty = state.cart[idx].qty + delta;
  if (nextQty <= 0) {
    state.cart.splice(idx, 1);
  } else if (nextQty > maxStok) {
    showToast('Stok tersisa hanya ' + maxStok + '.', 'warning');
    return;
  } else {
    state.cart[idx].qty = nextQty;
  }
  renderMenuGrid();
  renderCart();
}

function clearCart() {
  state.cart = [];
  state.cashPaid = 0;
  document.getElementById('pos-cash-input').value = '';
  document.getElementById('pos-note').value = '';
  renderMenuGrid();
  renderCart();
  toggleMobileCart(false);
}

function calculateCartTotals() {
  const subtotal = state.cart.reduce((sum, item) => sum + item.harga * item.qty, 0);
  const taxRate = Math.max(0, Number(state.config.tax_rate) || 0);
  const serviceRate = Math.max(0, Number(state.config.service_rate) || 0);
  const tax = Math.round(subtotal * (taxRate / 100));
  const service = Math.round(subtotal * (serviceRate / 100));
  const raw = subtotal + tax + service;

  let rounded = raw;
  const mode = state.config.rounding_mode || 'none';
  if (mode === 'round_100') rounded = Math.round(raw / 100) * 100;
  else if (mode === 'ceil_500') rounded = Math.ceil(raw / 500) * 500;
  else if (mode === 'round_1000') rounded = Math.round(raw / 1000) * 1000;

  return {
    subtotal,
    taxRate,
    tax,
    serviceRate,
    service,
    rounding: rounded - raw,
    grandTotal: subtotal === 0 ? 0 : rounded,
  };
}

function renderCart() {
  const list = document.getElementById('cart-items-list');
  const totalQty = state.cart.reduce((s, c) => s + c.qty, 0);
  document.getElementById('cart-count-badge').textContent = totalQty;

  if (state.cart.length === 0) {
    list.innerHTML = '<div class="py-10 text-center text-xs text-slate-400">Belum ada barang dipilih.<br>Ketuk produk di katalog untuk menambah.</div>';
  } else {
    list.innerHTML = state.cart.map((item) => `
      <div class="py-2.5 flex items-center justify-between gap-2">
        <div class="min-w-0 flex-1">
          <p class="text-xs font-bold text-slate-900 truncate">${esc(item.nama_menu)}</p>
          <p class="text-[11px] text-slate-500 tabular-nums">${formatRp(item.harga)} × ${item.qty} = <span class="font-bold text-slate-700">${formatRp(item.harga * item.qty)}</span></p>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" onclick="changeCartQty('${esc(item.id_produk)}', -1)" class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-sm">−</button>
          <span class="w-6 text-center text-xs font-extrabold tabular-nums">${item.qty}</span>
          <button type="button" onclick="changeCartQty('${esc(item.id_produk)}', 1)" class="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold text-sm">+</button>
        </div>
      </div>
    `).join('');
  }

  const t = calculateCartTotals();
  document.getElementById('sum-subtotal').textContent = formatRp(t.subtotal);
  document.getElementById('sum-tax-pct').textContent = t.taxRate;
  document.getElementById('sum-tax').textContent = formatRp(t.tax);
  document.getElementById('sum-srv-pct').textContent = t.serviceRate;
  document.getElementById('sum-service').textContent = formatRp(t.service);
  document.getElementById('sum-rounding').textContent = formatRp(t.rounding);
  document.getElementById('sum-grand-total').textContent = formatRp(t.grandTotal);

  const change = Math.max(0, state.cashPaid - t.grandTotal);
  document.getElementById('sum-change').textContent = formatRp(state.paymentMethod === 'Cash' ? change : 0);

  const mobileBar = document.getElementById('mobile-cart-bar');
  document.getElementById('mobile-cart-qty').textContent = totalQty;
  document.getElementById('mobile-cart-total').textContent = formatRp(t.grandTotal);
  if (state.activeTab === 'pos' && state.cart.length > 0) {
    mobileBar.classList.remove('hidden');
  } else {
    mobileBar.classList.add('hidden');
  }
}

function toggleMobileCart(open) {
  const panel = document.getElementById('cart-panel');
  const backdrop = document.getElementById('cart-drawer-backdrop');
  if (open) {
    panel.classList.remove('hidden');
    panel.classList.add('flex');
    backdrop.classList.remove('hidden');
  } else {
    panel.classList.add('hidden');
    panel.classList.remove('flex');
    backdrop.classList.add('hidden');
  }
}

function setPaymentMethod(method) {
  state.paymentMethod = method;
  document.querySelectorAll('.pay-method-btn').forEach((btn) => {
    const active = btn.getAttribute('data-pay') === method;
    btn.className = active
      ? 'pay-method-btn py-2 rounded-xl border border-blue-700 bg-blue-50 text-blue-700 text-xs font-extrabold flex items-center justify-center gap-1 transition'
      : 'pay-method-btn py-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-bold flex items-center justify-center gap-1 transition';
  });
  const cashBox = document.getElementById('cash-input-box');
  if (method === 'Cash') cashBox.classList.remove('hidden');
  else cashBox.classList.add('hidden');
  renderCart();
}

function handleCashInput(input) {
  const digits = String(input.value || '').replace(/\D/g, '');
  state.cashPaid = digits ? parseInt(digits, 10) : 0;
  input.value = state.cashPaid > 0 ? 'Rp ' + state.cashPaid.toLocaleString('id-ID') : '';
  renderCart();
}

function setQuickCash(amount) {
  state.cashPaid = amount;
  document.getElementById('pos-cash-input').value = 'Rp ' + amount.toLocaleString('id-ID');
  renderCart();
}

function setExactCash() {
  const t = calculateCartTotals();
  setQuickCash(t.grandTotal);
}

async function submitCheckout() {
  if (state.cart.length === 0) {
    showToast('Keranjang masih kosong.', 'warning');
    return;
  }
  const t = calculateCartTotals();
  if (state.paymentMethod === 'Cash' && state.cashPaid < t.grandTotal) {
    showToast('Uang Cash kurang dari total tagihan (' + formatRp(t.grandTotal) + ').', 'error');
    return;
  }

  const btn = document.getElementById('checkout-btn');
  btn.disabled = true;
  btn.innerHTML = '<span>Memproses Transaksi...</span>';

  const payload = {
    items: state.cart.map((c) => ({ id_produk: c.id_produk, qty: c.qty })),
    metode_bayar: state.paymentMethod,
    bayar: state.paymentMethod === 'Cash' ? state.cashPaid : t.grandTotal,
    catatan: document.getElementById('pos-note').value.trim(),
  };

  try {
    const res = await apiCall('checkout', { token: state.token, payload: payload });
    if (!res || !res.ok) {
      throw new Error((res && res.error) || 'Checkout gagal.');
    }
    state.menu = res.menu || state.menu;
    state.analytics = res.analytics || state.analytics;
    state.lastTrx = res.transaction;
    clearCart();
    renderStockTab();
    updateLowStockBadges();
    showToast('Transaksi berhasil disimpan!', 'success');
    openDualReceipt(res.transaction);
  } catch (err) {
    showToast(err.message || 'Gagal checkout.', 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg><span>Bayar & Cetak Struk</span>';
  }
}

// =========================================================
// DUAL RECEIPT & PRINTER THERMAL PANDA PRJ-S8D (RawBT + Fallback)
// =========================================================
function openDualReceipt(trx) {
  state.receiptTrx = trx;
  state.receiptStep = 1;
  renderReceiptPreview();
  document.getElementById('receipt-modal').classList.remove('hidden');
}

function closeReceiptModal() {
  document.getElementById('receipt-modal').classList.add('hidden');
}

function nextReceiptStep() {
  if (state.receiptStep === 1) {
    state.receiptStep = 2;
    renderReceiptPreview();
  } else {
    closeReceiptModal();
  }
}

function padLine(left, right, width) {
  const l = String(left || '');
  const r = String(right || '');
  const space = Math.max(1, width - l.length - r.length);
  return l.slice(0, Math.max(1, width - r.length - 1)) + ' '.repeat(space) + r;
}

function centerText(str, width) {
  const s = String(str || '').slice(0, width);
  const leftPad = Math.max(0, Math.floor((width - s.length) / 2));
  return ' '.repeat(leftPad) + s;
}

function buildReceiptText(trx, step) {
  const w = Number(state.config.printer_width) === 80 ? 48 : 32;
  const sep = '-'.repeat(w);
  const dSep = '='.repeat(w);
  const store = state.config.nama_toko || 'Toko Lion Cirebon';
  const addr = state.config.alamat_toko || '';
  const telp = state.config.telepon_toko || '';
  const lines = [];

  if (step === 1) {
    lines.push(centerText(store.toUpperCase(), w));
    if (addr) lines.push(centerText(addr, w));
    if (telp) lines.push(centerText('Telp: ' + telp, w));
    lines.push(dSep);
    lines.push('No   : ' + trx.id_trx);
    lines.push('Tgl  : ' + trx.tanggal_waktu);
    lines.push('Kasir: ' + trx.kasir);
    lines.push('Bayar: ' + trx.metode_bayar);
    lines.push(sep);

    trx.items.forEach((it) => {
      lines.push(String(it.nama_menu).slice(0, w));
      lines.push(padLine(`  ${it.qty} x ${formatRp(it.harga)}`, formatRp(it.subtotal), w));
    });

    lines.push(sep);
    lines.push(padLine('Subtotal', formatRp(trx.subtotal), w));
    if (trx.tax_nominal > 0) lines.push(padLine(`Pajak (${trx.tax_rate}%)`, formatRp(trx.tax_nominal), w));
    if (trx.service_nominal > 0) lines.push(padLine(`Service (${trx.service_rate}%)`, formatRp(trx.service_nominal), w));
    if (trx.pembulatan !== 0) lines.push(padLine('Pembulatan', formatRp(trx.pembulatan), w));
    lines.push(dSep);
    lines.push(padLine('TOTAL', formatRp(trx.grand_total), w));
    lines.push(padLine('DIBAYAR', formatRp(trx.bayar), w));
    lines.push(padLine('KEMBALIAN', formatRp(trx.kembalian), w));
    lines.push(sep);
    if (trx.catatan) lines.push('Catatan: ' + trx.catatan);
    lines.push(centerText(state.config.footer_struk || 'Terima kasih!', w));
  } else {
    lines.push(centerText('SLIP PESANAN - STAFF TOKO', w));
    lines.push(centerText(store.toUpperCase(), w));
    lines.push(dSep);
    lines.push('Order : ' + trx.id_trx);
    lines.push('Waktu : ' + trx.tanggal_waktu);
    lines.push('Kasir : ' + trx.kasir);
    lines.push('Total : ' + trx.total_qty + ' pcs (' + trx.metode_bayar + ')');
    lines.push(sep);
    trx.items.forEach((it, idx) => {
      lines.push(`${idx + 1}. ${it.nama_menu}`);
      lines.push(padLine(`   [${it.kategori}]`, `QTY: ${it.qty}`, w));
    });
    lines.push(sep);
    if (trx.catatan) lines.push('CATATAN: ' + trx.catatan);
    lines.push(centerText('-- MOHON SIAPKAN BARANG --', w));
  }

  return lines.join('\n');
}

function renderReceiptPreview() {
  const trx = state.receiptTrx;
  if (!trx) return;
  const isStep1 = state.receiptStep === 1;
  document.getElementById('receipt-step-badge').textContent = isStep1 ? 'Langkah 1 dari 2' : 'Langkah 2 dari 2';
  document.getElementById('receipt-modal-title').textContent = isStep1
    ? 'Struk Pembayaran (Customer)'
    : 'Struk Pesanan (Staff Toko / Gudang)';
  document.getElementById('receipt-next-btn').textContent = isStep1
    ? 'Lanjut: Generate Struk Staff Toko →'
    : 'Selesai & Transaksi Baru';
  document.getElementById('receipt-preview-box').textContent = buildReceiptText(trx, state.receiptStep);
}

function printCurrentReceiptRawBT() {
  const trx = state.receiptTrx;
  if (!trx) return;
  const receiptText = buildReceiptText(trx, state.receiptStep);
  const escpos = '\x1B\x40' + receiptText + '\n\n\n\n\x1D\x56\x41\x03';
  const b64 = btoa(unescape(encodeURIComponent(escpos)));
  window.location.href = 'rawbt:base64,' + b64;
  showToast('Mengirim struk ke aplikasi RawBT (Panda PRJ-S8D)...', 'info');
}

function printCurrentReceiptBrowser() {
  const trx = state.receiptTrx;
  if (!trx) return;
  const area = document.getElementById('print-area');
  const is80 = Number(state.config.printer_width) === 80;
  area.className = is80 ? 'width-80' : '';
  area.innerHTML = `<pre style="margin:0;white-space:pre-wrap;font-family:inherit;">${esc(buildReceiptText(trx, state.receiptStep))}</pre>`;
  window.print();
}

function reprintLastTransaction() {
  if (!state.lastTrx) {
    showToast('Belum ada transaksi pada sesi ini.', 'warning');
    return;
  }
  openDualReceipt(state.lastTrx);
}

// =========================================================
// TAB 2: MANAJEMEN STOK MENU
// =========================================================
function setStockFilter(f) {
  state.stockFilter = f;
  renderStockTab();
}

function updateLowStockBadges() {
  const limit = getLowLimit();
  const alertCount = state.menu.filter((m) => m.stok < limit).length;
  [document.getElementById('badge-low-desktop'), document.getElementById('badge-low-mobile')].forEach((el) => {
    if (!el) return;
    if (alertCount > 0) {
      el.textContent = alertCount;
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  });
}

function renderStockTab() {
  const limit = getLowLimit();
  const lowItems = state.menu.filter((m) => m.stok > 0 && m.stok < limit);
  const emptyItems = state.menu.filter((m) => m.stok <= 0);

  document.getElementById('cnt-stock-all').textContent = state.menu.length;
  document.getElementById('cnt-stock-low').textContent = lowItems.length;
  document.getElementById('cnt-stock-empty').textContent = emptyItems.length;

  document.querySelectorAll('.stock-filter-btn').forEach((btn) => {
    const active = btn.getAttribute('data-stock-filter') === state.stockFilter;
    btn.className = active
      ? 'stock-filter-btn px-3 py-1.5 rounded-lg text-xs font-bold transition bg-white text-blue-700 shadow-sm'
      : 'stock-filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold transition text-slate-600 hover:text-slate-900';
  });

  let list = state.menu;
  if (state.stockFilter === 'low') list = lowItems;
  else if (state.stockFilter === 'empty') list = emptyItems;

  const grid = document.getElementById('stock-list-grid');
  if (list.length === 0) {
    grid.innerHTML = '<div class="col-span-full bg-white rounded-2xl p-8 text-center text-sm text-slate-500 border border-slate-200">Tidak ada produk pada kategori stok ini.</div>';
    return;
  }

  grid.innerHTML = list.map((m) => {
    const isOut = m.stok <= 0;
    const isLow = m.stok > 0 && m.stok < limit;
    const statusBadge = isOut
      ? '<span class="px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[11px] font-extrabold">Habis</span>'
      : isLow
        ? '<span class="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[11px] font-extrabold">Sisa Sedikit</span>'
        : '<span class="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[11px] font-bold">Aman</span>';

    return `
      <div class="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-sm flex flex-col justify-between gap-3">
        <div class="flex items-start gap-3">
          <img src="${m.url_foto ? esc(m.url_foto) : FALLBACK_IMG}" onerror="this.src='${FALLBACK_IMG}'"
            class="w-14 h-14 rounded-xl object-cover bg-slate-100 shrink-0">
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[10px] font-bold uppercase text-slate-400">${esc(m.kategori)}</span>
              ${statusBadge}
            </div>
            <h4 class="text-sm font-bold text-slate-900 truncate mt-0.5">${esc(m.nama_menu)}</h4>
            <p class="text-xs font-semibold text-blue-700 tabular-nums">${formatRp(m.harga)}</p>
          </div>
        </div>

        <div class="flex items-center gap-2 pt-2 border-t border-slate-100">
          <button type="button" onclick="adjustStockField('${esc(m.id_produk)}', -1)" class="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold">−</button>
          <input id="stk-inp-${esc(m.id_produk)}" type="number" min="0" value="${m.stok}"
            class="w-full h-9 text-center font-extrabold text-sm rounded-xl border border-slate-200 tabular-nums">
          <button type="button" onclick="adjustStockField('${esc(m.id_produk)}', 5)" class="px-2.5 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold">+5</button>
          <button type="button" onclick="saveStockRow('${esc(m.id_produk)}')" class="px-3.5 h-9 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold shrink-0">Simpan</button>
        </div>
      </div>`;
  }).join('');
}

function adjustStockField(idProduk, delta) {
  const inp = document.getElementById('stk-inp-' + idProduk);
  if (!inp) return;
  inp.value = Math.max(0, (parseInt(inp.value, 10) || 0) + delta);
}

async function saveStockRow(idProduk) {
  const inp = document.getElementById('stk-inp-' + idProduk);
  if (!inp) return;
  const newVal = Math.max(0, parseInt(inp.value, 10) || 0);
  try {
    const res = await apiCall('updateStock', { token: state.token, id_produk: idProduk, new_stock: newVal });
    if (!res || !res.ok) throw new Error((res && res.error) || 'Gagal update stok.');
    state.menu = res.menu;
    renderMenuGrid();
    renderStockTab();
    updateLowStockBadges();
    showToast('Stok berhasil diperbarui.', 'success');
  } catch (err) {
    showToast(err.message || 'Gagal update stok.', 'error');
  }
}

// =========================================================
// TAB 3: DASHBOARD PENJUALAN
// =========================================================
function renderDashboardTab() {
  const a = state.analytics;
  if (!a) return;

  document.getElementById('kpi-omzet').textContent = formatRp(a.today_omzet);
  document.getElementById('kpi-trx-count').textContent = a.today_count + ' transaksi hari ini';
  document.getElementById('kpi-qty').textContent = a.today_qty + ' pcs';
  document.getElementById('kpi-top-name').textContent = (a.top_product && a.top_product.nama) || '-';
  document.getElementById('kpi-top-qty').textContent = ((a.top_product && a.top_product.qty) || 0) + ' pcs terjual';

  const reprintBtn = document.getElementById('btn-reprint-last');
  if (state.lastTrx) reprintBtn.classList.remove('hidden');

  const ctx = document.getElementById('sales-chart-7d');
  if (ctx && typeof Chart !== 'undefined') {
    if (state.salesChart) state.salesChart.destroy();
    state.salesChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: a.chart_7d.labels,
        datasets: [{
          label: 'Omzet (Rp)',
          data: a.chart_7d.values,
          backgroundColor: '#1d4ed8',
          borderRadius: 8,
          maxBarThickness: 42,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (c) => formatRp(c.parsed.y),
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: (val) => 'Rp ' + Number(val).toLocaleString('id-ID'),
              font: { size: 11 },
            },
          },
          x: { grid: { display: false }, ticks: { font: { size: 11 } } },
        },
      },
    });
  }

  const kasirWrap = document.getElementById('kasir-summary-list');
  if (!a.kasir_summary || a.kasir_summary.length === 0) {
    kasirWrap.innerHTML = '<p class="text-xs text-slate-400">Belum ada data kasir 7 hari terakhir.</p>';
  } else {
    kasirWrap.innerHTML = a.kasir_summary.map((k) => `
      <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
        <div>
          <p class="font-bold text-slate-900 text-xs">${esc(k.kasir)}</p>
          <p class="text-[11px] text-slate-500">${k.transaksi} transaksi</p>
        </div>
        <span class="font-extrabold text-blue-700 text-xs tabular-nums">${formatRp(k.omzet)}</span>
      </div>
    `).join('');
  }

  const trxWrap = document.getElementById('recent-trx-list');
  if (!a.recent_transactions || a.recent_transactions.length === 0) {
    trxWrap.innerHTML = '<p class="py-6 text-center text-xs text-slate-400">Belum ada transaksi tercatat.</p>';
  } else {
    trxWrap.innerHTML = a.recent_transactions.map((t) => `
      <div class="py-2.5 flex items-center justify-between gap-2 text-xs">
        <div class="min-w-0">
          <p class="font-bold text-slate-900 truncate">${esc(t.id_trx)} • <span class="text-blue-700">${esc(t.metode_bayar)}</span></p>
          <p class="text-[11px] text-slate-500">${esc(t.tanggal_waktu)} • Kasir: ${esc(t.kasir)} (${t.total_qty} pcs)</p>
        </div>
        <span class="font-extrabold text-slate-900 tabular-nums shrink-0">${formatRp(t.grand_total)}</span>
      </div>
    `).join('');
  }
}

// =========================================================
// TAB 4: CONFIG & MANAJEMEN PERAN (RBAC)
// =========================================================
function populateConfigTab() {
  const c = state.config || {};
  document.getElementById('cfg-nama-toko').value = c.nama_toko || '';
  document.getElementById('cfg-telepon').value = c.telepon_toko || '';
  document.getElementById('cfg-alamat').value = c.alamat_toko || '';
  document.getElementById('cfg-tax').value = c.tax_rate || '0';
  document.getElementById('cfg-service').value = c.service_rate || '0';
  document.getElementById('cfg-low-stock').value = c.low_stock_limit || '10';
  document.getElementById('cfg-rounding').value = c.rounding_mode || 'round_100';
  document.getElementById('cfg-printer-width').value = c.printer_width || '58';
  document.getElementById('cfg-footer').value = c.footer_struk || '';
  document.getElementById('cfg-pin-dashboard').value = '';
  document.getElementById('cfg-pin-config').value = '';
}

async function saveConfigForm(e) {
  e.preventDefault();
  const btn = document.getElementById('save-config-btn');
  btn.disabled = true;
  btn.textContent = 'Menyimpan...';

  const updates = {
    nama_toko: document.getElementById('cfg-nama-toko').value,
    telepon_toko: document.getElementById('cfg-telepon').value,
    alamat_toko: document.getElementById('cfg-alamat').value,
    tax_rate: document.getElementById('cfg-tax').value,
    service_rate: document.getElementById('cfg-service').value,
    low_stock_limit: document.getElementById('cfg-low-stock').value,
    rounding_mode: document.getElementById('cfg-rounding').value,
    printer_width: document.getElementById('cfg-printer-width').value,
    footer_struk: document.getElementById('cfg-footer').value,
    passcode_dashboard: document.getElementById('cfg-pin-dashboard').value,
    passcode_config: document.getElementById('cfg-pin-config').value,
  };

  try {
    const res = await apiCall('saveConfig', { token: state.token, updates: updates });
    if (!res || !res.ok) throw new Error((res && res.error) || 'Gagal simpan konfigurasi.');
    applyAppData(res.data);
    showToast('Konfigurasi disimpan ke Google Sheets.', 'success');
  } catch (err) {
    showToast(err.message || 'Gagal simpan konfigurasi.', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Simpan Pengaturan';
  }
}

function renderRBACUsers() {
  const wrap = document.getElementById('rbac-users-container');
  const addBtn = document.getElementById('btn-add-user');
  if (!state.user || state.user.role !== 'Owner') {
    addBtn.classList.add('hidden');
    wrap.innerHTML = '<div class="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-medium">Hanya role <strong>Owner (Super Admin)</strong> yang dapat melihat dan mengatur hak akses pengguna.</div>';
    return;
  }

  addBtn.classList.remove('hidden');
  if (!state.users || state.users.length === 0) {
    wrap.innerHTML = '<p class="text-xs text-slate-400">Belum ada data user.</p>';
    return;
  }

  wrap.innerHTML = state.users.map((u) => {
    const roleColor = u.role === 'Owner'
      ? 'bg-purple-100 text-purple-800'
      : u.role === 'Kepala Toko'
        ? 'bg-blue-100 text-blue-800'
        : 'bg-slate-100 text-slate-700';
    return `
      <div class="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span class="font-bold text-sm text-slate-900 truncate">${esc(u.nama)}</span>
            <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${roleColor}">${esc(u.role)}</span>
            ${u.aktif ? '' : '<span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">Nonaktif</span>'}
          </div>
          <p class="text-[11px] text-slate-500 mt-0.5">Tab: <span class="font-mono">${esc(u.akses_tabs)}</span></p>
        </div>
        <button type="button" onclick="openUserModal('${esc(u.id_user)}')" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold shrink-0">Edit</button>
      </div>`;
  }).join('');
}

function openUserModal(userId) {
  const user = userId ? state.users.find((u) => u.id_user === userId) : null;
  document.getElementById('user-modal-title').textContent = user ? 'Edit Hak Akses User' : 'Tambah User Baru';
  document.getElementById('usr-id').value = user ? user.id_user : '';
  document.getElementById('usr-nama').value = user ? user.nama : '';
  document.getElementById('usr-pin').value = '';
  document.getElementById('usr-role').value = user ? user.role : 'Kasir';
  document.getElementById('usr-aktif').checked = user ? !!user.aktif : true;

  const tabs = user ? String(user.akses_tabs).split(',').map((s) => s.trim()) : ['pos', 'stock'];
  document.querySelectorAll('.usr-tab-cb').forEach((cb) => {
    cb.checked = tabs.includes(cb.value);
  });
  document.getElementById('user-modal').classList.remove('hidden');
}

function closeUserModal() {
  document.getElementById('user-modal').classList.add('hidden');
}

function syncDefaultRoleTabs(role) {
  const presets = {
    'Owner': ['pos', 'stock', 'dashboard', 'config'],
    'Kepala Toko': ['pos', 'stock', 'dashboard'],
    'Kasir': ['pos', 'stock'],
  };
  const list = presets[role] || ['pos', 'stock'];
  document.querySelectorAll('.usr-tab-cb').forEach((cb) => {
    cb.checked = list.includes(cb.value);
  });
}

async function submitUserRBAC(e) {
  e.preventDefault();
  const tabs = Array.from(document.querySelectorAll('.usr-tab-cb:checked')).map((cb) => cb.value).join(',');
  const payload = {
    id_user: document.getElementById('usr-id').value || null,
    nama: document.getElementById('usr-nama').value.trim(),
    passcode: document.getElementById('usr-pin').value.trim(),
    role: document.getElementById('usr-role').value,
    akses_tabs: tabs || 'pos',
    aktif: document.getElementById('usr-aktif').checked,
  };

  try {
    const res = await apiCall('saveUserRBAC', { token: state.token, userPayload: payload });
    if (!res || !res.ok) throw new Error((res && res.error) || 'Gagal simpan user.');
    state.users = res.users;
    renderRBACUsers();
    closeUserModal();
    showToast('Data user RBAC berhasil disimpan.', 'success');
  } catch (err) {
    showToast(err.message || 'Gagal simpan user.', 'error');
  }
}

// Inisialisasi status API saat halaman terbuka
updateApiStatusUI();
