import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { GitCompare, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency } from '../utils/commerce';
import { SafeImage } from './SafeImage';

export function CompareModal() {
  const {
    isCompareOpen,
    setCompareOpen,
    compareIds,
    toggleCompare,
    clearCompare,
    products,
    currency,
    addToCart,
  } = useStore();

  const items = products.filter((p) => compareIds.includes(p.id));
  const specLabels = Array.from(
    new Set(items.flatMap((p) => p.specs.map((s) => s.label)))
  );

  return (
    <AnimatePresence>
      {isCompareOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
          onClick={() => setCompareOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Compare product specifications"
            className="w-full max-w-4xl max-h-[88vh] overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl"
          >
            <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <GitCompare className="w-4 h-4 text-[#00F0FF]" />
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Compare Specs ({items.length}/3)
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCompare}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCompareOpen(false)}
                  aria-label="Close comparison"
                  className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {items.length === 0 ? (
              <div className="py-16 px-6 text-center">
                <p className="text-sm font-semibold text-[var(--text-primary)]">No products selected</p>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Open any product card and click Compare Specs to evaluate up to 3 devices side by side.
                </p>
              </div>
            ) : (
              <div className="p-6 overflow-x-auto">
                <table className="w-full min-w-[540px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)]">
                      <th className="py-3 pr-4 text-xs font-medium text-[var(--text-muted)] w-36 align-top">
                        Specification
                      </th>
                      {items.map((item) => (
                        <th key={item.id} className="pb-5 px-3 align-top">
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => toggleCompare(item.id)}
                              aria-label={`Remove ${item.name} from comparison`}
                              className="absolute right-2 top-2 z-10 p-1 rounded-full bg-black/60 text-white hover:bg-rose-500 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                            <SafeImage
                              src={item.image}
                              alt={item.name}
                              fallbackTitle={item.name}
                              className="w-full aspect-[16/10] rounded-xl object-cover mb-3"
                            />
                            <p className="text-xs text-[#00F0FF] font-medium">{item.brand}</p>
                            <p className="text-sm font-bold text-[var(--text-primary)] mt-0.5">{item.name}</p>
                            <p className="font-mono-num text-sm font-semibold text-[var(--text-primary)] mt-1">
                              {formatCurrency(item.price, currency)}
                            </p>
                            <button
                              type="button"
                              disabled={item.stock <= 0}
                              onClick={() => addToCart(item.id, 1, true)}
                              className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[#00F0FF] cursor-pointer disabled:opacity-40"
                            >
                              <ShoppingBag className="w-3 h-3" />
                              Add to Cart
                            </button>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
                    <tr>
                      <td className="py-3 pr-4 text-[var(--text-muted)]">Rating</td>
                      {items.map((item) => (
                        <td key={item.id} className="py-3 px-3 font-mono-num text-[var(--text-primary)]">
                          {item.rating.toFixed(1)} / 5 ({item.reviewsCount})
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-[var(--text-muted)]">Availability</td>
                      {items.map((item) => (
                        <td key={item.id} className="py-3 px-3 font-medium">
                          <span className={item.stock > 0 ? 'text-emerald-500' : 'text-rose-500'}>
                            {item.stock > 0 ? `${item.stock} in stock` : 'Out of stock'}
                          </span>
                        </td>
                      ))}
                    </tr>
                    {specLabels.map((label) => (
                      <tr key={label}>
                        <td className="py-3 pr-4 text-[var(--text-muted)]">{label}</td>
                        {items.map((item) => {
                          const spec = item.specs.find((s) => s.label === label);
                          return (
                            <td key={item.id} className="py-3 px-3 text-[var(--text-primary)]">
                              {spec?.value ?? '—'}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
