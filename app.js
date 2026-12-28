// FF SHOP BD - Unified Frontend Controller (Supabase + Vercel APIs)
let supabaseClient = null;
let siteSettings = {
  site_name: 'FF SHOP BD',
  telegram_channel: '@asmods_official',
  telegram_owner: '@as_owner99',
  banner_url: '',
  logo_url: '',
  notice: 'Welcome to FF SHOP BD! Fast Free Fire Like, Diamond Topup & Guild Glory.'
};
let allPackages = [];
let selectedPackage = null;
let authMode = 'login';
let currentUser = null;

async function initApp() {
  try {
    const res = await fetch('/api/config');
    const cfg = await res.json();
    if (cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase) {
      supabaseClient = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
      const { data: { session } } = await supabaseClient.auth.getSession();
      currentUser = session?.user || null;
      updateAuthUI();
      await loadSiteSettings();
      await loadPackages();
    } else {
      renderPackagesFallback('Supabase environment variables (SUPABASE_URL & SUPABASE_ANON_KEY) are not configured yet.');
    }
  } catch (err) {
    console.warn('Config load issue:', err);
    renderPackagesFallback('Add SUPABASE_URL & SUPABASE_ANON_KEY in Vercel Environment Variables to load live packages.');
  }
  bindSpaLinks();
}

function bindSpaLinks() {
  document.querySelectorAll('[data-spa-action]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const action = el.getAttribute('data-spa-action');
      if (action === 'login') { authMode = 'login'; updateAuthModalUI(); openSpaModal('auth'); }
      if (action === 'signup') { authMode = 'signup'; updateAuthModalUI(); openSpaModal('auth'); }
      if (action === 'contact') openSpaModal('contact');
    });
  });
  document.querySelectorAll('[data-pkg-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-pkg-filter]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderPackages(btn.getAttribute('data-pkg-filter'));
    });
  });
}

async function loadSiteSettings() {
  if (!supabaseClient) return;
  const { data } = await supabaseClient.from('site_settings').select('*').eq('id', 1).single();
  if (data) {
    siteSettings = { ...siteSettings, ...data };
    document.title = `Home - ${siteSettings.site_name}`;
    document.querySelectorAll('[data-site-name]').forEach(el => el.textContent = siteSettings.site_name);
    const ch = (siteSettings.telegram_channel || '@asmods_official').replace('@', '');
    const ow = (siteSettings.telegram_owner || '@as_owner99').replace('@', '');
    const chLink = document.getElementById('ff-tg-channel-link');
    const owLink = document.getElementById('ff-tg-owner-link');
    if (chLink) { chLink.href = `https://t.me/${ch}`; chLink.textContent = `📢 @${ch}`; }
    if (owLink) { owLink.href = `https://t.me/${ow}`; owLink.textContent = `👤 @${ow}`; }
    if (siteSettings.notice) {
      const existing = document.getElementById('ff-top-notice');
      if (!existing) {
        const bar = document.createElement('div');
        bar.id = 'ff-top-notice';
        bar.className = 'ff-notice-bar';
        bar.textContent = siteSettings.notice;
        document.body.prepend(bar);
      } else {
        existing.textContent = siteSettings.notice;
      }
    }
  }
}

async function loadPackages() {
  if (!supabaseClient) return;
  const { data, error } = await supabaseClient
    .from('packages')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });
  if (error) {
    renderPackagesFallback('Could not load packages: ' + error.message);
    return;
  }
  allPackages = data || [];
  renderPackages('all');
}

function renderPackages(filter = 'all') {
  const grid = document.getElementById('ff-packages-grid');
  if (!grid) return;
  const list = filter === 'all' ? allPackages : allPackages.filter(p => p.system_type === filter);
  if (!list.length) {
    grid.innerHTML = `<div style="padding:20px;color:#94a3b8;">No active packages found in this category. Add some from <a href="/admin.html" style="color:#ff8c00;">Admin Panel</a>.</div>`;
    return;
  }
  grid.innerHTML = list.map(p => {
    const badgeClass = p.system_type === 'topup' ? 'ff-badge-topup' : (p.system_type === 'guild' ? 'ff-badge-guild' : 'ff-badge-like');
    const badgeText = p.system_type === 'topup' ? 'Diamond Topup' : (p.system_type === 'guild' ? 'Guild Glory' : 'FF Like');
    return `
      <div class="ff-pkg-card">
        <div>
          ${p.image_url ? `<img src="${p.image_url}" alt="${p.name}" style="width:100%;height:130px;object-fit:cover;border-radius:10px;margin-bottom:10px;">` : ''}
          <span class="ff-badge ${badgeClass}">${badgeText}</span>
          <h4>${p.name}</h4>
          <p style="font-size:12px;color:#94a3b8;margin:0;">${p.description || 'Instant automated processing'}</p>
        </div>
        <div>
          <div class="ff-pkg-price">৳${p.price}</div>
          <button class="ff-btn" onclick="openOrderModal('${p.id}')">Order Now</button>
        </div>
      </div>`;
  }).join('');
}

function renderPackagesFallback(msg) {
  const grid = document.getElementById('ff-packages-grid');
  if (grid) grid.innerHTML = `<div style="padding:18px;background:#141720;border:1px solid rgba(255,255,255,0.1);border-radius:12px;color:#cbd5e1;">${msg}</div>`;
}

function openOrderModal(pkgId) {
  const pkg = allPackages.find(p => String(p.id) === String(pkgId));
  if (!pkg) return;
  selectedPackage = pkg;
  document.getElementById('order-pkg-title').textContent = pkg.name;
  document.getElementById('order-pkg-desc').textContent = pkg.description || '';
  document.getElementById('order-pkg-price').textContent = `৳${pkg.price}`;
  const badge = document.getElementById('order-pkg-badge');
  badge.className = 'ff-badge ' + (pkg.system_type === 'topup' ? 'ff-badge-topup' : (pkg.system_type === 'guild' ? 'ff-badge-guild' : 'ff-badge-like'));
  badge.textContent = pkg.system_type === 'topup' ? 'Diamond Topup' : (pkg.system_type === 'guild' ? 'Guild Glory' : 'FF Like API');
  document.getElementById('order-uid-label').textContent = pkg.system_type === 'guild' ? 'Guild ID' : 'Free Fire Player UID';
  document.getElementById('order-guild-fields').style.display = pkg.system_type === 'guild' ? 'block' : 'none';
  document.getElementById('order-namecheck-result').style.display = 'none';
  document.getElementById('order-status-msg').textContent = '';
  openSpaModal('order');
}

async function checkPlayerUID() {
  const uid = document.getElementById('order-uid-input').value.trim();
  const server = document.getElementById('order-server-input').value;
  const box = document.getElementById('order-namecheck-result');
  if (!uid) { box.style.display = 'block'; box.textContent = 'Please enter a UID first.'; return; }
  box.style.display = 'block';
  box.textContent = 'Checking UID...';
  try {
    const res = await fetch(`/api/namecheck?uid=${encodeURIComponent(uid)}&server=${encodeURIComponent(server)}`);
    const data = await res.json();
    if (data.ok) {
      box.textContent = `✅ Player: ${data.nickname} | Level: ${data.level || 'N/A'} | Server: ${data.region || server}`;
    } else {
      box.textContent = `⚠️ ${data.error || 'Could not verify UID right now.'}`;
    }
  } catch (e) {
    box.textContent = '⚠️ Namecheck API unavailable.';
  }
}

async function submitFFOrder() {
  if (!selectedPackage) return;
  const uid = document.getElementById('order-uid-input').value.trim();
  const server = document.getElementById('order-server-input').value;
  const paymentMethod = document.getElementById('order-payment-method').value;
  const trxId = document.getElementById('order-trx-input').value.trim();
  const guildNote = document.getElementById('order-guild-note')?.value.trim() || '';
  const statusEl = document.getElementById('order-status-msg');
  if (!uid) { statusEl.textContent = 'Please enter UID / Guild ID.'; return; }

  const btn = document.getElementById('order-submit-btn');
  btn.disabled = true;
  btn.textContent = 'Submitting...';
  statusEl.style.color = '#93c5fd';
  statusEl.textContent = 'Creating order...';

  try {
    const res = await fetch('/api/order-create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        package_id: selectedPackage.id,
        uid,
        server,
        payment_method: paymentMethod,
        trx_id: trxId,
        note: guildNote,
        user_id: currentUser?.id || null
      })
    });
    const data = await res.json();
    if (data.ok) {
      statusEl.style.color = '#6ee7b7';
      statusEl.textContent = `✅ Order created! ID: #${data.order_id} (${data.status})`;
      if (selectedPackage.system_type === 'like' && data.like_triggered) {
        statusEl.textContent += ' — Like API triggered!';
      }
    } else {
      statusEl.style.color = '#fca5a5';
      statusEl.textContent = '❌ ' + (data.error || 'Failed to create order.');
    }
  } catch (e) {
    statusEl.style.color = '#fca5a5';
    statusEl.textContent = '❌ Network error while creating order.';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Confirm Order';
  }
}

function openSpaModal(name) {
  const el = document.getElementById(`ff-${name}-modal`);
  if (el) el.classList.add('open');
  if (name === 'orders') loadMyOrders();
}
function closeSpaModal(name) {
  const el = document.getElementById(`ff-${name}-modal`);
  if (el) el.classList.remove('open');
}

function toggleAuthMode() {
  authMode = authMode === 'login' ? 'signup' : 'login';
  updateAuthModalUI();
}
function updateAuthModalUI() {
  document.getElementById('auth-modal-title').textContent = authMode === 'login' ? `Login to ${siteSettings.site_name}` : `Create Account - ${siteSettings.site_name}`;
  document.getElementById('auth-submit-btn').textContent = authMode === 'login' ? 'Login' : 'Sign Up';
  document.getElementById('auth-toggle-btn').textContent = authMode === 'login' ? 'Need an account? Sign Up' : 'Already have an account? Login';
}
function updateAuthUI() {
  const btn = document.getElementById('ff-auth-nav-btn');
  if (btn) btn.textContent = currentUser ? `Account (${currentUser.email.split('@')[0]})` : 'Login / Sign Up';
}

async function handleAuthSubmit() {
  if (!supabaseClient) return;
  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  const msg = document.getElementById('auth-status-msg');
  if (!email || !password) { msg.textContent = 'Enter email & password.'; return; }
  msg.textContent = 'Please wait...';
  const res = authMode === 'login'
    ? await supabaseClient.auth.signInWithPassword({ email, password })
    : await supabaseClient.auth.signUp({ email, password });
  if (res.error) {
    msg.style.color = '#fca5a5';
    msg.textContent = res.error.message;
  } else {
    currentUser = res.data.user;
    updateAuthUI();
    msg.style.color = '#6ee7b7';
    msg.textContent = authMode === 'login' ? 'Logged in!' : 'Account created! Check email if confirmation is enabled.';
    setTimeout(() => closeSpaModal('auth'), 800);
  }
}

async function loadMyOrders() {
  const list = document.getElementById('ff-my-orders-list');
  if (!supabaseClient || !currentUser) {
    list.innerHTML = 'Please login first to view your orders.';
    return;
  }
  const { data } = await supabaseClient.from('orders').select('*').eq('user_id', currentUser.id).order('created_at', { ascending: false }).limit(20);
  if (!data || !data.length) { list.innerHTML = 'No orders yet.'; return; }
  list.innerHTML = data.map(o => `
    <div style="padding:10px;border-bottom:1px solid rgba(255,255,255,0.08);display:flex;justify-content:space-between;">
      <div><strong>${o.package_name || 'Package'}</strong><br><span style="color:#94a3b8;">UID: ${o.target_uid} • ${o.system_type}</span></div>
      <div style="text-align:right;">৳${o.price}<br><span style="color:#ff8c00;font-weight:700;">${o.status}</span></div>
    </div>`).join('');
}

document.addEventListener('DOMContentLoaded', initApp);
