(() => {
  const state = {
    lang: localStorage.getItem('hamza_lang') || 'ar',
    category: 'all',
    search: '',
    sort: 'featured',
    products: [],
    allProducts: [],
    settings: {
      storeName: 'HAMZA STOR',
      whatsAppNumber: '212682971561',
      shippingFee: 35,
      freeShippingThreshold: 300,
      announcementAr: '',
      announcementFr: '',
      aiEnabled: true,
      metaPixelId: null,
      tikTokPixelId: null
    },
    aiHistory: [],
    appliedCoupon: null,
    profile: JSON.parse(localStorage.getItem('hamza_profile') || 'null') || {
      name: '',
      phone: '',
      city: 'Casablanca',
      address: '',
      orderCodes: []
    },
    cart: JSON.parse(localStorage.getItem('hamza_cart') || '[]'),
    wishlist: JSON.parse(localStorage.getItem('hamza_wishlist') || '[]'),
    directOrderItem: null
  };

  const els = {
    announcementBar: document.getElementById('announcementBar'),
    searchInput: document.getElementById('searchInput'),
    langToggleBtn: document.getElementById('langToggleBtn'),
    langToggleLabel: document.getElementById('langToggleLabel'),
    productsGrid: document.getElementById('productsGrid'),
    categoryPills: document.getElementById('categoryPills'),
    sortSelect: document.getElementById('sortSelect'),
    cartCount: document.getElementById('cartCount'),
    cartDrawer: document.getElementById('cartDrawer'),
    cartItemsContainer: document.getElementById('cartItemsContainer'),
    shippingProgress: document.getElementById('shippingProgress'),
    cartSubtotal: document.getElementById('cartSubtotal'),
    cartShipping: document.getElementById('cartShipping'),
    cartTotal: document.getElementById('cartTotal'),
    cartFooter: document.getElementById('cartFooter'),
    backdrop: document.getElementById('backdrop'),
    toast: document.getElementById('toast'),
    footerWhatsappLink: document.getElementById('footerWhatsappLink')
  };

  function t(key) {
    return (window.HAMZA_I18N[state.lang] && window.HAMZA_I18N[state.lang][key]) || key;
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function imgSrc(url) {
    if (!url) return 'images/smartwatch.svg';
    return url.startsWith('/images/') || url.startsWith('/uploads/') ? url.slice(1) : url;
  }

  function formatPrice(value) {
    return `${Number(value).toFixed(0)} ${t('currency')}`;
  }

  function productName(p) {
    return state.lang === 'ar' ? (p.nameAr || p.nameFr) : (p.nameFr || p.nameAr);
  }

  function productDesc(p) {
    return state.lang === 'ar' ? (p.descriptionAr || p.descriptionFr) : (p.descriptionFr || p.descriptionAr);
  }

  function productBadge(p) {
    return state.lang === 'ar' ? p.badgeAr : p.badgeFr;
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => els.toast.classList.remove('show'), 2500);
  }

  function applyLanguage() {
    const dict = window.HAMZA_I18N[state.lang];
    document.documentElement.lang = state.lang;
    document.documentElement.dir = dict.dir;
    document.title = state.lang === 'ar'
      ? 'HAMZA STOR — متجر إلكتروني عصري'
      : 'HAMZA STOR — Boutique en ligne';
    els.langToggleLabel.textContent = dict.langName;

    document.querySelectorAll('[data-i18n]').forEach((node) => {
      const key = node.getAttribute('data-i18n');
      if (dict[key]) node.textContent = dict[key];
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
      const key = node.getAttribute('data-i18n-placeholder');
      if (dict[key]) node.setAttribute('placeholder', dict[key]);
    });

    const announcement = state.lang === 'ar'
      ? state.settings.announcementAr
      : state.settings.announcementFr;
    if (announcement) {
      els.announcementBar.innerHTML = `<span>${esc(state.settings.storeName)}</span> • ${esc(announcement)}`;
    }

    if (els.footerWhatsappLink) {
      els.footerWhatsappLink.href = `https://wa.me/${encodeURIComponent(state.settings.whatsAppNumber)}`;
    }
    const floatingWa = document.getElementById('floatingWaLink');
    if (floatingWa) {
      floatingWa.href = `https://wa.me/${encodeURIComponent(state.settings.whatsAppNumber)}`;
    }

    renderAiChatWelcome();
    renderProducts();
    renderCart();
  }

  async function loadStorefront() {
    const params = new URLSearchParams();
    if (state.category && state.category !== 'all') params.set('category', state.category);
    if (state.search.trim()) params.set('search', state.search.trim());
    if (state.sort) params.set('sort', state.sort);

    const res = await fetch(`/api/storefront?${params.toString()}`);
    if (!res.ok) return;
    const data = await res.json();
    state.products = data.products || [];
    if (state.category === 'all' && !state.search.trim()) {
      state.allProducts = state.products;
    }
    if (data.settings) {
      state.settings = data.settings;
      initPixelsIfConfigured();
    }
    updateProfileHeader();
    applyLanguage();
  }

  function initPixelsIfConfigured() {
    if (window.__hamzaPixelsLoaded) return;
    window.__hamzaPixelsLoaded = true;
    if (state.settings.metaPixelId && !window.fbq) {
      !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
      window.fbq('init', state.settings.metaPixelId);
      window.fbq('track', 'PageView');
    }
    if (state.settings.tikTokPixelId && !window.ttq) {
      !function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.load=function(e){var n="https://analytics.tiktok.com/i18n/pixel/events.js";var a=d.createElement("script");a.type="text/javascript";a.async=!0;a.src=n+"?sdkid="+e+"&lib="+t;var s=d.getElementsByTagName("script")[0];s.parentNode.insertBefore(a,s)};ttq.load(state.settings.tikTokPixelId);ttq.page()}(window,document,'ttq');
    }
  }

  function trackPixel(eventName, payload) {
    try {
      if (window.fbq) window.fbq('track', eventName, payload || {});
      if (window.ttq) window.ttq.track(eventName, payload || {});
    } catch { /* ignore pixel errors */ }
  }

  function renderProducts() {
    if (!state.products.length) {
      els.productsGrid.innerHTML = `<div class="empty-state">${esc(t('noProducts'))}</div>`;
      return;
    }

    els.productsGrid.innerHTML = state.products.map((p) => {
      const name = productName(p);
      const badge = productBadge(p);
      const isWish = state.wishlist.includes(p.id);
      const discount = p.oldPrice && p.oldPrice > p.price
        ? Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100)
        : 0;
      const inStock = p.stock > 0;
      const hasVariants = (p.sizes && p.sizes.length > 0) || (p.colors && p.colors.length > 0);
      const sizeChipsHtml = p.sizes && p.sizes.length
        ? `<div class="variant-preview">${p.sizes.map((s) => `<span class="variant-chip">${esc(s)}</span>`).join('')}</div>`
        : '';

      return `
        <article class="product-card">
          <div class="product-media" data-view-id="${esc(p.id)}">
            <img src="${esc(imgSrc(p.imageUrl))}" alt="${esc(name)}" loading="lazy" />
            ${badge ? `<span class="product-badge">${esc(badge)}</span>` : ''}
            ${discount > 0 ? `<span class="discount-badge">-${discount}%</span>` : ''}
            <button type="button" class="wishlist-btn ${isWish ? 'active' : ''}" data-wish-id="${esc(p.id)}" aria-label="Wishlist">
              ♥
            </button>
          </div>
          <div class="product-body">
            <div class="product-meta">
              <span style="color: ${inStock ? 'var(--emerald)' : 'var(--danger)'}; font-weight: 700;">
                ${inStock ? esc(t('inStock')) : esc(t('outOfStock'))}
              </span>
              <span class="rating-pill">★ ${Number(p.rating || 4.8).toFixed(1)} (${p.reviewsCount || 12})</span>
            </div>
            <h3 class="product-title" data-view-id="${esc(p.id)}">${esc(name)}</h3>
            ${sizeChipsHtml}
            <div class="price-row">
              <span class="price-now">${esc(formatPrice(p.price))}</span>
              ${p.oldPrice ? `<span class="price-old">${esc(formatPrice(p.oldPrice))}</span>` : ''}
            </div>
            <div class="card-actions">
              <button type="button" class="btn btn-dark btn-sm" ${hasVariants ? `data-view-id="${esc(p.id)}"` : `data-add-id="${esc(p.id)}"`} ${!inStock ? 'disabled' : ''}>
                ${hasVariants ? esc(t('chooseOptions')) : esc(t('addToCart'))}
              </button>
              <button type="button" class="btn btn-gold btn-sm" ${hasVariants ? `data-view-id="${esc(p.id)}"` : `data-quick-id="${esc(p.id)}"`} ${!inStock ? 'disabled' : ''}>
                ${esc(t('orderNow'))}
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  function saveCart() {
    localStorage.setItem('hamza_cart', JSON.stringify(state.cart));
  }

  function itemKey(productId, selectedSize = null, selectedColor = null) {
    return `${productId}__${selectedSize || ''}__${selectedColor || ''}`;
  }

  function formatVariantLabel(item) {
    const parts = [item.selectedSize, item.selectedColor].filter(Boolean);
    return parts.length ? ` (${parts.join(' • ')})` : '';
  }

  function addToCart(productId, qty = 1, openDrawer = false, selectedSize = null, selectedColor = null) {
    const product = state.products.find((p) => p.id === productId) || state.allProducts.find((p) => p.id === productId);
    if (!product || product.stock <= 0) return;

    const key = itemKey(productId, selectedSize, selectedColor);
    const existing = state.cart.find((item) => (item.cartKey || itemKey(item.productId, item.selectedSize, item.selectedColor)) === key);
    if (existing) {
      existing.quantity = Math.min(product.stock, existing.quantity + qty);
    } else {
      state.cart.push({
        cartKey: key,
        productId: product.id,
        nameAr: product.nameAr,
        nameFr: product.nameFr,
        price: product.price,
        imageUrl: product.imageUrl,
        maxStock: product.stock,
        selectedSize: selectedSize || null,
        selectedColor: selectedColor || null,
        quantity: Math.min(product.stock, qty)
      });
    }

    saveCart();
    renderCart();
    trackPixel('AddToCart', { value: product.price * qty, currency: 'MAD' });
    showToast(t('addedToast'));
    if (openDrawer) openCartDrawer();
  }

  function computeTotals(items, coupon = null) {
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const threshold = Number(state.settings.freeShippingThreshold || 300);
    const fee = Number(state.settings.shippingFee || 35);
    let shipping = subtotal === 0 || subtotal >= threshold ? 0 : fee;
    let discount = 0;

    if (coupon && coupon.valid) {
      discount = Number(coupon.discountAmount || 0);
      if (coupon.freeShipping) shipping = 0;
    }

    const total = Math.max(0, subtotal - discount) + shipping;
    return { subtotal, discount, shipping, total, threshold };
  }

  function renderCart() {
    const totalCount = state.cart.reduce((sum, item) => sum + item.quantity, 0);
    els.cartCount.textContent = totalCount;

    const { subtotal, shipping, total, threshold } = computeTotals(state.cart);
    const pct = Math.min(100, Math.round((subtotal / Math.max(1, threshold)) * 100));

    if (subtotal >= threshold && subtotal > 0) {
      els.shippingProgress.innerHTML = `
        <div style="color: var(--emerald); font-weight: 700;">${esc(t('freeShippingUnlocked'))}</div>
        <div class="progress-track"><div class="progress-fill" style="width: 100%;"></div></div>
      `;
    } else {
      const remaining = Math.max(0, threshold - subtotal).toFixed(0);
      els.shippingProgress.innerHTML = `
        <div>${esc(t('freeShippingRemaining').replace('{amount}', remaining))}</div>
        <div class="progress-track"><div class="progress-fill" style="width: ${pct}%;"></div></div>
      `;
    }

    if (!state.cart.length) {
      els.cartItemsContainer.innerHTML = `<div class="empty-state">${esc(t('cartEmpty'))}</div>`;
      els.cartFooter.style.display = 'none';
      return;
    }

    els.cartFooter.style.display = 'block';
    els.cartItemsContainer.innerHTML = state.cart.map((item) => {
      const title = state.lang === 'ar' ? item.nameAr : item.nameFr;
      const key = item.cartKey || itemKey(item.productId, item.selectedSize, item.selectedColor);
      const variantText = formatVariantLabel(item);
      return `
        <div class="cart-item">
          <img src="${esc(imgSrc(item.imageUrl))}" alt="${esc(title)}" />
          <div>
            <div style="display:flex; justify-content:space-between; gap:0.5rem;">
              <strong style="font-size:0.93rem;">${esc(title)}<small style="color:var(--ink-muted); font-weight:600;">${esc(variantText)}</small></strong>
              <button type="button" class="close-btn" style="width:26px;height:26px;font-size:0.85rem;" data-remove-key="${esc(key)}">✕</button>
            </div>
            <div style="color:var(--accent-hover); font-weight:800; margin:0.25rem 0 0.45rem;">${esc(formatPrice(item.price))}</div>
            <div class="qty-controls">
              <button type="button" data-qty-delta="-1" data-qty-key="${esc(key)}">−</button>
              <span>${item.quantity}</span>
              <button type="button" data-qty-delta="1" data-qty-key="${esc(key)}">+</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    els.cartSubtotal.textContent = formatPrice(subtotal);
    els.cartShipping.textContent = shipping === 0 ? t('free') : formatPrice(shipping);
    els.cartTotal.textContent = formatPrice(total);
  }

  function openCartDrawer() {
    closeAllModals();
    els.backdrop.classList.add('open');
    els.cartDrawer.classList.add('open');
  }

  function closeCartDrawer() {
    els.cartDrawer.classList.remove('open');
    if (!document.querySelector('.modal.open')) {
      els.backdrop.classList.remove('open');
    }
  }

  function openModal(id) {
    closeCartDrawer();
    els.backdrop.classList.add('open');
    document.getElementById(id).classList.add('open');
  }

  function closeAllModals() {
    document.querySelectorAll('.modal.open').forEach((m) => m.classList.remove('open'));
    if (!els.cartDrawer.classList.contains('open')) {
      els.backdrop.classList.remove('open');
    }
  }

  function openProductDetail(productId) {
    const p = state.products.find((x) => x.id === productId) || state.allProducts.find((x) => x.id === productId);
    if (!p) return;

    const name = productName(p);
    const desc = productDesc(p);
    const inStock = p.stock > 0;
    const sizes = p.sizes || [];
    const colors = p.colors || [];
    let selectedSize = sizes.length ? sizes[0] : null;
    let selectedColor = colors.length ? colors[0] : null;

    const sizesHtml = sizes.length ? `
      <div class="variant-group">
        <span class="variant-group-label">${esc(t('sizeLabel'))}</span>
        <div class="variant-pills" id="detailSizes">
          ${sizes.map((s, idx) => `<button type="button" class="variant-pill ${idx === 0 ? 'active' : ''}" data-size-val="${esc(s)}">${esc(s)}</button>`).join('')}
        </div>
      </div>
    ` : '';

    const colorsHtml = colors.length ? `
      <div class="variant-group">
        <span class="variant-group-label">${esc(t('colorLabel'))}</span>
        <div class="variant-pills" id="detailColors">
          ${colors.map((c, idx) => `<button type="button" class="variant-pill ${idx === 0 ? 'active' : ''}" data-color-val="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>
      </div>
    ` : '';

    document.getElementById('detailModalTitle').textContent = name;
    document.getElementById('detailModalBody').innerHTML = `
      <div class="detail-grid">
        <img src="${esc(imgSrc(p.imageUrl))}" alt="${esc(name)}" class="detail-img" />
        <div style="display:flex; flex-direction:column; gap:0.85rem;">
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <span class="rating-pill">★ ${Number(p.rating || 4.8).toFixed(1)} (${p.reviewsCount || 12})</span>
            <span style="font-weight:700; color:${inStock ? 'var(--emerald)' : 'var(--danger)'}">
              ${inStock ? `${esc(t('inStock'))} (${p.stock})` : esc(t('outOfStock'))}
            </span>
          </div>
          <div class="price-row" style="margin:0;">
            <span class="price-now" style="font-size:1.5rem;">${esc(formatPrice(p.price))}</span>
            ${p.oldPrice ? `<span class="price-old">${esc(formatPrice(p.oldPrice))}</span>` : ''}
          </div>
          <p style="margin:0; color:var(--ink-muted); font-size:0.95rem;">${esc(desc)}</p>

          ${sizesHtml}
          ${colorsHtml}

          <div style="display:flex; align-items:center; gap:0.75rem; margin-top:0.25rem;">
            <div class="qty-controls">
              <button type="button" id="detailQtyMinus">−</button>
              <span id="detailQtyVal">1</span>
              <button type="button" id="detailQtyPlus">+</button>
            </div>
          </div>

          <div style="display:grid; gap:0.6rem; margin-top:auto;">
            <button type="button" class="btn btn-gold" id="detailOrderNowBtn" ${!inStock ? 'disabled' : ''}>
              ${esc(t('orderNow'))} — ${esc(t('trust1Title'))}
            </button>
            <button type="button" class="btn btn-dark" id="detailAddCartBtn" ${!inStock ? 'disabled' : ''}>
              ${esc(t('addToCart'))}
            </button>
            <button type="button" class="btn btn-whatsapp" id="detailWaBtn" ${!inStock ? 'disabled' : ''}>
              ${esc(t('orderWhatsapp'))}
            </button>
          </div>
        </div>
      </div>
    `;

    const sizeBox = document.getElementById('detailSizes');
    if (sizeBox) {
      sizeBox.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-size-val]');
        if (!btn) return;
        sizeBox.querySelectorAll('.variant-pill').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        selectedSize = btn.getAttribute('data-size-val');
      });
    }

    const colorBox = document.getElementById('detailColors');
    if (colorBox) {
      colorBox.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-color-val]');
        if (!btn) return;
        colorBox.querySelectorAll('.variant-pill').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        selectedColor = btn.getAttribute('data-color-val');
      });
    }

    let qty = 1;
    const qtyEl = document.getElementById('detailQtyVal');
    document.getElementById('detailQtyMinus').onclick = () => {
      qty = Math.max(1, qty - 1);
      qtyEl.textContent = qty;
    };
    document.getElementById('detailQtyPlus').onclick = () => {
      qty = Math.min(Math.max(1, p.stock), qty + 1);
      qtyEl.textContent = qty;
    };
    document.getElementById('detailAddCartBtn').onclick = () => {
      addToCart(p.id, qty, true, selectedSize, selectedColor);
      closeAllModals();
    };
    document.getElementById('detailOrderNowBtn').onclick = () => {
      openCheckoutForItems([{
        productId: p.id,
        nameAr: p.nameAr,
        nameFr: p.nameFr,
        price: p.price,
        imageUrl: p.imageUrl,
        selectedSize,
        selectedColor,
        quantity: qty
      }], true);
    };
    document.getElementById('detailWaBtn').onclick = () => {
      const vText = formatVariantLabel({ selectedSize, selectedColor });
      const msg = state.lang === 'ar'
        ? `السلام عليكم HAMZA STOR، بغيت نطلب:\n• ${p.nameAr}${vText} × ${qty}\nالثمن: ${formatPrice(p.price * qty)}`
        : `Bonjour HAMZA STOR, je souhaite commander :\n• ${p.nameFr}${vText} × ${qty}\nPrix : ${formatPrice(p.price * qty)}`;
      window.open(`https://wa.me/${encodeURIComponent(state.settings.whatsAppNumber)}?text=${encodeURIComponent(msg)}`, '_blank');
    };

    openModal('productModal');
  }

  function renderCheckoutSummary(items) {
    const { subtotal, discount, shipping, total } = computeTotals(items, state.appliedCoupon);
    const lines = items.map((i) => {
      const title = state.lang === 'ar' ? i.nameAr : i.nameFr;
      const vText = formatVariantLabel(i);
      return `<div class="summary-row"><span>${esc(title)}${esc(vText)} × ${i.quantity}</span><span>${esc(formatPrice(i.price * i.quantity))}</span></div>`;
    }).join('');

    document.getElementById('checkoutSummaryBox').innerHTML = `
      ${lines}
      ${discount > 0 ? `<div class="summary-row" style="color:var(--emerald); font-weight:700;"><span>${esc(t('discountLabel'))} (${esc(state.appliedCoupon.code)})</span><span>-${esc(formatPrice(discount))}</span></div>` : ''}
      <div class="summary-row"><span>${esc(t('shipping'))}</span><span>${shipping === 0 ? esc(t('free')) : esc(formatPrice(shipping))}</span></div>
      <div class="summary-row total" style="margin-bottom:0;"><span>${esc(t('total'))}</span><span>${esc(formatPrice(total))}</span></div>
    `;
  }

  function openCheckoutForItems(items, isDirect = false) {
    if (!items.length) return;
    state.directOrderItem = isDirect ? items : null;
    state.appliedCoupon = null;
    if (!document.getElementById('checkoutForm')) {
      window.location.reload();
      return;
    }
    const couponInput = document.getElementById('couponInput');
    const couponMsg = document.getElementById('couponStatusMsg');
    if (couponInput) couponInput.value = '';
    if (couponMsg) couponMsg.textContent = '';

    // Auto-fill checkout fields from saved customer profile
    if (state.profile) {
      if (state.profile.name && !document.getElementById('custName').value) {
        document.getElementById('custName').value = state.profile.name;
      }
      if (state.profile.phone && !document.getElementById('custPhone').value) {
        document.getElementById('custPhone').value = state.profile.phone;
      }
      if (state.profile.city) {
        document.getElementById('custCity').value = state.profile.city;
      }
      if (state.profile.address && !document.getElementById('custAddress').value) {
        document.getElementById('custAddress').value = state.profile.address;
      }
    }

    renderCheckoutSummary(items);
    openModal('checkoutModal');
  }

  async function submitOrder(paymentMethod) {
    const items = state.directOrderItem || state.cart;
    if (!items.length) return;

    const customerName = document.getElementById('custName').value.trim();
    const phone = document.getElementById('custPhone').value.trim();
    const city = document.getElementById('custCity').value;
    const address = document.getElementById('custAddress').value.trim();
    const notes = document.getElementById('custNotes').value.trim();

    if (!customerName || !phone || !address) {
      document.getElementById('checkoutForm').reportValidity();
      return;
    }

    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName,
        phone,
        city,
        address,
        notes,
        paymentMethod,
        language: state.lang,
        couponCode: state.appliedCoupon ? state.appliedCoupon.code : null,
        items: items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          selectedSize: i.selectedSize || null,
          selectedColor: i.selectedColor || null
        }))
      })
    });

    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Error submitting order');
      return;
    }

    // Persist customer profile + order code for convenient profile history
    state.profile = {
      name: customerName,
      phone,
      city,
      address,
      orderCodes: Array.from(new Set([data.orderCode, ...(state.profile.orderCodes || [])])).slice(0, 15)
    };
    localStorage.setItem('hamza_profile', JSON.stringify(state.profile));
    updateProfileHeader();
    trackPixel('Purchase', { value: data.total, currency: 'MAD' });

    if (!state.directOrderItem) {
      state.cart = [];
      saveCart();
      renderCart();
    }
    state.directOrderItem = null;
    state.appliedCoupon = null;
    await loadStorefront();

    const itemsText = data.items.map((i) => {
      const vText = formatVariantLabel(i);
      return `• ${state.lang === 'ar' ? i.productNameAr : i.productNameFr}${vText} x${i.quantity}`;
    }).join('\n');
    const waMsg = `طلب جديد ${data.orderCode} - HAMZA STOR\nالاسم: ${data.customerName}\nالهاتف: ${data.phone}\nالمدينة: ${data.city}\nالعنوان: ${data.address}\n${itemsText}\nالمجموع: ${data.total} DH`;
    const waOwnerUrl = `https://wa.me/${encodeURIComponent(state.settings.whatsAppNumber)}?text=${encodeURIComponent(waMsg)}`;

    if (paymentMethod === 'whatsapp') {
      window.open(waOwnerUrl, '_blank');
    }

    const aiReplyHtml = data.aiConfirmationReply
      ? `<div class="ai-reply-card"><strong>${esc(t('aiOrderReplyTitle'))}</strong><div style="margin-top:0.35rem;">${esc(data.aiConfirmationReply)}</div></div>`
      : '';

    const waSentBadge = data.whatsAppDeliveryStatus === 'sent'
      ? `<div style="color:var(--emerald); font-weight:700; font-size:0.86rem; margin-bottom:0.65rem;">${esc(t('waSentBadge'))}</div>`
      : '';

    document.getElementById('checkoutModalBody').innerHTML = `
      <div class="order-success-box">
        <div style="font-size: 2.5rem;">✅</div>
        <h3>${esc(t('orderSuccessTitle'))}</h3>
        <p style="color:var(--ink-muted);">${esc(t('orderSuccessMsg'))}</p>
        <div style="font-size:0.9rem; font-weight:700;">${esc(t('orderCodeLabel'))}</div>
        <div class="order-code-badge">${esc(data.orderCode)}</div>
        ${waSentBadge}
        ${aiReplyHtml}
        <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:0.6rem; margin-top:1rem;">
          <a href="${esc(waOwnerUrl)}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-sm">${esc(t('waOpenOwnerBtn'))}</a>
          <button type="button" class="btn btn-dark btn-sm" onclick="window.location.reload()">OK</button>
        </div>
      </div>
    `;
  }

  function statusLabel(status) {
    const map = {
      pending: t('statusPending'),
      confirmed: t('statusConfirmed'),
      shipped: t('statusShipped'),
      delivered: t('statusDelivered'),
      cancelled: t('statusCancelled')
    };
    return map[status] || status;
  }

  async function searchOrders(query) {
    const container = document.getElementById('trackResults');
    if (!query.trim()) return;
    const res = await fetch(`/api/orders/track/${encodeURIComponent(query.trim())}`);
    const orders = await res.json();

    if (!orders.length) {
      container.innerHTML = `<div class="empty-state" style="padding:1.5rem;">${esc(t('trackNotFound'))}</div>`;
      return;
    }

    const stages = ['pending', 'confirmed', 'shipped', 'delivered'];
    container.innerHTML = orders.map((o) => {
      const idx = stages.indexOf(o.status);
      const isCancelled = o.status === 'cancelled';
      return `
        <div style="padding:1rem; border:1px solid var(--border); border-radius:12px; margin-bottom:0.75rem;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <strong>${esc(o.orderCode)} • ${esc(o.city)}</strong>
            <span style="font-weight:800; color:${isCancelled ? 'var(--danger)' : 'var(--emerald)'};">
              ${esc(statusLabel(o.status))}
            </span>
          </div>
          <div style="font-size:0.85rem; color:var(--ink-muted); margin-top:0.25rem;">
            ${esc(o.customerName)} • ${esc(formatPrice(o.total))}
          </div>
          ${!isCancelled ? `
            <div class="track-steps">
              ${stages.map((s, sIdx) => `<div class="track-step ${sIdx <= idx ? 'done' : ''}">${esc(statusLabel(s))}</div>`).join('')}
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  }

  // Event bindings
  let searchTimer;
  els.searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = els.searchInput.value;
      loadStorefront();
    }, 220);
  });

  els.categoryPills.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-category]');
    if (!btn) return;
    els.categoryPills.querySelectorAll('.pill').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    state.category = btn.getAttribute('data-category');
    loadStorefront();
  });

  els.sortSelect.addEventListener('change', () => {
    state.sort = els.sortSelect.value;
    loadStorefront();
  });

  els.langToggleBtn.addEventListener('click', () => {
    state.lang = state.lang === 'ar' ? 'fr' : 'ar';
    localStorage.setItem('hamza_lang', state.lang);
    applyLanguage();
  });

  els.productsGrid.addEventListener('click', (e) => {
    const wishBtn = e.target.closest('[data-wish-id]');
    if (wishBtn) {
      const id = wishBtn.getAttribute('data-wish-id');
      if (state.wishlist.includes(id)) {
        state.wishlist = state.wishlist.filter((w) => w !== id);
      } else {
        state.wishlist.push(id);
      }
      localStorage.setItem('hamza_wishlist', JSON.stringify(state.wishlist));
      updateProfileHeader();
      renderProducts();
      return;
    }

    const addBtn = e.target.closest('[data-add-id]');
    if (addBtn) {
      addToCart(addBtn.getAttribute('data-add-id'), 1, false);
      return;
    }

    const quickBtn = e.target.closest('[data-quick-id]');
    if (quickBtn) {
      const id = quickBtn.getAttribute('data-quick-id');
      const p = state.products.find((x) => x.id === id);
      if (p) {
        openCheckoutForItems([{
          productId: p.id,
          nameAr: p.nameAr,
          nameFr: p.nameFr,
          price: p.price,
          imageUrl: p.imageUrl,
          quantity: 1
        }], true);
      }
      return;
    }

    const viewEl = e.target.closest('[data-view-id]');
    if (viewEl) {
      openProductDetail(viewEl.getAttribute('data-view-id'));
    }
  });

  els.cartItemsContainer.addEventListener('click', (e) => {
    const removeBtn = e.target.closest('[data-remove-key]');
    if (removeBtn) {
      const key = removeBtn.getAttribute('data-remove-key');
      state.cart = state.cart.filter((i) => (i.cartKey || itemKey(i.productId, i.selectedSize, i.selectedColor)) !== key);
      saveCart();
      renderCart();
      return;
    }

    const qtyBtn = e.target.closest('[data-qty-key]');
    if (qtyBtn) {
      const key = qtyBtn.getAttribute('data-qty-key');
      const delta = Number(qtyBtn.getAttribute('data-qty-delta'));
      const item = state.cart.find((i) => (i.cartKey || itemKey(i.productId, i.selectedSize, i.selectedColor)) === key);
      if (!item) return;
      item.quantity += delta;
      if (item.quantity <= 0) {
        state.cart = state.cart.filter((i) => (i.cartKey || itemKey(i.productId, i.selectedSize, i.selectedColor)) !== key);
      } else if (item.maxStock) {
        item.quantity = Math.min(item.maxStock, item.quantity);
      }
      saveCart();
      renderCart();
    }
  });

  document.getElementById('openCartBtn').addEventListener('click', openCartDrawer);
  document.getElementById('closeCartBtn').addEventListener('click', closeCartDrawer);
  document.getElementById('proceedCheckoutBtn').addEventListener('click', () => {
    openCheckoutForItems(state.cart, false);
  });

  document.getElementById('openTrackBtn').addEventListener('click', () => openModal('trackModal'));
  document.getElementById('heroTrackBtn').addEventListener('click', () => openModal('trackModal'));

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeAllModals());
  });

  els.backdrop.addEventListener('click', () => {
    closeCartDrawer();
    closeAllModals();
  });

  document.getElementById('checkoutForm').addEventListener('submit', (e) => {
    e.preventDefault();
    submitOrder('cod');
  });

  document.getElementById('checkoutWhatsappBtn').addEventListener('click', () => {
    submitOrder('whatsapp');
  });

  document.getElementById('trackForm').addEventListener('submit', (e) => {
    e.preventDefault();
    searchOrders(document.getElementById('trackInput').value);
  });

  // Promo Coupon Validation
  document.getElementById('applyCouponBtn').addEventListener('click', async () => {
    const code = document.getElementById('couponInput').value.trim();
    const msgEl = document.getElementById('couponStatusMsg');
    const items = state.directOrderItem || state.cart;
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const res = await fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, subtotal })
    });
    const data = await res.json();
    if (!res.ok || !data.valid) {
      state.appliedCoupon = null;
      msgEl.style.color = 'var(--danger)';
      msgEl.textContent = data.error || 'Code invalide';
    } else {
      state.appliedCoupon = data;
      msgEl.style.color = 'var(--emerald)';
      msgEl.textContent = data.freeShipping
        ? `✓ ${data.code}: ${t('free')}`
        : `✓ ${data.code}: -${formatPrice(data.discountAmount)}`;
    }
    renderCheckoutSummary(items);
  });

  // Customer Profile logic
  function updateProfileHeader() {
    const labelEl = document.getElementById('profileNavLabel');
    const heroName = document.getElementById('profileHeroName');
    const heroMeta = document.getElementById('profileHeroMeta');
    const avatar = document.getElementById('profileAvatar');
    if (state.profile && state.profile.name) {
      const first = state.profile.name.trim().split(/\s+/)[0];
      const initials = state.profile.name.trim().slice(0, 2).toUpperCase();
      if (labelEl) labelEl.textContent = first;
      if (heroName) heroName.textContent = state.profile.name;
      if (heroMeta) heroMeta.textContent = `${state.profile.city || 'Morocco'} • ${state.profile.phone || ''}`;
      if (avatar) avatar.textContent = initials || 'HS';
    } else {
      if (labelEl) labelEl.textContent = t('profileBtn');
      if (heroName) heroName.textContent = t('profileGuestName');
      if (heroMeta) heroMeta.textContent = 'Morocco • Cash on Delivery';
      if (avatar) avatar.textContent = 'HS';
    }
    const favCountEl = document.getElementById('profileFavsCount');
    const ordCountEl = document.getElementById('profileOrdersCount');
    if (favCountEl) favCountEl.textContent = state.wishlist.length;
    if (ordCountEl) ordCountEl.textContent = (state.profile.orderCodes || []).length;
  }

  async function renderProfileOrders() {
    const box = document.getElementById('profileTabOrders');
    const query = (state.profile && state.profile.phone) ? state.profile.phone : '';
    let orders = [];
    if (query) {
      const res = await fetch(`/api/orders/track/${encodeURIComponent(query)}`);
      if (res.ok) orders = await res.json();
    }
    if (!orders.length && state.profile.orderCodes && state.profile.orderCodes.length) {
      const results = await Promise.all(
        state.profile.orderCodes.slice(0, 5).map((c) => fetch(`/api/orders/track/${encodeURIComponent(c)}`).then((r) => r.ok ? r.json() : []))
      );
      orders = results.flat();
    }
    const ordCountEl = document.getElementById('profileOrdersCount');
    if (ordCountEl) ordCountEl.textContent = orders.length;

    if (!orders.length) {
      box.innerHTML = `<div class="empty-state" style="padding:1.5rem;">${esc(t('profileNoOrders'))}</div>`;
      return;
    }

    box.innerHTML = orders.map((o) => `
      <div style="padding:0.85rem; border:1px solid var(--border); border-radius:12px; margin-bottom:0.65rem;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong>${esc(o.orderCode)} • ${esc(o.city)}</strong>
          <span style="font-weight:800; color:var(--emerald);">${esc(statusLabel(o.status))}</span>
        </div>
        <div style="font-size:0.85rem; color:var(--ink-muted); margin-top:0.25rem;">
          ${(o.items || []).map((i) => `${esc(state.lang === 'ar' ? i.productNameAr : i.productNameFr)} ×${i.quantity}`).join(', ')} • <strong>${esc(formatPrice(o.total))}</strong>
        </div>
      </div>
    `).join('');
  }

  function renderProfileFavorites() {
    const box = document.getElementById('profileTabFavs');
    const favProducts = state.allProducts.filter((p) => state.wishlist.includes(p.id));
    if (!favProducts.length) {
      box.innerHTML = `<div class="empty-state" style="padding:1.5rem;">${esc(t('profileNoFavs'))}</div>`;
      return;
    }
    box.innerHTML = favProducts.map((p) => `
      <div class="fav-item">
        <div class="fav-item-left">
          <img src="${esc(imgSrc(p.imageUrl))}" alt="" />
          <div>
            <strong>${esc(productName(p))}</strong>
            <div style="color:var(--accent-hover); font-weight:800;">${esc(formatPrice(p.price))}</div>
          </div>
        </div>
        <div style="display:flex; gap:0.4rem;">
          <button type="button" class="btn btn-dark btn-sm" data-fav-view="${esc(p.id)}">${esc(t('orderNow'))}</button>
          <button type="button" class="close-btn" data-fav-remove="${esc(p.id)}">✕</button>
        </div>
      </div>
    `).join('');
  }

  document.getElementById('openProfileBtn').addEventListener('click', () => {
    document.getElementById('profName').value = state.profile.name || '';
    document.getElementById('profPhone').value = state.profile.phone || '';
    document.getElementById('profCity').value = state.profile.city || 'Casablanca';
    document.getElementById('profAddress').value = state.profile.address || '';
    updateProfileHeader();
    renderProfileFavorites();
    renderProfileOrders();
    openModal('profileModal');
  });

  document.getElementById('profileTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-profile-tab]');
    if (!btn) return;
    document.querySelectorAll('[data-profile-tab]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.getAttribute('data-profile-tab');
    document.getElementById('profileTabInfo').style.display = tab === 'info' ? 'block' : 'none';
    document.getElementById('profileTabOrders').style.display = tab === 'orders' ? 'block' : 'none';
    document.getElementById('profileTabFavs').style.display = tab === 'favs' ? 'flex' : 'none';
    if (tab === 'orders') renderProfileOrders();
    if (tab === 'favs') renderProfileFavorites();
  });

  document.getElementById('profileForm').addEventListener('submit', (e) => {
    e.preventDefault();
    state.profile = {
      ...state.profile,
      name: document.getElementById('profName').value.trim(),
      phone: document.getElementById('profPhone').value.trim(),
      city: document.getElementById('profCity').value,
      address: document.getElementById('profAddress').value.trim()
    };
    localStorage.setItem('hamza_profile', JSON.stringify(state.profile));
    updateProfileHeader();
    showToast(t('profileSavedToast'));
  });

  document.getElementById('profileTabFavs').addEventListener('click', (e) => {
    const viewBtn = e.target.closest('[data-fav-view]');
    if (viewBtn) {
      openProductDetail(viewBtn.getAttribute('data-fav-view'));
      return;
    }
    const remBtn = e.target.closest('[data-fav-remove]');
    if (remBtn) {
      const id = remBtn.getAttribute('data-fav-remove');
      state.wishlist = state.wishlist.filter((w) => w !== id);
      localStorage.setItem('hamza_wishlist', JSON.stringify(state.wishlist));
      updateProfileHeader();
      renderProfileFavorites();
      renderProducts();
    }
  });

  // Storefront AI Chat Assistant logic
  const aiPanel = document.getElementById('aiChatPanel');
  const aiMessagesEl = document.getElementById('aiChatMessages');
  const aiInputEl = document.getElementById('aiChatInput');

  function renderAiChatMessages() {
    if (!aiMessagesEl) return;
    if (state.aiHistory.length === 0) {
      aiMessagesEl.innerHTML = `<div class="chat-bubble bot">${esc(t('aiWelcome'))}</div>`;
      return;
    }
    aiMessagesEl.innerHTML = state.aiHistory
      .map((turn) => `<div class="chat-bubble ${turn.role === 'user' ? 'user' : 'bot'}">${esc(turn.text)}</div>`)
      .join('');
    aiMessagesEl.scrollTop = aiMessagesEl.scrollHeight;
  }

  function renderAiChatWelcome() {
    renderAiChatMessages();
  }

  async function sendAiMessage(text) {
    const clean = text.trim();
    if (!clean) return;

    state.aiHistory.push({ role: 'user', text: clean });
    renderAiChatMessages();
    aiInputEl.value = '';

    const typingNode = document.createElement('div');
    typingNode.className = 'chat-bubble bot';
    typingNode.textContent = '...';
    aiMessagesEl.appendChild(typingNode);
    aiMessagesEl.scrollTop = aiMessagesEl.scrollHeight;

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          language: state.lang,
          history: state.aiHistory.slice(-6)
        })
      });
      const data = await res.json();
      state.aiHistory.push({ role: 'assistant', text: data.reply || 'OK' });
    } catch {
      state.aiHistory.push({ role: 'assistant', text: 'عذراً، وقع خطأ بسيط. تواصل معنا عبر واتساب.' });
    }
    renderAiChatMessages();
  }

  document.getElementById('toggleAiChatBtn').addEventListener('click', () => {
    aiPanel.classList.toggle('open');
    if (aiPanel.classList.contains('open')) {
      renderAiChatMessages();
      aiInputEl.focus();
    }
  });

  document.getElementById('closeAiChatBtn').addEventListener('click', () => {
    aiPanel.classList.remove('open');
  });

  document.getElementById('aiChatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    sendAiMessage(aiInputEl.value);
  });

  document.querySelectorAll('[data-ai-chip]').forEach((chip) => {
    chip.addEventListener('click', () => {
      sendAiMessage(chip.textContent);
    });
  });

  loadStorefront();
})();
