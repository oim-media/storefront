# OIM Storefront Reference (`oim-media/storefront`)

A standalone, **10-language e-commerce reference storefront (KOVA)** powered by **22 signed `.oim.png` artworks** (2 editorial banners + 20 products across 5 categories) with embedded **Lottie** animations, cryptographic **ECDSA P-256 + `sha256-idat`** verification, RTL layout support for Arabic, and **zero network calls** when switching languages — plus drop-in Liquid storefront theme sections.

<p align="center">
  <a href="https://shop.oim.media" target="_blank" rel="noopener noreferrer">
    <img src="docs/storefront-demo.gif" alt="KOVA OIM Storefront switching languages (ES, EN, FR, JA, Arabic RTL) and Dark mode with zero network requests" width="760" />
  </a>
  <br />
  <sub><em>Live demo at <a href="https://shop.oim.media">shop.oim.media</a> — 10 languages (including RTL Arabic) and Light / Dark themes with zero extra image requests.</em></sub>
</p>

---

## Highlights

- **22 real signed `.oim.png` v2 files** authored in OIM Studio and verified client-side inside `<oim-player>`:
  - `hero-banner.oim.png` (with orbiting Lottie indicator & CTA)
  - `promo-banner.oim.png` (frosted glass card + pulsing global Lottie ring)
  - **20 products** (`prod-01-headphones` .. `prod-20-espresso`) across **Audio & Tech**, **Home & Lighting**, **Coffee & Pantry**, **Carry & Travel**, and **Wellness & Objects** (4 products include live equalizer/ambient-pulse Lottie layers).
- **10 embedded languages per file**: `es`, `en`, `fr`, `de`, `it`, `pt`, `ja`, `ko`, `zh`, and `ar` (full RTL `dir="rtl"` UI + Arabic text shaping inside `.oim.png`).
- **Live Zero-Network Inspector**: switches all 22 mounted `<oim-player>` elements via `el.setLang(lang)` while tracking `performance.getEntriesByType('resource')` (`+0` network requests).
- **Zero external runtime CDN requests**: bundles `oim-player.js` and `vendor/` (`lottie_light-5.13.0.js`, `oim-generative-*.js`, `oim-patterns-*.js`) locally under `storefront/public/player/`.
- **Ready for Liquid-based storefront themes**: includes copy-pasteable Liquid sections (`integrations/liquid-themes/theme-sections/`).

---

## Local Development (`storefront/`)

> Uses `pnpm` exclusively.

```bash
cd storefront
pnpm install
pnpm test    # Vitest unit checks + verifies all 22 signed .oim.png assets
pnpm build   # TypeScript check + Vite static output into storefront/dist/
pnpm dev     # Local dev server (http://localhost:5173)
```

---

## Deploying a Live Sample Subdomain (Cloudflare Pages, e.g. `shop.oim.media`)

1. Connect `oim-media/storefront` to **Cloudflare Pages**.
2. Configure build settings:
   - **Root directory:** `/`
   - **Build command:** `pnpm --dir storefront install --frozen-lockfile && pnpm --dir storefront build`
   - **Build output directory:** `storefront/dist`
3. Attach custom domain **`shop.oim.media`** (already configured with CORS & long-lived caching headers in [`storefront/public/_headers`](./storefront/public/_headers)).

---

## Using with Liquid-based storefront themes

See [`integrations/liquid-themes/README.md`](./integrations/liquid-themes/README.md) for full instructions on loading unmodified `.oim.png` binaries (`https://embed.oim.media/...` or unresized `Content > Files` references) without triggering the platform `image_url` WebP/AVIF transcoding.

---

## License & Legal Notices

- Source code in this repository is licensed under the **Apache License 2.0** (see [`LICENSE`](./LICENSE) and [`NOTICE`](./NOTICE)).
- Photography credits for all 22 Pexels assets and runtime third-party notices are listed in [`NOTICE`](./NOTICE).