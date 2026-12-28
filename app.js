/* ============================================================================
 * FF SHOP BD — Unified Frontend & Supabase Bootstrap Controller (v2)
 * ============================================================================
 * 1) APATOTO: Nicher FF_CONFIG er moddhe apnar Supabase URL & Anon Key boshan.
 * 2) PORE VERCEL ENV-E NITE CHAILE:
 *    - Vercel Project Settings -> Environment Variables e SUPABASE_URL & SUPABASE_ANON_KEY din
 *    - Nicher USE_VERCEL_ENV: true kore SUPABASE_URL & SUPABASE_ANON_KEY khali ('') kore din!
 *    - index.html ebong admin.html DUITAI ei ekta jayga thekei automatic kaj korbe!
 * ========================================================================== */

const FF_CONFIG = {
  USE_VERCEL_ENV: false, // Pore Vercel env use korte chaile true kore diben
  SUPABASE_URL: 'https://aijvuaunehguslkhbyoh.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_Q1EbH_1HLKBEctt54xbqFw_xfSlvuY9',
  DEFAULT_SITE_NAME: 'FF SHOP BD',
  DEFAULT_TG_CHANNEL: '@asmods_official',
  DEFAULT_TG_OWNER: '@as_owner99',
  STORAGE_BUCKET: 'ff-shop-assets'
};

// Shared bootstrap helper used by BOTH index.html AND admin.html
window.FFShopBootstrap = {
  config: FF_CONFIG,
  _client: null,

  isPlaceholder(val) {
    return !val || String(val).includes('YOUR_PROJECT_ID') || String(val).includes('YOUR_SUPABASE_ANON_KEY');
  },

  async resolveCredentials() {
    let url = (FF_CONFIG.SUPABASE_URL || '').trim();
    let key = (FF_CONFIG.SUPABASE_ANON_KEY || '').trim();

    if (FF_CONFIG.USE_VERCEL_ENV || this.isPlaceholder(url) || this.isPlaceholder(key)) {
      try {
        const res = await fetch('/api/config', { cache: 'no-store' });
        if (res.ok) {
          const cfg = await res.json();
          if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
            url = cfg.supabaseUrl;
            key = cfg.supabaseAnonKey;
          }
        }
      } catch (e) {
        console.warn('Could not load /api/config:', e);
      }
    }

    if (this.isPlaceholder(url) || this.isPlaceholder(key)) {
      return { url: '', key: '' };
    }
    return { url, key };
  },

  async getSupabase() {
    if (this._client) return this._client;
    if (!window.supabase) return null;
    const { url, key } = await this.resolveCredentials();
    if (!url || !key) return null;
    this._client = window.supabase.createClient(url, key);
    return this._client;
  }
};

/* ============================================================================
 * STOREFRONT CONTROLLER (runs only on index.html where data-page="store")
 * ========================================================================== */
(function () {
  if (document.body && document.body.getAttribute('data-page') !== 'store') {
    return;
  }

  let sb = null;
  let currentUser = null;
  let authMode = 'login';
  let activeCurrency = localStorage.getItem('ffshopbd_currency') || 'BDT';
  let activeCategorySlug = 'all';

  let siteSettings = {
    site_name: FF_CONFIG.DEFAULT_SITE_NAME,
    tagline: 'Fast Free Fire Like, Diamond Topup & Guild Glory',
    logo_url: '',
    favicon_url: '',
    notice_badge: 'NOTICE',
    notice_text: 'Welcome to FF SHOP BD — Fast Free Fire Like, Diamond Topup & Guild Glory!',
    telegram_channel: FF_CONFIG.DEFAULT_TG_CHANNEL,
    telegram_owner: FF_CONFIG.DEFAULT_TG_OWNER,
    primary_color: '#ff5e00',
    bdt_to_usdt: 125,
    bdt_to_inr: 1.10,
    bkash_number: '',
    nagad_number: '',
    show_activity: true,
    show_tg_popup: true,
    popup_title: 'Join Our Official Telegram',
    popup_description: 'Fast Free Fire Like, Diamond Topup & Guild Glory — FF SHOP BD ❤️'
  };

  let allBanners = [];
  let allCategories = [];
  let allPackages = [];
  let selectedPackage = null;
  let selectedVariant = null;
  let verifiedPlayerName = '';
  let sliderAutoTimer = null;

  /* ---------- Helpers ---------- */
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMoney(bdtAmount) {
    const val = Number(bdtAmount) || 0;
    if (activeCurrency === 'USDT') {
      const rate = Math.max(Number(siteSettings.bdt_to_usdt) || 125, 0.001);
      return '$' + (val / rate).toFixed(2);
    }
    if (activeCurrency === 'INR') {
      const rate = Math.max(Number(siteSettings.bdt_to_inr) || 1.1, 0.001);
      return '₹' + (val / rate).toFixed(0);
    }
    return '৳' + Math.round(val).toLocaleString();
  }

  function getCategoryIconSvg(iconType) {
    const map = {
      all: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
      like: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>',
      diamond: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/></svg>',
      guild: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.8 4.5 6v5.2c0 5 3.2 8.2 7.5 10 4.3-1.8 7.5-5 7.5-10V6L12 2.8Z"/><path d="m9 12 2 2 4-4"/></svg>',
      mobile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="6.5" y="2.5" width="11" height="19" rx="2.2"/><path d="M10 18.5h4"/></svg>',
      pc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="3.5" width="19" height="13" rx="1.8"/><path d="M8 20.5h8M12 16.5v4"/></svg>',
      game: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="11" x2="10" y2="11"/><line x1="8" y1="9" x2="8" y2="13"/><line x1="15" y1="12" x2="15.01" y2="12"/><line x1="18" y1="10" x2="18.01" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z"/></svg>'
    };
    return map[iconType] || map.game;
  }

  function getIconBgClass(iconType) {
    const map = {
      all: 'ff-cat-icon--all',
      like: 'ff-cat-icon--sensitivity',
      diamond: 'ff-cat-icon--mobile',
      guild: 'ff-cat-icon--root',
      mobile: 'ff-cat-icon--mobile',
      pc: 'ff-cat-icon--pc',
      game: 'ff-cat-icon--game'
    };
    return map[iconType] || 'ff-cat-icon--all';
  }

  function timeAgo(iso) {
    const sec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (sec < 60) return 'Just now';
    if (sec < 3600) return Math.floor(sec / 60) + ' min ago';
    if (sec < 86400) return Math.floor(sec / 3600) + ' hr ago';
    return Math.floor(sec / 86400) + ' day ago';
  }

  function initials(name) {
    const parts = String(name || 'GU').trim().split(/\s+/);
    return ((parts[0]?.[0] || 'G') + (parts[1]?.[0] || parts[0]?.[1] || 'U')).toUpperCase();
  }

  /* ---------- Theme Toggle & Currency UI ---------- */
  function initThemeToggle() {
    const KEY = 'ffshopbd_dark_mode';
    const root = document.documentElement;
    const btn = document.getElementById('themeToggle');
    function sync() {
      const dark = root.classList.contains('dark-mode');
      root.setAttribute('data-theme', dark ? 'dark' : 'light');
      root.style.colorScheme = dark ? 'dark' : 'light';
      if (btn) btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    }
    sync();
    if (btn) {
      btn.addEventListener('click', () => {
        root.classList.add('theme-anim');
        root.classList.toggle('dark-mode');
        const dark = root.classList.contains('dark-mode');
        try { localStorage.setItem(KEY, dark ? '1' : '0'); } catch (e) {}
        sync();
        setTimeout(() => root.classList.remove('theme-anim'), 350);
      });
    }
  }

  function initCurrencyDropdown() {
    const btn = document.getElementById('currencyDropdownBtn');
    const menu = document.getElementById('currencyDropdownMenu');
    if (!btn || !menu) return;

    function updateCurrencyUI() {
      const codeEl = document.getElementById('currencyBtnCode');
      const iconEl = document.getElementById('currencyBtnIcon');
      if (codeEl) codeEl.textContent = activeCurrency;
      if (iconEl) {
        iconEl.className = activeCurrency === 'USDT' ? 'fas fa-dollar-sign' : (activeCurrency === 'INR' ? 'fas fa-indian-rupee-sign' : 'fas fa-bangladeshi-taka-sign');
      }
      menu.querySelectorAll('.currency-menu-item').forEach(item => {
        item.classList.toggle('active', item.getAttribute('data-currency') === activeCurrency);
      });
      document.querySelectorAll('[data-bdt-amount]').forEach(el => {
        el.textContent = formatMoney(el.getAttribute('data-bdt-amount'));
      });
      if (selectedPackage) updateOrderModalPrice();
    }

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      menu.classList.toggle('show');
    });
    document.addEventListener('click', (e) => {
      if (!menu.contains(e.target) && !btn.contains(e.target)) menu.classList.remove('show');
    });
    menu.querySelectorAll('.currency-menu-item').forEach(item => {
      item.addEventListener('click', () => {
        activeCurrency = item.getAttribute('data-currency') || 'BDT';
        try { localStorage.setItem('ffshopbd_currency', activeCurrency); } catch (e) {}
        menu.classList.remove('show');
        updateCurrencyUI();
      });
    });
    updateCurrencyUI();
  }

  /* ---------- Apply Site Settings (Logo, Name, Notice, Telegram Links, Theme) ---------- */
  function applySiteSettings(data) {
    if (data) siteSettings = { ...siteSettings, ...data };
    const name = siteSettings.site_name || 'FF SHOP BD';
    document.title = `Home - ${name}`;
    document.querySelectorAll('[data-site-name]').forEach(el => { el.textContent = name; });

    if (siteSettings.primary_color) {
      document.documentElement.style.setProperty('--theme-color', siteSettings.primary_color);
      document.documentElement.style.setProperty('--t-accent', siteSettings.primary_color);
    }

    // Logo from Database
    const logoImg = document.getElementById('siteLogoImg');
    const logoFallback = document.getElementById('siteLogoFallback');
    if (siteSettings.logo_url && logoImg) {
      logoImg.src = siteSettings.logo_url;
      logoImg.alt = name;
      logoImg.style.display = 'block';
      if (logoFallback) logoFallback.style.display = 'none';
      logoImg.onerror = () => {
        logoImg.style.display = 'none';
        if (logoFallback) logoFallback.style.display = 'inline-block';
      };
    } else {
      if (logoImg) logoImg.style.display = 'none';
      if (logoFallback) logoFallback.style.display = 'inline-block';
    }

    if (siteSettings.favicon_url) {
      const fav = document.getElementById('site-favicon');
      if (fav) fav.href = siteSettings.favicon_url;
    }

    // Running Notice
    const noticeSec = document.getElementById('noticeSection');
    const noticeBadge = document.getElementById('runningNoticeBadge');
    const noticeTxt = document.getElementById('runningNoticeText');
    const noticeDup = document.getElementById('runningNoticeTextDup');
    const noticeTrack = document.getElementById('runningNoticeTrack');
    if (!siteSettings.notice_text && noticeSec) {
      noticeSec.style.display = 'none';
    } else {
      if (noticeSec) noticeSec.style.display = 'block';
      if (noticeBadge) noticeBadge.textContent = siteSettings.notice_badge || 'NOTICE';
      if (noticeTxt) noticeTxt.textContent = siteSettings.notice_text;
      if (noticeDup) noticeDup.textContent = siteSettings.notice_text;
      if (noticeTrack) {
        const len = (siteSettings.notice_text || '').length;
        noticeTrack.style.setProperty('--notice-duration', Math.max(14, len * 0.25) + 's');
        noticeTrack.classList.add('is-ready');
      }
    }

    // Telegram Links
    const ch = (siteSettings.telegram_channel || '@asmods_official').replace(/^@/, '');
    const ow = (siteSettings.telegram_owner || '@as_owner99').replace(/^@/, '');
    document.querySelectorAll('[data-tg-channel-href]').forEach(a => a.href = `https://t.me/${ch}`);
    document.querySelectorAll('[data-tg-channel-text]').forEach(el => el.textContent = `@${ch}`);
    document.querySelectorAll('[data-tg-owner-href]').forEach(a => a.href = `https://t.me/${ow}`);
    document.querySelectorAll('[data-tg-owner-text]').forEach(el => el.textContent = `@${ow}`);

    // Popup copy & visibility
    const popTitle = document.getElementById('ffpTgTitle');
    const popDesc = document.getElementById('ffpTgDescription');
    if (popTitle && siteSettings.popup_title) popTitle.textContent = siteSettings.popup_title;
    if (popDesc && siteSettings.popup_description) popDesc.textContent = siteSettings.popup_description;
    if (siteSettings.show_tg_popup) initTelegramPopup();

    // Activity visibility
    const actSec = document.getElementById('activitySection');
    if (actSec) actSec.style.display = siteSettings.show_activity === false ? 'none' : 'block';

    const fy = document.getElementById('footerYear');
    if (fy) fy.textContent = new Date().getFullYear();
  }

  /* ---------- Hero Slider (Dynamic from Supabase banners table) ---------- */
  function renderBanners(banners) {
    const sec = document.getElementById('heroSliderSection');
    const vp = document.getElementById('heroSliderViewport');
    const dotsWrap = document.getElementById('heroSliderDots');
    const prevBtn = document.getElementById('sliderPrevBtn');
    const nextBtn = document.getElementById('sliderNextBtn');
    if (!vp || !sec) return;

    allBanners = banners || [];
    if (!allBanners.length) {
      sec.style.display = 'none';
      return;
    }
    sec.style.display = 'block';

    vp.innerHTML = allBanners.map((b, i) => {
      const img = `<img src="${esc(b.image_url)}" class="slider-image" alt="${esc(b.title || 'Banner ' + (i + 1))}" loading="${i === 0 ? 'eager' : 'lazy'}" draggable="false">`;
      const inner = b.link_url
        ? `<a href="${esc(b.link_url)}" target="_blank" rel="noopener" class="hero-slider__link" draggable="false">${img}</a>`
        : `<div class="hero-slider__link">${img}</div>`;
      return `<div class="hero-slider__slide" role="group" aria-label="${i + 1} / ${allBanners.length}">${inner}</div>`;
    }).join('');

    if (allBanners.length > 1) {
      if (prevBtn) prevBtn.style.display = '';
      if (nextBtn) nextBtn.style.display = '';
      dotsWrap.innerHTML = allBanners.map((_, i) => `<button type="button" class="hero-slider__dot ${i === 0 ? 'is-active' : ''}" data-slide-idx="${i}" aria-label="Slide ${i + 1}"></button>`).join('');
      bindSliderControls(vp, dotsWrap, prevBtn, nextBtn, allBanners.length);
    } else {
      if (prevBtn) prevBtn.style.display = 'none';
      if (nextBtn) nextBtn.style.display = 'none';
      dotsWrap.innerHTML = '';
    }
  }

  function bindSliderControls(vp, dotsWrap, prevBtn, nextBtn, count) {
    let idx = 0;
    const dots = dotsWrap.querySelectorAll('.hero-slider__dot');
    function mark(i) {
      idx = (i + count) % count;
      dots.forEach((d, k) => d.classList.toggle('is-active', k === idx));
    }
    function go(i) {
      mark(i);
      vp.scrollTo({ left: idx * (vp.clientWidth || 1), behavior: 'smooth' });
    }
    function restart() {
      clearInterval(sliderAutoTimer);
      sliderAutoTimer = setInterval(() => go(idx + 1), 5000);
    }
    if (prevBtn) prevBtn.onclick = () => { go(idx - 1); restart(); };
    if (nextBtn) nextBtn.onclick = () => { go(idx + 1); restart(); };
    dots.forEach((d, k) => d.onclick = () => { go(k); restart(); });
    vp.onscroll = () => {
      const w = vp.clientWidth || 1;
      mark(Math.round(vp.scrollLeft / w));
    };
    restart();
  }

  /* ---------- Categories & Packages (100% Database-Driven) ---------- */
  function renderCatalog() {
    const chipsWrap = document.getElementById('categoryChips');
    const catalogWrap = document.getElementById('catalogContainer');
    const tagsWrap = document.getElementById('footerCategoryTags');
    if (!chipsWrap || !catalogWrap) return;

    const activePkgs = allPackages.filter(p => p.is_active !== false);
    const activeCats = allCategories.filter(c => c.is_active !== false);

    // Count packages per category
    const countByCat = {};
    activePkgs.forEach(p => {
      const cid = String(p.category_id || 'uncategorized');
      countByCat[cid] = (countByCat[cid] || 0) + 1;
    });

    // Build Category Filter Chips
    let chipsHtml = `
      <button type="button" class="ff-cat ${activeCategorySlug === 'all' ? 'is-active' : ''}" data-cat-slug="all" data-cat-label="All Packages">
        <span class="ff-cat-icon ff-cat-icon--all">${getCategoryIconSvg('all')}</span>
        <span class="ff-cat-name">All Packages</span>
        <span class="ff-cat-count">${activePkgs.length}</span>
      </button>`;

    activeCats.forEach(cat => {
      const cnt = countByCat[String(cat.id)] || 0;
      chipsHtml += `
        <button type="button" class="ff-cat ${activeCategorySlug === cat.slug ? 'is-active' : ''}" data-cat-slug="${esc(cat.slug)}" data-cat-label="${esc(cat.name)}">
          <span class="ff-cat-icon ${getIconBgClass(cat.icon_type)}">${getCategoryIconSvg(cat.icon_type)}</span>
          <span class="ff-cat-name">${esc(cat.name)}</span>
          <span class="ff-cat-count">${cnt}</span>
        </button>`;
    });
    chipsWrap.innerHTML = chipsHtml;

    chipsWrap.querySelectorAll('.ff-cat').forEach(btn => {
      btn.addEventListener('click', () => {
        setCategoryFilter(btn.getAttribute('data-cat-slug'), btn.getAttribute('data-cat-label'));
      });
    });

    const clearBtn = document.getElementById('categoryClearBtn');
    if (clearBtn) clearBtn.onclick = () => setCategoryFilter('all', 'All Packages');

    // Update Footer SEO tags with real categories
    if (tagsWrap && activeCats.length) {
      tagsWrap.innerHTML = activeCats.map(c => `<span>${esc(c.name)}</span>`).join('') + '<span>24/7 Support</span>';
    }

    // Empty state if admin hasn't added packages yet
    if (!activePkgs.length) {
      catalogWrap.innerHTML = `
        <div class="ff-setup-banner">
          <h3 style="margin:0 0 8px;">No Packages Added Yet</h3>
          <p style="color:var(--t-muted);margin:0 0 16px;font-size:14px;">Login to your Admin Panel to add Categories, Banners, Logo, and Packages (Free Fire Like, Diamond Topup, Guild Glory).</p>
          <a href="/admin.html" class="ff-btn" style="display:inline-block;width:auto;padding:10px 22px;">Open Admin Panel</a>
        </div>`;
      return;
    }

    // Group packages under categories
    const sections = [];
    activeCats.forEach(cat => {
      const items = activePkgs.filter(p => String(p.category_id) === String(cat.id));
      if (items.length) sections.push({ cat, items });
    });
    const uncategorized = activePkgs.filter(p => !activeCats.some(c => String(c.id) === String(p.category_id)));
    if (uncategorized.length) {
      sections.push({ cat: { slug: 'other', name: 'Other Packages' }, items: uncategorized });
    }

    catalogWrap.innerHTML = sections.map(({ cat, items }) => {
      const isHidden = activeCategorySlug !== 'all' && activeCategorySlug !== cat.slug;
      return `
        <section class="category-section" data-category="${esc(cat.slug)}" ${isHidden ? 'hidden' : ''}>
          <div class="cat-head">
            <div class="cat-head-l">
              <span class="cat-head-bar" aria-hidden="true"></span>
              <h3>${esc(cat.name)}</h3>
            </div>
            <span class="cat-head-count">${items.length} ${items.length === 1 ? 'item' : 'items'}</span>
          </div>
          <div class="pgrid">
            ${items.map((p, idx) => renderProductCard(p, idx)).join('')}
          </div>
        </section>`;
    }).join('');
  }

  function renderProductCard(p, idx) {
    const status = p.status || 'online';
    const disabled = p.purchase_enabled === false || status === 'offline';
    const variants = Array.isArray(p.variants) ? p.variants : [];
    const minPrice = variants.length ? Math.min(...variants.map(v => Number(v.price) || 0)) : (Number(p.price) || 0);
    const hasPlus = variants.length > 1;
    const statusClass = status === 'maintenance' ? 'pcard-status--maintenance' : (status === 'offline' ? 'pcard-status--offline' : 'pcard-status--online');
    const statusLabel = status === 'maintenance' ? 'MAINTENANCE' : (status === 'offline' ? 'OFFLINE' : 'ONLINE');
    const fallbackImg = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1e1b4b"/><stop offset="100%" stop-color="#ff5e00"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><text x="50%" y="50%" fill="#fff" font-family="sans-serif" font-size="24" font-weight="bold" text-anchor="middle" dominant-baseline="middle">${(p.name || 'FF SHOP BD').slice(0, 22)}</text></svg>`)}`;

    const overlayHtml = status === 'maintenance'
      ? `<span class="pcard-overlay pcard-overlay--maintenance"><span class="pcard-overlay-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14.7 6.3a4.2 4.2 0 0 0-5.4 5.4L3.8 17.2a2 2 0 1 0 2.8 2.8l5.5-5.5a4.2 4.2 0 0 0 5.4-5.4l-2.4 2.4-2.8-2.8 2.4-2.4Z"/></svg></span><strong>UNDER MAINTENANCE</strong><em>Back soon</em></span>`
      : (status === 'offline' ? `<span class="pcard-overlay pcard-overlay--offline"><strong>OUT OF STOCK</strong><em>Currently unavailable</em></span>` : '');

    return `
      <article class="pcard pcard--${esc(status)} ${disabled ? 'is-disabled' : ''}" style="--i:${idx % 5}">
        <a href="javascript:void(0)" class="pcard-media" onclick="openOrderModal('${esc(p.id)}')" aria-label="${esc(p.name)}">
          <img src="${esc(p.image_url || fallbackImg)}" alt="${esc(p.name)}" loading="lazy" onerror="this.src='${fallbackImg}'">
          <span class="pcard-status ${statusClass}"><i aria-hidden="true"></i>${statusLabel}</span>
          ${p.corner_badge ? `<span class="pcard-corner" style="--cb:${esc(p.corner_color || '#ff5e00')}">${esc(p.corner_badge)}</span>` : ''}
          ${overlayHtml}
          <span class="pcard-view" aria-hidden="true"><span>Order Details <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></span>
        </a>
        <div class="pcard-body">
          <a href="javascript:void(0)" class="pcard-title" onclick="openOrderModal('${esc(p.id)}')" title="${esc(p.name)}">${esc(p.name)}</a>
          <div class="pcard-price">
            <span class="pcard-price-label">Price</span>
            <span class="pcard-price-dash">-</span>
            ${p.old_price && Number(p.old_price) > minPrice ? `<del class="pcard-price-was" data-bdt-amount="${Number(p.old_price)}">${formatMoney(p.old_price)}</del>` : ''}
            <span class="pcard-price-value" data-bdt-amount="${minPrice}">${formatMoney(minPrice)}</span>
            ${hasPlus ? '<span class="pcard-price-from">+</span>' : ''}
          </div>
          <a href="javascript:void(0)" class="pcard-cta ${disabled ? 'is-off' : ''}" onclick="${disabled ? 'return false;' : `openOrderModal('${esc(p.id)}')`}">
            <span>${disabled ? 'Purchase Disabled' : 'Order Now'}</span>
            ${disabled ? '' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'}
          </a>
        </div>
      </article>`;
  }

  function setCategoryFilter(slug, label) {
    activeCategorySlug = slug || 'all';
    document.querySelectorAll('#categoryChips .ff-cat').forEach(c => {
      c.classList.toggle('is-active', c.getAttribute('data-cat-slug') === activeCategorySlug);
    });
    document.querySelectorAll('#catalogContainer .category-section').forEach(sec => {
      const show = activeCategorySlug === 'all' || sec.getAttribute('data-category') === activeCategorySlug;
      if (show) sec.removeAttribute('hidden'); else sec.setAttribute('hidden', '');
    });
    const statusBar = document.getElementById('categoryFilterStatus');
    const statusName = document.getElementById('categoryStatusName');
    if (statusBar) {
      if (activeCategorySlug === 'all') statusBar.setAttribute('hidden', '');
      else {
        if (statusName) statusName.textContent = label || activeCategorySlug;
        statusBar.removeAttribute('hidden');
      }
    }
  }

  /* ---------- Recent Purchases & Top Customers (Dynamic from Supabase orders) ---------- */
  async function loadActivityFeed() {
    if (!sb || siteSettings.show_activity === false) return;
    const recentEl = document.getElementById('ffRecentList');
    const boardEl = document.getElementById('ffLeaderboardList');
    const monthBox = document.getElementById('ffMonthTopBox');

    const { data: orders } = await sb
      .from('orders')
      .select('id, customer_name, package_name, variant_label, price, status, created_at')
      .neq('status', 'cancelled')
      .order('created_at', { ascending: false })
      .limit(50);

    const list = orders || [];
    const gradients = [
      'linear-gradient(135deg,#ff5e00,#ea580c)',
      'linear-gradient(135deg,#6366f1,#4338ca)',
      'linear-gradient(135deg,#10b981,#047857)',
      'linear-gradient(135deg,#ec4899,#be185d)',
      'linear-gradient(135deg,#06b6d4,#0e7490)'
    ];

    if (recentEl) {
      if (!list.length) {
        recentEl.innerHTML = '<div class="ff-empty">No recent orders yet. Be the first to order!</div>';
      } else {
        recentEl.innerHTML = list.slice(0, 5).map((o, i) => `
          <article class="ff-order ${i === 0 ? 'is-fresh' : ''}" style="--i:${i}">
            <div class="ff-avatar" style="background:${gradients[i % gradients.length]}">
              <span>${esc(initials(o.customer_name || 'Guest'))}</span>
              <b class="ff-verified"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></b>
            </div>
            <div class="ff-order-body">
              <div class="ff-order-top">
                <strong class="ff-order-name">${esc(o.customer_name || 'Verified Buyer')}</strong>
                <span class="ff-new-badge">NEW</span>
              </div>
              <div class="ff-order-item">${esc(o.package_name || 'Package')}${o.variant_label ? ' · ' + esc(o.variant_label) : ''}</div>
              <div class="ff-order-time">${timeAgo(o.created_at)}</div>
            </div>
            <div class="ff-order-price" data-bdt-amount="${Number(o.price) || 0}">${formatMoney(o.price)}</div>
          </article>`).join('');
      }
    }

    // Aggregate top customers
    const totals = {};
    list.forEach(o => {
      const cname = (o.customer_name || 'Guest Buyer').trim();
      if (!totals[cname]) totals[cname] = { name: cname, spent: 0, count: 0 };
      totals[cname].spent += Number(o.price) || 0;
      totals[cname].count += 1;
    });
    const ranked = Object.values(totals).sort((a, b) => b.spent - a.spent).slice(0, 5);

    if (monthBox) {
      if (ranked.length) {
        const top1 = ranked[0];
        monthBox.innerHTML = `
          <div class="ff-month">
            <div class="ff-month-glow"></div>
            <div class="ff-month-tag">TOP CUSTOMER</div>
            <div class="ff-month-main">
              <div class="ff-month-avatar" style="background:${gradients[0]}">
                <span>${esc(initials(top1.name))}</span>
                <b class="ff-month-medal ff-month-medal--1">1</b>
              </div>
              <div class="ff-month-info">
                <div class="ff-month-name">${esc(top1.name)}</div>
                <div class="ff-month-sub">${top1.count} order${top1.count > 1 ? 's' : ''}</div>
              </div>
              <div class="ff-month-amount">
                <small>TOTAL SPENT</small>
                <span data-bdt-amount="${top1.spent}">${formatMoney(top1.spent)}</span>
              </div>
            </div>
          </div>`;
      } else {
        monthBox.innerHTML = '';
      }
    }

    if (boardEl) {
      if (!ranked.length) {
        boardEl.innerHTML = '<div class="ff-empty">Top customer leaderboard will appear automatically as orders arrive.</div>';
      } else {
        const maxSpent = Math.max(ranked[0].spent, 1);
        boardEl.innerHTML = ranked.map((r, i) => `
          <div class="ff-rank ff-rank--${i < 3 ? i + 1 : 'n'}" style="--i:${i}">
            <div class="ff-rank-no">${i + 1}</div>
            <div class="ff-rank-avatar" style="background:${gradients[i % gradients.length]}"><span>${esc(initials(r.name))}</span></div>
            <div class="ff-rank-body">
              <div class="ff-rank-row">
                <strong class="ff-rank-name">${esc(r.name)}</strong>
                <span class="ff-rank-total" data-bdt-amount="${r.spent}">${formatMoney(r.spent)}</span>
              </div>
              <div class="ff-rank-meta">${r.count} order${r.count > 1 ? 's' : ''}</div>
              <div class="ff-bar"><i style="width:${Math.max(12, Math.round((r.spent / maxSpent) * 100))}%"></i></div>
            </div>
          </div>`).join('');
      }
    }
  }

  /* ---------- Order Modal (Variants + UID Check + System Routing) ---------- */
  window.openOrderModal = function (pkgId) {
    const pkg = allPackages.find(p => String(p.id) === String(pkgId));
    if (!pkg) return;
    selectedPackage = pkg;
    verifiedPlayerName = '';

    const variants = Array.isArray(pkg.variants) ? pkg.variants : [];
    selectedVariant = variants.length ? variants[0] : null;

    document.getElementById('order-pkg-title').textContent = pkg.name;
    document.getElementById('order-pkg-desc').textContent = pkg.description || '';

    const badge = document.getElementById('order-pkg-badge');
    const st = pkg.system_type || 'like';
    badge.className = 'ff-badge ' + (st === 'topup' ? 'ff-badge-topup' : st === 'guild' ? 'ff-badge-guild' : st === 'manual' ? 'ff-badge-manual' : 'ff-badge-like');
    badge.textContent = st === 'topup' ? 'Diamond Topup' : st === 'guild' ? 'Guild Glory' : st === 'manual' ? 'Digital Package' : 'FF Like API';

    const vWrap = document.getElementById('order-variants-wrap');
    const vGrid = document.getElementById('order-variants-grid');
    if (variants.length) {
      vWrap.style.display = 'block';
      vGrid.innerHTML = variants.map((v, i) => `
        <button type="button" class="ff-variant-item ${i === 0 ? 'active' : ''}" data-v-idx="${i}">
          <strong>${esc(v.label)}</strong>
          <span>${formatMoney(v.price)}</span>
        </button>`).join('');
      vGrid.querySelectorAll('.ff-variant-item').forEach(btn => {
        btn.addEventListener('click', () => {
          const i = Number(btn.getAttribute('data-v-idx'));
          selectedVariant = variants[i];
          vGrid.querySelectorAll('.ff-variant-item').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          updateOrderModalPrice();
        });
      });
    } else {
      vWrap.style.display = 'none';
      vGrid.innerHTML = '';
    }

    document.getElementById('order-uid-label').textContent = st === 'guild' ? 'Free Fire Guild ID' : 'Free Fire Player UID';
    document.getElementById('order-guild-fields').style.display = st === 'guild' ? 'block' : 'none';
    document.getElementById('order-check-btn').style.display = st === 'guild' ? 'none' : 'inline-block';
    document.getElementById('order-namecheck-result').style.display = 'none';
    document.getElementById('order-status-msg').textContent = '';

    if (currentUser && !document.getElementById('order-customer-name').value) {
      document.getElementById('order-customer-name').value = currentUser.email.split('@')[0];
    }

    updateOrderModalPrice();
    window.updatePaymentInfoBox();
    window.openSpaModal('order');
  };

  function updateOrderModalPrice() {
    if (!selectedPackage) return;
    const price = selectedVariant ? Number(selectedVariant.price) : Number(selectedPackage.price);
    const qty = selectedVariant ? (selectedVariant.qty || '') : (selectedPackage.quantity || '');
    document.getElementById('order-pkg-price').textContent = formatMoney(price);
    document.getElementById('order-pkg-qty-label').textContent = qty ? `Quantity: ${qty}` : '';
  }

  window.updatePaymentInfoBox = function () {
    const method = document.getElementById('order-payment-method').value;
    const infoBox = document.getElementById('order-pay-info');
    if (!infoBox) return;
    if (method === 'manual_bkash' && siteSettings.bkash_number) {
      infoBox.style.display = 'flex';
      infoBox.innerHTML = `<span>bKash Send Money: <strong>${esc(siteSettings.bkash_number)}</strong></span><button type="button" class="ff-copy-btn" onclick="navigator.clipboard?.writeText('${esc(siteSettings.bkash_number)}');this.textContent='Copied!'">Copy</button>`;
    } else if (method === 'manual_nagad' && siteSettings.nagad_number) {
      infoBox.style.display = 'flex';
      infoBox.innerHTML = `<span>Nagad Send Money: <strong>${esc(siteSettings.nagad_number)}</strong></span><button type="button" class="ff-copy-btn" onclick="navigator.clipboard?.writeText('${esc(siteSettings.nagad_number)}');this.textContent='Copied!'">Copy</button>`;
    } else if (method === 'nagorikpay') {
      infoBox.style.display = 'flex';
      infoBox.innerHTML = `<span>NagorikPay auto payment will be activated soon. You can still place a test/manual order.</span>`;
    } else {
      infoBox.style.display = 'none';
    }
  };

  window.checkPlayerUID = async function () {
    const uid = document.getElementById('order-uid-input').value.trim();
    const server = document.getElementById('order-server-input').value;
    const box = document.getElementById('order-namecheck-result');
    if (!uid) { box.style.display = 'block'; box.textContent = 'Please enter a UID first.'; return; }
    box.style.display = 'block';
    box.textContent = 'Checking UID...';
    try {
      const res = await fetch(`/api/namecheck?uid=${encodeURIComponent(uid)}&server=${encodeURIComponent(server)}`);
      if (!res.ok) throw new Error('API not deployed');
      const data = await res.json();
      if (data.ok) {
        verifiedPlayerName = data.nickname || '';
        box.textContent = `✅ Player: ${data.nickname} | Level: ${data.level || 'N/A'} | Region: ${data.region || server}`;
      } else {
        box.textContent = `⚠️ ${data.error || 'Could not verify UID.'}`;
      }
    } catch (e) {
      box.textContent = 'ℹ️ UID recorded. Deploy on Vercel with NAMECHECK_API_URL for live player lookup.';
    }
  };

  window.submitFFOrder = async function () {
    if (!selectedPackage || !sb) return;
    const uid = document.getElementById('order-uid-input').value.trim();
    const server = document.getElementById('order-server-input').value;
    const customerName = document.getElementById('order-customer-name').value.trim() || (currentUser ? currentUser.email.split('@')[0] : 'Guest Buyer');
    const paymentMethod = document.getElementById('order-payment-method').value;
    const trxId = document.getElementById('order-trx-input').value.trim();
    const note = document.getElementById('order-guild-note')?.value.trim() || '';
    const statusEl = document.getElementById('order-status-msg');
    if (!uid) { statusEl.style.color = '#ef4444'; statusEl.textContent = 'Please enter your UID / Guild ID.'; return; }

    const price = selectedVariant ? Number(selectedVariant.price) : Number(selectedPackage.price);
    const qty = selectedVariant ? Number(selectedVariant.qty || 0) : Number(selectedPackage.quantity || 0);
    const variantLabel = selectedVariant ? selectedVariant.label : '';
    const orderCode = 'FFBD-' + Math.floor(100000 + Math.random() * 900000);

    const btn = document.getElementById('order-submit-btn');
    btn.disabled = true;
    btn.textContent = 'Submitting...';
    statusEl.style.color = '#6366f1';
    statusEl.textContent = 'Creating order...';

    // Try Vercel API first; if Vercel env vars aren't configured yet, save directly via Supabase client!
    let created = null;
    let usedApi = false;
    try {
      const res = await fetch('/api/order-create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_code: orderCode,
          package_id: selectedPackage.id,
          variant_label: variantLabel,
          price,
          quantity: qty,
          uid,
          player_nickname: verifiedPlayerName,
          customer_name: customerName,
          server,
          payment_method: paymentMethod,
          trx_id: trxId,
          note,
          user_id: currentUser?.id || null
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.ok) { created = data; usedApi = true; }
      }
    } catch (e) { /* Fallback to direct Supabase insert below */ }

    if (!usedApi) {
      const { data, error } = await sb.from('orders').insert({
        order_code: orderCode,
        user_id: currentUser?.id || null,
        customer_name: customerName,
        package_id: selectedPackage.id,
        package_name: selectedPackage.name,
        variant_label: variantLabel,
        system_type: selectedPackage.system_type,
        target_uid: uid,
        player_nickname: verifiedPlayerName,
        server,
        quantity: qty,
        price,
        payment_method: paymentMethod,
        trx_id: trxId,
        note,
        status: 'pending'
      }).select().single();

      if (error) {
        statusEl.style.color = '#ef4444';
        statusEl.textContent = '❌ Order failed: ' + error.message;
        btn.disabled = false;
        btn.textContent = 'Confirm Order';
        return;
      }
      created = { ok: true, order_code: data.order_code || orderCode, status: data.status };
    }

    // Save last UID locally for quick order tracking
    try { localStorage.setItem('ffshopbd_last_uid', uid); } catch (e) {}
    statusEl.style.color = '#10b981';
    statusEl.textContent = `✅ Order Confirmed! Code: ${created.order_code || orderCode} (${created.status || 'pending'})`;
    btn.disabled = false;
    btn.textContent = 'Confirm Order';
    loadActivityFeed();
  };

  /* ---------- Auth & My Orders ---------- */
  function updateAuthUI() {
    const area = document.getElementById('headerAuthArea');
    if (!area) return;
    if (currentUser) {
      const shortName = currentUser.email.split('@')[0];
      area.innerHTML = `
        <button type="button" class="btn-pro-login header-action-btn mx-1" onclick="openSpaModal('orders')">${esc(shortName)}</button>
        <button type="button" class="btn-register header-action-btn ml-1" onclick="logoutStoreUser()">LOGOUT</button>`;
    } else {
      area.innerHTML = `
        <a href="#login" data-spa-action="login" class="btn-pro-login header-action-btn mx-1">LOGIN</a>
        <a href="#signup" data-spa-action="signup" class="btn-register header-action-btn ml-1">REGISTER</a>`;
      bindSpaLinks();
    }
  }

  window.logoutStoreUser = async function () {
    if (sb) await sb.auth.signOut();
    currentUser = null;
    updateAuthUI();
  };

  window.toggleAuthMode = function () {
    authMode = authMode === 'login' ? 'signup' : 'login';
    updateAuthModalUI();
  };

  function updateAuthModalUI() {
    document.getElementById('auth-modal-title').textContent = authMode === 'login' ? `Login to ${siteSettings.site_name}` : `Create Account — ${siteSettings.site_name}`;
    document.getElementById('auth-submit-btn').textContent = authMode === 'login' ? 'Login' : 'Sign Up';
    document.getElementById('auth-toggle-btn').textContent = authMode === 'login' ? 'Need an account? Sign Up' : 'Already have an account? Login';
  }

  window.handleAuthSubmit = async function () {
    if (!sb) return;
    const email = document.getElementById('auth-email').value.trim();
    const password = document.getElementById('auth-password').value;
    const msg = document.getElementById('auth-status-msg');
    if (!email || !password) { msg.style.color = '#ef4444'; msg.textContent = 'Enter email & password.'; return; }
    msg.style.color = '#6366f1'; msg.textContent = 'Please wait...';
    const res = authMode === 'login'
      ? await sb.auth.signInWithPassword({ email, password })
      : await sb.auth.signUp({ email, password });
    if (res.error) {
      msg.style.color = '#ef4444'; msg.textContent = res.error.message;
    } else {
      currentUser = res.data.user;
      updateAuthUI();
      msg.style.color = '#10b981';
      msg.textContent = authMode === 'login' ? 'Logged in successfully!' : 'Account created!';
      setTimeout(() => window.closeSpaModal('auth'), 700);
    }
  };

  async function loadMyOrders(searchQuery = '') {
    const list = document.getElementById('ff-my-orders-list');
    if (!sb) { list.innerHTML = 'Database not connected.'; return; }
    let query = sb.from('orders').select('*').order('created_at', { ascending: false }).limit(20);

    if (searchQuery) {
      query = query.or(`target_uid.eq.${searchQuery},order_code.eq.${searchQuery}`);
    } else if (currentUser) {
      query = query.eq('user_id', currentUser.id);
    } else {
      const lastUid = localStorage.getItem('ffshopbd_last_uid');
      if (lastUid) {
        document.getElementById('track-uid-input').value = lastUid;
        query = query.eq('target_uid', lastUid);
      } else {
        list.innerHTML = '<div style="color:var(--t-muted);padding:12px 0;">Enter your Free Fire UID or Order Code above (or Login) to track your orders.</div>';
        return;
      }
    }

    const { data, error } = await query;
    if (error || !data || !data.length) {
      list.innerHTML = '<div style="color:var(--t-muted);padding:12px 0;">No orders found.</div>';
      return;
    }
    list.innerHTML = data.map(o => `
      <div style="padding:10px 0;border-bottom:1px solid var(--t-border);display:flex;justify-content:space-between;gap:10px;">
        <div>
          <strong>${esc(o.package_name || 'Package')}${o.variant_label ? ' (' + esc(o.variant_label) + ')' : ''}</strong>
          <div style="color:var(--t-muted);font-size:12px;">Code: ${esc(o.order_code || '#' + o.id)} • UID: ${esc(o.target_uid)} • ${timeAgo(o.created_at)}</div>
        </div>
        <div style="text-align:right;white-space:nowrap;">
          <strong>${formatMoney(o.price)}</strong><br>
          <span class="ff-badge ff-badge-${o.status === 'completed' ? 'topup' : o.status === 'cancelled' ? 'like' : 'guild'}">${esc(o.status)}</span>
        </div>
      </div>`).join('');
  }

  window.trackOrdersByQuery = function () {
    const q = document.getElementById('track-uid-input').value.trim();
    loadMyOrders(q);
  };

  /* ---------- Modals & Telegram Popup ---------- */
  window.openSpaModal = function (name) {
    const el = document.getElementById(`ff-${name}-modal`);
    if (el) el.classList.add('open');
    if (name === 'orders') loadMyOrders();
  };
  window.closeSpaModal = function (name) {
    const el = document.getElementById(`ff-${name}-modal`);
    if (el) el.classList.remove('open');
  };

  function bindSpaLinks() {
    document.querySelectorAll('[data-spa-action]').forEach(el => {
      el.onclick = (e) => {
        e.preventDefault();
        const act = el.getAttribute('data-spa-action');
        if (act === 'login') { authMode = 'login'; updateAuthModalUI(); window.openSpaModal('auth'); }
        else if (act === 'signup') { authMode = 'signup'; updateAuthModalUI(); window.openSpaModal('auth'); }
        else if (act === 'account') {
          if (currentUser) window.openSpaModal('orders');
          else { authMode = 'login'; updateAuthModalUI(); window.openSpaModal('auth'); }
        }
        else if (act === 'orders') window.openSpaModal('orders');
        else if (act === 'contact') window.openSpaModal('contact');
      };
    });
  }

  function initTelegramPopup() {
    const modal = document.getElementById('ffpTelegramModal');
    if (!modal || modal.dataset.inited === '1') return;
    modal.dataset.inited = '1';
    const KEY = 'ffshopbd_tg_popup_dismissed';
    try { if (sessionStorage.getItem(KEY) === '1') return; } catch (e) {}

    function close() {
      modal.classList.remove('ffp-tg-open');
      modal.setAttribute('aria-hidden', 'true');
      try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
      setTimeout(() => { modal.style.display = 'none'; }, 320);
    }
    modal.querySelectorAll('[data-ffp-tg-dismiss]').forEach(b => b.addEventListener('click', close));
    const joinBtn = document.getElementById('ffpTgJoinButton');
    if (joinBtn) joinBtn.addEventListener('click', close);

    setTimeout(() => {
      modal.style.display = 'flex';
      modal.setAttribute('aria-hidden', 'false');
      requestAnimationFrame(() => modal.classList.add('ffp-tg-open'));
    }, 4500);
  }

  /* ---------- Storefront Init ---------- */
  async function bootStore() {
    initThemeToggle();
    initCurrencyDropdown();
    bindSpaLinks();

    sb = await window.FFShopBootstrap.getSupabase();
    if (!sb) {
      document.getElementById('heroSliderSection').style.display = 'none';
      document.getElementById('categorySectionBar').style.display = 'none';
      document.getElementById('catalogContainer').innerHTML = `
        <div class="ff-setup-banner">
          <h3 style="margin:0 0 8px;">⚡ Supabase Setup Required</h3>
          <p style="color:var(--t-muted);font-size:14px;line-height:1.6;">
            Open <strong>app.js</strong> and paste your <code>SUPABASE_URL</code> &amp; <code>SUPABASE_ANON_KEY</code> at the top.<br>
            (Later you can move them to Vercel Environment Variables and set <code>USE_VERCEL_ENV: true</code>.)
          </p>
        </div>`;
      return;
    }

    const { data: { session } } = await sb.auth.getSession();
    currentUser = session?.user || null;
    updateAuthUI();

    // Fetch all dynamic homepage content concurrently from Supabase
    const [settingsRes, bannersRes, categoriesRes, packagesRes] = await Promise.all([
      sb.from('site_settings').select('*').eq('id', 1).maybeSingle(),
      sb.from('banners').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
      sb.from('categories').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
      sb.from('packages').select('*').eq('is_active', true).order('sort_order', { ascending: true })
    ]);

    applySiteSettings(settingsRes.data || null);
    renderBanners(bannersRes.data || []);
    allCategories = categoriesRes.data || [];
    allPackages = packagesRes.data || [];
    renderCatalog();
    loadActivityFeed();
  }

  document.addEventListener('DOMContentLoaded', bootStore);
})();
