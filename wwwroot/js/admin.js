(() => {
  const state = {
    lang: localStorage.getItem('hamza_lang') || 'ar',
    token: sessionStorage.getItem('hamza_admin_token') || '',
    dashboard: null
  };

  const labels = {
    ar: {
      dir: 'rtl',
      langBtn: 'FR',
      backStore: 'العودة للمتجر',
      logout: 'خروج',
      rev: 'إجمالي المبيعات',
      orders: 'إجمالي الطلبات',
      pending: 'طلبات قيد المراجعة',
      products: 'المنتجات المتوفرة',
      saved: 'تم الحفظ بنجاح',
      deleted: 'تم حذف المنتج',
      confirmDelete: 'هل أنت متأكد من حذف هذا المنتج؟'
    },
    fr: {
      dir: 'ltr',
      langBtn: 'العربية',
      backStore: 'Retour boutique',
      logout: 'Déconnexion',
      rev: 'Chiffre d’affaires',
      orders: 'Total commandes',
      pending: 'En attente',
      products: 'Produits actifs',
      saved: 'Enregistré avec succès',
      deleted: 'Produit supprimé',
      confirmDelete: 'Voulez-vous vraiment supprimer ce produit ?'
    }
  };

  const els = {
    loginView: document.getElementById('loginView'),
    dashboardView: document.getElementById('dashboardView'),
    logoutBtn: document.getElementById('logoutBtn'),
    kpiGrid: document.getElementById('kpiGrid'),
    ordersTbody: document.getElementById('ordersTbody'),
    productsTbody: document.getElementById('productsTbody'),
    backdrop: document.getElementById('backdrop'),
    editorModal: document.getElementById('productEditorModal'),
    toast: document.getElementById('toast')
  };

  function L() { return labels[state.lang]; }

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

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => els.toast.classList.remove('show'), 2500);
  }

  function applyLang() {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = L().dir;
    document.getElementById('adminLangBtn').textContent = L().langBtn;
    document.getElementById('backStoreLink').textContent = L().backStore;
    els.logoutBtn.textContent = L().logout;
    if (state.dashboard) renderDashboard();
  }

  async function apiFetch(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }
    const res = await fetch(url, { ...options, headers });
    if (res.status === 401) {
      state.token = '';
      sessionStorage.removeItem('hamza_admin_token');
      showLogin();
      throw new Error('Unauthorized');
    }
    return res;
  }

  function showLogin() {
    els.loginView.style.display = 'block';
    els.dashboardView.style.display = 'none';
    els.logoutBtn.style.display = 'none';
  }

  function showDashboard() {
    els.loginView.style.display = 'none';
    els.dashboardView.style.display = 'block';
    els.logoutBtn.style.display = 'inline-flex';
  }

  async function loadDashboard() {
    if (!state.token) {
      showLogin();
      return;
    }

    try {
      const res = await apiFetch('/api/admin/dashboard');
      if (!res.ok) return;
      state.dashboard = await res.json();
      showDashboard();
      renderDashboard();
    } catch {
      // Handled by apiFetch
    }
  }

  function renderDashboard() {
    const { stats, orders, products, coupons, settings, automation, automationLogs } = state.dashboard;

    els.kpiGrid.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">${esc(L().rev)}</div>
        <div class="kpi-value" style="color:var(--emerald);">${Number(stats.totalRevenue).toFixed(0)} DH</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${esc(L().orders)}</div>
        <div class="kpi-value">${stats.totalOrders}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${esc(L().pending)}</div>
        <div class="kpi-value" style="color:var(--accent-hover);">${stats.pendingOrders}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${esc(L().products)}</div>
        <div class="kpi-value">${stats.totalProducts}</div>
      </div>
    `;

    const statusFilter = document.getElementById('orderStatusFilter').value;
    const filteredOrders = statusFilter === 'all'
      ? orders
      : orders.filter((o) => o.status === statusFilter);

    els.ordersTbody.innerHTML = filteredOrders.map((o) => {
      const itemsSummary = (o.items || [])
        .map((i) => {
          const variantParts = [i.selectedSize, i.selectedColor].filter(Boolean);
          const vText = variantParts.length ? ` (${variantParts.join(' • ')})` : '';
          return `${esc(state.lang === 'ar' ? i.productNameAr : i.productNameFr)}${esc(vText)} ×${i.quantity}`;
        })
        .join('<br>');
      const cleanPhone = String(o.phone || '').replace(/\D/g, '');
      const waPhone = cleanPhone.startsWith('0') ? `212${cleanPhone.slice(1)}` : cleanPhone;

      return `
        <tr>
          <td><strong>${esc(o.orderCode)}</strong><br><small style="color:var(--ink-subtle);">${esc(o.paymentMethod.toUpperCase())}</small></td>
          <td>
            <strong>${esc(o.customerName)}</strong><br>
            <a href="https://wa.me/${encodeURIComponent(waPhone)}" target="_blank" rel="noopener" style="color:var(--emerald); font-weight:700;">
              ${esc(o.phone)} ↗
            </a>
          </td>
          <td><strong>${esc(o.city)}</strong><br><small style="color:var(--ink-muted);">${esc(o.address)}</small></td>
          <td>${itemsSummary}</td>
          <td><strong>${Number(o.total).toFixed(0)} DH</strong>${o.couponCode ? `<br><small style="color:var(--emerald);">${esc(o.couponCode)} (-${Number(o.discountAmount || 0).toFixed(0)})</small>` : ''}</td>
          <td>
            <div style="display:flex; gap:0.4rem; align-items:center;">
              <select class="status-select status-${esc(o.status)}" data-order-status-id="${esc(o.id)}">
                <option value="pending" ${o.status === 'pending' ? 'selected' : ''}>Pending / قيد المراجعة</option>
                <option value="confirmed" ${o.status === 'confirmed' ? 'selected' : ''}>Confirmed / مؤكد</option>
                <option value="shipped" ${o.status === 'shipped' ? 'selected' : ''}>Shipped / في الطريق</option>
                <option value="delivered" ${o.status === 'delivered' ? 'selected' : ''}>Delivered / تم التوصيل</option>
                <option value="cancelled" ${o.status === 'cancelled' ? 'selected' : ''}>Cancelled / ملغى</option>
              </select>
              <button type="button" class="btn btn-dark btn-sm" title="Print Bon de livraison" data-print-order="${esc(o.id)}">🖨️</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    els.productsTbody.innerHTML = products.map((p) => `
      <tr>
        <td><img src="${esc(imgSrc(p.imageUrl))}" class="thumb" alt="" /></td>
        <td><strong>${esc(p.nameAr)}</strong><br><small style="color:var(--ink-muted);">${esc(p.nameFr)}</small></td>
        <td>${esc(p.category)}</td>
        <td><strong>${Number(p.price).toFixed(0)} DH</strong></td>
        <td style="color:${p.stock <= 5 ? 'var(--danger)' : 'var(--emerald)'}; font-weight:700;">${p.stock}</td>
        <td>
          <div style="display:flex; gap:0.4rem;">
            <button type="button" class="btn btn-dark btn-sm" data-edit-prod="${esc(p.id)}">Edit</button>
            <button type="button" class="btn btn-outline btn-sm" style="color:var(--danger); border-color:var(--danger);" data-del-prod="${esc(p.id)}">✕</button>
          </div>
        </td>
      </tr>
    `).join('');

    if (settings) {
      document.getElementById('setStoreName').value = settings.storeName || '';
      document.getElementById('setWhatsapp').value = settings.whatsAppNumber || '';
      document.getElementById('setShippingFee').value = settings.shippingFee ?? 35;
      document.getElementById('setFreeThreshold').value = settings.freeShippingThreshold ?? 300;
      document.getElementById('setAnnAr').value = settings.announcementAr || '';
      document.getElementById('setAnnFr').value = settings.announcementFr || '';
      document.getElementById('setMetaPixel').value = settings.metaPixelId || '';
      document.getElementById('setTiktokPixel').value = settings.tikTokPixelId || '';
      document.getElementById('autoWaDisplay').textContent = settings.whatsAppNumber || '212682971561';
    }

    const couponsTbody = document.getElementById('couponsTbody');
    if (couponsTbody) {
      couponsTbody.innerHTML = (coupons || []).map((c) => `
        <tr>
          <td><strong>${esc(c.code)}</strong></td>
          <td>${esc(c.discountType)}</td>
          <td>${c.discountType === 'freeship' ? 'Free Shipping' : c.discountType === 'percent' ? `${c.value}%` : `${c.value} DH`}</td>
          <td>${Number(c.minOrderAmount).toFixed(0)} DH</td>
          <td>${c.usedCount || 0}</td>
          <td><button type="button" class="btn btn-outline btn-sm" style="color:var(--danger); border-color:var(--danger);" data-del-coupon="${esc(c.id)}">✕</button></td>
        </tr>
      `).join('');
    }

    document.getElementById('webhookUrlDisplay').textContent = `${window.location.origin}/api/whatsapp/webhook`;

    if (automation) {
      document.getElementById('autoAiEnabled').checked = Boolean(automation.aiEnabled);
      document.getElementById('autoAiProvider').value = automation.aiProvider || 'gemini';
      document.getElementById('autoAiModel').value = automation.aiModel || 'gemini-2.5-flash';
      document.getElementById('autoAiPrompt').value = automation.aiSystemPrompt || '';
      document.getElementById('autoWaEnabled').checked = Boolean(automation.whatsAppAutoReplyEnabled);
      document.getElementById('autoWaPhoneId').value = automation.whatsAppPhoneNumberId || '';
      document.getElementById('autoWaVerifyToken').value = automation.whatsAppVerifyToken || '';
      document.getElementById('aiKeyBadge').textContent = automation.hasAiApiKey ? '(✓ مفتاح محفوظ)' : '(النظام المدمج شغال)';
      document.getElementById('waTokenBadge').textContent = automation.hasWhatsAppAccessToken ? '(✓ Token محفوظ)' : '(اختياري لإرسال واتساب أوتوماتيكي)';
    }

    const logsTbody = document.getElementById('automationLogsTbody');
    if (logsTbody) {
      logsTbody.innerHTML = (automationLogs || []).map((log) => `
        <tr>
          <td><strong>${esc(log.channel)}</strong><br><small style="color:var(--ink-subtle);">${esc(log.providerUsed || '')}</small></td>
          <td>${esc(log.recipient)}</td>
          <td style="max-width:210px; white-space:pre-line;">${esc(log.customerMessage)}</td>
          <td style="max-width:280px; white-space:pre-line;">${esc(log.aiReply)}</td>
          <td><span class="status-select status-${log.deliveryStatus === 'sent' || log.deliveryStatus === 'delivered' ? 'delivered' : 'pending'}">${esc(log.deliveryStatus)}</span></td>
        </tr>
      `).join('');
    }
  }

  function openProductEditor(product = null) {
    document.getElementById('editorModalTitle').textContent = product
      ? (state.lang === 'ar' ? 'تعديل منتج' : 'Modifier le produit')
      : (state.lang === 'ar' ? 'إضافة منتج' : 'Ajouter un produit');
    document.getElementById('editProdId').value = product ? product.id : '';
    document.getElementById('prodNameAr').value = product ? product.nameAr : '';
    document.getElementById('prodNameFr').value = product ? product.nameFr : '';
    document.getElementById('prodDescAr').value = product ? product.descriptionAr : '';
    document.getElementById('prodDescFr').value = product ? product.descriptionFr : '';
    document.getElementById('prodCategory').value = product ? product.category : 'electronics';
    document.getElementById('prodPrice').value = product ? product.price : '';
    document.getElementById('prodOldPrice').value = product && product.oldPrice ? product.oldPrice : '';
    document.getElementById('prodStock').value = product ? product.stock : 15;
    document.getElementById('prodBadgeAr').value = product && product.badgeAr ? product.badgeAr : '';
    document.getElementById('prodBadgeFr').value = product && product.badgeFr ? product.badgeFr : '';
    document.getElementById('prodSizes').value = product && product.sizes ? product.sizes.join(', ') : '';
    document.getElementById('prodColors').value = product && product.colors ? product.colors.join(', ') : '';
    document.getElementById('prodImageUrl').value = product ? product.imageUrl : 'images/smartwatch.svg';
    document.getElementById('prodFeatured').checked = product ? Boolean(product.featured) : false;
    document.getElementById('prodImageFile').value = '';

    els.backdrop.classList.add('open');
    els.editorModal.classList.add('open');
  }

  function closeProductEditor() {
    els.editorModal.classList.remove('open');
    els.backdrop.classList.remove('open');
  }

  // Events
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('loginError');
    errEl.textContent = '';
    const pin = document.getElementById('pinInput').value;
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin })
    });

    if (!res.ok) {
      errEl.textContent = 'رمز الدخول غير صحيح / Code PIN incorrect';
      return;
    }

    const data = await res.json();
    state.token = data.token;
    sessionStorage.setItem('hamza_admin_token', state.token);
    await loadDashboard();
  });

  els.logoutBtn.addEventListener('click', () => {
    state.token = '';
    sessionStorage.removeItem('hamza_admin_token');
    showLogin();
  });

  document.getElementById('adminLangBtn').addEventListener('click', () => {
    state.lang = state.lang === 'ar' ? 'fr' : 'ar';
    localStorage.setItem('hamza_lang', state.lang);
    applyLang();
  });

  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-tab]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.getAttribute('data-tab');
      document.getElementById('ordersPanel').style.display = tab === 'orders' ? 'block' : 'none';
      document.getElementById('productsPanel').style.display = tab === 'products' ? 'block' : 'none';
      document.getElementById('couponsPanel').style.display = tab === 'coupons' ? 'block' : 'none';
      document.getElementById('automationPanel').style.display = tab === 'automation' ? 'block' : 'none';
      document.getElementById('settingsPanel').style.display = tab === 'settings' ? 'block' : 'none';
    });
  });

  document.getElementById('orderStatusFilter').addEventListener('change', renderDashboard);
  document.getElementById('refreshAdminBtn').addEventListener('click', loadDashboard);

  els.ordersTbody.addEventListener('change', async (e) => {
    const select = e.target.closest('[data-order-status-id]');
    if (!select) return;
    const id = select.getAttribute('data-order-status-id');
    const res = await apiFetch(`/api/orders/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: select.value })
    });
    if (res.ok) {
      showToast(L().saved);
      await loadDashboard();
    }
  });

  document.getElementById('addProductBtn').addEventListener('click', () => openProductEditor(null));
  document.getElementById('closeEditorBtn').addEventListener('click', closeProductEditor);
  els.backdrop.addEventListener('click', closeProductEditor);

  els.productsTbody.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-edit-prod]');
    if (editBtn) {
      const id = editBtn.getAttribute('data-edit-prod');
      const prod = state.dashboard.products.find((p) => p.id === id);
      if (prod) openProductEditor(prod);
      return;
    }

    const delBtn = e.target.closest('[data-del-prod]');
    if (delBtn) {
      if (!window.confirm(L().confirmDelete)) return;
      const id = delBtn.getAttribute('data-del-prod');
      const res = await apiFetch(`/api/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        showToast(L().deleted);
        await loadDashboard();
      }
    }
  });

  document.getElementById('prodImageFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    const res = await apiFetch('/api/upload', { method: 'POST', body: fd });
    if (res.ok) {
      const data = await res.json();
      document.getElementById('prodImageUrl').value = data.url;
      showToast(L().saved);
    }
  });

  document.getElementById('productEditorForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('editProdId').value;
    const oldVal = document.getElementById('prodOldPrice').value;
    const payload = {
      nameAr: document.getElementById('prodNameAr').value,
      nameFr: document.getElementById('prodNameFr').value,
      descriptionAr: document.getElementById('prodDescAr').value,
      descriptionFr: document.getElementById('prodDescFr').value,
      category: document.getElementById('prodCategory').value,
      price: Number(document.getElementById('prodPrice').value),
      oldPrice: oldVal ? Number(oldVal) : null,
      stock: Number(document.getElementById('prodStock').value),
      imageUrl: document.getElementById('prodImageUrl').value,
      badgeAr: document.getElementById('prodBadgeAr').value || null,
      badgeFr: document.getElementById('prodBadgeFr').value || null,
      featured: document.getElementById('prodFeatured').checked,
      sizes: document.getElementById('prodSizes').value.split(',').map((s) => s.trim()).filter(Boolean),
      colors: document.getElementById('prodColors').value.split(',').map((s) => s.trim()).filter(Boolean)
    };

    const url = id ? `/api/products/${encodeURIComponent(id)}` : '/api/products';
    const method = id ? 'PUT' : 'POST';
    const res = await apiFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      closeProductEditor();
      showToast(L().saved);
      await loadDashboard();
    }
  });

  document.getElementById('settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      storeName: document.getElementById('setStoreName').value,
      whatsAppNumber: document.getElementById('setWhatsapp').value,
      shippingFee: Number(document.getElementById('setShippingFee').value),
      freeShippingThreshold: Number(document.getElementById('setFreeThreshold').value),
      announcementAr: document.getElementById('setAnnAr').value,
      announcementFr: document.getElementById('setAnnFr').value,
      metaPixelId: document.getElementById('setMetaPixel').value || null,
      tikTokPixelId: document.getElementById('setTiktokPixel').value || null,
      newAdminPin: document.getElementById('setNewPin').value || null
    };

    const res = await apiFetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      document.getElementById('setNewPin').value = '';
      showToast(L().saved);
      await loadDashboard();
    }
  });

  document.getElementById('automationForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      aiEnabled: document.getElementById('autoAiEnabled').checked,
      aiProvider: document.getElementById('autoAiProvider').value,
      aiModel: document.getElementById('autoAiModel').value,
      aiApiKey: document.getElementById('autoAiKey').value || null,
      aiSystemPrompt: document.getElementById('autoAiPrompt').value,
      whatsAppAutoReplyEnabled: document.getElementById('autoWaEnabled').checked,
      whatsAppPhoneNumberId: document.getElementById('autoWaPhoneId').value || null,
      whatsAppAccessToken: document.getElementById('autoWaToken').value || null,
      whatsAppVerifyToken: document.getElementById('autoWaVerifyToken').value
    };

    const res = await apiFetch('/api/admin/automation', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      document.getElementById('autoAiKey').value = '';
      document.getElementById('autoWaToken').value = '';
      showToast(L().saved);
      await loadDashboard();
    }
  });

  document.getElementById('testAiBtn').addEventListener('click', async () => {
    const out = document.getElementById('testAiOutput');
    out.style.display = 'block';
    out.textContent = '...';
    const res = await apiFetch('/api/admin/automation/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'السلام عليكم بغيت نسول على الساعة الذكية وثمن التوصيل للدار البيضاء',
        language: state.lang
      })
    });
    const data = await res.json();
    out.textContent = `[${data.provider}]\n${data.reply}`;
  });

  // Printable Bon de Livraison
  els.ordersTbody.addEventListener('click', (e) => {
    const printBtn = e.target.closest('[data-print-order]');
    if (!printBtn) return;
    const id = printBtn.getAttribute('data-print-order');
    const order = (state.dashboard.orders || []).find((o) => o.id === id);
    if (!order) return;

    const w = window.open('', '_blank', 'width=760,height=680');
    if (!w) return;
    const rows = (order.items || []).map((i) => {
      const vText = [i.selectedSize, i.selectedColor].filter(Boolean).join(' / ');
      return `<tr>
        <td>${esc(i.productNameFr)} / ${esc(i.productNameAr)} ${vText ? `(${esc(vText)})` : ''}</td>
        <td>${i.quantity}</td>
        <td>${Number(i.unitPrice).toFixed(0)} DH</td>
        <td>${Number(i.unitPrice * i.quantity).toFixed(0)} DH</td>
      </tr>`;
    }).join('');
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Bon ${esc(order.orderCode)}</title>
      <style>body{font-family:Arial,sans-serif;padding:28px;color:#111}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #ddd;padding:8px;text-align:left}th{background:#f5f5f5}</style>
      </head><body>
      <h2>HAMZA STOR — Bon de Livraison / ورقة التوصيل</h2>
      <p><strong>Code:</strong> ${esc(order.orderCode)} | <strong>Date:</strong> ${new Date(order.createdAt).toLocaleString()}</p>
      <p><strong>Client:</strong> ${esc(order.customerName)} | <strong>Tél:</strong> ${esc(order.phone)}</p>
      <p><strong>Ville:</strong> ${esc(order.city)} | <strong>Adresse:</strong> ${esc(order.address)}</p>
      <table><thead><tr><th>Article</th><th>Qté</th><th>Prix U.</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table>
      <p><strong>Livraison:</strong> ${Number(order.shippingFee).toFixed(0)} DH</p>
      ${order.discountAmount > 0 ? `<p><strong>Réduction (${esc(order.couponCode)}):</strong> -${Number(order.discountAmount).toFixed(0)} DH</p>` : ''}
      <h3>TOTAL À PAYER (COD): ${Number(order.total).toFixed(0)} DH</h3>
      <script>window.onload=function(){window.print();}</script></body></html>`);
    w.document.close();
  });

  // Coupons CRUD
  document.getElementById('couponCreateForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await apiFetch('/api/coupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: document.getElementById('cpnCode').value,
        discountType: document.getElementById('cpnType').value,
        value: Number(document.getElementById('cpnValue').value),
        minOrderAmount: Number(document.getElementById('cpnMin').value)
      })
    });
    if (res.ok) {
      document.getElementById('cpnCode').value = '';
      showToast(L().saved);
      await loadDashboard();
    }
  });

  document.getElementById('couponsTbody').addEventListener('click', async (e) => {
    const delBtn = e.target.closest('[data-del-coupon]');
    if (!delBtn) return;
    const id = delBtn.getAttribute('data-del-coupon');
    const res = await apiFetch(`/api/coupons/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      showToast(L().deleted);
      await loadDashboard();
    }
  });

  applyLang();
  loadDashboard();
})();
