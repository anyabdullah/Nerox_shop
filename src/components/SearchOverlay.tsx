import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency, sanitizeText } from '../utils/commerce';
import { SafeImage } from './SafeImage';

export function SearchOverlay() {
  const { isSearchOpen, setSearchOpen, products, setSelectedProductId, currency } = useStore();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isSearchOpen) return;
    setQuery('');
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [isSearchOpen, setSearchOpen]);

  const matches = useMemo(() => {
    const clean = sanitizeText(query, 80).toLowerCase();
    if (!clean) return products.filter((p) => p.isFeatured).slice(0, 6);
    return products
      .filter((p) =>
        `${p.name} ${p.brand} ${p.category} ${p.description}`.toLowerCase().includes(clean)
      )
      .slice(0, 8);
  }, [products, query]);

  return (
    <AnimatePresence>
      {isSearchOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-start justify-center pt-20 px-4 bg-black/65 backdrop-blur-md"
          onClick={() => setSearchOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Search Nerox_shop catalog"
            className="w-full max-w-2xl rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--border-subtle)]">
              <Search className="w-4 h-4 text-[#00F0FF] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search laptops, phones, OLED monitors, audio..."
                className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 max-h-[60vh] overflow-y-auto">
              <p className="px-3 py-1.5 text-xs font-medium text-[var(--text-muted)]">
                {query.trim() ? `${matches.length} matching results` : 'Popular Hardware'}
              </p>

              {matches.length === 0 ? (
                <div className="py-12 text-center text-sm text-[var(--text-secondary)]">
                  No products found for &ldquo;{query}&rdquo;.
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {matches.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedProductId(item.id);
                        setSearchOpen(false);
                      }}
                      className="w-full flex items-center gap-4 px-3 py-3 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 transition-colors text-left cursor-pointer"
                    >
                      <SafeImage
                        src={item.image}
                        alt={item.name}
                        fallbackTitle={item.name}
                        className="w-14 h-11 rounded-lg object-cover shrink-0 bg-[var(--bg-surface-elevated)]"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-[var(--text-primary)] truncate">{item.name}</p>
                        <p className="text-xs text-[var(--text-secondary)] truncate">
                          {item.brand} · {item.category}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono-num text-sm font-semibold text-[var(--text-primary)]">
                          {formatCurrency(item.price, currency)}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
