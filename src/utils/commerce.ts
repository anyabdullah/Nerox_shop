import type {
  CartItem,
  CurrencyCode,
  Order,
  Product,
  ProductFilterState,
  PromoCode,
} from '../types';

export const CURRENCY_RATES: Record<CurrencyCode, { symbol: string; rate: number; decimals: number }> = {
  USD: { symbol: '$', rate: 1, decimals: 0 },
  EUR: { symbol: '€', rate: 0.92, decimals: 0 },
  GBP: { symbol: '£', rate: 0.79, decimals: 0 },
  PKR: { symbol: 'Rs ', rate: 278, decimals: 0 },
};

export function formatCurrency(amountUsd: number, currency: CurrencyCode = 'USD'): string {
  const cfg = CURRENCY_RATES[currency] ?? CURRENCY_RATES.USD;
  const converted = Math.max(0, amountUsd) * cfg.rate;
  const formatted = converted.toLocaleString('en-US', {
    minimumFractionDigits: cfg.decimals,
    maximumFractionDigits: cfg.decimals,
  });
  return `${cfg.symbol}${formatted}`;
}

export function formatCurrencyExact(amountUsd: number, currency: CurrencyCode = 'USD'): string {
  const cfg = CURRENCY_RATES[currency] ?? CURRENCY_RATES.USD;
  const converted = Math.max(0, amountUsd) * cfg.rate;
  const decimals = currency === 'PKR' ? 0 : 2;
  const formatted = converted.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${cfg.symbol}${formatted}`;
}

export function sanitizeText(input: string, maxLength = 300): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeImageUrl(url: string): string {
  const cleaned = (url ?? '').trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('/') && !cleaned.startsWith('//')) {
    return cleaned;
  }
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function generateOtpCode(): string {
  const array = new Uint32Array(1);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(array);
    return String(100000 + (array[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function generateOrderId(): string {
  const num = Math.floor(10000 + Math.random() * 89999);
  return `NRX-${num}`;
}

export function calculateDiscountPercent(price: number, originalPrice: number): number {
  if (originalPrice <= 0 || price >= originalPrice) return 0;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

export interface CartTotals {
  itemCount: number;
  subtotal: number;
  discount: number;
  tax: number;
  shipping: number;
  total: number;
  appliedPromo: PromoCode | null;
}

export function validatePromoCode(codeInput: string, promoCodes: PromoCode[]): PromoCode | null {
  const normalized = sanitizeText(codeInput, 32).toUpperCase();
  if (!normalized) return null;
  const found = promoCodes.find((p) => p.active && p.code.toUpperCase() === normalized);
  return found ?? null;
}

export function calculateCartTotals(
  cart: CartItem[],
  products: Product[],
  promoCodeInput: string,
  promoCodes: PromoCode[],
  taxRate = 0.08,
  freeShippingThreshold = 500,
  shippingFlatRate = 18
): CartTotals {
  const productMap = new Map(products.map((p) => [p.id, p]));
  let subtotal = 0;
  let itemCount = 0;

  for (const item of cart) {
    const product = productMap.get(item.productId);
    if (!product || item.quantity <= 0) continue;
    subtotal += product.price * item.quantity;
    itemCount += item.quantity;
  }

  const appliedPromo = validatePromoCode(promoCodeInput, promoCodes);
  const discount = appliedPromo ? round2(subtotal * (appliedPromo.discountPercent / 100)) : 0;
  const taxableAmount = Math.max(0, subtotal - discount);
  const tax = itemCount > 0 ? round2(taxableAmount * taxRate) : 0;
  const shipping = itemCount === 0 ? 0 : subtotal >= freeShippingThreshold ? 0 : shippingFlatRate;
  const total = round2(taxableAmount + tax + shipping);

  return {
    itemCount,
    subtotal: round2(subtotal),
    discount,
    tax,
    shipping,
    total,
    appliedPromo,
  };
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function filterAndSortProducts(products: Product[], filters: ProductFilterState): Product[] {
  const query = sanitizeText(filters.search, 100).toLowerCase();

  const filtered = products.filter((product) => {
    if (filters.category !== 'All' && product.category !== filters.category) {
      return false;
    }
    if (filters.brand !== 'All' && product.brand !== filters.brand) {
      return false;
    }
    if (product.price > filters.maxPrice) {
      return false;
    }
    if (filters.inStockOnly && product.stock <= 0) {
      return false;
    }
    if (query) {
      const haystack = `${product.name} ${product.brand} ${product.category} ${product.description}`.toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });

  const sorted = [...filtered];
  switch (filters.sortBy) {
    case 'price-asc':
      sorted.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      sorted.sort((a, b) => b.price - a.price);
      break;
    case 'rating':
      sorted.sort((a, b) => b.rating - a.rating || b.reviewsCount - a.reviewsCount);
      break;
    case 'newest':
      sorted.sort((a, b) => Number(b.isNew) - Number(a.isNew) || b.reviewsCount - a.reviewsCount);
      break;
    case 'featured':
    default:
      sorted.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || b.rating - a.rating);
      break;
  }

  return sorted;
}

export function buildCategorySalesData(orders: Order[], products: Product[]): { category: string; sales: number; units: number }[] {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const totals = new Map<string, { sales: number; units: number }>();

  for (const order of orders) {
    if (order.status === 'Cancelled') continue;
    for (const item of order.items) {
      const prod = productMap.get(item.productId);
      const rawCat = prod?.category ?? 'Other';
      const shortCat = rawCat.split(' & ')[0].replace(' (GPUs, CPUs & Storage)', '').replace(' (GPUs, CPUs, SSDs)', '');
      const prev = totals.get(shortCat) ?? { sales: 0, units: 0 };
      totals.set(shortCat, {
        sales: round2(prev.sales + item.price * item.quantity),
        units: prev.units + item.quantity,
      });
    }
  }

  return Array.from(totals.entries())
    .map(([category, v]) => ({ category, sales: v.sales, units: v.units }))
    .sort((a, b) => b.sales - a.sales)
    .slice(0, 6);
}

/**
 * Merges baseline catalog products with remote/cached products by `id`.
 * Remote entries override matching baseline IDs (preserving live stock/price edits),
 * while baseline items absent remotely stay visible so a partial Firestore collection
 * never collapses the storefront down to 1–2 items. Any brand-new custom remote
 * products are prepended ahead of the baseline catalog.
 */
export function mergeCatalogProducts(baseProducts: Product[], remoteProducts: Product[]): Product[] {
  if (!Array.isArray(remoteProducts) || remoteProducts.length === 0) {
    return baseProducts;
  }
  const baseIds = new Set(baseProducts.map((p) => p.id));
  const remoteMap = new Map<string, Product>();
  const customAdditions: Product[] = [];

  for (const item of remoteProducts) {
    if (!item || typeof item.id !== 'string' || !item.id.trim()) continue;
    if (baseIds.has(item.id)) {
      remoteMap.set(item.id, item);
    } else if (!remoteMap.has(item.id)) {
      remoteMap.set(item.id, item);
      customAdditions.push(item);
    }
  }

  const mergedBase = baseProducts.map((p) => {
    const remote = remoteMap.get(p.id);
    if (!remote) return p;
    const baseHasStudioPhoto =
      p.image.includes('showcase_') || p.image.startsWith('data:image/');
    const remoteHasLegacyPath =
      typeof remote.image === 'string' &&
      (remote.image.includes('images.unsplash.com') ||
        remote.image.startsWith('/src/assets/images/'));
    if (baseHasStudioPhoto && remoteHasLegacyPath) {
      return { ...remote, image: p.image };
    }
    return remote;
  });
  return [...customAdditions, ...mergedBase];
}

