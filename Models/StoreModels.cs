namespace HamzaStor.Models;

/// <summary>
/// Represents an e-commerce product with bilingual Arabic and French metadata.
/// </summary>
public sealed class Product
{
    public string Id { get; set; } = string.Empty;
    public string NameAr { get; set; } = string.Empty;
    public string NameFr { get; set; } = string.Empty;
    public string DescriptionAr { get; set; } = string.Empty;
    public string DescriptionFr { get; set; } = string.Empty;
    public string Category { get; set; } = "electronics";
    public decimal Price { get; set; }
    public decimal? OldPrice { get; set; }
    public int Stock { get; set; }
    public string ImageUrl { get; set; } = string.Empty;
    public string? BadgeAr { get; set; }
    public string? BadgeFr { get; set; }
    public bool Featured { get; set; }
    public double Rating { get; set; } = 4.8;
    public int ReviewsCount { get; set; } = 24;
    public List<string> Sizes { get; set; } = new();
    public List<string> Colors { get; set; } = new();
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Discount promo coupon configured by the store owner.
/// </summary>
public sealed class PromoCoupon
{
    public string Id { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string DiscountType { get; set; } = "percent"; // percent | fixed | freeship
    public decimal Value { get; set; }
    public decimal MinOrderAmount { get; set; }
    public bool Active { get; set; } = true;
    public int UsedCount { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Line item stored inside a customer order.
/// </summary>
public sealed class OrderItem
{
    public string ProductId { get; set; } = string.Empty;
    public string ProductNameAr { get; set; } = string.Empty;
    public string ProductNameFr { get; set; } = string.Empty;
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; }
    public string ImageUrl { get; set; } = string.Empty;
    public string? SelectedSize { get; set; }
    public string? SelectedColor { get; set; }
}

/// <summary>
/// Customer order supporting Cash on Delivery (COD) and WhatsApp ordering.
/// </summary>
public sealed class Order
{
    public string Id { get; set; } = string.Empty;
    public string OrderCode { get; set; } = string.Empty;
    public string CustomerName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public string PaymentMethod { get; set; } = "cod";
    public string Status { get; set; } = "pending";
    public decimal Subtotal { get; set; }
    public decimal DiscountAmount { get; set; }
    public string? CouponCode { get; set; }
    public decimal ShippingFee { get; set; }
    public decimal Total { get; set; }
    public string? AiConfirmationReply { get; set; }
    public string? WhatsAppDeliveryStatus { get; set; }
    public List<OrderItem> Items { get; set; } = new();
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Log entry for AI and WhatsApp automated replies.
/// </summary>
public sealed class AutomationLogEntry
{
    public string Id { get; set; } = string.Empty;
    public string Channel { get; set; } = "web-ai";
    public string Recipient { get; set; } = string.Empty;
    public string CustomerMessage { get; set; } = string.Empty;
    public string AiReply { get; set; } = string.Empty;
    public string DeliveryStatus { get; set; } = "delivered";
    public string? ProviderUsed { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Storefront configuration, shipping rules, ad pixels, WhatsApp Cloud API, and AI auto-reply settings.
/// </summary>
public sealed class StoreSettings
{
    public string StoreName { get; set; } = "HAMZA STOR";
    public string WhatsAppNumber { get; set; } = "212682971561";
    public decimal ShippingFee { get; set; } = 35m;
    public decimal FreeShippingThreshold { get; set; } = 300m;
    public string AnnouncementAr { get; set; } = "توصيل مجاني ابتداءً من 300 درهم لجميع المدن المغربية • الدفع عند الاستلام";
    public string AnnouncementFr { get; set; } = "Livraison gratuite dès 300 DH partout au Maroc • Paiement à la livraison";
    public string AdminPin { get; set; } = "hamza2026";
    public string? MetaPixelId { get; set; }
    public string? TikTokPixelId { get; set; }

    // AI & WhatsApp Automation Settings
    public bool AiEnabled { get; set; } = true;
    public string AiProvider { get; set; } = "gemini";
    public string AiModel { get; set; } = "gemini-2.5-flash";
    public string? AiApiKey { get; set; }
    public string AiSystemPrompt { get; set; } =
        "أنت مساعد ذكي لمتجر HAMZA STOR المغربي. جاوب الزبناء بأسلوب مغربي محترم وواضح (بالدارجة/العربية أو الفرنسية حسب لغة الزبون). أكد ليهم أن الدفع عند الاستلام والتوصيل سريع 24-48 ساعة، ومجاني ابتداءً من 300 درهم.";
    public bool WhatsAppAutoReplyEnabled { get; set; } = true;
    public string? WhatsAppPhoneNumberId { get; set; }
    public string? WhatsAppAccessToken { get; set; }
    public string WhatsAppVerifyToken { get; set; } = "hamza_stor_verify_2026";
}

/// <summary>
/// Public projection of store settings exposed to customers without admin/API secrets.
/// </summary>
public sealed record PublicStoreSettings(
    string StoreName,
    string WhatsAppNumber,
    decimal ShippingFee,
    decimal FreeShippingThreshold,
    string AnnouncementAr,
    string AnnouncementFr,
    bool AiEnabled,
    string? MetaPixelId,
    string? TikTokPixelId
);

/// <summary>
/// Admin projection of automation settings with masked API keys.
/// </summary>
public sealed record AdminAutomationSettings(
    bool AiEnabled,
    string AiProvider,
    string AiModel,
    bool HasAiApiKey,
    string AiSystemPrompt,
    bool WhatsAppAutoReplyEnabled,
    string? WhatsAppPhoneNumberId,
    bool HasWhatsAppAccessToken,
    string WhatsAppVerifyToken
);

/// <summary>
/// Root persisted JSON database structure.
/// </summary>
public sealed class StoreDatabase
{
    public List<Product> Products { get; set; } = new();
    public List<Order> Orders { get; set; } = new();
    public List<PromoCoupon> Coupons { get; set; } = new();
    public List<AutomationLogEntry> AutomationLogs { get; set; } = new();
    public StoreSettings Settings { get; set; } = new();
    public int NextOrderNumber { get; set; } = 1003;
}

public sealed record CreateOrderItemRequest(
    string ProductId,
    int Quantity,
    string? SelectedSize = null,
    string? SelectedColor = null
);

public sealed record CreateOrderRequest(
    string CustomerName,
    string Phone,
    string City,
    string Address,
    string? Notes,
    string PaymentMethod,
    string? Language,
    List<CreateOrderItemRequest> Items,
    string? CouponCode = null
);

public sealed record ProductUpsertRequest(
    string NameAr,
    string NameFr,
    string DescriptionAr,
    string DescriptionFr,
    string Category,
    decimal Price,
    decimal? OldPrice,
    int Stock,
    string ImageUrl,
    string? BadgeAr,
    string? BadgeFr,
    bool Featured,
    List<string>? Sizes = null,
    List<string>? Colors = null
);

public sealed record UpdateOrderStatusRequest(string Status);

public sealed record AdminLoginRequest(string Pin);

public sealed record UpdateSettingsRequest(
    string StoreName,
    string WhatsAppNumber,
    decimal ShippingFee,
    decimal FreeShippingThreshold,
    string AnnouncementAr,
    string AnnouncementFr,
    string? NewAdminPin,
    string? MetaPixelId = null,
    string? TikTokPixelId = null
);

public sealed record UpdateAutomationSettingsRequest(
    bool AiEnabled,
    string AiProvider,
    string AiModel,
    string? AiApiKey,
    string AiSystemPrompt,
    bool WhatsAppAutoReplyEnabled,
    string? WhatsAppPhoneNumberId,
    string? WhatsAppAccessToken,
    string WhatsAppVerifyToken
);

public sealed record ValidateCouponRequest(string Code, decimal Subtotal);

public sealed record CreateCouponRequest(
    string Code,
    string DiscountType,
    decimal Value,
    decimal MinOrderAmount
);

public sealed record AiChatRequest(
    string Message,
    string? Language,
    List<AiChatTurn>? History
);

public sealed record AiChatTurn(string Role, string Text);
