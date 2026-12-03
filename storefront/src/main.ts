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
  modalQty: 1,
  cartOpen: false,
  checkoutDoneCount: null,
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

function renderShell(): void {
  const root = document.getElementById("app");
  if (!root) return;

  const t = UI_STRINGS[state.lang];
  const heroSplitIndex = 8;
  const topProducts = PRODUCTS.slice(0, heroSplitIndex);
  const bottomProducts = PRODUCTS.slice(heroSplitIndex);

  const renderCardHtml = (p: StorefrontProduct) => `
    <article class="product-card" data-product-id="${p.id}">
      <div class="card-media" data-inspect-id="${p.id}" title="${escapeHtml(p.name[state.lang])}">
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
      <div class="card-actions">
        <span class="card-price" data-card-price="${p.id}">${escapeHtml(formatUsdPrice(p.priceUsd, state.lang))}</span>
        <div class="card-btn-group">
          <button type="button" class="btn-secondary" data-inspect-btn="${p.id}" aria-label="${escapeHtml(t.quickView)} ${escapeHtml(p.name[state.lang])}">
            ${ICONS.eye(15)}
            <span data-i18n-quick-view>${escapeHtml(t.quickView)}</span>
          </button>
          <button type="button" class="btn-primary" data-add-btn="${p.id}">
            ${ICONS.bag(15)}
            <span data-add-label="${p.id}">${escapeHtml(t.addToCart)}</span>
          </button>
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
            <span class="brand-name">KOVA</span>
            <span class="brand-tagline" id="ui-brand-tagline">${escapeHtml(t.brandTagline)}</span>
          </div>
        </a>

        <div class="header-controls">
          <div class="search-box">
            <span class="search-icon">${ICONS.search(15)}</span>
            <label for="search-input" class="sr-only">Search</label>
            <input
              id="search-input"
              class="search-input"
              type="search"
              placeholder="${escapeHtml(t.searchPlaceholder)}"
              value="${escapeHtml(state.query)}"
            />
          </div>

          <div class="lang-select-wrap">
            <span class="lang-select-icon">${ICONS.globe(15)}</span>
            <label for="lang-select" class="sr-only">Language</label>
            <select id="lang-select" class="lang-select" aria-label="Language selector">
              ${SUPPORTED_LANGS.map((code) => {
                const meta = LANG_META[code];
                return `<option value="${code}" ${code === state.lang ? "selected" : ""}>${escapeHtml(meta.nativeLabel)}</option>`;
              }).join("")}
            </select>
          </div>

          <button type="button" id="theme-toggle" class="icon-btn" aria-label="Toggle color theme">
            <span id="ui-theme-icon">${state.theme === "dark" ? ICONS.sun(15) : ICONS.moon(15)}</span>
            <span id="ui-theme-label">${escapeHtml(t.themeLabel)}</span>
          </button>

          <button type="button" id="cart-open-btn" class="icon-btn cart-btn">
            ${ICONS.bag(16)}
            <span id="ui-cart-label">${escapeHtml(t.cartLabel)}</span>
            <span class="cart-badge" id="ui-cart-badge">0</span>
          </button>
        </div>
      </div>
    </header>

    <main id="top" class="container">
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
          <a href="#catalog-start" class="hero-floating-jump">
            <span id="ui-hero-jump">${escapeHtml(t.heroJumpBtn)}</span>
            ${ICONS.arrowDown(15)}
          </a>
        </div>
      </section>

      <section id="catalog-start" aria-label="Catalog">
        <div class="catalog-toolbar">
          <div class="category-pills" role="group" aria-label="Product categories">
            <button type="button" class="category-pill" data-category="all" aria-pressed="true">
              ${ICONS.grid(15)}
              <span id="cat-all">${escapeHtml(t.categoryAll)}</span>
            </button>
            <button type="button" class="category-pill" data-category="audio-tech" aria-pressed="false">
              ${ICONS.headphones(15)}
              <span id="cat-audio-tech">${escapeHtml(t.categoryAudioTech)}</span>
            </button>
            <button type="button" class="category-pill" data-category="home-lighting" aria-pressed="false">
              ${ICONS.lamp(15)}
              <span id="cat-home-lighting">${escapeHtml(t.categoryHomeLighting)}</span>
            </button>
            <button type="button" class="category-pill" data-category="coffee-pantry" aria-pressed="false">
              ${ICONS.coffee(15)}
              <span id="cat-coffee-pantry">${escapeHtml(t.categoryCoffeePantry)}</span>
            </button>
            <button type="button" class="category-pill" data-category="carry-travel" aria-pressed="false">
              ${ICONS.briefcase(15)}
              <span id="cat-carry-travel">${escapeHtml(t.categoryCarryTravel)}</span>
            </button>
            <button type="button" class="category-pill" data-category="wellness-objects" aria-pressed="false">
              ${ICONS.sparkles(15)}
              <span id="cat-wellness-objects">${escapeHtml(t.categoryWellnessObjects)}</span>
            </button>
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

    <!-- Retail Quick View Modal -->
    <div class="modal-backdrop" id="inspect-modal" data-open="false" role="dialog" aria-modal="true" aria-labelledby="modal-product-title">
      <div class="modal-dialog">
        <div class="modal-preview" id="modal-player-host"></div>
        <div class="modal-details">
          <div class="modal-header">
            <div>
              <div class="modal-kicker" id="modal-product-category"></div>
              <h2 class="modal-title" id="modal-product-title"></h2>
            </div>
            <button type="button" class="btn-secondary" id="modal-close-btn" aria-label="${escapeHtml(t.closeLabel)}">
              ${ICONS.x(16)}
            </button>
          </div>
          <p id="modal-product-tagline" style="margin:0;color:var(--text-muted);font-size:0.95rem"></p>
          <div style="font-size:1.35rem;font-weight:800" id="modal-product-price"></div>

          <div class="modal-perks">
            <div class="perk-row">
              ${ICONS.truck(16)}
              <span id="ui-modal-shipping">${escapeHtml(t.perkShipping)}</span>
            </div>
            <div class="perk-row">
              ${ICONS.shield(16)}
              <span id="ui-modal-warranty">${escapeHtml(t.perkWarranty)}</span>
            </div>
          </div>

          <div class="modal-buy-bar">
            <div class="qty-controls" aria-label="${escapeHtml(t.quantityLabel)}">
              <button type="button" class="qty-btn" id="modal-qty-dec" aria-label="Decrease">${ICONS.minus(14)}</button>
              <span class="mono" id="modal-qty-val">1</span>
              <button type="button" class="qty-btn" id="modal-qty-inc" aria-label="Increase">${ICONS.plus(14)}</button>
            </div>
            <button type="button" class="btn-primary" id="modal-add-cart-btn" style="flex:1;padding:11px 18px;font-size:0.88rem">
              ${ICONS.bag(16)}
              <span id="ui-modal-add-label">${escapeHtml(t.addToBag)}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Slide-Over Cart Drawer -->
    <div class="drawer-backdrop" id="cart-drawer" data-open="false" role="dialog" aria-modal="true" aria-labelledby="ui-cart-title">
      <div class="drawer-panel">
        <div class="drawer-header">
          <h2 style="margin:0;font-size:1.15rem" id="ui-cart-title">${escapeHtml(t.cartTitle)}</h2>
          <button type="button" class="btn-secondary" id="cart-close-btn" aria-label="${escapeHtml(t.closeLabel)}">
            ${ICONS.x(16)}
          </button>
        </div>
        <div class="drawer-items" id="cart-items-list"></div>
        <div class="drawer-footer">
          <div class="shipping-bar">
            ${ICONS.truck(16)}
            <span id="cart-shipping-bar"></span>
          </div>
          <div class="checkout-notice" id="cart-checkout-notice" style="display:none"></div>
          <div style="display:flex;justify-content:space-between;font-weight:800;font-size:1.05rem">
            <span id="ui-cart-subtotal-label">${escapeHtml(t.cartSubtotal)}</span>
            <span id="cart-subtotal-val"></span>
          </div>
          <button type="button" class="btn-primary" id="cart-checkout-btn" style="padding:12px;font-size:0.9rem">
            <span id="ui-cart-checkout-label">${escapeHtml(t.cartCheckout)}</span>
            ${ICONS.arrowRight(16)}
          </button>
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

  refreshLocalizedUi();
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
  setText("cat-all", t.categoryAll);
  setText("cat-audio-tech", t.categoryAudioTech);
  setText("cat-home-lighting", t.categoryHomeLighting);
  setText("cat-coffee-pantry", t.categoryCoffeePantry);
  setText("cat-carry-travel", t.categoryCarryTravel);
  setText("cat-wellness-objects", t.categoryWellnessObjects);
  setText("ui-empty-text", t.emptyResults);
  setText("clear-filters-btn", t.clearFilters);
  setText("ui-modal-shipping", t.perkShipping);
  setText("ui-modal-warranty", t.perkWarranty);
  setText("ui-modal-add-label", t.addToBag);
  setText("ui-cart-title", t.cartTitle);
  setText("ui-cart-subtotal-label", t.cartSubtotal);
  setText("ui-cart-checkout-label", t.cartCheckout);
  setText("ui-footer-summary", t.footerSummary);
  setText("ui-footer-disclaimer", t.footerDisclaimer);
  setText("ui-hero-jump", t.heroJumpBtn);

  const searchInput = document.getElementById("search-input") as HTMLInputElement | null;
  if (searchInput) searchInput.placeholder = t.searchPlaceholder;

  const langSelect = document.getElementById("lang-select") as HTMLSelectElement | null;
  if (langSelect) langSelect.value = state.lang;

  document.querySelectorAll("[data-i18n-quick-view]").forEach((el) => {
    el.textContent = t.quickView;
  });

  for (const p of PRODUCTS) {
    const priceEl = document.querySelector(`[data-card-price="${p.id}"]`);
    if (priceEl) priceEl.textContent = formatUsdPrice(p.priceUsd, state.lang);
    const addLabelEl = document.querySelector(`[data-add-label="${p.id}"]`);
    if (addLabelEl) addLabelEl.textContent = t.addToCart;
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

  document.querySelectorAll<HTMLButtonElement>("[data-category]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.category === state.category));
  });

  const t = UI_STRINGS[state.lang];
  const resultsEl = document.getElementById("ui-results-label");
  if (resultsEl) resultsEl.textContent = t.resultsCount.replace("{n}", String(matches.size));

  const emptyEl = document.getElementById("empty-state");
  if (emptyEl) emptyEl.classList.toggle("is-visible", matches.size === 0);
}

function openInspectModal(productId: string): void {
  const product = PRODUCTS.find((p) => p.id === productId);
  if (!product) return;
  state.inspectProductId = productId;
  state.modalQty = 1;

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
  const modal = document.getElementById("inspect-modal");
  if (modal) modal.setAttribute("data-open", "true");
}

function updateModalContent(product: StorefrontProduct): void {
  const catEl = document.getElementById("modal-product-category");
  if (catEl) catEl.textContent = getCategoryLabel(product.category, state.lang);
  const titleEl = document.getElementById("modal-product-title");
  if (titleEl) titleEl.textContent = product.name[state.lang];
  const tagEl = document.getElementById("modal-product-tagline");
  if (tagEl) tagEl.textContent = product.tagline[state.lang];
  const priceEl = document.getElementById("modal-product-price");
  if (priceEl) priceEl.textContent = formatUsdPrice(product.priceUsd, state.lang);
  const qtyEl = document.getElementById("modal-qty-val");
  if (qtyEl) qtyEl.textContent = String(state.modalQty);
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
                <button type="button" class="qty-btn" data-cart-dec="${product.id}" aria-label="Decrease">${ICONS.minus(13)}</button>
                <span class="mono">${item.quantity}</span>
                <button type="button" class="qty-btn" data-cart-inc="${product.id}" aria-label="Increase">${ICONS.plus(13)}</button>
                <button type="button" class="qty-btn" data-cart-rm="${product.id}" aria-label="${escapeHtml(t.cartRemove)}">${ICONS.trash(13)}</button>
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
      const labelEl = addBtn.querySelector(`[data-add-label="${id}"]`);
      if (labelEl) {
        labelEl.textContent = UI_STRINGS[state.lang].addedFeedback;
        window.setTimeout(() => {
          labelEl.textContent = UI_STRINGS[state.lang].addToCart;
        }, 900);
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
    const iconEl = document.getElementById("ui-theme-icon");
    if (iconEl) iconEl.innerHTML = state.theme === "dark" ? ICONS.sun(15) : ICONS.moon(15);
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

  document.getElementById("modal-qty-dec")?.addEventListener("click", () => {
    if (state.modalQty > 1) {
      state.modalQty -= 1;
      const qtyEl = document.getElementById("modal-qty-val");
      if (qtyEl) qtyEl.textContent = String(state.modalQty);
    }
  });

  document.getElementById("modal-qty-inc")?.addEventListener("click", () => {
    state.modalQty += 1;
    const qtyEl = document.getElementById("modal-qty-val");
    if (qtyEl) qtyEl.textContent = String(state.modalQty);
  });

  document.getElementById("modal-add-cart-btn")?.addEventListener("click", () => {
    if (!state.inspectProductId) return;
    state.checkoutDoneCount = null;
    state.cart = addToCart(state.cart, state.inspectProductId, state.modalQty);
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
}

boot();
