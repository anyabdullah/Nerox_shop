import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Check,
  Flame,
  GitCompare,
  Heart,
  Image as ImageIcon,
  Minus,
  Play,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateDiscountPercent, formatCurrency } from '../utils/commerce';
import { SafeImage } from './SafeImage';
import { ProductVideoAd } from './ProductVideoAd';
import { ProductReviewsSection } from './ProductReviewsSection';

export function ProductDetailModal() {
  const {
    products,
    selectedProductId,
    setSelectedProductId,
    setInspect3DProductId,
    addToCart,
    wishlist,
    toggleWishlist,
    compareIds,
    toggleCompare,
    setCompareOpen,
    currency,
  } = useStore();
  const navigate = useNavigate();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [qty, setQty] = useState(1);
  const [mediaTab, setMediaTab] = useState<'photo' | 'video'>('photo');

  const product = products.find((p) => p.id === selectedProductId) ?? null;

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    const others = products.filter((p) => p.id !== product.id);
    const sameCategory = others.filter((p) => p.category === product.category);
    const sameBrand = others.filter((p) => p.category !== product.category && p.brand === product.brand);
    const topRated = [...others]
      .filter((p) => p.category !== product.category && p.brand !== product.brand)
      .sort((a, b) => b.rating - a.rating || b.reviewsCount - a.reviewsCount);
    return [...sameCategory, ...sameBrand, ...topRated].slice(0, 4);
  }, [product, products]);

  useEffect(() => {
    setQty(1);
    setMediaTab('photo');
    dialogRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [selectedProductId]);

  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedProductId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [product, setSelectedProductId]);

  const isSaved = product ? wishlist.includes(product.id) : false;
  const isComparing = product ? compareIds.includes(product.id) : false;
  const discount = product ? calculateDiscountPercent(product.price, product.originalPrice) : 0;

  return (
    <AnimatePresence>
      {product && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-md"
          onClick={() => setSelectedProductId(null)}
        >
          <motion.div
            ref={dialogRef}
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pdp-title"
            className="w-full max-w-5xl max-h-[92vh] sm:max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.75)]"
          >
            {/* Always-visible sticky navigation bar with Back to Store & Close */}
            <div className="sticky top-0 z-30 flex items-center justify-between gap-3 px-4 sm:px-6 h-14 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
              <button
                type="button"
                onClick={() => setSelectedProductId(null)}
                aria-label="Back to store"
                className="inline-flex items-center gap-2 h-9 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:border-[var(--text-primary)]/45 text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Store</span>
              </button>

              <p className="hidden sm:block text-xs text-[var(--text-secondary)] truncate min-w-0">
                <span className="font-semibold text-[var(--text-secondary)]">{product.brand}</span>
                <span className="mx-1.5 opacity-50">·</span>
                <span className="text-[var(--text-primary)] font-medium">{product.name}</span>
              </p>

              <button
                type="button"
                onClick={() => setSelectedProductId(null)}
                aria-label="Close product details"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[#00F0FF]/60 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left Gallery with Calm Studio Softbox */}
              <div className="relative overflow-hidden lg:col-span-6 p-6 sm:p-8 bg-[var(--bg-surface-elevated)]/65 flex flex-col justify-center gap-5">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-20 -left-20 w-72 h-72 rounded-full bg-[radial-gradient(circle,rgba(148,163,184,0.16),transparent_70%)]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-20 -right-20 w-72 h-72 rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.12),transparent_70%)]"
                />

                {/* Media Mode Switcher: Photo / 12s Video Ad / 3D View */}
                <div className="relative z-10 flex items-center gap-1.5 p-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 w-fit">
                  <button
                    type="button"
                    onClick={() => setMediaTab('photo')}
                    className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      mediaTab === 'photo'
                        ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaTab('video')}
                    className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      mediaTab === 'video'
                        ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Video Ad (12s)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const id = product.id;
                      setSelectedProductId(null);
                      setInspect3DProductId(id);
                    }}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold text-[var(--text-secondary)] hover:text-[#00F0FF] transition-colors cursor-pointer"
                  >
                    <Box className="w-3.5 h-3.5" />
                    <span>3D Rotate</span>
                  </button>
                </div>

                {mediaTab === 'video' ? (
                  <div className="relative z-10">
                    <ProductVideoAd product={product} />
                  </div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    className="group relative rounded-2xl overflow-hidden bg-[#0A0C12] aspect-[4/3] border border-white/10 shadow-[0_18px_48px_-16px_rgba(0,0,0,0.7)]"
                  >
                    <SafeImage
                      src={product.image}
                      alt={product.name}
                      fallbackTitle={product.name}
                      priority
                      className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-108"
                    />
                    {discount > 0 && (
                      <span className="font-mono-num absolute top-3 left-3 inline-flex items-center h-7 px-2.5 rounded-lg bg-emerald-500 text-[#04100C] text-xs font-bold shadow-md">
                        Save {discount}%
                      </span>
                    )}
                    {product.badge && (
                      <span className="absolute bottom-3 left-3 inline-flex items-center h-6 px-2.5 rounded-md bg-black/75 border border-white/15 text-[11px] font-semibold text-[#00F0FF]">
                        {product.badge}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setMediaTab('video')}
                      className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 h-7 px-3 rounded-lg bg-black/80 border border-[#00F0FF]/40 text-[11px] font-semibold text-white hover:bg-[#00F0FF] hover:text-[#05060B] transition-colors cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Watch Ad</span>
                    </button>
                  </motion.div>
                )}

                {/* Compact hardware assurance highlights */}
                <div className="relative z-10 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 p-3">
                    <div className="flex items-center gap-1.5 text-[var(--text-primary)] font-semibold">
                      <Truck className="w-3.5 h-3.5 text-[#00F0FF]" />
                      <span>Same-Day Dispatch</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      Insured DHL / FedEx / TCS tracking
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 p-3">
                    <div className="flex items-center gap-1.5 text-[var(--text-primary)] font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Verified Genuine</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      Factory sealed · 2-year coverage
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const id = product.id;
                      setSelectedProductId(null);
                      setInspect3DProductId(id);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[#00F0FF] transition-colors cursor-pointer"
                  >
                    <Box className="w-3.5 h-3.5 text-[#00F0FF]" />
                    Inspect in 3D
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      toggleCompare(product.id);
                      if (!isComparing) setCompareOpen(true);
                    }}
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      isComparing
                        ? 'border-[#00F0FF] bg-[#00F0FF]/10 text-[#00F0FF]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[#00F0FF]'
                    }`}
                  >
                    <GitCompare className="w-3.5 h-3.5" />
                    {isComparing ? 'In Compare' : 'Compare Specs'}
                  </button>
                </div>
              </div>

              {/* Right Contiguous Purchase Module */}
              <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col relative">
                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <span className="font-semibold text-[#00F0FF]">{product.brand}</span>
                  <span aria-hidden="true">·</span>
                  <span>{product.category}</span>
                </div>

                <h2 id="pdp-title" className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2 tracking-tight">
                  {product.name}
                </h2>

                <div className="mt-2.5 flex items-center gap-3 text-xs text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)]">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {product.rating.toFixed(1)}
                  </span>
                  <span>{product.reviewsCount} reviews</span>
                  <span aria-hidden="true">·</span>
                  <span className={product.stock > 0 ? 'text-emerald-500 font-medium' : 'text-rose-500 font-medium'}>
                    {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                  </span>
                </div>

                <div className="mt-5 flex items-baseline gap-3">
                  <span className="font-mono-num text-3xl font-bold text-[var(--text-primary)]">
                    {formatCurrency(product.price, currency)}
                  </span>
                  {discount > 0 && (
                    <>
                      <span className="font-mono-num text-base text-[var(--text-muted)] line-through">
                        {formatCurrency(product.originalPrice, currency)}
                      </span>
                      <span className="text-xs font-semibold text-emerald-500">Save {discount}%</span>
                    </>
                  )}
                </div>

                <p className="mt-4 text-sm text-[var(--text-secondary)] leading-relaxed">
                  {product.description}
                </p>

                {/* Low-stock animated urgency meter */}
                {product.stock > 0 && product.stock <= 10 && (
                  <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/8 px-3.5 py-2.5">
                    <div className="flex items-center justify-between text-xs font-medium text-amber-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5" />
                        High demand — only {product.stock} left in stock
                      </span>
                      <span className="font-mono-num text-[11px] opacity-80">Selling fast</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(12, Math.min(100, (product.stock / 12) * 100))}%` }}
                        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-500"
                      />
                    </div>
                  </div>
                )}

                {/* Quantity & Primary Actions */}
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <div className="inline-flex items-center h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="px-3 h-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-10 text-center font-mono-num text-sm font-semibold text-[var(--text-primary)]">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                      aria-label="Increase quantity"
                      className="px-3 h-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={product.stock <= 0}
                    onClick={() => {
                      addToCart(product.id, qty, true);
                      setSelectedProductId(null);
                    }}
                    className="btn-nerox-gradient cta-shimmer flex-1 min-w-[160px] h-11 inline-flex items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white cursor-pointer disabled:opacity-40"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    Add to Cart
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id)}
                    aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
                    className={`h-11 w-11 inline-flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                      isSaved
                        ? 'border-rose-500/60 bg-rose-500/10 text-rose-500'
                        : 'border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isSaved ? 'fill-rose-500' : ''}`} />
                  </button>
                </div>

                {product.stock > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      addToCart(product.id, qty, false);
                      setSelectedProductId(null);
                      navigate('/checkout');
                    }}
                    className="group/buy mt-3 w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]/65 hover:border-[#00F0FF] hover:bg-[#00F0FF]/10 text-sm font-semibold text-[var(--text-primary)] transition-all cursor-pointer"
                  >
                    <span>Buy Now · Express Checkout</span>
                    <ArrowRight className="w-4 h-4 text-[#00F0FF] transition-transform group-hover/buy:translate-x-1" />
                  </button>
                )}

                {/* Technical Specifications Table */}
                <div className="mt-7 pt-5 border-t border-[var(--border-subtle)]">
                  <h3 className="text-xs font-semibold text-[var(--text-primary)] mb-3">
                    Technical Specifications
                  </h3>
                  <dl className="divide-y divide-[var(--border-subtle)]">
                    {product.specs.map((spec, idx) => (
                      <motion.div
                        key={spec.label}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.08 + idx * 0.04, duration: 0.28 }}
                        className="py-2.5 flex items-center justify-between gap-4 text-xs"
                      >
                        <dt className="text-[var(--text-secondary)]">{spec.label}</dt>
                        <dd className="text-[var(--text-primary)] font-medium text-right">{spec.value}</dd>
                      </motion.div>
                    ))}
                  </dl>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                    2-Year Warranty
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#00F0FF]" />
                    Free Express Delivery
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    30-Day Returns
                  </span>
                </div>
              </div>
            </div>

            {/* Related Hardware Recommendations */}
            {relatedProducts.length > 0 && (
              <section className="px-6 sm:px-8 py-7 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/45">
                <div className="flex items-end justify-between gap-3 mb-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#00F0FF]">
                      Related Hardware
                    </p>
                    <h3 className="mt-1 font-display text-lg font-bold text-[var(--text-primary)]">
                      More from {product.category} &amp; {product.brand}
                    </h3>
                  </div>
                  <span className="text-xs text-[var(--text-muted)] whitespace-nowrap hidden sm:inline">
                    Tap to inspect
                  </span>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                  {relatedProducts.map((rel) => {
                    const relDiscount = calculateDiscountPercent(rel.price, rel.originalPrice);
                    return (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => setSelectedProductId(rel.id)}
                        className="group text-left rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden hover:border-[#00F0FF]/55 transition-all cursor-pointer flex flex-col"
                      >
                        <div className="relative aspect-[4/3] w-full bg-[var(--bg-surface-elevated)] overflow-hidden">
                          <SafeImage
                            src={rel.image}
                            alt={rel.name}
                            fallbackTitle={rel.name}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                          {relDiscount > 0 && (
                            <span className="font-mono-num absolute top-2 left-2 px-1.5 py-0.5 rounded bg-emerald-500 text-[#04100C] text-[10px] font-bold">
                              -{relDiscount}%
                            </span>
                          )}
                        </div>
                        <div className="p-3 flex flex-1 flex-col">
                          <p className="text-[10px] text-[var(--text-muted)] truncate">
                            {rel.brand} · <Star className="w-2.5 h-2.5 inline fill-amber-400 text-amber-400 -mt-0.5" /> {rel.rating.toFixed(1)}
                          </p>
                          <p className="mt-1 text-xs font-semibold text-[var(--text-primary)] line-clamp-1 group-hover:text-[#00F0FF] transition-colors">
                            {rel.name}
                          </p>
                          <div className="mt-auto pt-2 flex items-baseline gap-1.5">
                            <span className="font-mono-num text-xs font-bold text-[var(--text-primary)]">
                              {formatCurrency(rel.price, currency)}
                            </span>
                            {relDiscount > 0 && (
                              <span className="font-mono-num text-[10px] text-[var(--text-muted)] line-through">
                                {formatCurrency(rel.originalPrice, currency)}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Real-time Daraz-style Customer Reviews */}
            <ProductReviewsSection product={product} />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
