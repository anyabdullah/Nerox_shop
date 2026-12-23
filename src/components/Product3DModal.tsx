import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Box, Orbit, RotateCcw, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency } from '../utils/commerce';
import { HeroProductStage3D } from './HeroProductStage3D';

const CAMERA_PRESETS = [
  { label: 'Front', x: 2, y: 0 },
  { label: '3/4', x: 8, y: -18 },
  { label: 'Left', x: 4, y: -78 },
  { label: 'Right', x: 4, y: 78 },
  { label: 'Back', x: 2, y: 180 },
  { label: 'Top', x: 30, y: 0 },
] as const;

export function Product3DModal() {
  const { products, inspect3DProductId, setInspect3DProductId, addToCart, currency, theme } = useStore();
  const currentIdx = products.findIndex((p) => p.id === inspect3DProductId);
  const product = currentIdx >= 0 ? products[currentIdx] : null;

  const [rotation, setRotation] = useState({ x: 8, y: -18 });
  const [dragging, setDragging] = useState(false);
  const [lastPointer, setLastPointer] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const [orbit4d, setOrbit4d] = useState(false);

  const handleClose = useCallback(() => {
    setInspect3DProductId(null);
    setRotation({ x: 8, y: -18 });
    setScale(1);
    setOrbit4d(false);
  }, [setInspect3DProductId]);

  const stepProduct = useCallback(
    (delta: number) => {
      if (products.length === 0 || currentIdx < 0) return;
      const nextIdx = (currentIdx + delta + products.length) % products.length;
      setInspect3DProductId(products[nextIdx].id);
      setRotation({ x: 8, y: -18 });
      setScale(1);
    },
    [currentIdx, products, setInspect3DProductId]
  );

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      } else if (e.key === 'ArrowRight') {
        stepProduct(1);
      } else if (e.key === 'ArrowLeft') {
        stepProduct(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleClose, product, stepProduct]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    setOrbit4d(false);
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
      x: Math.max(-32, Math.min(34, prev.x - dy * 0.25)),
      y: Math.max(-180, Math.min(180, prev.y + dx * 0.35)),
    }));
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    setScale((prev) => {
      const next = prev - e.deltaY * 0.0008;
      return Math.max(0.7, Math.min(1.45, Number(next.toFixed(2))));
    });
  };

  const handleResetView = () => {
    setOrbit4d(false);
    setRotation({ x: 8, y: -18 });
    setScale(1);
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
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <Box className="w-4 h-4 text-sky-400 shrink-0" />
                <h2 id="inspect-3d-title" className="text-sm font-semibold tracking-tight truncate">
                  4D Hardware View — {product.name}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {products.length > 1 && (
                  <div className="flex items-center gap-1 mr-1">
                    <button
                      type="button"
                      onClick={() => stepProduct(-1)}
                      aria-label="Previous product"
                      className="h-8 px-2.5 rounded-lg border border-white/14 bg-[#0E111A] hover:border-white/40 text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Prev</span>
                    </button>
                    <span className="font-mono-num text-[11px] text-slate-400 px-1.5">
                      {currentIdx + 1}/{products.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => stepProduct(1)}
                      aria-label="Next product"
                      className="h-8 px-2.5 rounded-lg border border-white/14 bg-[#0E111A] hover:border-white/40 text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <span className="hidden sm:inline">Next</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close 4D inspector"
                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onWheel={handleWheel}
                onDoubleClick={handleResetView}
                className="lg:col-span-8 relative min-h-[390px] sm:min-h-[440px] flex items-center justify-center overflow-hidden select-none hero-ambient cursor-grab active:cursor-grabbing"
              >
                <div className="w-full h-[390px] sm:h-[440px]">
                  <HeroProductStage3D
                    key={product.id}
                    product={product}
                    theme={theme === 'light' ? 'light' : 'dark'}
                    interactive
                    rotationOverride={orbit4d ? null : rotation}
                    orbit4d={orbit4d}
                    zoom={scale}
                    className="!h-[390px] sm:!h-[440px]"
                  />
                </div>

                <div className="absolute top-3 left-4 right-4 flex items-center justify-between pointer-events-none">
                  <span className="text-[11px] text-slate-300/80">
                    Drag to rotate · Scroll to zoom · Double-click to reset
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOrbit4d((v) => !v);
                    }}
                    className={`pointer-events-auto inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                      orbit4d
                        ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                        : 'border-white/15 bg-[#0E111A]/90 text-slate-200 hover:border-white/40'
                    }`}
                  >
                    <Orbit className={`w-3.5 h-3.5 ${orbit4d ? 'animate-spin' : ''}`} style={orbit4d ? { animationDuration: '5s' } : undefined} />
                    <span>{orbit4d ? '4D Orbit On' : '4D Orbit'}</span>
                  </button>
                </div>

                <div className="absolute bottom-4 left-4 right-4 sm:left-5 sm:right-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 pointer-events-none">
                  <div className="flex flex-wrap items-center gap-0.5 p-1 rounded-xl border border-white/12 bg-[#0B0D14]/92 pointer-events-auto">
                    {CAMERA_PRESETS.map((preset) => {
                      const active =
                        !orbit4d &&
                        Math.abs(rotation.x - preset.x) < 4 &&
                        Math.abs(rotation.y - preset.y) < 12;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOrbit4d(false);
                            setRotation({ x: preset.x, y: preset.y });
                          }}
                          className={`relative px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                            active ? 'text-[#08090F]' : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="cameraPresetTab"
                              transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                              className="absolute inset-0 rounded-lg bg-white"
                            />
                          )}
                          <span className="relative z-10">{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-1 p-1 rounded-xl border border-white/12 bg-[#0B0D14]/92 pointer-events-auto">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setScale((s) => Math.max(0.7, Number((s - 0.1).toFixed(2))));
                      }}
                      aria-label="Zoom out"
                      className="h-7 w-7 rounded-lg hover:bg-white/10 text-white cursor-pointer"
                    >
                      −
                    </button>
                    <span className="font-mono-num text-[11px] text-slate-300 w-10 text-center">
                      {Math.round(scale * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setScale((s) => Math.min(1.45, Number((s + 0.1).toFixed(2))));
                      }}
                      aria-label="Zoom in"
                      className="h-7 w-7 rounded-lg hover:bg-white/10 text-white cursor-pointer"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleResetView();
                      }}
                      className="h-7 inline-flex items-center gap-1 px-2 rounded-lg hover:bg-white/10 text-white text-[11px] font-medium cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-white/10 p-6 flex flex-col justify-between bg-[#0B0D14]">
                <div>
                  <p className="text-xs text-sky-400 font-medium">{product.brand} · {product.badge}</p>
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
