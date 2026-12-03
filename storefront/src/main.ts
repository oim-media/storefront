/*
 * Copyright (c) 2026 Xue Studios LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import "./styles.css";
import {
  BANNERS,
  PRODUCTS,
  filterProducts,
  type CategoryId,
  type StorefrontProduct,
} from "./catalog";
import {
  LANG_META,
  SUPPORTED_LANGS,
  UI_STRINGS,
  formatUsdPrice,
  isRtlLang,
  type LangCode,
} from "./i18n";
import {
  addToCart,
  clearCart,
  getCartCount,
  getCartSubtotal,
  removeFromCart,
  type CartItem,
} from "./cart";

interface OimPlayerEl extends HTMLElement {
  setLang(lang: string): void;
  getSecurityStatus(): string | null;
  getMetadata(): Record<string, unknown> | null;
  readonly languages?: string[];
  readonly currentLang?: string | null;
}

interface AppState {
  lang: LangCode;
  category: CategoryId;
  query: string;
  theme: "light" | "dark";
  cart: CartItem[];
  inspectProductId: string | null;
  modalLang: LangCode;
  cartOpen: boolean;
  checkoutDoneCount: number | null;
  lastLangSwitchNetDelta: number;
}

const FREE_SHIPPING_THRESHOLD = 120;
const PRICE_BY_ID: Record<string, number> = Object.fromEntries(
  PRODUCTS.map((p) => [p.id, p.priceUsd]),
);

const initialLang = detectInitialLang();
const state: AppState = {
  lang: initialLang,
  category: "all",
  query: "",
  theme: "light",
  cart: [],
  inspectProductId: null,
  modalLang: initialLang,
  cartOpen: false,
  checkoutDoneCount: null,
  lastLangSwitchNetDelta: 0,
};

function detectInitialLang(): LangCode {
  const param = new URLSearchParams(window.location.search).get("lang");
  if (param && SUPPORTED_LANGS.includes(param as LangCode)) {
    return param as LangCode;
  }
  return "es";
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getAllGalleryPlayers(): OimPlayerEl[] {
  return Array.from(document.querySelectorAll<OimPlayerEl>("[data-oim-gallery='true']"));
}

function renderShell(): void {
  const root = document.getElementById("app");
  if (!root) return;

  const t = UI_STRINGS[state.lang];
  const heroSplitIndex = 8;
  const topProducts = PRODUCTS.slice(0, heroSplitIndex);
  const bottomProducts = PRODUCTS.slice(heroSplitIndex);

  const renderCardHtml = (p: StorefrontProduct) => `
    <article class="product-card" data-product-id="${p.id}">
      <div class="card-media" data-inspect-id="${p.id}">
        <oim-player
          data-oim-gallery="true"
          data-player-id="${p.id}"
          src="${p.oimSrc}"
          lang="${state.lang}"
          fit="contain"
          poster="auto"
          alt="${escapeHtml(p.name[state.lang])}"
        ></oim-player>
      </div>
      <div class="card-body">
        <div class="card-meta-row">
          <span class="mono">${escapeHtml(p.sku)}${p.hasLottie ? ` · <span data-i18n-lottie style="color:var(--accent)">✦ ${escapeHtml(t.lottieBadge)}</span>` : ""}</span>
          <span data-card-status="${p.id}" class="mono">OIM v2</span>
        </div>
        <h3 class="card-title" data-card-name="${p.id}">${escapeHtml(p.name[state.lang])}</h3>
        <p class="card-tagline" data-card-tagline="${p.id}">${escapeHtml(p.tagline[state.lang])}</p>
        <div class="card-actions">
          <span class="card-price" data-card-price="${p.id}">${escapeHtml(formatUsdPrice(p.priceUsd, state.lang))}</span>
          <div class="card-btn-group">
            <button type="button" class="btn-secondary" data-inspect-btn="${p.id}">${escapeHtml(t.inspectOim)}</button>
            <button type="button" class="btn-primary" data-add-btn="${p.id}">${escapeHtml(t.addToCart)}</button>
          </div>
        </div>
      </div>
    </article>
  `;

  root.innerHTML = `
    <header class="site-header">
      <div class="container header-inner">
        <a href="#top" class="brand">
          <span class="brand-mark">KV</span>
          <div>
            <div class="brand-title-row">
              <span class="brand-name">KOVA</span>
              <span class="oim-tag">OIM v2</span>
            </div>
            <div class="brand-tagline" id="ui-brand-tagline">${escapeHtml(t.brandTagline)}</div>
          </div>
        </a>

        <div class="header-controls">
          <div class="search-box">
            <label for="search-input" class="sr-only">Search</label>
            <input
              id="search-input"
              class="search-input"
              type="search"
              placeholder="${escapeHtml(t.searchPlaceholder)}"
              value="${escapeHtml(state.query)}"
            />
          </div>

          <label for="lang-select" class="sr-only">Language</label>
          <select id="lang-select" class="lang-select" aria-label="Language selector">
            ${SUPPORTED_LANGS.map((code) => {
              const meta = LANG_META[code];
              return `<option value="${code}" ${code === state.lang ? "selected" : ""}>${meta.shortCode} · ${escapeHtml(meta.nativeLabel)}</option>`;
            }).join("")}
          </select>

          <button type="button" id="theme-toggle" class="icon-btn" aria-label="Toggle color theme">
            <span id="ui-theme-label">${escapeHtml(t.themeLabel)}</span>
          </button>

          <button type="button" id="cart-open-btn" class="icon-btn cart-btn">
            <span id="ui-cart-label">${escapeHtml(t.cartLabel)}</span>
            <span class="cart-badge" id="ui-cart-badge">0</span>
          </button>
        </div>
      </div>
    </header>

    <aside class="inspector-bar" aria-label="OIM Live Inspector">
      <div class="container inspector-inner">
        <div class="inspector-metrics">
          <span class="metric-pill">
            <span class="metric-dot" aria-hidden="true"></span>
            <strong id="ui-inspector-title">${escapeHtml(t.inspectorTitle)}:</strong>
          </span>
          <span class="metric-pill">
            <span id="ui-players-label">${escapeHtml(t.playersMounted)}</span>:
            <span class="metric-value" id="inspector-mounted-count">22</span>
          </span>
          <span class="metric-pill">
            <span id="ui-verified-label">${escapeHtml(t.ecdsaVerified)}</span>:
            <span class="metric-value" id="inspector-verified-count">0 / 22</span>
          </span>
          <span class="metric-pill">
            <span id="ui-net-label">${escapeHtml(t.langSwitchRequests)}</span>:
            <span class="metric-value" id="inspector-net-delta">+0</span>
          </span>
          <span class="metric-pill">
            <span id="ui-active-lang-label">${escapeHtml(t.activeLanguage)}</span>:
            <span class="metric-value" id="inspector-active-lang">${state.lang.toUpperCase()}</span>
          </span>
        </div>
        <span class="inspector-hint" id="ui-zero-net-hint">${escapeHtml(t.zeroNetworkHint)}</span>
      </div>
    </aside>

    <main id="top" class="container">
      <div class="quick-lang-strip" role="group" aria-label="Quick 10-language switcher">
        ${SUPPORTED_LANGS.map((code) => {
          const meta = LANG_META[code];
          return `<button type="button" class="quick-lang-btn" data-lang-btn="${code}" aria-pressed="${String(code === state.lang)}">${meta.shortCode} · ${escapeHtml(meta.nativeLabel)}</button>`;
        }).join("")}
      </div>

      <section class="hero-section">
        <div class="oim-banner-frame hero">
          <oim-player
            id="hero-player"
            data-oim-gallery="true"
            src="${BANNERS.hero.oimSrc}"
            lang="${state.lang}"
            fit="contain"
            poster="auto"
            alt="${BANNERS.hero.alt}"
          ></oim-player>
          <a href="#catalog-start" class="hero-floating-jump" id="ui-hero-jump">${escapeHtml(t.heroJumpBtn)} ↓</a>
        </div>
      </section>

      <section id="catalog-start" aria-label="Catalog">
        <div class="catalog-toolbar">
          <div class="category-pills" role="group" aria-label="Product categories">
            <button type="button" class="category-pill" data-category="all" aria-pressed="true" id="cat-all">${escapeHtml(t.categoryAll)}</button>
            <button type="button" class="category-pill" data-category="audio-tech" aria-pressed="false" id="cat-audio-tech">${escapeHtml(t.categoryAudioTech)}</button>
            <button type="button" class="category-pill" data-category="home-lighting" aria-pressed="false" id="cat-home-lighting">${escapeHtml(t.categoryHomeLighting)}</button>
            <button type="button" class="category-pill" data-category="coffee-pantry" aria-pressed="false" id="cat-coffee-pantry">${escapeHtml(t.categoryCoffeePantry)}</button>
            <button type="button" class="category-pill" data-category="carry-travel" aria-pressed="false" id="cat-carry-travel">${escapeHtml(t.categoryCarryTravel)}</button>
            <button type="button" class="category-pill" data-category="wellness-objects" aria-pressed="false" id="cat-wellness-objects">${escapeHtml(t.categoryWellnessObjects)}</button>
          </div>
          <span class="results-label" id="ui-results-label">${escapeHtml(t.resultsCount.replace("{n}", "20"))}</span>
        </div>

        <div class="product-grid" id="grid-top">
          ${topProducts.map(renderCardHtml).join("")}
        </div>

        <div class="empty-state" id="empty-state">
          <p id="ui-empty-text">${escapeHtml(t.emptyResults)}</p>
          <button type="button" class="btn-primary" id="clear-filters-btn">${escapeHtml(t.clearFilters)}</button>
        </div>

        <div class="promo-divider">
          <div class="oim-banner-frame promo">
            <oim-player
              id="promo-player"
              data-oim-gallery="true"
              src="${BANNERS.promo.oimSrc}"
              lang="${state.lang}"
              fit="contain"
              poster="auto"
              alt="${BANNERS.promo.alt}"
            ></oim-player>
          </div>
        </div>

        <div class="product-grid" id="grid-bottom">
          ${bottomProducts.map(renderCardHtml).join("")}
        </div>
      </section>

      <footer class="site-footer">
        <div id="ui-footer-summary">${escapeHtml(t.footerSummary)}</div>
        <div id="ui-footer-disclaimer">${escapeHtml(t.footerDisclaimer)}</div>
      </footer>
    </main>

    <!-- Quick View / OIM File Inspector Modal -->
    <div class="modal-backdrop" id="inspect-modal" data-open="false" role="dialog" aria-modal="true" aria-labelledby="modal-product-title">
      <div class="modal-dialog">
        <div class="modal-preview" id="modal-player-host"></div>
        <div class="modal-details">
          <div class="modal-header">
            <div>
              <div class="mono" id="modal-product-sku" style="font-size:0.76rem;color:var(--text-muted)"></div>
              <h2 class="modal-title" id="modal-product-title"></h2>
            </div>
            <button type="button" class="btn-secondary" id="modal-close-btn">${escapeHtml(t.modalClose)}</button>
          </div>
          <p id="modal-product-tagline" style="margin:0;color:var(--text-muted);font-size:0.9rem"></p>
          <div style="font-size:1.25rem;font-weight:800" id="modal-product-price"></div>

          <div>
            <div style="font-size:0.8rem;font-weight:700;margin-bottom:6px" id="ui-modal-lang-label">${escapeHtml(t.modalCardLangLabel)}</div>
            <div class="modal-lang-grid" id="modal-lang-grid">
              ${SUPPORTED_LANGS.map((code) => `<button type="button" class="quick-lang-btn" data-modal-lang="${code}">${LANG_META[code].shortCode}</button>`).join("")}
            </div>
          </div>

          <div class="crypto-box">
            <div class="crypto-row">
              <span id="ui-modal-sec-label">${escapeHtml(t.modalSecurityLabel)}</span>
              <span class="crypto-valid" id="modal-sec-badge">...</span>
            </div>
            <div class="crypto-row">
              <span id="ui-modal-signer-label">${escapeHtml(t.modalSignerLabel)}</span>
              <span class="mono" id="modal-signer-val">—</span>
            </div>
            <div class="crypto-row">
              <span id="ui-modal-idat-label">${escapeHtml(t.modalIdatLabel)}</span>
              <span class="mono" id="modal-idat-val">—</span>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:auto">
            <button type="button" class="btn-primary" id="modal-add-cart-btn">${escapeHtml(t.addToCart)}</button>
            <a class="btn-secondary" id="modal-download-link" download href="#">${escapeHtml(t.modalDownloadBtn)}</a>
          </div>
        </div>
      </div>
    </div>

    <!-- Slide-Over Cart Drawer -->
    <div class="drawer-backdrop" id="cart-drawer" data-open="false" role="dialog" aria-modal="true" aria-labelledby="ui-cart-title">
      <div class="drawer-panel">
        <div class="drawer-header">
          <h2 style="margin:0;font-size:1.15rem" id="ui-cart-title">${escapeHtml(t.cartTitle)}</h2>
          <button type="button" class="btn-secondary" id="cart-close-btn">${escapeHtml(t.modalClose)}</button>
        </div>
        <div class="drawer-items" id="cart-items-list"></div>
        <div class="drawer-footer">
          <div class="shipping-bar" id="cart-shipping-bar"></div>
          <div class="checkout-notice" id="cart-checkout-notice" style="display:none"></div>
          <div style="display:flex;justify-content:space-between;font-weight:800;font-size:1.05rem">
            <span id="ui-cart-subtotal-label">${escapeHtml(t.cartSubtotal)}</span>
            <span id="cart-subtotal-val"></span>
          </div>
          <button type="button" class="btn-primary" id="cart-checkout-btn" style="padding:12px;font-size:0.9rem">${escapeHtml(t.cartCheckout)}</button>
        </div>
      </div>
    </div>
  `;
}

function switchLanguage(nextLang: LangCode): void {
  const beforeEntries = window.performance?.getEntriesByType("resource").length ?? 0;
  state.lang = nextLang;

  document.documentElement.lang = nextLang;
  document.documentElement.dir = isRtlLang(nextLang) ? "rtl" : "ltr";

  // Update every mounted <oim-player> element in place (0 network calls).
  for (const player of getAllGalleryPlayers()) {
    player.setAttribute("lang", nextLang);
    if (typeof player.setLang === "function") {
      player.setLang(nextLang);
    }
  }

  refreshLocalizedUi();
  refreshInspectorCounts();

  requestAnimationFrame(() => {
    const afterEntries = window.performance?.getEntriesByType("resource").length ?? 0;
    state.lastLangSwitchNetDelta = Math.max(0, afterEntries - beforeEntries);
    const deltaEl = document.getElementById("inspector-net-delta");
    if (deltaEl) deltaEl.textContent = `+${state.lastLangSwitchNetDelta}`;
  });
}

function refreshLocalizedUi(): void {
  const t = UI_STRINGS[state.lang];
  const setText = (id: string, value: string) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  setText("ui-brand-tagline", t.brandTagline);
  setText("ui-cart-label", t.cartLabel);
  setText("ui-theme-label", t.themeLabel);
  setText("ui-inspector-title", t.inspectorTitle);
  setText("ui-players-label", t.playersMounted);
  setText("ui-verified-label", t.ecdsaVerified);
  setText("ui-net-label", t.langSwitchRequests);
  setText("ui-active-lang-label", t.activeLanguage);
  setText("inspector-active-lang", state.lang.toUpperCase());
  setText("ui-zero-net-hint", t.zeroNetworkHint);
  setText("cat-all", t.categoryAll);
  setText("cat-audio-tech", t.categoryAudioTech);
  setText("cat-home-lighting", t.categoryHomeLighting);
  setText("cat-coffee-pantry", t.categoryCoffeePantry);
  setText("cat-carry-travel", t.categoryCarryTravel);
  setText("cat-wellness-objects", t.categoryWellnessObjects);
  setText("ui-empty-text", t.emptyResults);
  setText("clear-filters-btn", t.clearFilters);
  setText("ui-modal-lang-label", t.modalCardLangLabel);
  setText("ui-modal-sec-label", t.modalSecurityLabel);
  setText("ui-modal-signer-label", t.modalSignerLabel);
  setText("ui-modal-idat-label", t.modalIdatLabel);
  setText("modal-download-link", t.modalDownloadBtn);
  setText("modal-close-btn", t.modalClose);
  setText("ui-cart-title", t.cartTitle);
  setText("cart-close-btn", t.modalClose);
  setText("ui-cart-subtotal-label", t.cartSubtotal);
  setText("cart-checkout-btn", t.cartCheckout);
  setText("ui-footer-summary", t.footerSummary);
  setText("ui-footer-disclaimer", t.footerDisclaimer);
  setText("ui-hero-jump", `${t.heroJumpBtn} ↓`);

  const searchInput = document.getElementById("search-input") as HTMLInputElement | null;
  if (searchInput) searchInput.placeholder = t.searchPlaceholder;

  const langSelect = document.getElementById("lang-select") as HTMLSelectElement | null;
  if (langSelect) langSelect.value = state.lang;

  document.querySelectorAll<HTMLButtonElement>("[data-lang-btn]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.langBtn === state.lang));
  });

  document.querySelectorAll("[data-i18n-lottie]").forEach((el) => {
    el.textContent = `✦ ${t.lottieBadge}`;
  });

  for (const p of PRODUCTS) {
    const nameEl = document.querySelector(`[data-card-name="${p.id}"]`);
    if (nameEl) nameEl.textContent = p.name[state.lang];
    const tagEl = document.querySelector(`[data-card-tagline="${p.id}"]`);
    if (tagEl) tagEl.textContent = p.tagline[state.lang];
    const priceEl = document.querySelector(`[data-card-price="${p.id}"]`);
    if (priceEl) priceEl.textContent = formatUsdPrice(p.priceUsd, state.lang);
    const addBtn = document.querySelector(`[data-add-btn="${p.id}"]`);
    if (addBtn) addBtn.textContent = t.addToCart;
    const inspectBtn = document.querySelector(`[data-inspect-btn="${p.id}"]`);
    if (inspectBtn) inspectBtn.textContent = t.inspectOim;
  }

  applyFilters();
  renderCart();
}

function applyFilters(): void {
  const matches = new Set(filterProducts(PRODUCTS, state.category, state.query, state.lang).map((p) => p.id));
  document.querySelectorAll<HTMLElement>(".product-card").forEach((card) => {
    const id = card.dataset.productId ?? "";
    card.classList.toggle("is-hidden", !matches.has(id));
  });

  document.querySelectorAll<HTMLButtonElement>("[data-category]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.category === state.category));
  });

  const t = UI_STRINGS[state.lang];
  const resultsEl = document.getElementById("ui-results-label");
  if (resultsEl) resultsEl.textContent = t.resultsCount.replace("{n}", String(matches.size));

  const emptyEl = document.getElementById("empty-state");
  if (emptyEl) emptyEl.classList.toggle("is-visible", matches.size === 0);
}

function refreshInspectorCounts(): void {
  const players = getAllGalleryPlayers();
  let verified = 0;

  for (const player of players) {
    const status = typeof player.getSecurityStatus === "function" ? player.getSecurityStatus() : null;
    if (status === "verified" || status === "verified_authorless") {
      verified += 1;
      const pid = player.dataset.playerId;
      if (pid) {
        const badge = document.querySelector(`[data-card-status="${pid}"]`);
        if (badge) badge.textContent = "ECDSA ✓";
      }
    }
  }

  const mountedEl = document.getElementById("inspector-mounted-count");
  if (mountedEl) mountedEl.textContent = String(players.length);
  const verifiedEl = document.getElementById("inspector-verified-count");
  if (verifiedEl) verifiedEl.textContent = `${verified} / ${players.length}`;

  if (state.inspectProductId) {
    updateModalMetadataView();
  }
}

function openInspectModal(productId: string): void {
  const product = PRODUCTS.find((p) => p.id === productId);
  if (!product) return;
  state.inspectProductId = productId;
  state.modalLang = state.lang;

  // Rule: pause gallery animations behind open modal
  for (const player of getAllGalleryPlayers()) {
    player.setAttribute("disable-animations", "");
  }

  const host = document.getElementById("modal-player-host");
  if (host) {
    host.innerHTML = `
      <oim-player
        id="modal-oim-player"
        src="${product.oimSrc}"
        lang="${state.modalLang}"
        fit="contain"
        poster="auto"
        alt="${escapeHtml(product.name[state.modalLang])}"
      ></oim-player>
    `;
  }

  updateModalContent(product);
  const modal = document.getElementById("inspect-modal");
  if (modal) modal.setAttribute("data-open", "true");

  window.setTimeout(updateModalMetadataView, 350);
  window.setTimeout(updateModalMetadataView, 900);
}

function updateModalContent(product: StorefrontProduct): void {
  const t = UI_STRINGS[state.lang];
  const skuEl = document.getElementById("modal-product-sku");
  if (skuEl) skuEl.textContent = `${product.sku} · Photo: ${product.pexelsCredit}`;
  const titleEl = document.getElementById("modal-product-title");
  if (titleEl) titleEl.textContent = product.name[state.modalLang];
  const tagEl = document.getElementById("modal-product-tagline");
  if (tagEl) tagEl.textContent = product.tagline[state.modalLang];
  const priceEl = document.getElementById("modal-product-price");
  if (priceEl) priceEl.textContent = formatUsdPrice(product.priceUsd, state.lang);

  const dl = document.getElementById("modal-download-link") as HTMLAnchorElement | null;
  if (dl) {
    dl.href = product.oimSrc;
    dl.download = `${product.id}.oim.png`;
    dl.textContent = t.modalDownloadBtn;
  }

  const addBtn = document.getElementById("modal-add-cart-btn");
  if (addBtn) addBtn.textContent = t.addToCart;

  document.querySelectorAll<HTMLButtonElement>("[data-modal-lang]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.modalLang === state.modalLang));
  });
}

function updateModalMetadataView(): void {
  const modalPlayer = document.getElementById("modal-oim-player") as OimPlayerEl | null;
  if (!modalPlayer) return;
  const t = UI_STRINGS[state.lang];
  const status = typeof modalPlayer.getSecurityStatus === "function" ? modalPlayer.getSecurityStatus() : null;
  const meta = typeof modalPlayer.getMetadata === "function" ? modalPlayer.getMetadata() : null;

  const badgeEl = document.getElementById("modal-sec-badge");
  if (badgeEl) {
    badgeEl.textContent =
      status === "verified" || status === "verified_authorless"
        ? `${t.modalSecurityVerified} (${status})`
        : status ?? t.modalSecurityPending;
  }

  const signerEl = document.getElementById("modal-signer-val");
  if (signerEl) {
    const kv = meta?.key_version ? `key_v${String(meta.key_version)}` : "ECDSA P-256";
    signerEl.textContent = kv;
  }

  const idatEl = document.getElementById("modal-idat-val");
  if (idatEl) {
    const hash = typeof meta?.image_hash === "string" ? `${meta.image_hash.slice(0, 14)}…` : "sha256-idat";
    idatEl.textContent = hash;
  }
}

function closeInspectModal(): void {
  state.inspectProductId = null;
  const modal = document.getElementById("inspect-modal");
  if (modal) modal.setAttribute("data-open", "false");
  const host = document.getElementById("modal-player-host");
  if (host) host.innerHTML = "";

  for (const player of getAllGalleryPlayers()) {
    player.removeAttribute("disable-animations");
  }
}

function renderCart(): void {
  const t = UI_STRINGS[state.lang];
  const count = getCartCount(state.cart);
  const subtotal = getCartSubtotal(state.cart, PRICE_BY_ID);

  const badge = document.getElementById("ui-cart-badge");
  if (badge) badge.textContent = String(count);

  const itemsList = document.getElementById("cart-items-list");
  if (itemsList) {
    if (state.cart.length === 0) {
      itemsList.innerHTML = `<p style="color:var(--text-muted);font-size:0.9rem">${escapeHtml(t.cartEmpty)}</p>`;
    } else {
      itemsList.innerHTML = state.cart
        .map((item) => {
          const product = PRODUCTS.find((p) => p.id === item.id);
          if (!product) return "";
          return `
            <div class="cart-row">
              <div>
                <div style="font-weight:700;font-size:0.9rem">${escapeHtml(product.name[state.lang])}</div>
                <div style="font-size:0.78rem;color:var(--text-muted)">
                  ${escapeHtml(formatUsdPrice(product.priceUsd, state.lang))} × ${item.quantity}
                </div>
              </div>
              <div class="qty-controls">
                <button type="button" class="qty-btn" data-cart-dec="${product.id}" aria-label="Decrease">−</button>
                <span class="mono">${item.quantity}</span>
                <button type="button" class="qty-btn" data-cart-inc="${product.id}" aria-label="Increase">+</button>
                <button type="button" class="btn-secondary" data-cart-rm="${product.id}">${escapeHtml(t.cartRemove)}</button>
              </div>
            </div>
          `;
        })
        .join("");
    }
  }

  const shippingBar = document.getElementById("cart-shipping-bar");
  if (shippingBar) {
    shippingBar.textContent =
      subtotal >= FREE_SHIPPING_THRESHOLD
        ? t.cartFreeShipping
        : t.cartFreeShippingRemaining.replace(
            "{amount}",
            formatUsdPrice(FREE_SHIPPING_THRESHOLD - subtotal, state.lang),
          );
  }

  const subtotalEl = document.getElementById("cart-subtotal-val");
  if (subtotalEl) subtotalEl.textContent = formatUsdPrice(subtotal, state.lang);

  const noticeEl = document.getElementById("cart-checkout-notice");
  if (noticeEl) {
    if (state.checkoutDoneCount !== null) {
      noticeEl.style.display = "block";
      noticeEl.textContent = t.cartCheckoutSuccess.replace("{count}", String(state.checkoutDoneCount));
    } else {
      noticeEl.style.display = "none";
    }
  }
}

function setCartOpen(open: boolean): void {
  state.cartOpen = open;
  const drawer = document.getElementById("cart-drawer");
  if (drawer) drawer.setAttribute("data-open", String(open));
}

function wireEvents(): void {
  const langSelect = document.getElementById("lang-select") as HTMLSelectElement | null;
  langSelect?.addEventListener("change", () => {
    switchLanguage(langSelect.value as LangCode);
  });

  document.addEventListener("click", (ev) => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;

    const langBtn = target.closest<HTMLElement>("[data-lang-btn]");
    if (langBtn?.dataset.langBtn) {
      switchLanguage(langBtn.dataset.langBtn as LangCode);
      return;
    }

    const catBtn = target.closest<HTMLElement>("[data-category]");
    if (catBtn?.dataset.category) {
      state.category = catBtn.dataset.category as CategoryId;
      applyFilters();
      return;
    }

    const addBtn = target.closest<HTMLElement>("[data-add-btn]");
    if (addBtn?.dataset.addBtn) {
      const id = addBtn.dataset.addBtn;
      state.checkoutDoneCount = null;
      state.cart = addToCart(state.cart, id, 1);
      renderCart();
      const orig = addBtn.textContent;
      addBtn.textContent = UI_STRINGS[state.lang].addedFeedback;
      window.setTimeout(() => {
        if (orig) addBtn.textContent = UI_STRINGS[state.lang].addToCart;
      }, 900);
      return;
    }

    const inspectBtn = target.closest<HTMLElement>("[data-inspect-btn], [data-inspect-id]");
    const inspectId = inspectBtn?.dataset.inspectBtn ?? inspectBtn?.dataset.inspectId;
    if (inspectId) {
      openInspectModal(inspectId);
      return;
    }

    const modalLangBtn = target.closest<HTMLElement>("[data-modal-lang]");
    if (modalLangBtn?.dataset.modalLang && state.inspectProductId) {
      state.modalLang = modalLangBtn.dataset.modalLang as LangCode;
      const modalPlayer = document.getElementById("modal-oim-player") as OimPlayerEl | null;
      if (modalPlayer) {
        modalPlayer.setAttribute("lang", state.modalLang);
        modalPlayer.setLang?.(state.modalLang);
      }
      const prod = PRODUCTS.find((p) => p.id === state.inspectProductId);
      if (prod) updateModalContent(prod);
      return;
    }

    const incId = target.closest<HTMLElement>("[data-cart-inc]")?.dataset.cartInc;
    if (incId) {
      state.cart = addToCart(state.cart, incId, 1);
      renderCart();
      return;
    }

    const decId = target.closest<HTMLElement>("[data-cart-dec]")?.dataset.cartDec;
    if (decId) {
      state.cart = addToCart(state.cart, decId, -1);
      renderCart();
      return;
    }

    const rmId = target.closest<HTMLElement>("[data-cart-rm]")?.dataset.cartRm;
    if (rmId) {
      state.cart = removeFromCart(state.cart, rmId);
      renderCart();
      return;
    }
  });

  const searchInput = document.getElementById("search-input") as HTMLInputElement | null;
  searchInput?.addEventListener("input", () => {
    state.query = searchInput.value;
    applyFilters();
  });

  document.getElementById("clear-filters-btn")?.addEventListener("click", () => {
    state.category = "all";
    state.query = "";
    if (searchInput) searchInput.value = "";
    applyFilters();
  });

  document.getElementById("theme-toggle")?.addEventListener("click", () => {
    state.theme = state.theme === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", state.theme);
  });

  document.getElementById("cart-open-btn")?.addEventListener("click", () => setCartOpen(true));
  document.getElementById("cart-close-btn")?.addEventListener("click", () => setCartOpen(false));
  document.getElementById("cart-drawer")?.addEventListener("click", (ev) => {
    if (ev.target === ev.currentTarget) setCartOpen(false);
  });

  document.getElementById("cart-checkout-btn")?.addEventListener("click", () => {
    const count = getCartCount(state.cart);
    if (count === 0) return;
    state.checkoutDoneCount = count;
    state.cart = clearCart();
    renderCart();
  });

  document.getElementById("modal-close-btn")?.addEventListener("click", closeInspectModal);
  document.getElementById("inspect-modal")?.addEventListener("click", (ev) => {
    if (ev.target === ev.currentTarget) closeInspectModal();
  });
  document.getElementById("modal-add-cart-btn")?.addEventListener("click", () => {
    if (!state.inspectProductId) return;
    state.checkoutDoneCount = null;
    state.cart = addToCart(state.cart, state.inspectProductId, 1);
    renderCart();
    closeInspectModal();
    setCartOpen(true);
  });
}

function boot(): void {
  document.documentElement.lang = state.lang;
  document.documentElement.dir = isRtlLang(state.lang) ? "rtl" : "ltr";
  renderShell();
  wireEvents();
  applyFilters();
  renderCart();

  // Check signature verification progress as each <oim-player> completes client verification
  for (const ms of [350, 900, 1800, 3200]) {
    window.setTimeout(refreshInspectorCounts, ms);
  }
}

boot();
