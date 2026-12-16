# HAMZA STOR — متجر إلكتروني عصري

Full-stack bilingual (Arabic RTL / French LTR) e-commerce storefront & admin dashboard built with **ASP.NET Core 8** (`net8.0`) and zero external NuGet dependencies.

## Features
- **Bilingual Storefront (`/`):** Instant Arabic (RTL) & French (LTR) switcher, search, category filters, size & color variants, wishlist, quick-view modal, slide-over cart with free-shipping progress bar (`300 DH`), Moroccan COD & WhatsApp ordering (`+212682971561`), and promo codes (`HAMZA10`, `LIVRAISON`).
- **Customer Profile (`حسابي / Mon Profil`):** Sleek customer profile modal with saved shipping details (auto-fills checkout), live order history, and favorites list.
- **AI Assistant & WhatsApp Cloud API:** Storefront AI chat widget, instant personalized AI order confirmation replies, Meta WhatsApp Cloud API webhook (`/api/whatsapp/webhook`), and Gemini/OpenAI integration.
- **Admin Dashboard (`/admin.html`):** PIN-protected (`hamza2026`) management panel with KPI stats, orders workflow, printable Bon de Livraison (`🖨️`), product & variant CRUD + image upload, promo coupons CRUD, Meta/TikTok Pixel IDs, and AI/WhatsApp logs.

## Running Locally
```powershell
dotnet run --urls http://localhost:5080
```
- Storefront: `http://localhost:5080`
- Admin Dashboard: `http://localhost:5080/admin.html` (Default PIN: `hamza2026` — change it in Settings before publishing!)

## Publishing Online (للعموم)
The project includes a production `Dockerfile` and `render.yaml` (`PORT` env var supported):
1. Push `hamza-stor` to a GitHub repository.
2. Connect the repository on **Render.com** (Blueprint / Docker) or **Railway.app** — it builds and deploys automatically with free HTTPS!
3. After deploying, update your Admin PIN, add your real products, and optionally paste your Meta WhatsApp Cloud API & Gemini API keys in `/admin.html` → **الذكاء الاصطناعي وواتساب**.
