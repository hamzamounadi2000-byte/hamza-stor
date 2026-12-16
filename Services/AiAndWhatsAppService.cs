using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using HamzaStor.Models;

namespace HamzaStor.Services;

/// <summary>
/// Handles AI storefront chat replies, automatic order confirmation replies,
/// and Meta WhatsApp Cloud API messaging + incoming webhook auto-replies.
/// </summary>
public sealed class AiAndWhatsAppService
{
    private static readonly Regex OrderCodeRegex = new(@"\bHS-\d{3,6}\b", RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private readonly StoreRepository _repo;
    private readonly HttpClient _http;

    public AiAndWhatsAppService(StoreRepository repo, HttpClient http)
    {
        _repo = repo;
        _http = http;
    }

    /// <summary>
    /// Generates an intelligent store assistant reply (external LLM if configured, else grounded local engine).
    /// </summary>
    public async Task<(string Reply, string ProviderUsed)> GenerateStoreReplyAsync(
        string message,
        string language = "ar",
        List<AiChatTurn>? history = null)
    {
        var settings = await _repo.GetSettingsSnapshotAsync();
        var products = await _repo.GetProductsAsync();

        // Check if message asks about an order code like HS-1001
        string? orderContext = null;
        var match = OrderCodeRegex.Match(message ?? string.Empty);
        if (match.Success)
        {
            var matchedOrders = await _repo.TrackOrdersAsync(match.Value);
            if (matchedOrders.Count > 0)
            {
                var o = matchedOrders[0];
                orderContext = $"Order {o.OrderCode}: Status={o.Status}, City={o.City}, Total={o.Total:0} DH, Items={string.Join(", ", o.Items.Select(i => $"{i.ProductNameFr} x{i.Quantity}"))}";
            }
        }

        if (settings.AiEnabled && !string.IsNullOrWhiteSpace(settings.AiApiKey))
        {
            var externalReply = await TryExternalAiAsync(
                settings,
                products,
                orderContext,
                message ?? string.Empty,
                language,
                history
            );
            if (!string.IsNullOrWhiteSpace(externalReply))
            {
                return (externalReply, $"{settings.AiProvider}:{settings.AiModel}");
            }
        }

        var localReply = BuildSmartLocalReply(settings, products, orderContext, message ?? string.Empty, language);
        return (localReply, "hamza-smart-assistant");
    }

    /// <summary>
    /// Generates an AI confirmation reply when a customer places an order and attempts WhatsApp delivery.
    /// </summary>
    public async Task<(string AiReply, string WhatsAppStatus, string ProviderUsed)> HandleNewOrderAsync(
        Order order,
        string? language)
    {
        var settings = await _repo.GetSettingsSnapshotAsync();
        var lang = string.Equals(language, "fr", StringComparison.OrdinalIgnoreCase) ? "fr" : "ar";

        var itemsList = string.Join(", ", order.Items.Select(i =>
        {
            var variantParts = new[] { i.SelectedSize, i.SelectedColor }.Where(v => !string.IsNullOrWhiteSpace(v)).ToList();
            var variantText = variantParts.Count > 0 ? $" ({string.Join(" / ", variantParts)})" : "";
            return $"{(lang == "ar" ? i.ProductNameAr : i.ProductNameFr)}{variantText} x{i.Quantity}";
        }));

        string aiReply;
        string providerUsed = "hamza-smart-assistant";

        if (settings.AiEnabled && !string.IsNullOrWhiteSpace(settings.AiApiKey))
        {
            var prompt = lang == "fr"
                ? $"Rédige un court message WhatsApp chaleureux de confirmation de commande pour {order.CustomerName}. Code: {order.OrderCode}. Articles: {itemsList}. Ville: {order.City}. Total à payer à la livraison: {order.Total:0} DH. Délai: 24-48h."
                : $"اكتب رسالة ترحيب وتأكيد طلب قصيرة ودافئة بالدارجة المغربية أو العربية للزبون {order.CustomerName}. رقم الطلب: {order.OrderCode}. المنتجات: {itemsList}. المدينة: {order.City}. المجموع عند الاستلام: {order.Total:0} درهم. التوصيل خلال 24-48 ساعة.";

            var products = await _repo.GetProductsAsync();
            var external = await TryExternalAiAsync(settings, products, null, prompt, lang, null);
            if (!string.IsNullOrWhiteSpace(external))
            {
                aiReply = external;
                providerUsed = $"{settings.AiProvider}:{settings.AiModel}";
            }
            else
            {
                aiReply = BuildLocalOrderReply(order, itemsList, lang, settings.WhatsAppNumber);
            }
        }
        else
        {
            aiReply = BuildLocalOrderReply(order, itemsList, lang, settings.WhatsAppNumber);
        }

        var waStatus = "disabled";
        if (settings.WhatsAppAutoReplyEnabled)
        {
            waStatus = await SendWhatsAppTextAsync(settings, order.Phone, aiReply);
        }

        await _repo.UpdateOrderAiResultAsync(order.Id, aiReply, waStatus);
        await _repo.AddAutomationLogAsync(new AutomationLogEntry
        {
            Id = $"log-{Guid.NewGuid():N}"[..12],
            Channel = "whatsapp-order",
            Recipient = order.Phone,
            CustomerMessage = $"New Order {order.OrderCode} ({order.City}) - {order.Total:0} DH",
            AiReply = aiReply,
            DeliveryStatus = waStatus,
            ProviderUsed = providerUsed,
            CreatedAt = DateTime.UtcNow
        });

        return (aiReply, waStatus, providerUsed);
    }

    /// <summary>
    /// Processes incoming Meta WhatsApp Cloud API webhook notifications and sends an AI auto-reply.
    /// </summary>
    public async Task<int> HandleIncomingWhatsAppWebhookAsync(JsonElement root)
    {
        var settings = await _repo.GetSettingsSnapshotAsync();
        if (!settings.WhatsAppAutoReplyEnabled)
        {
            return 0;
        }

        var handled = 0;
        if (!root.TryGetProperty("entry", out var entries) || entries.ValueKind != JsonValueKind.Array)
        {
            return 0;
        }

        foreach (var entry in entries.EnumerateArray())
        {
            if (!entry.TryGetProperty("changes", out var changes) || changes.ValueKind != JsonValueKind.Array)
            {
                continue;
            }

            foreach (var change in changes.EnumerateArray())
            {
                if (!change.TryGetProperty("value", out var value) ||
                    !value.TryGetProperty("messages", out var messages) ||
                    messages.ValueKind != JsonValueKind.Array)
                {
                    continue;
                }

                foreach (var msg in messages.EnumerateArray())
                {
                    var from = msg.TryGetProperty("from", out var fromEl) ? fromEl.GetString() : null;
                    string? bodyText = null;
                    if (msg.TryGetProperty("text", out var textObj) && textObj.TryGetProperty("body", out var bodyEl))
                    {
                        bodyText = bodyEl.GetString();
                    }

                    if (string.IsNullOrWhiteSpace(from) || string.IsNullOrWhiteSpace(bodyText))
                    {
                        continue;
                    }

                    var lang = ContainsArabic(bodyText) ? "ar" : "fr";
                    var (aiReply, provider) = await GenerateStoreReplyAsync(bodyText, lang);
                    var waStatus = await SendWhatsAppTextAsync(settings, from, aiReply);

                    await _repo.AddAutomationLogAsync(new AutomationLogEntry
                    {
                        Id = $"log-{Guid.NewGuid():N}"[..12],
                        Channel = "whatsapp-webhook",
                        Recipient = from,
                        CustomerMessage = bodyText,
                        AiReply = aiReply,
                        DeliveryStatus = waStatus,
                        ProviderUsed = provider,
                        CreatedAt = DateTime.UtcNow
                    });

                    handled++;
                }
            }
        }

        return handled;
    }

    private async Task<string> SendWhatsAppTextAsync(StoreSettings settings, string rawRecipientPhone, string text)
    {
        if (string.IsNullOrWhiteSpace(settings.WhatsAppPhoneNumberId) ||
            string.IsNullOrWhiteSpace(settings.WhatsAppAccessToken))
        {
            return "queued_no_meta_key";
        }

        var to = StoreRepository.NormalizeMoroccanPhone(rawRecipientPhone);
        var url = $"https://graph.facebook.com/v21.0/{Uri.EscapeDataString(settings.WhatsAppPhoneNumberId)}/messages";

        using var req = new HttpRequestMessage(HttpMethod.Post, url);
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", settings.WhatsAppAccessToken);
        req.Content = new StringContent(
            JsonSerializer.Serialize(new
            {
                messaging_product = "whatsapp",
                to,
                type = "text",
                text = new { body = text }
            }),
            Encoding.UTF8,
            "application/json"
        );

        try
        {
            using var res = await _http.SendAsync(req);
            return res.IsSuccessStatusCode ? "sent" : $"error_{(int)res.StatusCode}";
        }
        catch
        {
            return "error_network";
        }
    }

    private async Task<string?> TryExternalAiAsync(
        StoreSettings settings,
        List<Product> products,
        string? orderContext,
        string userMessage,
        string language,
        List<AiChatTurn>? history)
    {
        var catalogContext = string.Join("\n", products.Select(p =>
            $"- {p.NameAr} / {p.NameFr} | Price: {p.Price:0} DH | Stock: {p.Stock} | Category: {p.Category}"));

        var systemText =
            $"{settings.AiSystemPrompt}\n\n" +
            $"Store: {settings.StoreName}\n" +
            $"Owner WhatsApp: +{settings.WhatsAppNumber}\n" +
            $"Shipping: {settings.ShippingFee:0} DH (FREE from {settings.FreeShippingThreshold:0} DH)\n" +
            $"Language preference: {(language == "fr" ? "French" : "Moroccan Arabic / Darija")}\n" +
            (orderContext is not null ? $"Order lookup result: {orderContext}\n" : "") +
            $"Catalog:\n{catalogContext}";

        try
        {
            if (settings.AiProvider == "openai")
            {
                var messages = new List<object> { new { role = "system", content = systemText } };
                if (history is not null)
                {
                    foreach (var turn in history.TakeLast(6))
                    {
                        messages.Add(new
                        {
                            role = turn.Role == "assistant" ? "assistant" : "user",
                            content = turn.Text
                        });
                    }
                }
                messages.Add(new { role = "user", content = userMessage });

                using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.openai.com/v1/chat/completions");
                req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", settings.AiApiKey);
                req.Content = new StringContent(
                    JsonSerializer.Serialize(new
                    {
                        model = settings.AiModel,
                        messages,
                        temperature = 0.5,
                        max_tokens = 350
                    }),
                    Encoding.UTF8,
                    "application/json"
                );

                using var res = await _http.SendAsync(req);
                if (!res.IsSuccessStatusCode) return null;
                using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
                return doc.RootElement
                    .GetProperty("choices")[0]
                    .GetProperty("message")
                    .GetProperty("content")
                    .GetString()?.Trim();
            }

            // Default: Gemini generateContent API
            var geminiUrl = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(settings.AiModel)}:generateContent?key={Uri.EscapeDataString(settings.AiApiKey!)}";
            var contents = new List<object>();
            if (history is not null)
            {
                foreach (var turn in history.TakeLast(6))
                {
                    contents.Add(new
                    {
                        role = turn.Role == "assistant" ? "model" : "user",
                        parts = new[] { new { text = turn.Text } }
                    });
                }
            }
            contents.Add(new
            {
                role = "user",
                parts = new[] { new { text = userMessage } }
            });

            using var gReq = new HttpRequestMessage(HttpMethod.Post, geminiUrl);
            gReq.Content = new StringContent(
                JsonSerializer.Serialize(new
                {
                    systemInstruction = new { parts = new[] { new { text = systemText } } },
                    contents,
                    generationConfig = new { temperature = 0.5, maxOutputTokens = 350 }
                }),
                Encoding.UTF8,
                "application/json"
            );

            using var gRes = await _http.SendAsync(gReq);
            if (!gRes.IsSuccessStatusCode) return null;
            using var gDoc = JsonDocument.Parse(await gRes.Content.ReadAsStringAsync());
            return gDoc.RootElement
                .GetProperty("candidates")[0]
                .GetProperty("content")
                .GetProperty("parts")[0]
                .GetProperty("text")
                .GetString()?.Trim();
        }
        catch
        {
            return null;
        }
    }

    private static string BuildLocalOrderReply(Order order, string itemsList, string lang, string storeWa)
    {
        if (lang == "fr")
        {
            return $"Bonjour {order.CustomerName} 👋 Merci pour votre commande chez HAMZA STOR !\n" +
                   $"📦 Code : {order.OrderCode}\n" +
                   $"🛍️ Articles : {itemsList}\n" +
                   $"📍 Ville : {order.City}\n" +
                   $"💵 Total à payer à la livraison : {order.Total:0} DH\n" +
                   $"🚚 Livraison estimée sous 24h à 48h. Notre équipe vous contactera bientôt (WhatsApp : +{storeWa}).";
        }

        return $"مرحباً {order.CustomerName} 👋 شكراً بزاف على ثقتك فـ HAMZA STOR!\n" +
               $"📦 رقم الطلب ديالك: {order.OrderCode}\n" +
               $"🛍️ المنتجات: {itemsList}\n" +
               $"📍 المدينة: {order.City}\n" +
               $"💵 المجموع للدفع عند الاستلام: {order.Total:0} د.م\n" +
               $"🚚 التوصيل كيوصل فـ 24 حتى 48 ساعة، وغادي يتصل بيك فريقنا قريباً لتأكيد الطلب (واتساب: +{storeWa}).";
    }

    private static string BuildSmartLocalReply(
        StoreSettings settings,
        List<Product> products,
        string? orderContext,
        string message,
        string language)
    {
        var lower = message.ToLowerInvariant();
        var isFr = language == "fr" && !ContainsArabic(message);

        if (orderContext is not null)
        {
            return isFr
                ? $"Voici le statut de votre commande :\n{orderContext}\nPour toute question, contactez-nous sur WhatsApp : +{settings.WhatsAppNumber}"
                : $"ها هي معلومات تتبع الطلب ديالك:\n{orderContext}\nإلا احتاجيتي أي مساعدة تواصل معانا فواتساب: +{settings.WhatsAppNumber}";
        }

        // Check shipping / delivery questions
        if (ContainsAny(lower, "توصيل", "شحن", "livraison", "frais", "shipping", "ثمن التوصيل", "مدن", "villes"))
        {
            return isFr
                ? $"🚚 La livraison est à {settings.ShippingFee:0} DH partout au Maroc (24h-48h), et elle est GRATUITE dès {settings.FreeShippingThreshold:0} DH d'achat ! Paiement à la livraison."
                : $"🚚 التوصيل لجميع المدن المغربية بـ {settings.ShippingFee:0} درهم فقط (خلال 24-48 ساعة)، وكيولي مجاني فابور ابتداءً من {settings.FreeShippingThreshold:0} درهم! والدفع عند الاستلام.";
        }

        // Check payment / COD questions
        if (ContainsAny(lower, "دفع", "استلام", "خلص", "paiement", "cod", "carte", "cash"))
        {
            return isFr
                ? "💵 Chez HAMZA STOR, le paiement se fait à la livraison (Cash on Delivery) après vérification de votre colis."
                : "💵 فـ HAMZA STOR الدفع كيكون عند الاستلام (Cash on Delivery)، كتفحص الطلب ديالك عاد كتخلص الليفرور.";
        }

        // Search matching products by keyword
        var matched = products.Where(p =>
            lower.Split(' ', StringSplitOptions.RemoveEmptyEntries)
                .Any(word => word.Length >= 3 && (
                    p.NameAr.Contains(word, StringComparison.OrdinalIgnoreCase) ||
                    p.NameFr.Contains(word, StringComparison.OrdinalIgnoreCase) ||
                    p.Category.Contains(word, StringComparison.OrdinalIgnoreCase))))
            .Take(3)
            .ToList();

        if (matched.Count > 0)
        {
            var lines = string.Join("\n", matched.Select(p =>
                $"• {(isFr ? p.NameFr : p.NameAr)} — {p.Price:0} DH ({(p.Stock > 0 ? (isFr ? "En stock" : "متوفر") : "Épuisé")})"));
            return isFr
                ? $"Voici ce que nous avons trouvé pour vous :\n{lines}\nVous pouvez commander directement sur le site ou via WhatsApp (+{settings.WhatsAppNumber})."
                : $"هادو المنتجات لي لقيت ليك فالمتجر:\n{lines}\nتقدر تكومونديهم مباشرة من الزر 'اطلب الآن' أو فواتساب (+{settings.WhatsAppNumber}).";
        }

        // Default helpful greeting + bestsellers summary
        var top3 = string.Join("\n", products.Take(3).Select(p =>
            $"• {(isFr ? p.NameFr : p.NameAr)} — {p.Price:0} DH"));

        return isFr
            ? $"Bonjour ! 👋 Je suis l'assistant IA de HAMZA STOR.\nNos best-sellers du moment :\n{top3}\n\nPosez-moi une question sur un produit, la livraison ({settings.ShippingFee:0} DH, gratuite dès {settings.FreeShippingThreshold:0} DH) ou envoyez votre code commande (ex: HS-1001) !"
            : $"مرحباً بيك فـ HAMZA STOR! 👋 أنا المساعد الذكي ديال المتجر.\nأبرز المنتجات المتوفرة دابا:\n{top3}\n\nسولني على أي منتج، ثمن التوصيل ({settings.ShippingFee:0} د.م ومجاني من {settings.FreeShippingThreshold:0} د.م)، أو صيفط رقم طلبك (مثال: HS-1001) باش نتبعو ليك!";
    }

    private static bool ContainsAny(string text, params string[] keywords) =>
        keywords.Any(k => text.Contains(k, StringComparison.OrdinalIgnoreCase));

    private static bool ContainsArabic(string text) =>
        text.Any(c => c is >= '\u0600' and <= '\u06FF');
}
