import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateCartTotals, formatCurrencyExact, validatePromoCode } from '../utils/commerce';
import { SafeImage } from './SafeImage';

export function CartDrawer() {
  const {
    isCartOpen,
    setCartOpen,
    cart,
    products,
    promoCodes,
    promoInput,
    setPromoInput,
    settings,
    currency,
    updateCartQuantity,
    removeFromCart,
    pushToast,
  } = useStore();
  const navigate = useNavigate();
  const [promoDraft, setPromoDraft] = useState(promoInput);

  const totals = useMemo(
    () =>
      calculateCartTotals(
        cart,
        products,
        promoInput,
        promoCodes,
        settings.taxRate,
        settings.freeShippingThreshold,
        settings.shippingFlatRate
      ),
    [cart, products, promoInput, promoCodes, settings]
  );

  const lineItems = useMemo(
    () =>
      cart
        .map((c) => {
          const product = products.find((p) => p.id === c.productId);
          return product ? { product, quantity: c.quantity } : null;
        })
        .filter((i): i is NonNullable<typeof i> => i !== null),
    [cart, products]
  );

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const matched = validatePromoCode(promoDraft, promoCodes);
    if (!matched) {
      pushToast({ title: 'Invalid promo code', description: 'Try NEROX10 for 10% off.', variant: 'warning' });
      return;
    }
    setPromoInput(matched.code);
    pushToast({
      title: `Code ${matched.code} applied`,
      description: `${matched.discountPercent}% discount deducted.`,
      variant: 'success',
    });
  };

  const handleCheckout = () => {
    setCartOpen(false);
    navigate('/checkout');
  };

  return (
    <AnimatePresence>
      {isCartOpen && (
        <div className="fixed inset-0 z-[75] flex justify-end bg-black/60 backdrop-blur-sm">
          <button
            type="button"
            aria-label="Close cart backdrop"
            className="flex-1 cursor-default"
            onClick={() => setCartOpen(false)}
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            role="dialog"
            aria-modal="true"
            aria-label="Shopping cart"
            className="w-full max-w-md h-full bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] shadow-2xl flex flex-col"
          >
            <div className="px-6 py-5 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#00F0FF]" />
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Your Cart <span className="text-sm font-normal text-[var(--text-secondary)]">({totals.itemCount})</span>
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close shopping cart"
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {lineItems.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <ShoppingBag className="w-12 h-12 text-[var(--text-muted)] mb-3" />
                  <p className="text-base font-semibold text-[var(--text-primary)]">Your cart is empty</p>
                  <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-xs">
                    Explore flagship laptops, monitors, smartphones, and studio audio.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCartOpen(false)}
                    className="mt-5 px-5 py-2.5 rounded-xl border border-[var(--border-strong)] text-sm font-medium text-[var(--text-primary)] hover:border-[#00F0FF] transition-colors cursor-pointer"
                  >
                    Continue Shopping
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {lineItems.map(({ product, quantity }) => (
                    <div key={product.id} className="py-4 flex gap-4">
                      <SafeImage
                        src={product.image}
                        alt={product.name}
                        fallbackTitle={product.name}
                        className="w-20 h-16 rounded-xl object-cover shrink-0 bg-[var(--bg-surface-elevated)]"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[var(--text-primary)] leading-snug line-clamp-2">
                            {product.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => removeFromCart(product.id)}
                            aria-label={`Remove ${product.name}`}
                            className="p-1 text-[var(--text-muted)] hover:text-rose-500 transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">{product.brand}</p>
                        <div className="mt-3 flex items-center justify-between">
                          <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]">
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(product.id, quantity - 1)}
                              aria-label={`Decrease quantity of ${product.name}`}
                              className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-3 text-xs font-mono-num font-semibold text-[var(--text-primary)]">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(product.id, quantity + 1)}
                              aria-label={`Increase quantity of ${product.name}`}
                              className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="font-mono-num text-sm font-semibold text-[var(--text-primary)]">
                            {formatCurrencyExact(product.price * quantity, currency)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {lineItems.length > 0 && (
              <div className="px-6 py-5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40">
                <form onSubmit={handleApplyPromo} className="flex gap-2 mb-4">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={promoDraft}
                      onChange={(e) => setPromoDraft(e.target.value)}
                      placeholder="Promo code (e.g. NEROX10)"
                      className="w-full h-10 pl-9 pr-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#00F0FF]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 h-10 rounded-xl border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)] hover:border-[#00F0FF] transition-colors cursor-pointer shrink-0"
                  >
                    Apply
                  </button>
                </form>

                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <dt>Subtotal</dt>
                    <dd className="font-mono-num text-[var(--text-primary)]">{formatCurrencyExact(totals.subtotal, currency)}</dd>
                  </div>
                  {totals.discount > 0 && (
                    <div className="flex justify-between text-emerald-500">
                      <dt>Discount ({totals.appliedPromo?.code} · {totals.appliedPromo?.discountPercent}%)</dt>
                      <dd className="font-mono-num">−{formatCurrencyExact(totals.discount, currency)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <dt>Estimated Tax ({Math.round(settings.taxRate * 100)}%)</dt>
                    <dd className="font-mono-num text-[var(--text-primary)]">{formatCurrencyExact(totals.tax, currency)}</dd>
                  </div>
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <dt>Shipping</dt>
                    <dd className="font-mono-num text-[var(--text-primary)]">
                      {totals.shipping === 0 ? 'Free' : formatCurrencyExact(totals.shipping, currency)}
                    </dd>
                  </div>
                  <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-between text-sm font-bold text-[var(--text-primary)]">
                    <dt>Total</dt>
                    <dd className="font-mono-num">{formatCurrencyExact(totals.total, currency)}</dd>
                  </div>
                </dl>

                <button
                  type="button"
                  onClick={handleCheckout}
                  className="btn-nerox-gradient mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 px-4 text-sm font-semibold text-white cursor-pointer"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
