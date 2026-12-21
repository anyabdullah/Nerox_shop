import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Box,
  Check,
  GitCompare,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateDiscountPercent, formatCurrency } from '../utils/commerce';
import { SafeImage } from './SafeImage';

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
  const [qty, setQty] = useState(1);

  const product = products.find((p) => p.id === selectedProductId) ?? null;

  useEffect(() => {
    setQty(1);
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
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
          onClick={() => setSelectedProductId(null)}
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pdp-title"
            className="w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left Gallery */}
              <div className="lg:col-span-6 p-6 sm:p-8 bg-[var(--bg-surface-elevated)]/60 flex flex-col justify-between gap-4">
                <div className="relative rounded-2xl overflow-hidden bg-[#0A0C12] aspect-[4/3]">
                  <SafeImage
                    src={product.image}
                    alt={product.name}
                    fallbackTitle={product.name}
                    className="w-full h-full object-cover"
                  />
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
                <button
                  type="button"
                  onClick={() => setSelectedProductId(null)}
                  aria-label="Close product details"
                  className="absolute right-5 top-5 p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>

                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] pr-10">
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
                    className="btn-nerox-gradient flex-1 min-w-[160px] h-11 inline-flex items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white cursor-pointer disabled:opacity-40"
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
                    className="mt-3 w-full h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]/60 hover:border-[#00F0FF] text-sm font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    Buy Now · Express Checkout
                  </button>
                )}

                {/* Technical Specifications Table */}
                <div className="mt-7 pt-5 border-t border-[var(--border-subtle)]">
                  <h3 className="text-xs font-semibold text-[var(--text-primary)] mb-3">
                    Technical Specifications
                  </h3>
                  <dl className="divide-y divide-[var(--border-subtle)]">
                    {product.specs.map((spec) => (
                      <div key={spec.label} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                        <dt className="text-[var(--text-secondary)]">{spec.label}</dt>
                        <dd className="text-[var(--text-primary)] font-medium text-right">{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    2-Year Warranty
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    30-Day Returns
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
