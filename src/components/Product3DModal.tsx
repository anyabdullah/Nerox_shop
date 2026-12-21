import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Box, RotateCcw, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency } from '../utils/commerce';
import { SafeImage } from './SafeImage';
import { HeroLaptop3D } from './HeroLaptop3D';

export function Product3DModal() {
  const { products, inspect3DProductId, setInspect3DProductId, addToCart, currency, theme } = useStore();
  const product = products.find((p) => p.id === inspect3DProductId) ?? null;

  const [rotation, setRotation] = useState({ x: 8, y: -18 });
  const [dragging, setDragging] = useState(false);
  const [lastPointer, setLastPointer] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);

  const isFlagship3D = product?.id === 'zenith-aero-x16';

  const handleClose = () => {
    setInspect3DProductId(null);
    setRotation({ x: 8, y: -18 });
    setScale(1);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setDragging(true);
    setLastPointer({ x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const dx = e.clientX - lastPointer.x;
    const dy = e.clientY - lastPointer.y;
    setLastPointer({ x: e.clientX, y: e.clientY });
    setRotation((prev) => ({
      x: Math.max(-32, Math.min(32, prev.x - dy * 0.25)),
      y: Math.max(-180, Math.min(180, prev.y + dx * 0.35)),
    }));
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  return (
    <AnimatePresence>
      {product && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-black/82">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="inspect-3d-title"
            className="w-full max-w-4xl rounded-2xl border border-[var(--border-strong)] bg-[#08090F] text-slate-100 overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <Box className="w-4 h-4 text-[#00F0FF]" />
                <h2 id="inspect-3d-title" className="text-sm font-semibold tracking-tight">
                  3D Hardware Inspector — {product.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close 3D inspector"
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="lg:col-span-8 relative min-h-[390px] sm:min-h-[430px] flex items-center justify-center overflow-hidden select-none hero-ambient cursor-grab active:cursor-grabbing"
              >
                {isFlagship3D ? (
                  <div className="w-full h-[390px] sm:h-[430px]">
                    <HeroLaptop3D
                      theme={theme === 'light' ? 'light' : 'dark'}
                      interactive
                      rotationOverride={rotation}
                      zoom={scale}
                    />
                  </div>
                ) : (
                  <div className="p-8 w-full flex items-center justify-center">
                    <div
                      style={{
                        transform: `perspective(1200px) rotateX(${rotation.x}deg) rotateY(${Math.max(-42, Math.min(42, rotation.y))}deg) scale(${scale})`,
                        transition: dragging ? 'none' : 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)',
                      }}
                      className="relative w-full max-w-md rounded-2xl border border-white/15 bg-[#0E111A] p-3 shadow-[0_35px_90px_-15px_rgba(0,0,0,0.85)]"
                    >
                      <SafeImage
                        src={product.image}
                        alt={product.name}
                        fallbackTitle={product.name}
                        className="w-full aspect-[16/10] object-cover rounded-xl pointer-events-none"
                      />
                      <div className="mt-3 flex items-center justify-between px-1 text-xs text-slate-400">
                        <span>{product.brand}</span>
                        <span className="font-mono-num text-[#00F0FF]">{formatCurrency(product.price, currency)}</span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="absolute bottom-4 left-6 right-6 flex items-center justify-between text-xs text-slate-300 pointer-events-none">
                  <span className="bg-[#08090F]/80 border border-white/10 rounded-lg px-2.5 py-1">
                    Drag to orbit · Pitch {Math.round(rotation.x)}° · Yaw {Math.round(rotation.y)}°
                  </span>
                  <div className="flex items-center gap-2 pointer-events-auto">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setScale((s) => Math.max(0.8, Number((s - 0.1).toFixed(2))));
                      }}
                      className="px-2.5 py-1 rounded-md border border-white/15 bg-[#0E111A] hover:bg-white/10 text-white cursor-pointer"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setScale((s) => Math.min(1.3, Number((s + 0.1).toFixed(2))));
                      }}
                      className="px-2.5 py-1 rounded-md border border-white/15 bg-[#0E111A] hover:bg-white/10 text-white cursor-pointer"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRotation({ x: 8, y: -18 });
                        setScale(1);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-white/15 bg-[#0E111A] hover:bg-white/10 text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-white/10 p-6 flex flex-col justify-between bg-[#0B0D14]">
                <div>
                  <p className="text-xs text-[#00F0FF] font-medium">{product.brand} · {product.badge}</p>
                  <h3 className="text-xl font-bold mt-1">{product.name}</h3>
                  <p className="text-xs text-slate-400 mt-2 leading-relaxed">{product.description}</p>

                  <dl className="mt-5 divide-y divide-white/10">
                    {product.specs.slice(0, 5).map((spec) => (
                      <div key={spec.label} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                        <dt className="text-slate-400">{spec.label}</dt>
                        <dd className="text-slate-100 font-medium text-right">{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="mt-6">
                  <div className="flex items-baseline justify-between mb-3">
                    <span className="text-xs text-slate-400">Unit Price</span>
                    <span className="font-mono-num text-xl font-bold text-white">
                      {formatCurrency(product.price, currency)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      addToCart(product.id, 1, true);
                      handleClose();
                    }}
                    disabled={product.stock <= 0}
                    className="btn-nerox-gradient w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 px-4 text-sm font-semibold text-white cursor-pointer disabled:opacity-40"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {product.stock > 0 ? 'Add to Cart' : 'Out of Stock'}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
