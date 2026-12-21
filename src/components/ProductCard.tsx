import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Box, Heart, ShoppingBag, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types';
import { calculateDiscountPercent, formatCurrency } from '../utils/commerce';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
  index?: number;
}

export function ProductCard({ product, index = 0 }: ProductCardProps) {
  const {
    addToCart,
    wishlist,
    toggleWishlist,
    setSelectedProductId,
    setInspect3DProductId,
    currency,
  } = useStore();
  const cardRef = useRef<HTMLElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const isSaved = wishlist.includes(product.id);
  const discount = calculateDiscountPercent(product.price, product.originalPrice);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = cardRef.current;
    if (!el || e.pointerType === 'touch') return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 9;
    const rx = (0.5 - py) * 7;
    setTilt({
      rx,
      ry,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      active: true,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{
        duration: 0.42,
        delay: Math.min((index % 3) * 0.06, 0.18),
        ease: [0.16, 1, 0.3, 1],
      }}
      className="h-full"
    >
      <article
        ref={cardRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          transform: tilt.active
            ? `perspective(960px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) translateY(-4px)`
            : 'perspective(960px) rotateX(0deg) rotateY(0deg) translateY(0px)',
          transition: tilt.active
            ? 'transform 90ms ease-out, border-color 200ms ease, box-shadow 220ms ease'
            : 'transform 380ms cubic-bezier(0.16, 1, 0.3, 1), border-color 200ms ease, box-shadow 220ms ease',
        }}
        className="group relative h-full flex flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden hover:border-[#00F0FF]/45 hover:shadow-[0_24px_48px_-24px_rgba(0,240,255,0.28),0_0_0_1px_rgba(112,0,255,0.12)] will-change-transform"
      >
        {/* Subtle cursor-following specular sheen */}
        <div
          aria-hidden="true"
          style={{
            background: `radial-gradient(360px circle at ${tilt.gx}% ${tilt.gy}%, rgba(0, 240, 255, 0.11), rgba(112, 0, 255, 0.06) 35%, transparent 65%)`,
          }}
          className={`pointer-events-none absolute inset-0 z-10 transition-opacity duration-200 ${
            tilt.active ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Image area (dominant visual focus) */}
        <div className="relative aspect-[4/3] w-full bg-[var(--bg-surface-elevated)] overflow-hidden">
          <button
            type="button"
            onClick={() => setSelectedProductId(product.id)}
            aria-label={`View details for ${product.name}`}
            className="w-full h-full block cursor-pointer focus:outline-none"
          >
            <SafeImage
              src={product.image}
              alt={product.name}
              fallbackTitle={product.name}
              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
            />
          </button>

          {/* Subtle gradient vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/35 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          />

          {/* Quick 3D Inspect button revealed smoothly on hover */}
          <button
            type="button"
            onClick={() => setInspect3DProductId(product.id)}
            aria-label={`Inspect ${product.name} in 3D`}
            className="absolute bottom-3 left-3 z-20 inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-black/70 border border-white/15 text-[11px] font-medium text-white opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 hover:border-[#00F0FF]/60 hover:text-[#00F0FF] cursor-pointer"
          >
            <Box className="w-3.5 h-3.5" />
            <span>3D View</span>
          </button>

          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label={isSaved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
            className="absolute top-3 right-3 z-20 h-9 w-9 inline-flex items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 transition-all duration-200 hover:scale-105 cursor-pointer"
          >
            <Heart className={`w-4 h-4 ${isSaved ? 'fill-rose-500 text-rose-500' : 'text-white'}`} />
          </button>
        </div>

        {/* Content */}
        <div className="relative z-20 flex flex-1 flex-col p-5">
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
            <span className="truncate font-medium">
              {product.brand}
              <span className="mx-1.5 text-[var(--text-muted)]" aria-hidden="true">·</span>
              <span className={product.stock > 0 ? 'text-[var(--text-secondary)]' : 'text-rose-500'}>
                {product.stock > 0 ? (product.badge || 'In Stock') : 'Out of Stock'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 shrink-0 font-mono-num text-[var(--text-secondary)]">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              {product.rating.toFixed(1)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setSelectedProductId(product.id)}
            className="mt-2 text-left cursor-pointer focus:outline-none"
          >
            <h3 className="text-base font-semibold text-[var(--text-primary)] leading-snug line-clamp-1 group-hover:text-[#00F0FF] transition-colors">
              {product.name}
            </h3>
          </button>

          <p className="mt-1 text-xs text-[var(--text-muted)] line-clamp-1">
            {product.category}
          </p>

          {/* Bottom baseline price + action */}
          <div className="mt-auto pt-4 flex items-center justify-between gap-3">
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="font-mono-num text-base font-bold text-[var(--text-primary)]">
                {formatCurrency(product.price, currency)}
              </span>
              {discount > 0 && (
                <span className="font-mono-num text-xs text-[var(--text-muted)] line-through">
                  {formatCurrency(product.originalPrice, currency)}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={product.stock <= 0}
              onClick={() => addToCart(product.id, 1, true)}
              aria-label={`Add ${product.name} to cart`}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] hover:border-[#00F0FF] hover:bg-[#00F0FF]/10 text-xs font-semibold text-[var(--text-primary)] transition-all duration-200 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{product.stock > 0 ? 'Add' : 'Sold out'}</span>
            </button>
          </div>
        </div>
      </article>
    </motion.div>
  );
}
