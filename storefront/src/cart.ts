/*
 * Copyright (c) 2026 Xue Studios LLC
 * SPDX-License-Identifier: Apache-2.0
 */

export interface CartItem {
  id: string;
  quantity: number;
}

export function addToCart(items: readonly CartItem[], productId: string, delta = 1): CartItem[] {
  if (!productId || delta === 0) return [...items];
  const existing = items.find((item) => item.id === productId);
  if (!existing) {
    return delta > 0 ? [...items, { id: productId, quantity: delta }] : [...items];
  }
  const nextQty = existing.quantity + delta;
  if (nextQty <= 0) {
    return items.filter((item) => item.id !== productId);
  }
  return items.map((item) =>
    item.id === productId ? { ...item, quantity: nextQty } : item,
  );
}

export function setCartQuantity(items: readonly CartItem[], productId: string, quantity: number): CartItem[] {
  if (quantity <= 0) {
    return items.filter((item) => item.id !== productId);
  }
  const existing = items.find((item) => item.id === productId);
  if (!existing) {
    return [...items, { id: productId, quantity: Math.floor(quantity) }];
  }
  return items.map((item) =>
    item.id === productId ? { ...item, quantity: Math.floor(quantity) } : item,
  );
}

export function removeFromCart(items: readonly CartItem[], productId: string): CartItem[] {
  return items.filter((item) => item.id !== productId);
}

export function clearCart(): CartItem[] {
  return [];
}

export function getCartCount(items: readonly CartItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

export function getCartSubtotal(
  items: readonly CartItem[],
  priceById: Readonly<Record<string, number>>,
): number {
  return items.reduce((sum, item) => sum + (priceById[item.id] ?? 0) * item.quantity, 0);
}
