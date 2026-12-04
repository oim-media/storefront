/*
 * Copyright (c) 2026 Xue Studios LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import { STORY_TILES, BANNERS, PRODUCTS, filterProducts } from "../catalog";
import { addToCart, getCartCount, getCartSubtotal, removeFromCart } from "../cart";
import { ICONS } from "../icons";
import { LANG_META, SUPPORTED_LANGS, UI_STRINGS, isRtlLang } from "../i18n";

const STOREFRONT_ROOT = path.resolve(import.meta.dirname, "../..");

describe("KOVA 10-language storefront catalog & localization", () => {
  it("contains at least 20 distinct products across 5 categories", () => {
    expect(PRODUCTS.length).toBeGreaterThanOrEqual(20);
    const ids = new Set(PRODUCTS.map((p) => p.id));
    expect(ids.size).toBe(PRODUCTS.length);
    const categories = new Set(PRODUCTS.map((p) => p.category));
    expect(categories.size).toBe(5);
  });

  it("provides full 10-language coverage across UI strings and all 20 products", () => {
    expect(SUPPORTED_LANGS).toEqual(["es", "en", "fr", "de", "it", "pt", "ja", "ko", "zh", "ar"]);
    for (const lang of SUPPORTED_LANGS) {
      expect(UI_STRINGS[lang].brandTagline.length).toBeGreaterThan(3);
      expect(UI_STRINGS[lang].categoryAll.length).toBeGreaterThan(1);
      expect(UI_STRINGS[lang].quickView.length).toBeGreaterThan(1);
      expect(UI_STRINGS[lang].perkVerified.length).toBeGreaterThan(10);
      for (const product of PRODUCTS) {
        expect(product.name[lang].trim().length).toBeGreaterThan(2);
        expect(product.tagline[lang].trim().length).toBeGreaterThan(4);
      }
    }
    expect(isRtlLang("ar")).toBe(true);
    expect(isRtlLang("ja")).toBe(false);
    expect(LANG_META.es.shortCode).toBe("ES");
  });

  it("provides inline SVG icons for UI controls and categories", () => {
    expect(ICONS.bag()).toContain("<svg");
    expect(ICONS.globe()).toContain("<svg");
    expect(ICONS.eye()).toContain("<svg");
    expect(ICONS.truck()).toContain("<svg");
  });

  it("filters products accurately by category and multilingual search query", () => {
    expect(filterProducts(PRODUCTS, "all", "", "es").length).toBe(20);
    expect(filterProducts(PRODUCTS, "audio-tech", "", "en").length).toBe(4);
    const matchaResults = filterProducts(PRODUCTS, "all", "宇治", "ja");
    expect(matchaResults.map((p) => p.id)).toEqual(["prod-10-matcha"]);
  });
});

describe("Cart logic", () => {
  it("adds, updates quantities, removes items, and computes totals accurately", () => {
    const prices = Object.fromEntries(PRODUCTS.map((p) => [p.id, p.priceUsd]));
    let cart = addToCart([], "prod-01-headphones", 1);
    cart = addToCart(cart, "prod-09-coffee", 2);
    expect(getCartCount(cart)).toBe(3);
    expect(getCartSubtotal(cart, prices)).toBe(299 + 24 * 2);

    cart = addToCart(cart, "prod-09-coffee", 1);
    expect(getCartCount(cart)).toBe(4);

    cart = removeFromCart(cart, "prod-01-headphones");
    expect(getCartCount(cart)).toBe(3);
    expect(getCartSubtotal(cart, prices)).toBe(24 * 3);
  });
});

describe("Signed .oim.png artworks & zero-network player assets on disk", () => {
  it("bundles local oim-player.js and vendor modules (including lottie_light)", () => {
    const playerJs = path.join(STOREFRONT_ROOT, "public/player/oim-player.js");
    const vendorDir = path.join(STOREFRONT_ROOT, "public/player/vendor");
    expect(fs.existsSync(playerJs)).toBe(true);
    const vendorFiles = fs.readdirSync(vendorDir);
    expect(vendorFiles.some((f: string) => f.startsWith("lottie_light"))).toBe(true);
    expect(vendorFiles.some((f: string) => f.startsWith("oim-generative"))).toBe(true);
    expect(vendorFiles.some((f: string) => f.startsWith("oim-patterns"))).toBe(true);
  });

  it("ships all 29 signed v2 .oim.png files with sha256-idat, 10-language banners, and Lottie layers", () => {
    const allSrcs = [
      ...[BANNERS.hero, BANNERS.promo].flatMap((b) => [b.oimSrc, b.mobileOimSrc]),
      ...PRODUCTS.map((p) => p.oimSrc),
      ...STORY_TILES.map((a) => a.oimSrc),
    ];
    expect(allSrcs.length).toBe(29);

    for (const relSrc of allSrcs) {
      const fullPath = path.join(STOREFRONT_ROOT, "public", relSrc);
      expect(fs.existsSync(fullPath), `Missing ${fullPath}`).toBe(true);
      const buf = fs.readFileSync(fullPath);

      let off = 8;
      let meta: Record<string, any> | null = null;
      while (off < buf.length) {
        const len = buf.readUInt32BE(off);
        const type = buf.subarray(off + 4, off + 8).toString("ascii");
        const data = buf.subarray(off + 8, off + 8 + len);
        if (type === "zTXt") {
          const z = data.indexOf(0);
          if (data.subarray(0, z).toString("latin1") === "OIM_Data") {
            meta = JSON.parse(zlib.inflateSync(data.subarray(z + 2)).toString("utf8"));
          }
        }
        off += 12 + len;
        if (type === "IEND") break;
      }

      expect(meta, `Missing OIM_Data in ${relSrc}`).not.toBeNull();
      expect(typeof meta?.signature).toBe("string");
      expect(meta?.image_hash_alg).toBe("sha256-idat");
      // Product art carries no painted text (name and price are HTML), so only banners are multilingual.
      if (!relSrc.includes("/prod-")) {
        for (const lang of SUPPORTED_LANGS) {
          expect(meta?.languages).toContain(lang);
        }
      }
    }
  });
});
