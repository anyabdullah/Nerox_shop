import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCartTotals,
  calculateDiscountPercent,
  filterAndSortProducts,
  formatCurrency,
  generateOtpCode,
  mergeCatalogProducts,
  sanitizeImageUrl,
  sanitizeText,
  validatePromoCode,
} from './commerce';
import type { Product, PromoCode } from '../types';

const sampleProducts: Product[] = [
  {
    id: 'p1',
    name: 'Zenith Aero X16 Studio',
    brand: 'Zenith',
    category: 'Laptops & Ultrabooks',
    price: 1599,
    originalPrice: 1899,
    stock: 10,
    rating: 4.9,
    reviewsCount: 120,
    image: 'https://example.com/a.jpg',
    specs: [],
    description: 'Flagship workstation laptop',
    isFeatured: true,
    isNew: true,
    badge: 'Flagship',
  },
  {
    id: 'p2',
    name: 'Pulse Buds Pro',
    brand: 'Pulse',
    category: 'Wireless Audio & Earbuds',
    price: 200,
    originalPrice: 200,
    stock: 0,
    rating: 4.5,
    reviewsCount: 80,
    image: 'https://example.com/b.jpg',
    specs: [],
    description: 'Active noise cancelling earbuds',
    isFeatured: false,
    isNew: false,
    badge: 'Bestseller',
  },
];

const samplePromos: PromoCode[] = [
  { code: 'NEROX10', discountPercent: 10, active: true },
  { code: 'EXPIRED20', discountPercent: 20, active: false },
];

test('sanitizeText removes HTML tags and dangerous schemes', () => {
  assert.equal(sanitizeText('<script>alert(1)</script>Hello'), 'alert(1)Hello');
  assert.equal(sanitizeText('  onclick=bad() Safe text  '), 'bad() Safe text');
});

test('sanitizeImageUrl allows https and root-relative paths only', () => {
  assert.equal(sanitizeImageUrl('https://images.unsplash.com/photo-1'), 'https://images.unsplash.com/photo-1');
  assert.equal(sanitizeImageUrl('/assets/local.png'), '/assets/local.png');
  assert.equal(sanitizeImageUrl('javascript:alert(1)'), '');
});

test('generateOtpCode returns a 6-digit string', () => {
  const code = generateOtpCode();
  assert.match(code, /^\d{6}$/);
});

test('calculateDiscountPercent computes rounded savings', () => {
  assert.equal(calculateDiscountPercent(1599, 1899), 16);
  assert.equal(calculateDiscountPercent(200, 200), 0);
  assert.equal(calculateDiscountPercent(250, 200), 0);
});

test('validatePromoCode matches active codes case-insensitively', () => {
  assert.equal(validatePromoCode('nerox10', samplePromos)?.discountPercent, 10);
  assert.equal(validatePromoCode('EXPIRED20', samplePromos), null);
  assert.equal(validatePromoCode('NOPE', samplePromos), null);
});

test('calculateCartTotals computes subtotal, discount, tax, and free shipping', () => {
  const totals = calculateCartTotals(
    [{ productId: 'p1', quantity: 1 }],
    sampleProducts,
    'NEROX10',
    samplePromos,
    0.08,
    500,
    18
  );
  assert.equal(totals.subtotal, 1599);
  assert.equal(totals.discount, 159.9);
  assert.equal(totals.shipping, 0);
  assert.equal(totals.tax, 115.13);
  assert.equal(totals.total, 1554.23);
});

test('calculateCartTotals charges flat shipping below threshold', () => {
  const totals = calculateCartTotals(
    [{ productId: 'p2', quantity: 1 }],
    sampleProducts,
    '',
    samplePromos,
    0.08,
    500,
    18
  );
  assert.equal(totals.subtotal, 200);
  assert.equal(totals.discount, 0);
  assert.equal(totals.shipping, 18);
  assert.equal(totals.tax, 16);
  assert.equal(totals.total, 234);
});

test('filterAndSortProducts respects category, stock, search, and sort order', () => {
  const inStock = filterAndSortProducts(sampleProducts, {
    search: '',
    category: 'All',
    brand: 'All',
    maxPrice: 5000,
    inStockOnly: true,
    sortBy: 'featured',
  });
  assert.equal(inStock.length, 1);
  assert.equal(inStock[0].id, 'p1');

  const byPriceAsc = filterAndSortProducts(sampleProducts, {
    search: '',
    category: 'All',
    brand: 'All',
    maxPrice: 5000,
    inStockOnly: false,
    sortBy: 'price-asc',
  });
  assert.equal(byPriceAsc[0].id, 'p2');
});

test('formatCurrency formats USD and PKR cleanly', () => {
  assert.equal(formatCurrency(1599, 'USD'), '$1,599');
  assert.equal(formatCurrency(10, 'PKR'), 'Rs 2,780');
});

test('mergeCatalogProducts keeps baseline items when remote snapshot has only 1 product and overrides matching ids', () => {
  const remoteOverride: Product = { ...sampleProducts[0], price: 1499, stock: 3 };
  const remoteCustom: Product = { ...sampleProducts[1], id: 'custom-new', name: 'Custom Gear' };
  const merged = mergeCatalogProducts(sampleProducts, [remoteOverride, remoteCustom]);
  assert.equal(merged.length, 3);
  assert.equal(merged[0].id, 'custom-new');
  assert.equal(merged[1].id, 'p1');
  assert.equal(merged[1].price, 1499);
  assert.equal(merged[1].stock, 3);
  assert.equal(merged[2].id, 'p2');
});

