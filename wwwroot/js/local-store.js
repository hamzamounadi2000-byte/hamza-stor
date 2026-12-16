/**
 * Client-side fallback store engine so HAMZA STOR runs 100% interactively
 * even on static hosting like GitHub Pages (with no .NET backend).
 */
(() => {
  const STORAGE_KEY = 'hamza_static_db_v1';

  const DEFAULT_DB = {
    nextOrderNumber: 1004,
    settings: {
      storeName: 'HAMZA STOR',
      whatsAppNumber: '212682971561',
      shippingFee: 35,
      freeShippingThreshold: 300,
      announcementAr: 'توصيل مجاني ابتداءً من 300 درهم لجميع المدن المغربية • الدفع عند الاستلام',
      announcementFr: 'Livraison gratuite dès 300 DH partout au Maroc • Paiement à la livraison',
      adminPin: 'hamza2026',
      aiEnabled: true,
      metaPixelId: null,
      tikTokPixelId: null
    },
    products: [
      {
        id: 'prod-watch01',
        nameAr: 'ساعة ذكية تيتانيوم برو AMOLED',
        nameFr: 'Montre Connectée Titanium Pro AMOLED',
        descriptionAr: 'ساعة ذكية أنيقة بشاشة AMOLED عالية الدقة، مقاومة للماء IP68، قياس نبضات القلب والنوم، وبطارية تدوم حتى 10 أيام مع مكالمات بلوتوث.',
        descriptionFr: 'Montre connectée élégante avec écran AMOLED HD, étanche IP68, suivi cardiaque et sommeil, appels Bluetooth et autonomie jusqu’à 10 jours.',
        category: 'electronics',
        price: 449,
        oldPrice: 599,
        stock: 18,
        imageUrl: 'images/smartwatch.svg',
        badgeAr: 'الأكثر مبيعاً',
        badgeFr: 'Best-seller',
        featured: true,
        rating: 4.9,
        reviewsCount: 86,
        sizes: [],
        colors: []
      },
      {
        id: 'prod-audio02',
        nameAr: 'سماعات لاسلكية عازلة للضوضاء ANC',
        nameFr: 'Écouteurs Sans Fil ANC Studio',
        descriptionAr: 'صوت نقي بتقنية عزل الضوضاء النشط، علبة شحن سريعة USB-C، مثالية للرياضة والسفر والعمل مع 30 ساعة من التشغيل.',
        descriptionFr: 'Son cristallin avec réduction de bruit active (ANC), boîtier de charge rapide USB-C et jusqu’à 30 heures d’autonomie totale.',
        category: 'electronics',
        price: 289,
        oldPrice: 390,
        stock: 25,
        imageUrl: 'images/earbuds.jpg',
        badgeAr: 'خصم 26%',
        badgeFr: '-26%',
        featured: true,
        rating: 4.8,
        reviewsCount: 64,
        sizes: [],
        colors: []
      },
      {
        id: 'prod-bag03',
        nameAr: 'حقيبة كتف جلد طبيعي فاخرة',
        nameFr: 'Sacoche Bandoulière Cuir Véritable',
        descriptionAr: 'حقيبة يدوية من الجلد الطبيعي المتين بتصميم عصري وجيوب متعددة للهاتف والمحفظة والمفاتيح، مناسبة للاستعمال اليومي والعمل.',
        descriptionFr: 'Sacoche artisanale en cuir véritable pleine fleur avec compartiments organisés pour téléphone, portefeuille et essentiels du quotidien.',
        category: 'accessories',
        price: 360,
        oldPrice: 450,
        stock: 12,
        imageUrl: 'images/leather-bag.jpg',
        badgeAr: 'جلد طبيعي',
        badgeFr: 'Cuir Véritable',
        featured: true,
        rating: 4.9,
        reviewsCount: 41,
        sizes: [],
        colors: []
      },
      {
        id: 'prod-oud04',
        nameAr: 'عطر عود العنبر الملكي - 100 مل',
        nameFr: 'Parfum Oud Ambre Royal - 100 ml',
        descriptionAr: 'عطر شرقي فاخر بلمسات العنبر الدافئ والعود الأصيل والفانيليا، ثبات عالي يدوم طوال اليوم مع زجاجة أنيقة.',
        descriptionFr: 'Eau de parfum boisée et ambrée aux notes nobles de oud, d’ambre chaud et de vanille. Tenue longue durée 24h.',
        category: 'accessories',
        price: 320,
        oldPrice: 420,
        stock: 16,
        imageUrl: 'images/perfume.jpg',
        badgeAr: 'إصدار محدود',
        badgeFr: 'Édition Limitée',
        featured: true,
        rating: 5.0,
        reviewsCount: 53,
        sizes: [],
        colors: []
      },
      {
        id: 'prod-glass05',
        nameAr: 'نظارات شمسية بولارايزد بإطار ذهبي',
        nameFr: 'Lunettes de Soleil Polarisées Or & Noir',
        descriptionAr: 'عدسات مستقطبة تحمي العين 100% من أشعة UV400 مع إطار خفيف مقاوم للخدش، تأتي مع علبة حماية فاخرة.',
        descriptionFr: 'Verres polarisés anti-reflets protection UV400, monture légère noire et or brossé livrée avec étui rigide premium.',
        category: 'accessories',
        price: 199,
        oldPrice: 270,
        stock: 30,
        imageUrl: 'images/sunglasses.jpg',
        badgeAr: 'جديد',
        badgeFr: 'Nouveau',
        featured: false,
        rating: 4.7,
        reviewsCount: 29,
        sizes: [],
        colors: []
      },
      {
        id: 'prod-hoodie06',
        nameAr: 'هودي قطني فاخر أوفرسايز',
        nameFr: 'Hoodie Coton Lourd Premium',
        descriptionAr: 'قطن طبيعي ثقيل 420 غرام مريح ودافئ بقصة عصرية أنيقة، خياطة متينة لا يتغير لونه مع الغسيل.',
        descriptionFr: 'Coton épais 420 gsm ultra-doux à coupe moderne, finitions soignées et tenue impeccable lavage après lavage.',
        category: 'fashion',
        price: 279,
        oldPrice: 350,
        stock: 22,
        imageUrl: 'images/hoodie.jpg',
        badgeAr: 'قطن 100%',
        badgeFr: '100% Coton',
        featured: false,
        rating: 4.8,
        reviewsCount: 37,
        sizes: ['S', 'M', 'L', 'XL'],
        colors: ['زيتوني / Olive', 'أسود / Noir', 'رمادي / Gris']
      },
      {
        id: 'prod-lamp07',
        nameAr: 'مصباح مكتب لاسلكي بإضاءة دافئة',
        nameFr: 'Lampe LED Sans Fil Design Bronze',
        descriptionAr: 'مصباح ألومنيوم عصري يعمل باللمس مع 3 مستويات إضاءة دافئة وبطارية قابلة للشحن، يضفي لمسة فخامة لغرفتك أو مكتبك.',
        descriptionFr: 'Lampe design en aluminium brossé tactile à 3 niveaux d’intensité chaude, rechargeable USB-C pour bureau ou salon.',
        category: 'home',
        price: 249,
        oldPrice: 310,
        stock: 14,
        imageUrl: 'images/smart-lamp.svg',
        badgeAr: 'ديكور عصري',
        badgeFr: 'Design',
        featured: true,
        rating: 4.9,
        reviewsCount: 19,
        sizes: [],
        colors: []
      }
    ],
    orders: [
      {
        id: 'ord-demo1001',
        orderCode: 'HS-1001',
        customerName: 'ياسين العلمي',
        phone: '0612345678',
        city: 'Casablanca',
        address: 'شارع الزرقطوني، المعاريف، رقم 42',
        paymentMethod: 'cod',
        status: 'confirmed',
        subtotal: 449,
        discountAmount: 0,
        shippingFee: 0,
        total: 449,
        items: [
          {
            productId: 'prod-watch01',
            productNameAr: 'ساعة ذكية تيتانيوم برو AMOLED',
            productNameFr: 'Montre Connectée Titanium Pro AMOLED',
            unitPrice: 449,
            quantity: 1,
            imageUrl: 'images/smartwatch.svg'
          }
        ],
        createdAt: new Date(Date.now() - 14 * 3600000).toISOString()
      },
      {
        id: 'ord-demo1002',
        orderCode: 'HS-1002',
        customerName: 'سلمى بنعلي',
        phone: '0698765432',
        city: 'Rabat',
        address: 'حي الرياض، زنقة النخيل، إقامة الياسمين',
        paymentMethod: 'cod',
        status: 'pending',
        subtotal: 320,
        discountAmount: 0,
        shippingFee: 0,
        total: 320,
        items: [
          {
            productId: 'prod-oud04',
            productNameAr: 'عطر عود العنبر الملكي - 100 مل',
            productNameFr: 'Parfum Oud Ambre Royal - 100 ml',
            unitPrice: 320,
            quantity: 1,
            imageUrl: 'images/perfume.jpg'
          }
        ],
        createdAt: new Date(Date.now() - 3 * 3600000).toISOString()
      }
    ],
    coupons: [
      { id: 'cpn-hamza10', code: 'HAMZA10', discountType: 'percent', value: 10, minOrderAmount: 150, active: true, usedCount: 0 },
      { id: 'cpn-freeship', code: 'LIVRAISON', discountType: 'freeship', value: 0, minOrderAmount: 100, active: true, usedCount: 0 }
    ],
    automationLogs: []
  };

  function getDb() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch { /* fall through */ }
    }
    const copy = JSON.parse(JSON.stringify(DEFAULT_DB));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(copy));
    return copy;
  }

  function saveDb(db) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  function jsonResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
      status,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  function filterProducts(products, params) {
    const cat = params.get('category');
    const search = (params.get('search') || '').trim().toLowerCase();
    const sort = params.get('sort') || 'featured';
    let list = [...products];
    if (cat && cat !== 'all') list = list.filter((p) => p.category === cat);
    if (search) {
      list = list.filter((p) =>
        (p.nameAr || '').toLowerCase().includes(search) ||
        (p.nameFr || '').toLowerCase().includes(search) ||
        (p.descriptionAr || '').toLowerCase().includes(search) ||
        (p.descriptionFr || '').toLowerCase().includes(search)
      );
    }
    if (sort === 'price_asc') list.sort((a, b) => a.price - b.price);
    else if (sort === 'price_desc') list.sort((a, b) => b.price - a.price);
    return list;
  }

  function buildLocalAiReply(db, message, lang) {
    const lower = String(message || '').toLowerCase();
    const isFr = lang === 'fr' && !/[\u0600-\u06FF]/.test(message || '');
    const codeMatch = (message || '').match(/\bHS-\d{3,6}\b/i);
    if (codeMatch) {
      const ord = db.orders.find((o) => o.orderCode.toUpperCase() === codeMatch[0].toUpperCase());
      if (ord) {
        return isFr
          ? `Statut de votre commande ${ord.orderCode} : ${ord.status} (${ord.city}, ${ord.total} DH).`
          : `حالة الطلب ${ord.orderCode}: ${ord.status} (${ord.city}، المجموع: ${ord.total} د.م).`;
      }
    }
    if (/توصيل|شحن|livraison|frais/.test(lower)) {
      return isFr
        ? `🚚 Livraison à ${db.settings.shippingFee} DH partout au Maroc (24h-48h), GRATUITE dès ${db.settings.freeShippingThreshold} DH !`
        : `🚚 التوصيل لجميع المدن المغربية بـ ${db.settings.shippingFee} درهم فقط (24-48 ساعة)، ومجاني ابتداءً من ${db.settings.freeShippingThreshold} درهم!`;
    }
    const top = db.products.slice(0, 3).map((p) => `• ${isFr ? p.nameFr : p.nameAr} — ${p.price} DH`).join('\n');
    return isFr
      ? `Bonjour ! 👋 Assistant IA HAMZA STOR :\n${top}\nCode promo disponible : HAMZA10 (-10%). WhatsApp : +${db.settings.whatsAppNumber}`
      : `مرحباً بيك فـ HAMZA STOR! 👋\nأبرز المنتجات:\n${top}\nعندنا كود التخفيض HAMZA10 (ناقص 10%)، وللمساعدة فواتساب: +${db.settings.whatsAppNumber}`;
  }

  async function handleStaticApi(urlStr, options = {}) {
    const url = new URL(urlStr, window.location.href);
    const path = url.pathname.replace(/^\/hamza-stor/, '');
    const method = (options.method || 'GET').toUpperCase();
    const db = getDb();
    let body = null;
    if (options.body && typeof options.body === 'string') {
      try { body = JSON.parse(options.body); } catch { body = null; }
    }

    if (path === '/api/storefront' && method === 'GET') {
      return jsonResponse({
        products: filterProducts(db.products, url.searchParams),
        settings: db.settings
      });
    }

    if (path === '/api/products' && method === 'GET') {
      return jsonResponse(filterProducts(db.products, url.searchParams));
    }

    if (path === '/api/coupons/validate' && method === 'POST') {
      const code = (body?.code || '').trim().toUpperCase();
      const subtotal = Number(body?.subtotal || 0);
      const cpn = db.coupons.find((c) => c.code.toUpperCase() === code && c.active);
      if (!cpn) return jsonResponse({ valid: false, error: 'Code invalide' }, 400);
      if (subtotal < cpn.minOrderAmount) {
        return jsonResponse({ valid: false, error: `Minimum ${cpn.minOrderAmount} DH` }, 400);
      }
      const discountAmount = cpn.discountType === 'fixed'
        ? Math.min(subtotal, cpn.value)
        : cpn.discountType === 'percent'
          ? Math.round(subtotal * (cpn.value / 100))
          : 0;
      return jsonResponse({
        valid: true,
        discountAmount,
        freeShipping: cpn.discountType === 'freeship',
        code: cpn.code
      });
    }

    if (path === '/api/orders' && method === 'POST') {
      const items = [];
      let subtotal = 0;
      for (const reqItem of (body?.items || [])) {
        const p = db.products.find((x) => x.id === reqItem.productId);
        if (!p || p.stock < reqItem.quantity) return jsonResponse({ error: 'Stock insuffisant' }, 400);
        p.stock -= reqItem.quantity;
        items.push({
          productId: p.id,
          productNameAr: p.nameAr,
          productNameFr: p.nameFr,
          unitPrice: p.price,
          quantity: reqItem.quantity,
          imageUrl: p.imageUrl,
          selectedSize: reqItem.selectedSize || null,
          selectedColor: reqItem.selectedColor || null
        });
        subtotal += p.price * reqItem.quantity;
      }
      let shippingFee = subtotal >= db.settings.freeShippingThreshold ? 0 : db.settings.shippingFee;
      let discountAmount = 0;
      let couponCode = null;
      if (body?.couponCode) {
        const cpn = db.coupons.find((c) => c.code.toUpperCase() === body.couponCode.toUpperCase() && c.active);
        if (cpn && subtotal >= cpn.minOrderAmount) {
          couponCode = cpn.code;
          cpn.usedCount = (cpn.usedCount || 0) + 1;
          if (cpn.discountType === 'freeship') shippingFee = 0;
          else if (cpn.discountType === 'fixed') discountAmount = Math.min(subtotal, cpn.value);
          else discountAmount = Math.round(subtotal * (cpn.value / 100));
        }
      }
      const total = Math.max(0, subtotal - discountAmount) + shippingFee;
      const orderCode = `HS-${db.nextOrderNumber++}`;
      const lang = body?.language === 'fr' ? 'fr' : 'ar';
      const itemsTxt = items.map((i) => `${lang === 'ar' ? i.productNameAr : i.productNameFr} x${i.quantity}`).join(', ');
      const aiConfirmationReply = lang === 'fr'
        ? `Bonjour ${body.customerName} 👋 Merci pour votre commande ${orderCode} (${itemsTxt}) à ${body.city}. Total à payer à la livraison : ${total} DH. Livraison 24-48h.`
        : `مرحباً ${body.customerName} 👋 شكراً على طلبك ${orderCode} (${itemsTxt}) لمدينة ${body.city}. المجموع عند الاستلام: ${total} د.م. التوصيل خلال 24-48 ساعة.`;
      const order = {
        id: `ord-${Date.now()}`,
        orderCode,
        customerName: body.customerName,
        phone: body.phone,
        city: body.city,
        address: body.address,
        notes: body.notes || null,
        paymentMethod: body.paymentMethod || 'cod',
        status: 'pending',
        subtotal,
        discountAmount,
        couponCode,
        shippingFee,
        total,
        aiConfirmationReply,
        whatsAppDeliveryStatus: 'queued_no_meta_key',
        items,
        createdAt: new Date().toISOString()
      };
      db.orders.unshift(order);
      db.automationLogs.unshift({
        id: `log-${Date.now()}`,
        channel: 'whatsapp-order',
        recipient: order.phone,
        customerMessage: `New Order ${order.orderCode} (${order.city}) - ${order.total} DH`,
        aiReply: aiConfirmationReply,
        deliveryStatus: 'delivered',
        providerUsed: 'hamza-smart-assistant'
      });
      saveDb(db);
      return jsonResponse(order, 201);
    }

    if (path.startsWith('/api/orders/track/') && method === 'GET') {
      const q = decodeURIComponent(path.replace('/api/orders/track/', '')).trim().toLowerCase();
      const matched = db.orders.filter((o) =>
        o.orderCode.toLowerCase() === q || o.phone.replace(/\s+/g, '').includes(q.replace(/\s+/g, ''))
      );
      return jsonResponse(matched);
    }

    if (path === '/api/ai/chat' && method === 'POST') {
      const reply = buildLocalAiReply(db, body?.message, body?.language || 'ar');
      db.automationLogs.unshift({
        id: `log-${Date.now()}`,
        channel: 'web-ai',
        recipient: 'Storefront Visitor',
        customerMessage: body?.message || '',
        aiReply: reply,
        deliveryStatus: 'delivered',
        providerUsed: 'hamza-smart-assistant'
      });
      saveDb(db);
      return jsonResponse({ reply, provider: 'hamza-smart-assistant' });
    }

    if (path === '/api/admin/login' && method === 'POST') {
      if ((body?.pin || '').trim() === db.settings.adminPin) {
        return jsonResponse({ token: 'static-admin-token' });
      }
      return jsonResponse({ error: 'Invalid PIN' }, 401);
    }

    if (path === '/api/admin/dashboard' && method === 'GET') {
      const revenue = db.orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0);
      return jsonResponse({
        stats: {
          totalRevenue: revenue,
          totalOrders: db.orders.length,
          pendingOrders: db.orders.filter((o) => o.status === 'pending').length,
          totalProducts: db.products.length
        },
        orders: db.orders,
        products: db.products,
        coupons: db.coupons,
        settings: db.settings,
        automation: {
          aiEnabled: db.settings.aiEnabled,
          aiProvider: 'gemini',
          aiModel: 'gemini-2.5-flash',
          hasAiApiKey: false,
          aiSystemPrompt: '',
          whatsAppAutoReplyEnabled: true,
          whatsAppPhoneNumberId: '',
          hasWhatsAppAccessToken: false,
          whatsAppVerifyToken: 'hamza_stor_verify_2026'
        },
        automationLogs: db.automationLogs.slice(0, 30)
      });
    }

    if (path === '/api/products' && method === 'POST') {
      const prod = {
        ...body,
        id: `prod-${Date.now()}`,
        rating: 4.9,
        reviewsCount: 1,
        sizes: body?.sizes || [],
        colors: body?.colors || []
      };
      db.products.unshift(prod);
      saveDb(db);
      return jsonResponse(prod, 201);
    }

    if (path.startsWith('/api/products/') && method === 'PUT') {
      const id = path.replace('/api/products/', '');
      const idx = db.products.findIndex((p) => p.id === id);
      if (idx === -1) return jsonResponse({ error: 'Not found' }, 404);
      db.products[idx] = { ...db.products[idx], ...body };
      saveDb(db);
      return jsonResponse(db.products[idx]);
    }

    if (path.startsWith('/api/products/') && method === 'DELETE') {
      const id = path.replace('/api/products/', '');
      db.products = db.products.filter((p) => p.id !== id);
      saveDb(db);
      return jsonResponse({ deleted: true });
    }

    if (path.startsWith('/api/orders/') && path.endsWith('/status') && method === 'PATCH') {
      const id = path.replace('/api/orders/', '').replace('/status', '');
      const ord = db.orders.find((o) => o.id === id);
      if (!ord) return jsonResponse({ error: 'Not found' }, 404);
      ord.status = body.status;
      saveDb(db);
      return jsonResponse(ord);
    }

    if (path === '/api/coupons' && method === 'POST') {
      const cpn = { ...body, id: `cpn-${Date.now()}`, code: body.code.toUpperCase(), active: true, usedCount: 0 };
      db.coupons.unshift(cpn);
      saveDb(db);
      return jsonResponse(cpn, 201);
    }

    if (path.startsWith('/api/coupons/') && method === 'DELETE') {
      const id = path.replace('/api/coupons/', '');
      db.coupons = db.coupons.filter((c) => c.id !== id);
      saveDb(db);
      return jsonResponse({ deleted: true });
    }

    if (path === '/api/settings' && method === 'PUT') {
      db.settings = {
        ...db.settings,
        storeName: body.storeName || db.settings.storeName,
        whatsAppNumber: body.whatsAppNumber || db.settings.whatsAppNumber,
        shippingFee: Number(body.shippingFee ?? db.settings.shippingFee),
        freeShippingThreshold: Number(body.freeShippingThreshold ?? db.settings.freeShippingThreshold),
        announcementAr: body.announcementAr ?? db.settings.announcementAr,
        announcementFr: body.announcementFr ?? db.settings.announcementFr,
        metaPixelId: body.metaPixelId || null,
        tikTokPixelId: body.tikTokPixelId || null,
        adminPin: body.newAdminPin && body.newAdminPin.length >= 4 ? body.newAdminPin : db.settings.adminPin
      };
      saveDb(db);
      return jsonResponse(db.settings);
    }

    if (path === '/api/admin/automation/test' && method === 'POST') {
      const reply = buildLocalAiReply(db, body?.message, body?.language || 'ar');
      return jsonResponse({ reply, provider: 'hamza-smart-assistant' });
    }

    return jsonResponse({ ok: true });
  }

  // Intercept fetch calls when hosted statically (e.g. GitHub Pages) or if /api is unreachable
  const originalFetch = window.fetch.bind(window);
  const isStaticHost = window.location.hostname.endsWith('github.io') || window.location.protocol === 'file:';

  window.fetch = async (input, init) => {
    const urlStr = typeof input === 'string' ? input : (input && input.url ? input.url : '');
    const isApiCall = urlStr.startsWith('/api/') || urlStr.includes('/api/');
    if (!isApiCall) {
      return originalFetch(input, init);
    }

    if (isStaticHost) {
      return handleStaticApi(urlStr, init);
    }

    try {
      const res = await originalFetch(input, init);
      if (res.status === 404 || res.status === 405) {
        return handleStaticApi(urlStr, init);
      }
      return res;
    } catch {
      return handleStaticApi(urlStr, init);
    }
  };
})();
