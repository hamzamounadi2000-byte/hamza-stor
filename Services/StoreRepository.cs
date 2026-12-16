using System.Text.Json;
using HamzaStor.Models;

namespace HamzaStor.Services;

/// <summary>
/// Thread-safe JSON-backed repository for HAMZA STOR products, orders, settings, and automation logs.
/// </summary>
public sealed class StoreRepository
{
    private static readonly HashSet<string> AllowedOrderStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "pending", "confirmed", "shipped", "delivered", "cancelled"
    };

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    private readonly string _dataFilePath;
    private readonly SemaphoreSlim _lock = new(1, 1);
    private StoreDatabase _db;

    public StoreRepository(IWebHostEnvironment env)
    {
        var dataDir = Path.Combine(env.ContentRootPath, "data");
        Directory.CreateDirectory(dataDir);
        _dataFilePath = Path.Combine(dataDir, "store.json");
        _db = LoadOrSeed();
    }

    public async Task<(List<Product> Products, PublicStoreSettings Settings)> GetStorefrontAsync(
        string? category = null,
        string? search = null,
        string? sort = null)
    {
        await _lock.WaitAsync();
        try
        {
            var products = FilterProducts(_db.Products, category, search, sort);
            return (products, ToPublicSettings(_db.Settings));
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<List<Product>> GetProductsAsync(string? category = null, string? search = null, string? sort = null)
    {
        await _lock.WaitAsync();
        try
        {
            return FilterProducts(_db.Products, category, search, sort);
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<Product?> GetProductByIdAsync(string id)
    {
        await _lock.WaitAsync();
        try
        {
            return _db.Products.FirstOrDefault(p => p.Id == id);
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<Product> CreateProductAsync(ProductUpsertRequest req)
    {
        await _lock.WaitAsync();
        try
        {
            var product = new Product
            {
                Id = $"prod-{Guid.NewGuid():N}"[..13],
                NameAr = req.NameAr.Trim(),
                NameFr = req.NameFr.Trim(),
                DescriptionAr = req.DescriptionAr.Trim(),
                DescriptionFr = req.DescriptionFr.Trim(),
                Category = NormalizeCategory(req.Category),
                Price = Math.Max(1m, req.Price),
                OldPrice = req.OldPrice.HasValue && req.OldPrice.Value > req.Price ? req.OldPrice.Value : null,
                Stock = Math.Max(0, req.Stock),
                ImageUrl = string.IsNullOrWhiteSpace(req.ImageUrl) ? "/images/smartwatch.svg" : req.ImageUrl.Trim(),
                BadgeAr = string.IsNullOrWhiteSpace(req.BadgeAr) ? null : req.BadgeAr.Trim(),
                BadgeFr = string.IsNullOrWhiteSpace(req.BadgeFr) ? null : req.BadgeFr.Trim(),
                Featured = req.Featured,
                Rating = 4.9,
                ReviewsCount = 1,
                Sizes = CleanVariantList(req.Sizes),
                Colors = CleanVariantList(req.Colors),
                CreatedAt = DateTime.UtcNow
            };

            _db.Products.Insert(0, product);
            await PersistAsync();
            return product;
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<Product?> UpdateProductAsync(string id, ProductUpsertRequest req)
    {
        await _lock.WaitAsync();
        try
        {
            var product = _db.Products.FirstOrDefault(p => p.Id == id);
            if (product is null)
            {
                return null;
            }

            product.NameAr = req.NameAr.Trim();
            product.NameFr = req.NameFr.Trim();
            product.DescriptionAr = req.DescriptionAr.Trim();
            product.DescriptionFr = req.DescriptionFr.Trim();
            product.Category = NormalizeCategory(req.Category);
            product.Price = Math.Max(1m, req.Price);
            product.OldPrice = req.OldPrice.HasValue && req.OldPrice.Value > req.Price ? req.OldPrice.Value : null;
            product.Stock = Math.Max(0, req.Stock);
            if (!string.IsNullOrWhiteSpace(req.ImageUrl))
            {
                product.ImageUrl = req.ImageUrl.Trim();
            }
            product.BadgeAr = string.IsNullOrWhiteSpace(req.BadgeAr) ? null : req.BadgeAr.Trim();
            product.BadgeFr = string.IsNullOrWhiteSpace(req.BadgeFr) ? null : req.BadgeFr.Trim();
            product.Featured = req.Featured;
            product.Sizes = CleanVariantList(req.Sizes);
            product.Colors = CleanVariantList(req.Colors);

            await PersistAsync();
            return product;
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<bool> DeleteProductAsync(string id)
    {
        await _lock.WaitAsync();
        try
        {
            var removed = _db.Products.RemoveAll(p => p.Id == id) > 0;
            if (removed)
            {
                await PersistAsync();
            }
            return removed;
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<(Order? Order, string? Error)> CreateOrderAsync(CreateOrderRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.CustomerName) ||
            string.IsNullOrWhiteSpace(req.Phone) ||
            string.IsNullOrWhiteSpace(req.City) ||
            string.IsNullOrWhiteSpace(req.Address))
        {
            return (null, "Please fill in all required customer shipping fields.");
        }

        if (req.Items is null || req.Items.Count == 0)
        {
            return (null, "Your cart is empty.");
        }

        await _lock.WaitAsync();
        try
        {
            var orderItems = new List<OrderItem>();
            decimal subtotal = 0m;

            foreach (var itemReq in req.Items)
            {
                if (itemReq.Quantity <= 0)
                {
                    return (null, "Invalid item quantity.");
                }

                var product = _db.Products.FirstOrDefault(p => p.Id == itemReq.ProductId);
                if (product is null)
                {
                    return (null, $"Product '{itemReq.ProductId}' was not found.");
                }

                if (product.Stock < itemReq.Quantity)
                {
                    return (null, $"Insufficient stock for '{product.NameFr}'. Available: {product.Stock}.");
                }

                orderItems.Add(new OrderItem
                {
                    ProductId = product.Id,
                    ProductNameAr = product.NameAr,
                    ProductNameFr = product.NameFr,
                    UnitPrice = product.Price,
                    Quantity = itemReq.Quantity,
                    ImageUrl = product.ImageUrl,
                    SelectedSize = string.IsNullOrWhiteSpace(itemReq.SelectedSize) ? null : itemReq.SelectedSize.Trim(),
                    SelectedColor = string.IsNullOrWhiteSpace(itemReq.SelectedColor) ? null : itemReq.SelectedColor.Trim()
                });

                subtotal += product.Price * itemReq.Quantity;
            }

            foreach (var item in orderItems)
            {
                var product = _db.Products.First(p => p.Id == item.ProductId);
                product.Stock -= item.Quantity;
            }

            var shippingFee = subtotal >= _db.Settings.FreeShippingThreshold
                ? 0m
                : _db.Settings.ShippingFee;

            var (discountAmount, freeShipFromCoupon, appliedCode, coupon) = ComputeCouponDiscount(req.CouponCode, subtotal);
            if (freeShipFromCoupon)
            {
                shippingFee = 0m;
            }
            if (coupon is not null)
            {
                coupon.UsedCount++;
            }

            var finalSubtotalAfterDiscount = Math.Max(0m, subtotal - discountAmount);
            var orderCode = $"HS-{_db.NextOrderNumber++}";
            var order = new Order
            {
                Id = $"ord-{Guid.NewGuid():N}"[..13],
                OrderCode = orderCode,
                CustomerName = req.CustomerName.Trim(),
                Phone = req.Phone.Trim(),
                City = req.City.Trim(),
                Address = req.Address.Trim(),
                Notes = string.IsNullOrWhiteSpace(req.Notes) ? null : req.Notes.Trim(),
                PaymentMethod = req.PaymentMethod == "whatsapp" ? "whatsapp" : "cod",
                Status = "pending",
                Subtotal = subtotal,
                DiscountAmount = discountAmount,
                CouponCode = appliedCode,
                ShippingFee = shippingFee,
                Total = finalSubtotalAfterDiscount + shippingFee,
                Items = orderItems,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            _db.Orders.Insert(0, order);
            await PersistAsync();
            return (order, null);
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task UpdateOrderAiResultAsync(string orderId, string aiReply, string waStatus)
    {
        await _lock.WaitAsync();
        try
        {
            var order = _db.Orders.FirstOrDefault(o => o.Id == orderId);
            if (order is null) return;
            order.AiConfirmationReply = aiReply;
            order.WhatsAppDeliveryStatus = waStatus;
            order.UpdatedAt = DateTime.UtcNow;
            await PersistAsync();
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<List<Order>> TrackOrdersAsync(string query)
    {
        var normalized = query.Trim();
        if (string.IsNullOrEmpty(normalized))
        {
            return new List<Order>();
        }

        await _lock.WaitAsync();
        try
        {
            return _db.Orders
                .Where(o =>
                    o.OrderCode.Equals(normalized, StringComparison.OrdinalIgnoreCase) ||
                    o.Phone.Replace(" ", "").Contains(normalized.Replace(" ", ""), StringComparison.OrdinalIgnoreCase))
                .Select(o => new Order
                {
                    Id = o.Id,
                    OrderCode = o.OrderCode,
                    CustomerName = MaskName(o.CustomerName),
                    Phone = MaskPhone(o.Phone),
                    City = o.City,
                    Address = "***",
                    PaymentMethod = o.PaymentMethod,
                    Status = o.Status,
                    Subtotal = o.Subtotal,
                    ShippingFee = o.ShippingFee,
                    Total = o.Total,
                    Items = o.Items,
                    CreatedAt = o.CreatedAt,
                    UpdatedAt = o.UpdatedAt
                })
                .ToList();
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<Order?> UpdateOrderStatusAsync(string id, string status)
    {
        if (!AllowedOrderStatuses.Contains(status))
        {
            return null;
        }

        await _lock.WaitAsync();
        try
        {
            var order = _db.Orders.FirstOrDefault(o => o.Id == id);
            if (order is null)
            {
                return null;
            }

            var prevStatus = order.Status;
            var nextStatus = status.ToLowerInvariant();
            if (prevStatus != "cancelled" && nextStatus == "cancelled")
            {
                foreach (var item in order.Items)
                {
                    var product = _db.Products.FirstOrDefault(p => p.Id == item.ProductId);
                    if (product is not null)
                    {
                        product.Stock += item.Quantity;
                    }
                }
            }

            order.Status = nextStatus;
            order.UpdatedAt = DateTime.UtcNow;
            await PersistAsync();
            return order;
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<bool> VerifyAdminPinAsync(string pin)
    {
        await _lock.WaitAsync();
        try
        {
            return string.Equals(pin.Trim(), _db.Settings.AdminPin, StringComparison.Ordinal);
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<StoreSettings> GetSettingsSnapshotAsync()
    {
        await _lock.WaitAsync();
        try
        {
            return new StoreSettings
            {
                StoreName = _db.Settings.StoreName,
                WhatsAppNumber = _db.Settings.WhatsAppNumber,
                ShippingFee = _db.Settings.ShippingFee,
                FreeShippingThreshold = _db.Settings.FreeShippingThreshold,
                AnnouncementAr = _db.Settings.AnnouncementAr,
                AnnouncementFr = _db.Settings.AnnouncementFr,
                AdminPin = _db.Settings.AdminPin,
                AiEnabled = _db.Settings.AiEnabled,
                AiProvider = _db.Settings.AiProvider,
                AiModel = _db.Settings.AiModel,
                AiApiKey = _db.Settings.AiApiKey,
                AiSystemPrompt = _db.Settings.AiSystemPrompt,
                WhatsAppAutoReplyEnabled = _db.Settings.WhatsAppAutoReplyEnabled,
                WhatsAppPhoneNumberId = _db.Settings.WhatsAppPhoneNumberId,
                WhatsAppAccessToken = _db.Settings.WhatsAppAccessToken,
                WhatsAppVerifyToken = _db.Settings.WhatsAppVerifyToken
            };
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task AddAutomationLogAsync(AutomationLogEntry entry)
    {
        await _lock.WaitAsync();
        try
        {
            _db.AutomationLogs.Insert(0, entry);
            if (_db.AutomationLogs.Count > 100)
            {
                _db.AutomationLogs.RemoveRange(100, _db.AutomationLogs.Count - 100);
            }
            await PersistAsync();
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<object> GetAdminDashboardAsync()
    {
        await _lock.WaitAsync();
        try
        {
            var validOrders = _db.Orders.Where(o => o.Status != "cancelled").ToList();
            var revenue = validOrders.Sum(o => o.Total);
            var pendingCount = _db.Orders.Count(o => o.Status == "pending");
            var lowStockCount = _db.Products.Count(p => p.Stock <= 5);

            return new
            {
                stats = new
                {
                    totalRevenue = revenue,
                    totalOrders = _db.Orders.Count,
                    pendingOrders = pendingCount,
                    totalProducts = _db.Products.Count,
                    lowStockProducts = lowStockCount,
                    aiRepliesCount = _db.AutomationLogs.Count
                },
                orders = _db.Orders,
                products = _db.Products,
                coupons = _db.Coupons,
                settings = ToPublicSettings(_db.Settings),
                automation = ToAdminAutomationSettings(_db.Settings),
                automationLogs = _db.AutomationLogs.Take(30).ToList()
            };
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<PublicStoreSettings> UpdateSettingsAsync(UpdateSettingsRequest req)
    {
        await _lock.WaitAsync();
        try
        {
            _db.Settings.StoreName = string.IsNullOrWhiteSpace(req.StoreName) ? "HAMZA STOR" : req.StoreName.Trim();
            _db.Settings.WhatsAppNumber = NormalizeMoroccanPhone(req.WhatsAppNumber);
            _db.Settings.ShippingFee = Math.Max(0m, req.ShippingFee);
            _db.Settings.FreeShippingThreshold = Math.Max(0m, req.FreeShippingThreshold);
            _db.Settings.AnnouncementAr = req.AnnouncementAr.Trim();
            _db.Settings.AnnouncementFr = req.AnnouncementFr.Trim();
            _db.Settings.MetaPixelId = string.IsNullOrWhiteSpace(req.MetaPixelId) ? null : req.MetaPixelId.Trim();
            _db.Settings.TikTokPixelId = string.IsNullOrWhiteSpace(req.TikTokPixelId) ? null : req.TikTokPixelId.Trim();
            if (!string.IsNullOrWhiteSpace(req.NewAdminPin) && req.NewAdminPin.Trim().Length >= 4)
            {
                _db.Settings.AdminPin = req.NewAdminPin.Trim();
            }

            await PersistAsync();
            return ToPublicSettings(_db.Settings);
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<AdminAutomationSettings> UpdateAutomationSettingsAsync(UpdateAutomationSettingsRequest req)
    {
        await _lock.WaitAsync();
        try
        {
            _db.Settings.AiEnabled = req.AiEnabled;
            _db.Settings.AiProvider = req.AiProvider == "openai" ? "openai" : "gemini";
            _db.Settings.AiModel = string.IsNullOrWhiteSpace(req.AiModel)
                ? (_db.Settings.AiProvider == "openai" ? "gpt-4o-mini" : "gemini-2.5-flash")
                : req.AiModel.Trim();

            if (!string.IsNullOrWhiteSpace(req.AiApiKey))
            {
                _db.Settings.AiApiKey = req.AiApiKey.Trim();
            }

            if (!string.IsNullOrWhiteSpace(req.AiSystemPrompt))
            {
                _db.Settings.AiSystemPrompt = req.AiSystemPrompt.Trim();
            }

            _db.Settings.WhatsAppAutoReplyEnabled = req.WhatsAppAutoReplyEnabled;
            _db.Settings.WhatsAppPhoneNumberId = string.IsNullOrWhiteSpace(req.WhatsAppPhoneNumberId)
                ? null
                : req.WhatsAppPhoneNumberId.Trim();

            if (!string.IsNullOrWhiteSpace(req.WhatsAppAccessToken))
            {
                _db.Settings.WhatsAppAccessToken = req.WhatsAppAccessToken.Trim();
            }

            if (!string.IsNullOrWhiteSpace(req.WhatsAppVerifyToken))
            {
                _db.Settings.WhatsAppVerifyToken = req.WhatsAppVerifyToken.Trim();
            }

            await PersistAsync();
            return ToAdminAutomationSettings(_db.Settings);
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<(bool Valid, decimal DiscountAmount, bool FreeShipping, string? NormalizedCode, string? Error)> ValidateCouponAsync(
        string? code,
        decimal subtotal)
    {
        await _lock.WaitAsync();
        try
        {
            if (string.IsNullOrWhiteSpace(code))
            {
                return (false, 0m, false, null, "Please enter a promo code.");
            }

            var clean = code.Trim().ToUpperInvariant();
            var coupon = _db.Coupons.FirstOrDefault(c => c.Code.Equals(clean, StringComparison.OrdinalIgnoreCase) && c.Active);
            if (coupon is null)
            {
                return (false, 0m, false, null, "Invalid or inactive promo code.");
            }

            if (subtotal < coupon.MinOrderAmount)
            {
                return (false, 0m, false, null, $"Minimum order amount for {coupon.Code} is {coupon.MinOrderAmount:0} DH.");
            }

            var (discount, freeShip, normalized, _) = ComputeCouponDiscount(clean, subtotal);
            return (true, discount, freeShip, normalized, null);
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<PromoCoupon> CreateCouponAsync(CreateCouponRequest req)
    {
        await _lock.WaitAsync();
        try
        {
            var code = req.Code.Trim().ToUpperInvariant();
            _db.Coupons.RemoveAll(c => c.Code.Equals(code, StringComparison.OrdinalIgnoreCase));

            var type = req.DiscountType is "fixed" or "freeship" ? req.DiscountType : "percent";
            var coupon = new PromoCoupon
            {
                Id = $"cpn-{Guid.NewGuid():N}"[..12],
                Code = code,
                DiscountType = type,
                Value = type == "freeship" ? 0m : Math.Max(1m, req.Value),
                MinOrderAmount = Math.Max(0m, req.MinOrderAmount),
                Active = true,
                UsedCount = 0,
                CreatedAt = DateTime.UtcNow
            };
            _db.Coupons.Insert(0, coupon);
            await PersistAsync();
            return coupon;
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<bool> DeleteCouponAsync(string id)
    {
        await _lock.WaitAsync();
        try
        {
            var removed = _db.Coupons.RemoveAll(c => c.Id == id) > 0;
            if (removed) await PersistAsync();
            return removed;
        }
        finally
        {
            _lock.Release();
        }
    }

    private (decimal DiscountAmount, bool FreeShipping, string? AppliedCode, PromoCoupon? Coupon) ComputeCouponDiscount(
        string? rawCode,
        decimal subtotal)
    {
        if (string.IsNullOrWhiteSpace(rawCode))
        {
            return (0m, false, null, null);
        }

        var clean = rawCode.Trim().ToUpperInvariant();
        var coupon = _db.Coupons.FirstOrDefault(c => c.Code.Equals(clean, StringComparison.OrdinalIgnoreCase) && c.Active);
        if (coupon is null || subtotal < coupon.MinOrderAmount)
        {
            return (0m, false, null, null);
        }

        if (coupon.DiscountType == "freeship")
        {
            return (0m, true, coupon.Code, coupon);
        }

        var discount = coupon.DiscountType == "fixed"
            ? Math.Min(subtotal, coupon.Value)
            : Math.Round(subtotal * (Math.Min(90m, coupon.Value) / 100m), 0);

        return (discount, false, coupon.Code, coupon);
    }

    public static string NormalizeMoroccanPhone(string rawPhone)
    {
        var digits = new string((rawPhone ?? string.Empty).Where(char.IsDigit).ToArray());
        if (string.IsNullOrWhiteSpace(digits))
        {
            return "212682971561";
        }
        if (digits.StartsWith("00"))
        {
            digits = digits[2..];
        }
        if (digits.StartsWith("0") && digits.Length == 10)
        {
            return "212" + digits[1..];
        }
        return digits;
    }

    private static List<Product> FilterProducts(List<Product> source, string? category, string? search, string? sort)
    {
        IEnumerable<Product> query = source;

        if (!string.IsNullOrWhiteSpace(category) && !category.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(p => p.Category.Equals(category.Trim(), StringComparison.OrdinalIgnoreCase));
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(p =>
                p.NameAr.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                p.NameFr.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                p.DescriptionAr.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                p.DescriptionFr.Contains(term, StringComparison.OrdinalIgnoreCase));
        }

        query = sort switch
        {
            "price_asc" => query.OrderBy(p => p.Price),
            "price_desc" => query.OrderByDescending(p => p.Price),
            "newest" => query.OrderByDescending(p => p.CreatedAt),
            _ => query.OrderByDescending(p => p.Featured).ThenByDescending(p => p.CreatedAt)
        };

        return query.ToList();
    }

    private static List<string> CleanVariantList(List<string>? values) =>
        (values ?? new List<string>())
            .Select(v => v.Trim())
            .Where(v => !string.IsNullOrWhiteSpace(v))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

    private static string NormalizeCategory(string category)
    {
        var normalized = category.Trim().ToLowerInvariant();
        return normalized is "electronics" or "accessories" or "fashion" or "home"
            ? normalized
            : "electronics";
    }

    private static PublicStoreSettings ToPublicSettings(StoreSettings s) =>
        new(
            s.StoreName,
            s.WhatsAppNumber,
            s.ShippingFee,
            s.FreeShippingThreshold,
            s.AnnouncementAr,
            s.AnnouncementFr,
            s.AiEnabled,
            s.MetaPixelId,
            s.TikTokPixelId
        );

    private static AdminAutomationSettings ToAdminAutomationSettings(StoreSettings s) =>
        new(
            s.AiEnabled,
            s.AiProvider,
            s.AiModel,
            !string.IsNullOrWhiteSpace(s.AiApiKey),
            s.AiSystemPrompt,
            s.WhatsAppAutoReplyEnabled,
            s.WhatsAppPhoneNumberId,
            !string.IsNullOrWhiteSpace(s.WhatsAppAccessToken),
            s.WhatsAppVerifyToken
        );

    private static string MaskName(string name)
    {
        var parts = name.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return parts.Length == 0 ? "***" : $"{parts[0]} {(parts.Length > 1 ? parts[1][0] + "." : "")}".Trim();
    }

    private static string MaskPhone(string phone)
    {
        var digits = phone.Trim();
        return digits.Length <= 4 ? "****" : $"***{digits[^4..]}";
    }

    private StoreDatabase LoadOrSeed()
    {
        if (File.Exists(_dataFilePath))
        {
            var json = File.ReadAllText(_dataFilePath);
            var parsed = JsonSerializer.Deserialize<StoreDatabase>(json, JsonOptions);
            if (parsed is not null && parsed.Products.Count > 0)
            {
                // Upgrade placeholder number from initial seed to the owner's actual WhatsApp number
                var changed = false;
                if (string.IsNullOrWhiteSpace(parsed.Settings.WhatsAppNumber) ||
                    parsed.Settings.WhatsAppNumber == "212600000000")
                {
                    parsed.Settings.WhatsAppNumber = "212682971561";
                    changed = true;
                }

                var hoodie = parsed.Products.FirstOrDefault(p => p.Id == "prod-hoodie06");
                if (hoodie is not null && hoodie.Sizes.Count == 0)
                {
                    hoodie.Sizes = new List<string> { "S", "M", "L", "XL" };
                    hoodie.Colors = new List<string> { "زيتوني / Olive", "أسود / Noir", "رمادي / Gris" };
                    changed = true;
                }

                if (parsed.Coupons.Count == 0)
                {
                    parsed.Coupons = CreateDefaultCoupons();
                    changed = true;
                }

                if (changed)
                {
                    File.WriteAllText(_dataFilePath, JsonSerializer.Serialize(parsed, JsonOptions));
                }
                return parsed;
            }
        }

        var seeded = CreateSeedDatabase();
        var serialized = JsonSerializer.Serialize(seeded, JsonOptions);
        File.WriteAllText(_dataFilePath, serialized);
        return seeded;
    }

    private async Task PersistAsync()
    {
        var tempPath = $"{_dataFilePath}.tmp";
        var json = JsonSerializer.Serialize(_db, JsonOptions);
        await File.WriteAllTextAsync(tempPath, json);
        File.Move(tempPath, _dataFilePath, overwrite: true);
    }

    private static StoreDatabase CreateSeedDatabase()
    {
        var now = DateTime.UtcNow;
        var products = new List<Product>
        {
            new()
            {
                Id = "prod-watch01",
                NameAr = "ساعة ذكية تيتانيوم برو AMOLED",
                NameFr = "Montre Connectée Titanium Pro AMOLED",
                DescriptionAr = "ساعة ذكية أنيقة بشاشة AMOLED عالية الدقة، مقاومة للماء IP68، قياس نبضات القلب والنوم، وبطارية تدوم حتى 10 أيام مع مكالمات بلوتوث.",
                DescriptionFr = "Montre connectée élégante avec écran AMOLED HD, étanche IP68, suivi cardiaque et sommeil, appels Bluetooth et autonomie jusqu'à 10 jours.",
                Category = "electronics",
                Price = 449m,
                OldPrice = 599m,
                Stock = 18,
                ImageUrl = "/images/smartwatch.svg",
                BadgeAr = "الأكثر مبيعاً",
                BadgeFr = "Best-seller",
                Featured = true,
                Rating = 4.9,
                ReviewsCount = 86,
                CreatedAt = now.AddDays(-6)
            },
            new()
            {
                Id = "prod-audio02",
                NameAr = "سماعات لاسلكية عازلة للضوضاء ANC",
                NameFr = "Écouteurs Sans Fil ANC Studio",
                DescriptionAr = "صوت نقي بتقنية عزل الضوضاء النشط، علبة شحن سريعة USB-C، مثالية للرياضة والسفر والعمل مع 30 ساعة من التشغيل.",
                DescriptionFr = "Son cristallin avec réduction de bruit active (ANC), boîtier de charge rapide USB-C et jusqu'à 30 heures d'autonomie totale.",
                Category = "electronics",
                Price = 289m,
                OldPrice = 390m,
                Stock = 25,
                ImageUrl = "/images/earbuds.jpg",
                BadgeAr = "خصم 26%",
                BadgeFr = "-26%",
                Featured = true,
                Rating = 4.8,
                ReviewsCount = 64,
                CreatedAt = now.AddDays(-5)
            },
            new()
            {
                Id = "prod-bag03",
                NameAr = "حقيبة كتف جلد طبيعي فاخرة",
                NameFr = "Sacoche Bandoulière Cuir Véritable",
                DescriptionAr = "حقيبة يدوية من الجلد الطبيعي المتين بتصميم عصري وجيوب متعددة للهاتف والمحفظة والمفاتيح، مناسبة للاستعمال اليومي والعمل.",
                DescriptionFr = "Sacoche artisanale en cuir véritable pleine fleur avec compartiments organisés pour téléphone, portefeuille et essentiels du quotidien.",
                Category = "accessories",
                Price = 360m,
                OldPrice = 450m,
                Stock = 12,
                ImageUrl = "/images/leather-bag.jpg",
                BadgeAr = "جلد طبيعي",
                BadgeFr = "Cuir Véritable",
                Featured = true,
                Rating = 4.9,
                ReviewsCount = 41,
                CreatedAt = now.AddDays(-4)
            },
            new()
            {
                Id = "prod-oud04",
                NameAr = "عطر عود العنبر الملكي - 100 مل",
                NameFr = "Parfum Oud Ambre Royal - 100 ml",
                DescriptionAr = "عطر شرقي فاخر بلمسات العنبر الدافئ والعود الأصيل والفانيليا، ثبات عالي يدوم طوال اليوم مع زجاجة أنيقة.",
                DescriptionFr = "Eau de parfum boisée et ambrée aux notes nobles de oud, d'ambre chaud et de vanille. Tenue longue durée 24h.",
                Category = "accessories",
                Price = 320m,
                OldPrice = 420m,
                Stock = 16,
                ImageUrl = "/images/perfume.jpg",
                BadgeAr = "إصدار محدود",
                BadgeFr = "Édition Limitée",
                Featured = true,
                Rating = 5.0,
                ReviewsCount = 53,
                CreatedAt = now.AddDays(-3)
            },
            new()
            {
                Id = "prod-glass05",
                NameAr = "نظارات شمسية بولارايزد بإطار ذهبي",
                NameFr = "Lunettes de Soleil Polarisées Or & Noir",
                DescriptionAr = "عدسات مستقطبة تحمي العين 100% من أشعة UV400 مع إطار خفيف مقاوم للخدش، تأتي مع علبة حماية فاخرة.",
                DescriptionFr = "Verres polarisés anti-reflets protection UV400, monture légère noire et or brossé livrée avec étui rigide premium.",
                Category = "accessories",
                Price = 199m,
                OldPrice = 270m,
                Stock = 30,
                ImageUrl = "/images/sunglasses.jpg",
                BadgeAr = "جديد",
                BadgeFr = "Nouveau",
                Featured = false,
                Rating = 4.7,
                ReviewsCount = 29,
                CreatedAt = now.AddDays(-2)
            },
            new()
            {
                Id = "prod-hoodie06",
                NameAr = "هودي قطني فاخر أوفرسايز",
                NameFr = "Hoodie Coton Lourd Premium",
                DescriptionAr = "قطن طبيعي ثقيل 420 غرام مريح ودافئ بقصة عصرية أنيقة، خياطة متينة لا يتغير لونه مع الغسيل.",
                DescriptionFr = "Coton épais 420 gsm ultra-doux à coupe moderne, finitions soignées et tenue impeccable lavage après lavage.",
                Category = "fashion",
                Price = 279m,
                OldPrice = 350m,
                Stock = 22,
                ImageUrl = "/images/hoodie.jpg",
                BadgeAr = "قطن 100%",
                BadgeFr = "100% Coton",
                Featured = false,
                Rating = 4.8,
                ReviewsCount = 37,
                Sizes = new List<string> { "S", "M", "L", "XL" },
                Colors = new List<string> { "زيتوني / Olive", "أسود / Noir", "رمادي / Gris" },
                CreatedAt = now.AddDays(-1)
            },
            new()
            {
                Id = "prod-lamp07",
                NameAr = "مصباح مكتب لاسلكي بإضاءة دافئة",
                NameFr = "Lampe LED Sans Fil Design Bronze",
                DescriptionAr = "مصباح ألومنيوم عصري يعمل باللمس مع 3 مستويات إضاءة دافئة وبطارية قابلة للشحن، يضفي لمسة فخامة لغرفتك أو مكتبك.",
                DescriptionFr = "Lampe design en aluminium brossé tactile à 3 niveaux d'intensité chaude, rechargeable USB-C pour bureau ou salon.",
                Category = "home",
                Price = 249m,
                OldPrice = 310m,
                Stock = 14,
                ImageUrl = "/images/smart-lamp.svg",
                BadgeAr = "ديكور عصري",
                BadgeFr = "Design",
                Featured = true,
                Rating = 4.9,
                ReviewsCount = 19,
                CreatedAt = now
            }
        };

        var orders = new List<Order>
        {
            new()
            {
                Id = "ord-demo1001",
                OrderCode = "HS-1001",
                CustomerName = "ياسين العلمي",
                Phone = "0612345678",
                City = "Casablanca",
                Address = "شارع الزرقطوني، المعاريف، رقم 42",
                PaymentMethod = "cod",
                Status = "confirmed",
                Subtotal = 449m,
                ShippingFee = 0m,
                Total = 449m,
                Items = new List<OrderItem>
                {
                    new()
                    {
                        ProductId = "prod-watch01",
                        ProductNameAr = "ساعة ذكية تيتانيوم برو AMOLED",
                        ProductNameFr = "Montre Connectée Titanium Pro AMOLED",
                        UnitPrice = 449m,
                        Quantity = 1,
                        ImageUrl = "/images/smartwatch.svg"
                    }
                },
                CreatedAt = now.AddHours(-14),
                UpdatedAt = now.AddHours(-10)
            },
            new()
            {
                Id = "ord-demo1002",
                OrderCode = "HS-1002",
                CustomerName = "سلمى بنعلي",
                Phone = "0698765432",
                City = "Rabat",
                Address = "حي الرياض، زنقة النخيل، إقامة الياسمين",
                PaymentMethod = "cod",
                Status = "pending",
                Subtotal = 320m,
                ShippingFee = 0m,
                Total = 320m,
                Items = new List<OrderItem>
                {
                    new()
                    {
                        ProductId = "prod-oud04",
                        ProductNameAr = "عطر عود العنبر الملكي - 100 مل",
                        ProductNameFr = "Parfum Oud Ambre Royal - 100 ml",
                        UnitPrice = 320m,
                        Quantity = 1,
                        ImageUrl = "/images/perfume.jpg"
                    }
                },
                CreatedAt = now.AddHours(-3),
                UpdatedAt = now.AddHours(-3)
            }
        };

        return new StoreDatabase
        {
            Products = products,
            Orders = orders,
            Coupons = CreateDefaultCoupons(),
            Settings = new StoreSettings(),
            NextOrderNumber = 1003
        };
    }

    private static List<PromoCoupon> CreateDefaultCoupons() => new()
    {
        new()
        {
            Id = "cpn-hamza10",
            Code = "HAMZA10",
            DiscountType = "percent",
            Value = 10m,
            MinOrderAmount = 150m,
            Active = true,
            UsedCount = 0
        },
        new()
        {
            Id = "cpn-freeship",
            Code = "LIVRAISON",
            DiscountType = "freeship",
            Value = 0m,
            MinOrderAmount = 100m,
            Active = true,
            UsedCount = 0
        }
    };
}
