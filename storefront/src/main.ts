/*
 * Copyright (c) 2026 Xue Studios LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import "./styles.css";
import {
  STORY_TILES,
  BANNERS,
  PRODUCTS,
  filterProducts,
  type CategoryId,
  type StorefrontProduct,
} from "./catalog";
import { ICONS } from "./icons";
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
  readonly currentLang?: string | null;
}

interface AppState {
  lang: LangCode;
  category: CategoryId;
  query: string;
  theme: "light" | "dark";
  cart: CartItem[];
  inspectProductId: string | null;
  modalQty: number;
  cartOpen: boolean;
  checkoutDoneCount: number | null;
}

const FREE_SHIPPING_THRESHOLD = 120;
const PROMO_AFTER = 7;
// Banners swap to their 4:5 artwork under 640px, where the wide text would be unreadable.
const MOBILE_BANNERS = window.matchMedia("(max-width: 639px)");
const bannerSrc = (b: { oimSrc: string; mobileOimSrc: string }): string =>
  MOBILE_BANNERS.matches ? b.mobileOimSrc : b.oimSrc;
const CATEGORIES: readonly CategoryId[] = [
  "all",
  "audio-tech",
  "home-lighting",
  "coffee-pantry",
  "carry-travel",
  "wellness-objects",
];
const PRICE_BY_ID: Record<string, number> = Object.fromEntries(
  PRODUCTS.map((p) => [p.id, p.priceUsd]),
);

const state: AppState = {
  lang: detectInitialLang(),
  category: "all",
  query: "",
  theme: "light",
  cart: [],
  inspectProductId: null,
  modalQty: 1,
  cartOpen: false,
  checkoutDoneCount: null,
};

// Element that had focus before a dialog opened, restored on close.
let lastFocus: HTMLElement | null = null;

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

function getCategoryLabel(cat: CategoryId, lang: LangCode): string {
  const t = UI_STRINGS[lang];
  switch (cat) {
    case "audio-tech":
      return t.categoryAudioTech;
    case "home-lighting":
      return t.categoryHomeLighting;
    case "coffee-pantry":
      return t.categoryCoffeePantry;
    case "carry-travel":
      return t.categoryCarryTravel;
    case "wellness-objects":
      return t.categoryWellnessObjects;
    default:
      return t.categoryAll;
  }
}

function promoHtml(): string {
  return `
          <div class="promo" id="promo-slot">
            <oim-player
              id="promo-player"
              data-oim-gallery="true"
              src="${bannerSrc(BANNERS.promo)}"
              lang="${state.lang}"
              fit="contain"
              poster="auto"
              alt="${BANNERS.promo.alt}"
            ></oim-player>
          </div>
  `;
}

function storiesAfter(count: number): string {
  return STORY_TILES.filter((a) => a.after === count)
    .map(
      (a) => `
    <div class="story-tile${a.wide ? " is-wide" : ""}" data-story-id="${a.id}">
      <oim-player data-oim-gallery="true" src="${a.oimSrc}" lang="${state.lang}" fit="contain" poster="auto"${a.themed ? ` palette="${state.theme}"` : ""} alt="${escapeHtml(a.alt[state.lang])}"></oim-player>
    </div>`,
    )
    .join("");
}

function renderCardHtml(p: StorefrontProduct): string {
  const t = UI_STRINGS[state.lang];
  const name = escapeHtml(p.name[state.lang]);
  return `
    <article class="product-card" data-product-id="${p.id}">
      <div class="card-media" data-inspect-id="${p.id}">
        <oim-player
          data-oim-gallery="true"
          data-player-id="${p.id}"
          src="${p.oimSrc}"
          lang="${state.lang}"
          fit="contain"
          poster="auto"
          alt="${name}"
        ></oim-player>
      </div>
      <div class="card-info">
        <h3 class="card-name">
          <button type="button" class="card-link" data-inspect-btn="${p.id}" data-card-name="${p.id}">${name}</button>
        </h3>
        <p class="card-tagline" data-card-tagline="${p.id}">${escapeHtml(p.tagline[state.lang])}</p>
        <div class="card-buy">
          <span class="card-price" data-card-price="${p.id}">${escapeHtml(formatUsdPrice(p.priceUsd, state.lang))}</span>
          <button type="button" class="btn-add" data-add-btn="${p.id}" aria-describedby="name-${p.id}">
            ${ICONS.plus(14)}
            <span data-add-label="${p.id}">${escapeHtml(t.addToCart)}</span>
          </button>
          <span class="sr-only" id="name-${p.id}" data-card-sr-name="${p.id}">${name}</span>
        </div>
      </div>
    </article>
  `;
}

function renderShell(): void {
  const root = document.getElementById("app");
  if (!root) return;

  const t = UI_STRINGS[state.lang];
  const catButtons = (cls: string) =>
    CATEGORIES.map(
      (cat) => `
        <button type="button" class="${cls}" data-category="${cat}" aria-pressed="${cat === state.category}">
          <span data-cat-label="${cat}">${escapeHtml(getCategoryLabel(cat, state.lang))}</span>
        </button>`,
    ).join("");

  root.innerHTML = `
    <div class="announce" role="note"><span id="ui-demo-notice">${escapeHtml(t.demoNotice)}</span></div>

    <header class="site-header">
      <div class="container header-inner">
        <a href="#top" class="brand" aria-label="KOVA">KOVA</a>

        <div class="search-box">
          <span class="search-icon">${ICONS.search(16)}</span>
          <label for="search-input" class="sr-only">${escapeHtml(t.searchPlaceholder)}</label>
          <input id="search-input" class="search-input" type="search" autocomplete="off"
            placeholder="${escapeHtml(t.searchPlaceholder)}" value="${escapeHtml(state.query)}" />
        </div>

        <div class="header-tools">
          <div class="lang-select-wrap">
            ${ICONS.globe(15)}
            <select id="lang-select" class="lang-select" aria-label="Language">
              ${SUPPORTED_LANGS.map(
                (code) =>
                  `<option value="${code}" ${code === state.lang ? "selected" : ""}>${escapeHtml(LANG_META[code].nativeLabel)}</option>`,
              ).join("")}
            </select>
          </div>
          <button type="button" id="theme-toggle" class="icon-btn" aria-label="${escapeHtml(t.themeLabel)}">
            <span id="ui-theme-icon">${ICONS.moon(18)}</span>
          </button>
          <button type="button" id="cart-open-btn" class="icon-btn cart-btn" aria-haspopup="dialog">
            ${ICONS.bag(19)}
            <span class="sr-only" id="ui-cart-label">${escapeHtml(t.cartLabel)}</span>
            <span class="cart-badge" id="ui-cart-badge" data-count="0">0</span>
          </button>
        </div>
      </div>
      <nav class="container cat-nav" aria-label="Categories">${catButtons("cat-link")}</nav>
    </header>

    <main id="top">
      <section class="container hero" aria-label="KOVA">
        <oim-player
          id="hero-player"
          data-oim-gallery="true"
          src="${bannerSrc(BANNERS.hero)}"
          lang="${state.lang}"
          fit="contain"
          poster="auto"
          alt="${BANNERS.hero.alt}"
        ></oim-player>
      </section>

      <section id="catalog" class="container catalog" aria-labelledby="ui-shop-heading">
        <div class="catalog-head">
          <h1 id="ui-shop-heading">${escapeHtml(t.shopHeading)}</h1>
          <span class="results-label" id="ui-results-label" aria-live="polite"></span>
        </div>

        <div class="product-grid" id="product-grid">
          ${PRODUCTS.map((p, i) => storiesAfter(i) + (i === PROMO_AFTER ? promoHtml() : "") + renderCardHtml(p)).join("")}${storiesAfter(PRODUCTS.length)}
        </div>

        <div class="empty-state" id="empty-state">
          <p id="ui-empty-text">${escapeHtml(t.emptyResults)}</p>
          <button type="button" class="btn-ghost" id="clear-filters-btn">${escapeHtml(t.clearFilters)}</button>
        </div>
      </section>

      <section class="container trust" aria-label="${escapeHtml(t.footerCare)}">
        <div class="trust-item">${ICONS.truck(20)}<span id="ui-trust-shipping">${escapeHtml(t.perkShipping)}</span></div>
        <div class="trust-item">${ICONS.shield(20)}<span id="ui-trust-warranty">${escapeHtml(t.perkWarranty)}</span></div>
        <div class="trust-item">${ICONS.lock(20)}<span id="ui-trust-secure">${escapeHtml(t.perkSecure)}</span></div>
      </section>
    </main>

    <footer class="site-footer">
      <div class="container footer-grid">
        <div class="footer-brand">
          <span class="brand">KOVA</span>
          <p id="ui-brand-tagline">${escapeHtml(t.brandTagline)}</p>
        </div>
        <div>
          <h2 class="footer-h" id="ui-footer-shop">${escapeHtml(t.footerShop)}</h2>
          <div class="footer-links">${catButtons("footer-link")}</div>
        </div>
        <div>
          <h2 class="footer-h" id="ui-footer-care">${escapeHtml(t.footerCare)}</h2>
          <ul class="footer-list">
            <li id="ui-footer-shipping">${escapeHtml(t.perkShipping)}</li>
            <li id="ui-footer-warranty">${escapeHtml(t.perkWarranty)}</li>
            <li id="ui-footer-secure">${escapeHtml(t.perkSecure)}</li>
          </ul>
        </div>
      </div>
      <div class="container footer-base">
        <p class="verified-note">${ICONS.shield(14)}<span id="ui-footer-verified">${escapeHtml(t.perkVerified)}</span></p>
        <p id="ui-footer-summary">${escapeHtml(t.footerSummary)}</p>
        <p id="ui-footer-disclaimer">${escapeHtml(t.footerDisclaimer)}</p>
      </div>
    </footer>

    <div class="modal-backdrop" id="inspect-modal" data-open="false">
      <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="modal-product-title">
        <div class="modal-preview" id="modal-player-host"></div>
        <div class="modal-details">
          <button type="button" class="icon-btn modal-close" id="modal-close-btn" aria-label="${escapeHtml(t.closeLabel)}">
            ${ICONS.x(18)}
          </button>
          <p class="modal-crumb" id="modal-product-category"></p>
          <h2 class="modal-title" id="modal-product-title"></h2>
          <p class="modal-price" id="modal-product-price"></p>
          <p class="modal-tagline" id="modal-product-tagline"></p>

          <div class="modal-buy-bar">
            <div class="qty-controls" role="group" aria-label="${escapeHtml(t.quantityLabel)}">
              <button type="button" class="qty-btn" id="modal-qty-dec" aria-label="−">${ICONS.minus(14)}</button>
              <span class="qty-val" id="modal-qty-val" aria-live="polite">1</span>
              <button type="button" class="qty-btn" id="modal-qty-inc" aria-label="+">${ICONS.plus(14)}</button>
            </div>
            <button type="button" class="btn-primary" id="modal-add-cart-btn">
              <span id="ui-modal-add-label">${escapeHtml(t.addToBag)}</span>
            </button>
          </div>

          <ul class="modal-perks">
            <li>${ICONS.truck(16)}<span id="ui-modal-shipping">${escapeHtml(t.perkShipping)}</span></li>
            <li>${ICONS.shield(16)}<span id="ui-modal-warranty">${escapeHtml(t.perkWarranty)}</span></li>
          </ul>
          <p class="modal-meta"><bdi id="modal-product-sku"></bdi> · <span id="ui-modal-verified">${escapeHtml(t.perkVerified)}</span></p>
        </div>
      </div>
    </div>

    <div class="drawer-backdrop" id="cart-drawer" data-open="false">
      <div class="drawer-panel" role="dialog" aria-modal="true" aria-labelledby="ui-cart-title">
        <div class="drawer-header">
          <h2 id="ui-cart-title">${escapeHtml(t.cartTitle)}</h2>
          <button type="button" class="icon-btn" id="cart-close-btn" aria-label="${escapeHtml(t.closeLabel)}">
            ${ICONS.x(18)}
          </button>
        </div>
        <div class="shipping-meter">
          <span id="cart-shipping-bar"></span>
          <div class="meter" aria-hidden="true"><div class="meter-fill" id="cart-meter-fill"></div></div>
        </div>
        <div class="drawer-items" id="cart-items-list"></div>
        <div class="drawer-footer">
          <div class="checkout-notice" id="cart-checkout-notice" role="status" hidden></div>
          <div class="subtotal-row">
            <span id="ui-cart-subtotal-label">${escapeHtml(t.cartSubtotal)}</span>
            <span id="cart-subtotal-val"></span>
          </div>
          <button type="button" class="btn-primary" id="cart-checkout-btn">
            <span id="ui-cart-checkout-label">${escapeHtml(t.cartCheckout)}</span>
          </button>
          <p class="secure-line">${ICONS.lock(13)}<span id="ui-cart-secure">${escapeHtml(t.perkSecure)}</span></p>
        </div>
      </div>
    </div>
  `;
}

function switchLanguage(nextLang: LangCode): void {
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
  for (const tile of STORY_TILES) {
    document.querySelector(`[data-story-id="${tile.id}"] oim-player`)?.setAttribute("alt", tile.alt[nextLang]);
  }
  const modalPlayer = document.getElementById("modal-oim-player") as OimPlayerEl | null;
  if (modalPlayer) {
    modalPlayer.setAttribute("lang", nextLang);
    modalPlayer.setLang?.(nextLang);
  }

  refreshLocalizedUi();
}

function refreshLocalizedUi(): void {
  const t = UI_STRINGS[state.lang];
  const setText = (id: string, value: string) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  const byId: Record<string, string> = {
    "ui-brand-tagline": t.brandTagline,
    "ui-cart-label": t.cartLabel,
    "ui-shop-heading": t.shopHeading,
    "ui-demo-notice": t.demoNotice,
    "ui-empty-text": t.emptyResults,
    "clear-filters-btn": t.clearFilters,
    "ui-trust-shipping": t.perkShipping,
    "ui-trust-warranty": t.perkWarranty,
    "ui-trust-secure": t.perkSecure,
    "ui-footer-shop": t.footerShop,
    "ui-footer-care": t.footerCare,
    "ui-footer-shipping": t.perkShipping,
    "ui-footer-warranty": t.perkWarranty,
    "ui-footer-secure": t.perkSecure,
    "ui-footer-verified": t.perkVerified,
    "ui-footer-summary": t.footerSummary,
    "ui-footer-disclaimer": t.footerDisclaimer,
    "ui-modal-shipping": t.perkShipping,
    "ui-modal-warranty": t.perkWarranty,
    "ui-modal-verified": t.perkVerified,
    "ui-modal-add-label": t.addToBag,
    "ui-cart-title": t.cartTitle,
    "ui-cart-subtotal-label": t.cartSubtotal,
    "ui-cart-checkout-label": t.cartCheckout,
    "ui-cart-secure": t.perkSecure,
  };
  for (const [id, value] of Object.entries(byId)) setText(id, value);

  const searchInput = document.getElementById("search-input") as HTMLInputElement | null;
  if (searchInput) searchInput.placeholder = t.searchPlaceholder;
  document.querySelector("label[for='search-input']")!.textContent = t.searchPlaceholder;
  document.getElementById("theme-toggle")?.setAttribute("aria-label", t.themeLabel);
  for (const id of ["modal-close-btn", "cart-close-btn"]) {
    document.getElementById(id)?.setAttribute("aria-label", t.closeLabel);
  }

  const langSelect = document.getElementById("lang-select") as HTMLSelectElement | null;
  if (langSelect) langSelect.value = state.lang;

  document.querySelectorAll<HTMLElement>("[data-cat-label]").forEach((el) => {
    el.textContent = getCategoryLabel(el.dataset.catLabel as CategoryId, state.lang);
  });

  for (const p of PRODUCTS) {
    const set = (sel: string, value: string) =>
      document.querySelectorAll(sel).forEach((el) => (el.textContent = value));
    set(`[data-card-price="${p.id}"]`, formatUsdPrice(p.priceUsd, state.lang));
    set(`[data-add-label="${p.id}"]`, t.addToCart);
    set(`[data-card-name="${p.id}"], [data-card-sr-name="${p.id}"]`, p.name[state.lang]);
    set(`[data-card-tagline="${p.id}"]`, p.tagline[state.lang]);
    document
      .querySelector(`[data-player-id="${p.id}"]`)
      ?.setAttribute("alt", p.name[state.lang]);
  }

  if (state.inspectProductId) {
    const product = PRODUCTS.find((p) => p.id === state.inspectProductId);
    if (product) updateModalContent(product);
  }

  applyFilters();
  renderCart();
}

function applyFilters(): void {
  const matches = new Set(
    filterProducts(PRODUCTS, state.category, state.query, state.lang).map((p) => p.id),
  );
  document.querySelectorAll<HTMLElement>(".product-card").forEach((card) => {
    const id = card.dataset.productId ?? "";
    card.classList.toggle("is-hidden", !matches.has(id));
  });

  // The promo belongs to the unfiltered browse view only.
  const filtered = state.category !== "all" || state.query.trim() !== "";
  document.getElementById("promo-slot")?.classList.toggle("is-hidden", filtered);
  document.querySelectorAll(".story-tile").forEach((ad) => ad.classList.toggle("is-hidden", filtered));

  document.querySelectorAll<HTMLButtonElement>("[data-category]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.category === state.category));
  });

  const t = UI_STRINGS[state.lang];
  const resultsEl = document.getElementById("ui-results-label");
  if (resultsEl) resultsEl.textContent = t.resultsCount.replace("{n}", String(matches.size));

  const emptyEl = document.getElementById("empty-state");
  if (emptyEl) emptyEl.classList.toggle("is-visible", matches.size === 0);
}

function lockScroll(lock: boolean): void {
  document.documentElement.classList.toggle("is-locked", lock);
}

function openInspectModal(productId: string): void {
  const product = PRODUCTS.find((p) => p.id === productId);
  if (!product) return;
  lastFocus = document.activeElement as HTMLElement | null;
  state.inspectProductId = productId;
  state.modalQty = 1;

  // Pause the gallery behind the dialog.
  for (const player of getAllGalleryPlayers()) {
    player.setAttribute("disable-animations", "");
  }

  const host = document.getElementById("modal-player-host");
  if (host) {
    host.innerHTML = `
      <oim-player
        id="modal-oim-player"
        src="${product.oimSrc}"
        lang="${state.lang}"
        fit="contain"
        poster="auto"
        alt="${escapeHtml(product.name[state.lang])}"
      ></oim-player>
    `;
  }

  updateModalContent(product);
  document.getElementById("inspect-modal")?.setAttribute("data-open", "true");
  lockScroll(true);
  document.getElementById("modal-close-btn")?.focus();
}

function updateModalContent(product: StorefrontProduct): void {
  const set = (id: string, value: string) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };
  set("modal-product-category", getCategoryLabel(product.category, state.lang));
  set("modal-product-title", product.name[state.lang]);
  set("modal-product-tagline", product.tagline[state.lang]);
  set("modal-product-price", formatUsdPrice(product.priceUsd, state.lang));
  set("modal-product-sku", product.sku);
  set("modal-qty-val", String(state.modalQty));
}

function closeInspectModal(): void {
  if (!state.inspectProductId) return;
  state.inspectProductId = null;
  document.getElementById("inspect-modal")?.setAttribute("data-open", "false");
  const host = document.getElementById("modal-player-host");
  if (host) host.innerHTML = "";

  for (const player of getAllGalleryPlayers()) {
    player.removeAttribute("disable-animations");
  }
  lockScroll(state.cartOpen);
  lastFocus?.focus();
}

function renderCart(): void {
  const t = UI_STRINGS[state.lang];
  const count = getCartCount(state.cart);
  const subtotal = getCartSubtotal(state.cart, PRICE_BY_ID);

  const badge = document.getElementById("ui-cart-badge");
  if (badge) {
    badge.textContent = String(count);
    badge.dataset.count = String(count);
  }

  const itemsList = document.getElementById("cart-items-list");
  if (itemsList) {
    if (state.cart.length === 0) {
      itemsList.innerHTML = `<p class="cart-empty">${escapeHtml(t.cartEmpty)}</p>`;
    } else {
      itemsList.innerHTML = state.cart
        .map((item) => {
          const product = PRODUCTS.find((p) => p.id === item.id);
          if (!product) return "";
          const name = escapeHtml(product.name[state.lang]);
          return `
            <div class="cart-row">
              <div class="cart-row-main">
                <span class="cart-row-name">${name}</span>
                <span class="cart-row-sku"><bdi>${product.sku}</bdi> · ${escapeHtml(formatUsdPrice(product.priceUsd, state.lang))}</span>
              </div>
              <span class="cart-row-total">${escapeHtml(formatUsdPrice(product.priceUsd * item.quantity, state.lang))}</span>
              <div class="qty-controls small" role="group" aria-label="${escapeHtml(t.quantityLabel)} ${name}">
                <button type="button" class="qty-btn" data-cart-dec="${product.id}" aria-label="−">${ICONS.minus(13)}</button>
                <span class="qty-val">${item.quantity}</span>
                <button type="button" class="qty-btn" data-cart-inc="${product.id}" aria-label="+">${ICONS.plus(13)}</button>
              </div>
              <button type="button" class="text-btn" data-cart-rm="${product.id}">${escapeHtml(t.cartRemove)}</button>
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
  const fill = document.getElementById("cart-meter-fill");
  if (fill) fill.style.inlineSize = `${Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100)}%`;

  const subtotalEl = document.getElementById("cart-subtotal-val");
  if (subtotalEl) subtotalEl.textContent = formatUsdPrice(subtotal, state.lang);

  const checkoutBtn = document.getElementById("cart-checkout-btn") as HTMLButtonElement | null;
  if (checkoutBtn) checkoutBtn.disabled = count === 0;

  const noticeEl = document.getElementById("cart-checkout-notice");
  if (noticeEl) {
    noticeEl.hidden = state.checkoutDoneCount === null;
    if (state.checkoutDoneCount !== null) {
      noticeEl.textContent = t.cartCheckoutSuccess.replace("{count}", String(state.checkoutDoneCount));
    }
  }
}

function bumpBadge(): void {
  const badge = document.getElementById("ui-cart-badge");
  if (!badge) return;
  badge.classList.remove("bump");
  void badge.offsetWidth; // restart the animation
  badge.classList.add("bump");
}

function setCartOpen(open: boolean): void {
  if (open) lastFocus = document.activeElement as HTMLElement | null;
  state.cartOpen = open;
  document.getElementById("cart-drawer")?.setAttribute("data-open", String(open));
  lockScroll(open || state.inspectProductId !== null);
  if (open) document.getElementById("cart-close-btn")?.focus();
  else lastFocus?.focus();
}

function wireEvents(): void {
  MOBILE_BANNERS.addEventListener("change", () => {
    document.getElementById("hero-player")?.setAttribute("src", bannerSrc(BANNERS.hero));
    document.getElementById("promo-player")?.setAttribute("src", bannerSrc(BANNERS.promo));
  });

  const langSelect = document.getElementById("lang-select") as HTMLSelectElement | null;
  langSelect?.addEventListener("change", () => {
    switchLanguage(langSelect.value as LangCode);
  });

  document.addEventListener("click", (ev) => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;

    // The hero banner has no painted button; the whole banner scrolls to the catalog.
    if (target.closest("#hero-player")) {
      document.getElementById("catalog")?.scrollIntoView({ block: "start" });
      return;
    }

    const catBtn = target.closest<HTMLElement>("[data-category]");
    if (catBtn?.dataset.category) {
      state.category = catBtn.dataset.category as CategoryId;
      applyFilters();
      if (catBtn.classList.contains("footer-link")) {
        document.getElementById("catalog")?.scrollIntoView({ block: "start" });
      }
      return;
    }

    const addBtn = target.closest<HTMLElement>("[data-add-btn]");
    if (addBtn?.dataset.addBtn) {
      const id = addBtn.dataset.addBtn;
      state.checkoutDoneCount = null;
      state.cart = addToCart(state.cart, id, 1);
      renderCart();
      bumpBadge();
      const labelEl = addBtn.querySelector(`[data-add-label="${id}"]`);
      if (labelEl) {
        addBtn.classList.add("is-added");
        labelEl.textContent = UI_STRINGS[state.lang].addedFeedback;
        window.setTimeout(() => {
          addBtn.classList.remove("is-added");
          labelEl.textContent = UI_STRINGS[state.lang].addToCart;
        }, 1200);
      }
      return;
    }

    const inspectBtn = target.closest<HTMLElement>("[data-inspect-btn], [data-inspect-id]");
    const inspectId = inspectBtn?.dataset.inspectBtn ?? inspectBtn?.dataset.inspectId;
    if (inspectId) {
      openInspectModal(inspectId);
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
      document.getElementById("cart-close-btn")?.focus();
      return;
    }
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape") return;
    if (state.inspectProductId) closeInspectModal();
    else if (state.cartOpen) setCartOpen(false);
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
    const iconEl = document.getElementById("ui-theme-icon");
    if (iconEl) iconEl.innerHTML = state.theme === "dark" ? ICONS.sun(18) : ICONS.moon(18);
    document.querySelectorAll("oim-player[palette]").forEach((player) => player.setAttribute("palette", state.theme));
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

  const setQty = (qty: number) => {
    state.modalQty = Math.max(1, qty);
    const qtyEl = document.getElementById("modal-qty-val");
    if (qtyEl) qtyEl.textContent = String(state.modalQty);
  };
  document.getElementById("modal-qty-dec")?.addEventListener("click", () => setQty(state.modalQty - 1));
  document.getElementById("modal-qty-inc")?.addEventListener("click", () => setQty(state.modalQty + 1));

  document.getElementById("modal-add-cart-btn")?.addEventListener("click", () => {
    if (!state.inspectProductId) return;
    state.checkoutDoneCount = null;
    state.cart = addToCart(state.cart, state.inspectProductId, state.modalQty);
    renderCart();
    closeInspectModal();
    setCartOpen(true);
    bumpBadge();
  });
}

function boot(): void {
  document.documentElement.lang = state.lang;
  document.documentElement.dir = isRtlLang(state.lang) ? "rtl" : "ltr";
  renderShell();
  wireEvents();
  applyFilters();
  renderCart();
}

boot();
