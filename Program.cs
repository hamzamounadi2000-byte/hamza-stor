using System.Text.Json;
using HamzaStor.Models;
using HamzaStor.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
});

builder.Services.AddSingleton<StoreRepository>();
builder.Services.AddSingleton<AdminAuthService>();
builder.Services.AddHttpClient<AiAndWhatsAppService>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(15);
});

var app = builder.Build();

app.UseDefaultFiles();
app.UseStaticFiles();

// Health check
app.MapGet("/api/health", () => Results.Ok(new { status = "ok", store = "HAMZA STOR" }));

// Combined storefront bootstrap endpoint
app.MapGet("/api/storefront", async (
    StoreRepository repo,
    string? category,
    string? search,
    string? sort) =>
{
    var (products, settings) = await repo.GetStorefrontAsync(category, search, sort);
    return Results.Ok(new { products, settings });
});

// Public products endpoints
app.MapGet("/api/products", async (StoreRepository repo, string? category, string? search, string? sort) =>
{
    var products = await repo.GetProductsAsync(category, search, sort);
    return Results.Ok(products);
});

app.MapGet("/api/products/{id}", async (StoreRepository repo, string id) =>
{
    var product = await repo.GetProductByIdAsync(id);
    return product is null ? Results.NotFound(new { error = "Product not found." }) : Results.Ok(product);
});

// Public checkout & order tracking endpoints (triggers AI auto-reply + WhatsApp delivery)
app.MapPost("/api/orders", async (
    StoreRepository repo,
    AiAndWhatsAppService aiService,
    CreateOrderRequest req) =>
{
    var (order, error) = await repo.CreateOrderAsync(req);
    if (error is not null || order is null)
    {
        return Results.BadRequest(new { error = error ?? "Order failed." });
    }

    var (aiReply, waStatus, _) = await aiService.HandleNewOrderAsync(order, req.Language);
    order.AiConfirmationReply = aiReply;
    order.WhatsAppDeliveryStatus = waStatus;

    return Results.Created($"/api/orders/track/{order.OrderCode}", order);
});

app.MapGet("/api/orders/track/{query}", async (StoreRepository repo, string query) =>
{
    var orders = await repo.TrackOrdersAsync(query);
    return Results.Ok(orders);
});

app.MapPost("/api/coupons/validate", async (StoreRepository repo, ValidateCouponRequest req) =>
{
    var (valid, discountAmount, freeShipping, code, error) = await repo.ValidateCouponAsync(req.Code, req.Subtotal);
    return valid
        ? Results.Ok(new { valid = true, discountAmount, freeShipping, code })
        : Results.BadRequest(new { valid = false, error });
});

// Public Storefront AI Chat Assistant
app.MapPost("/api/ai/chat", async (
    StoreRepository repo,
    AiAndWhatsAppService aiService,
    AiChatRequest req) =>
{
    if (string.IsNullOrWhiteSpace(req.Message))
    {
        return Results.BadRequest(new { error = "Message is required." });
    }

    var lang = string.Equals(req.Language, "fr", StringComparison.OrdinalIgnoreCase) ? "fr" : "ar";
    var (reply, provider) = await aiService.GenerateStoreReplyAsync(req.Message, lang, req.History);

    await repo.AddAutomationLogAsync(new AutomationLogEntry
    {
        Id = $"log-{Guid.NewGuid():N}"[..12],
        Channel = "web-ai",
        Recipient = "Storefront Visitor",
        CustomerMessage = req.Message.Trim(),
        AiReply = reply,
        DeliveryStatus = "delivered",
        ProviderUsed = provider,
        CreatedAt = DateTime.UtcNow
    });

    return Results.Ok(new { reply, provider });
});

// Meta WhatsApp Cloud API Webhook Verification & Incoming Messages
app.MapGet("/api/whatsapp/webhook", async (HttpRequest http, StoreRepository repo) =>
{
    var mode = http.Query["hub.mode"].ToString();
    var token = http.Query["hub.verify_token"].ToString();
    var challenge = http.Query["hub.challenge"].ToString();

    var settings = await repo.GetSettingsSnapshotAsync();
    if (mode == "subscribe" && !string.IsNullOrWhiteSpace(token) && token == settings.WhatsAppVerifyToken)
    {
        return Results.Text(challenge, "text/plain");
    }

    return Results.Unauthorized();
});

app.MapPost("/api/whatsapp/webhook", async (HttpRequest http, AiAndWhatsAppService aiService) =>
{
    try
    {
        using var doc = await JsonDocument.ParseAsync(http.Body);
        var handled = await aiService.HandleIncomingWhatsAppWebhookAsync(doc.RootElement);
        return Results.Ok(new { status = "ok", handled });
    }
    catch
    {
        return Results.BadRequest(new { error = "Invalid webhook payload." });
    }
});

// Admin authentication
app.MapPost("/api/admin/login", async (StoreRepository repo, AdminAuthService auth, AdminLoginRequest req) =>
{
    if (string.IsNullOrWhiteSpace(req.Pin) || !await repo.VerifyAdminPinAsync(req.Pin))
    {
        return Results.Unauthorized();
    }

    return Results.Ok(new { token = auth.IssueToken() });
});

// Protected admin endpoints
app.MapGet("/api/admin/dashboard", async (HttpRequest http, StoreRepository repo, AdminAuthService auth) =>
{
    if (!auth.ValidateRequest(http)) return Results.Unauthorized();
    var dashboard = await repo.GetAdminDashboardAsync();
    return Results.Ok(dashboard);
});

app.MapPut("/api/admin/automation", async (
    HttpRequest http,
    StoreRepository repo,
    AdminAuthService auth,
    UpdateAutomationSettingsRequest req) =>
{
    if (!auth.ValidateRequest(http)) return Results.Unauthorized();
    var updated = await repo.UpdateAutomationSettingsAsync(req);
    return Results.Ok(updated);
});

app.MapPost("/api/admin/automation/test", async (
    HttpRequest http,
    AiAndWhatsAppService aiService,
    AdminAuthService auth,
    AiChatRequest req) =>
{
    if (!auth.ValidateRequest(http)) return Results.Unauthorized();
    var msg = string.IsNullOrWhiteSpace(req.Message)
        ? "السلام عليكم بغيت نسول على الساعة الذكية وثمن التوصيل للدار البيضاء"
        : req.Message;
    var (reply, provider) = await aiService.GenerateStoreReplyAsync(msg, req.Language ?? "ar", null);
    return Results.Ok(new { reply, provider });
});

app.MapPost("/api/products", async (HttpRequest http, StoreRepository repo, AdminAuthService auth, ProductUpsertRequest req) =>
{
    if (!auth.ValidateRequest(http)) return Results.Unauthorized();
    if (string.IsNullOrWhiteSpace(req.NameAr) && string.IsNullOrWhiteSpace(req.NameFr))
    {
        return Results.BadRequest(new { error = "Product name is required." });
    }

    var product = await repo.CreateProductAsync(req);
    return Results.Created($"/api/products/{product.Id}", product);
});

app.MapPut("/api/products/{id}", async (HttpRequest http, StoreRepository repo, AdminAuthService auth, string id, ProductUpsertRequest req) =>
{
    if (!auth.ValidateRequest(http)) return Results.Unauthorized();
    var updated = await repo.UpdateProductAsync(id, req);
    return updated is null ? Results.NotFound(new { error = "Product not found." }) : Results.Ok(updated);
});

app.MapDelete("/api/products/{id}", async (HttpRequest http, StoreRepository repo, AdminAuthService auth, string id) =>
{
    if (!auth.ValidateRequest(http)) return Results.Unauthorized();
    var deleted = await repo.DeleteProductAsync(id);
    return deleted ? Results.Ok(new { deleted = true }) : Results.NotFound(new { error = "Product not found." });
});

app.MapPatch("/api/orders/{id}/status", async (HttpRequest http, StoreRepository repo, AdminAuthService auth, string id, UpdateOrderStatusRequest req) =>
{
    if (!auth.ValidateRequest(http)) return Results.Unauthorized();
    var order = await repo.UpdateOrderStatusAsync(id, req.Status);
    return order is null ? Results.BadRequest(new { error = "Invalid order or status." }) : Results.Ok(order);
});

app.MapPut("/api/settings", async (HttpRequest http, StoreRepository repo, AdminAuthService auth, UpdateSettingsRequest req) =>
{
    if (!auth.ValidateRequest(http)) return Results.Unauthorized();
    var updated = await repo.UpdateSettingsAsync(req);
    return Results.Ok(updated);
});

app.MapPost("/api/coupons", async (HttpRequest http, StoreRepository repo, AdminAuthService auth, CreateCouponRequest req) =>
{
    if (!auth.ValidateRequest(http)) return Results.Unauthorized();
    if (string.IsNullOrWhiteSpace(req.Code)) return Results.BadRequest(new { error = "Coupon code is required." });
    var coupon = await repo.CreateCouponAsync(req);
    return Results.Created($"/api/coupons/{coupon.Id}", coupon);
});

app.MapDelete("/api/coupons/{id}", async (HttpRequest http, StoreRepository repo, AdminAuthService auth, string id) =>
{
    if (!auth.ValidateRequest(http)) return Results.Unauthorized();
    var deleted = await repo.DeleteCouponAsync(id);
    return deleted ? Results.Ok(new { deleted = true }) : Results.NotFound(new { error = "Coupon not found." });
});

app.MapPost("/api/upload", async (HttpRequest http, IWebHostEnvironment env, AdminAuthService auth) =>
{
    if (!auth.ValidateRequest(http)) return Results.Unauthorized();
    if (!http.HasFormContentType) return Results.BadRequest(new { error = "Multipart form data expected." });

    var form = await http.ReadFormAsync();
    var file = form.Files.GetFile("file");
    if (file is null || file.Length == 0) return Results.BadRequest(new { error = "No file uploaded." });
    if (file.Length > 5 * 1024 * 1024) return Results.BadRequest(new { error = "File exceeds 5 MB limit." });

    var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
    if (ext is not (".png" or ".jpg" or ".jpeg" or ".webp"))
    {
        return Results.BadRequest(new { error = "Only PNG, JPG, and WEBP images are allowed." });
    }

    var uploadsDir = Path.Combine(env.WebRootPath, "uploads");
    Directory.CreateDirectory(uploadsDir);
    var safeName = $"{Guid.NewGuid():N}{ext}";
    var destPath = Path.Combine(uploadsDir, safeName);

    await using var stream = File.Create(destPath);
    await file.CopyToAsync(stream);

    return Results.Ok(new { url = $"/uploads/{safeName}" });
});

var port = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrWhiteSpace(port))
{
    app.Urls.Add($"http://0.0.0.0:{port}");
}

app.Run();
