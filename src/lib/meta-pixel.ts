"use client";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
  }
}

export function trackMetaEvent(
  eventName: string,
  params?: Record<string, unknown>
) {
  if (typeof window === "undefined" || typeof window.fbq !== "function") {
    return;
  }
  try {
    if (params) {
      window.fbq("track", eventName, params);
    } else {
      window.fbq("track", eventName);
    }
  } catch (err) {
    console.warn("Meta Pixel event error:", err);
  }
}

export function trackViewContent(product: {
  id: string;
  name: string;
  price: number;
  category?: string;
}) {
  trackMetaEvent("ViewContent", {
    content_ids: [product.id],
    content_name: product.name,
    content_category: product.category || "Général",
    content_type: "product",
    value: product.price,
    currency: "DZD",
  });
}

export function trackAddToCart(product: {
  id: string;
  name: string;
  price: number;
  quantity?: number;
}) {
  const qty = product.quantity || 1;
  trackMetaEvent("AddToCart", {
    content_ids: [product.id],
    content_name: product.name,
    content_type: "product",
    value: product.price * qty,
    currency: "DZD",
    num_items: qty,
  });
}

export function trackInitiateCheckout(items: { id: string; quantity: number }[], totalValue: number) {
  trackMetaEvent("InitiateCheckout", {
    content_ids: items.map((i) => i.id),
    content_type: "product",
    num_items: items.reduce((acc, i) => acc + i.quantity, 0),
    value: totalValue,
    currency: "DZD",
  });
}

export function trackPurchase(order: {
  orderNumber: string;
  items: { productId: string; quantity: number }[];
  total: number;
}) {
  trackMetaEvent("Purchase", {
    content_ids: order.items.map((i) => i.productId),
    content_type: "product",
    num_items: order.items.reduce((acc, i) => acc + i.quantity, 0),
    value: order.total,
    currency: "DZD",
    order_id: order.orderNumber,
  });
}
