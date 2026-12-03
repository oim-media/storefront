# OIM Integration for Shopify Online Store 2.0

> **Trademark & Non-Affiliation Notice:** *Shopify* is a registered trademark of Shopify Inc. `oim-media/storefront` and OIM Interactive Media are independent open-source software projects created by Xue Studios LLC and are **not affiliated with, endorsed by, or sponsored by Shopify Inc.**

This directory provides ready-to-use Liquid assets for merchants who want to render signed, 10-language `.oim.png` hero banners, promo banners, and interactive product cards inside a **Shopify Online Store 2.0** storefront.

---

## ⚠️ Critical Rule: Never Pass `.oim.png` Through Shopify `image_url`

Shopify's `image_url` (and legacy `img_url`) Liquid filters resize images and re-encode them as WebP/AVIF on Shopify's image CDN, which **strips the signed `OIM_Data` PNG chunk and breaks ECDSA P-256 + `sha256-idat` verification**.

Always load `.oim.png` artwork through one of these **unmodified binary paths**:

1. **OIM Studio "Publish to embed" URL (Recommended):**
   - Publish any design in OIM Studio (`https://embed.oim.media/<id>.oim.png`) and paste the URL into a theme section setting or product URL metafield (`product.metafields.oim.embed_url`).
2. **Shopify Content > Files (Raw File Reference):**
   - Upload your signed `.oim.png` file under **Content → Files** (or a **File Reference** product metafield `custom.oim_card` accepting generic files) and render `metafield.value.url | file_url` — **never** `| image_url`.

Both paths preserve the exact `IDAT` bytes and `OIM_Data` chunk so `<oim-player>` verifies cleanly and translates automatically to the shopper's active Shopify Markets locale via `{{ request.locale.iso_code }}`.

---

## Contents

### 1. Drop-In Theme Sections (`theme-sections/`)
Copy directly into an existing Shopify OS 2.0 theme:
- `sections/oim-hero.liquid` — Full-width editorial `.oim.png` banner synced to `request.locale.iso_code`.
- `sections/oim-promo-banner.liquid` — Mid-page frosted promotional `.oim.png` banner with Lottie support.
- `sections/oim-product-grid.liquid` — Multi-column collection grid using `snippets/oim-card.liquid` + interactive `<oim-player>` cards with native fallback to Shopify `product.featured_media`.
- `snippets/oim-card.liquid` — Reusable product card snippet reading `product.metafields.oim.embed_url` or `product.metafields.oim.card`.
- `templates/index.json` — Example OS 2.0 homepage JSON template wiring the sections together.

### 2. Theme App Extension (`theme-app-extension/`)
Ready to bundle inside a Shopify CLI app project (`shopify app init`):
- `shopify.extension.toml` — Theme App Extension manifest (`target = "section"` & `target = "head"`).
- `blocks/oim-player-embed.liquid` — App Embed block injecting `<script src="..." defer></script>` once per storefront (configurable URL, defaults to `https://cdn.oim.media/player/v1/oim-player.js`, so relative `vendor/` assets like `lottie_light-5.13.0.js` resolve cleanly without hitting Shopify's flat `assets/` restriction).
- `blocks/oim-banner.liquid` — Drag-and-drop Theme Editor banner block.
- `blocks/oim-product-card.liquid` — Drag-and-drop Theme Editor product card block usable inside PDP / Featured Product templates.
- `locales/en.default.json` & `locales/es.json` — Schema editor translations.

---

## Quick Verification Checklist on a Shopify Development Store

1. Open your storefront with `?locale=fr` or switch market currency/language in the Shopify country/language selector.
2. Confirm `<oim-player lang="...">` reflects `{{ request.locale.iso_code }}` with valid ECDSA verification (`el.getSecurityStatus() === 'verified'` or `'verified_authorless'`).
3. Confirm DevTools Network shows the raw `.oim.png` MIME `image/png` with zero resize parameters (`?width=`) appended.
