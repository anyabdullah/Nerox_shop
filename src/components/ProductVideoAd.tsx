import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { Product } from '../types';
import { SHOWCASE_MEDIA } from '../data/products';
import { formatCurrency } from '../utils/commerce';
import { useStore } from '../context/StoreContext';

interface ProductVideoAdProps {
  product: Product;
}

const AD_DURATION_SEC = 12;

interface ReelScene {
  id: string;
  label: string;
  startSec: number;
  endSec: number;
  eyebrow: string;
  headline: string;
  subline: string;
  motionFrom: { scale: number; x: number; y: number };
  motionTo: { scale: number; x: number; y: number };
  image: string;
  align: 'left' | 'center' | 'right';
}

function getSecondaryStudioImage(category: string, fallback: string): string {
  const c = category.toLowerCase();
  if (c.includes('phone') || c.includes('fold')) return SHOWCASE_MEDIA.phone;
  if (c.includes('watch') || c.includes('wearable')) return SHOWCASE_MEDIA.watch;
  if (c.includes('tablet') || c.includes('reader')) return SHOWCASE_MEDIA.tablet;
  if (c.includes('audio') || c.includes('headphone')) return SHOWCASE_MEDIA.headphones;
  if (c.includes('gaming pc') || c.includes('workstation')) return SHOWCASE_MEDIA.gamingRig;
  if (c.includes('keyboard') || c.includes('monitor')) return SHOWCASE_MEDIA.creatorDesk;
  if (c.includes('laptop') || c.includes('ultrabook')) return SHOWCASE_MEDIA.laptop;
  if (c.includes('console') || c.includes('handheld')) return SHOWCASE_MEDIA.gamingRig;
  if (c.includes('component') || c.includes('gpu')) return SHOWCASE_MEDIA.gamingRig;
  return fallback;
}

function formatSec(sec: number): string {
  const clamped = Math.max(0, Math.min(AD_DURATION_SEC, Math.floor(sec)));
  return `0:${clamped.toString().padStart(2, '0')}`;
}

export function ProductVideoAd({ product }: ProductVideoAdProps) {
  const { currency } = useStore();
  const [playing, setPlaying] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastSceneIdxRef = useRef(-1);

  const hasCustomVideo = Boolean(product.videoUrl && /^https?:\/\//i.test(product.videoUrl));

  const scenes = useMemo<ReelScene[]>(() => {
    const secondaryImg = getSecondaryStudioImage(product.category, product.image);
    const s1 = product.specs[0];
    const s2 = product.specs[1];
    const s3 = product.specs[2];
    const s4 = product.specs[3];
    const topSpecs = [s1, s2].filter(Boolean).map((s) => `${s.label}: ${s.value}`).join('  ·  ');
    const coreSpecs = [s3, s4].filter(Boolean).map((s) => `${s.label}: ${s.value}`).join('  ·  ');

    return [
      {
        id: 'intro',
        label: 'Reveal',
        startSec: 0,
        endSec: 3,
        eyebrow: `${product.brand.toUpperCase()} · OFFICIAL LAUNCH FILM`,
        headline: product.name,
        subline: product.badge || 'Precision Engineered Hardware',
        motionFrom: { scale: 1.06, x: -12, y: 0 },
        motionTo: { scale: 1.18, x: 10, y: -6 },
        image: product.image,
        align: 'left',
      },
      {
        id: 'design',
        label: 'Specs',
        startSec: 3,
        endSec: 6,
        eyebrow: 'PERFORMANCE ARCHITECTURE',
        headline: s1 ? s1.value : 'Next-Gen Speed',
        subline: topSpecs || product.description.slice(0, 88),
        motionFrom: { scale: 1.24, x: 18, y: -8 },
        motionTo: { scale: 1.12, x: -10, y: 8 },
        image: secondaryImg,
        align: 'center',
      },
      {
        id: 'features',
        label: 'Craft',
        startSec: 6,
        endSec: 9,
        eyebrow: 'BUILT FOR REAL DAILY POWER',
        headline: s3 ? s3.value : s2 ? s2.value : 'Studio Grade Finish',
        subline: coreSpecs || `${product.category} · 2-Year Official Warranty`,
        motionFrom: { scale: 1.1, x: -14, y: 10 },
        motionTo: { scale: 1.22, x: 14, y: -6 },
        image: product.image,
        align: 'right',
      },
      {
        id: 'outro',
        label: 'Offer',
        startSec: 9,
        endSec: 12,
        eyebrow: 'AVAILABLE NOW AT NEROX_SHOP',
        headline: formatCurrency(product.price, currency),
        subline: `${product.stock > 0 ? 'In Stock · Same-Day Dispatch' : 'Limited Drop'} · 30-Day Returns`,
        motionFrom: { scale: 1.16, x: 0, y: 6 },
        motionTo: { scale: 1.04, x: 0, y: 0 },
        image: product.image,
        align: 'center',
      },
    ];
  }, [product, currency]);

  const activeSceneIdx = useMemo(() => {
    const idx = scenes.findIndex((s) => elapsed >= s.startSec && elapsed < s.endSec);
    return idx === -1 ? scenes.length - 1 : idx;
  }, [elapsed, scenes]);

  const activeScene = scenes[activeSceneIdx];

  // Reset timeline when switching product
  useEffect(() => {
    setElapsed(0);
    setPlaying(true);
    lastSceneIdxRef.current = -1;
  }, [product.id]);

  // Smooth playback clock for photographic launch reel
  useEffect(() => {
    if (hasCustomVideo || !playing) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      setElapsed((prev) => {
        const next = prev + dt;
        if (next >= AD_DURATION_SEC) {
          setPlaying(false);
          return AD_DURATION_SEC;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [hasCustomVideo, playing]);

  // Subtle soft transition tone when unmuted
  useEffect(() => {
    if (hasCustomVideo || muted || !playing) return;
    if (lastSceneIdxRef.current === activeSceneIdx) return;
    lastSceneIdxRef.current = activeSceneIdx;
    try {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtor();
      }
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220 + activeSceneIdx * 65, ctx.currentTime);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.04, ctx.currentTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.38);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } catch {
      // Audio playback skipped by browser policy
    }
  }, [activeSceneIdx, hasCustomVideo, muted, playing]);

  if (hasCustomVideo && product.videoUrl) {
    return (
      <div className="relative rounded-2xl overflow-hidden bg-black aspect-[4/3] border border-white/10 shadow-[0_18px_48px_-16px_rgba(0,0,0,0.75)]">
        <video
          ref={videoRef}
          src={product.videoUrl}
          poster={product.image}
          controls
          playsInline
          autoPlay
          muted={muted}
          className="w-full h-full object-cover"
        />
        <span className="pointer-events-none absolute top-3 left-3 h-6 px-2.5 inline-flex items-center rounded-md bg-black/70 border border-white/15 text-[10px] font-semibold tracking-wider uppercase text-[#00F0FF]">
          Official Video Ad
        </span>
      </div>
    );
  }

  const progressPct = Math.min(100, (elapsed / AD_DURATION_SEC) * 100);
  const sceneLocalProgress = Math.max(
    0,
    Math.min(1, (elapsed - activeScene.startSec) / (activeScene.endSec - activeScene.startSec))
  );
  const camScale =
    activeScene.motionFrom.scale +
    (activeScene.motionTo.scale - activeScene.motionFrom.scale) * sceneLocalProgress;
  const camX =
    activeScene.motionFrom.x +
    (activeScene.motionTo.x - activeScene.motionFrom.x) * sceneLocalProgress;
  const camY =
    activeScene.motionFrom.y +
    (activeScene.motionTo.y - activeScene.motionFrom.y) * sceneLocalProgress;

  const handleTogglePlay = () => {
    if (elapsed >= AD_DURATION_SEC) {
      setElapsed(0);
      setPlaying(true);
      return;
    }
    setPlaying((p) => !p);
  };

  const handleReplay = () => {
    setElapsed(0);
    setPlaying(true);
  };

  return (
    <div className="relative rounded-2xl overflow-hidden bg-[#05060B] aspect-[4/3] border border-white/12 shadow-[0_20px_54px_-16px_rgba(0,0,0,0.8)] select-none">
      {/* Photographic Ken Burns background layer */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeScene.id}
          initial={{ opacity: 0.25 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0.25 }}
          transition={{ duration: 0.42 }}
          className="absolute inset-0 overflow-hidden"
        >
          <img
            src={activeScene.image}
            alt={product.name}
            style={{
              transform: `scale(${camScale.toFixed(3)}) translate3d(${camX.toFixed(1)}px, ${camY.toFixed(1)}px, 0)`,
            }}
            className="w-full h-full object-cover will-change-transform"
          />
          {/* Cinematic vignette & film lighting */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#05060B]/92 via-[#05060B]/35 to-[#05060B]/55" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,transparent_20%,rgba(5,6,11,0.58)_100%)]" />
        </motion.div>
      </AnimatePresence>

      {/* Top commercial badge & scene jump indicators */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
        <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-md bg-black/75 border border-white/15 text-[10px] font-semibold tracking-wider uppercase text-white">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
          12s Product Film
        </span>
        <div className="flex items-center gap-1">
          {scenes.map((scene, idx) => (
            <button
              key={scene.id}
              type="button"
              onClick={() => {
                setElapsed(scene.startSec);
                setPlaying(true);
              }}
              className={`h-6 px-2 rounded-md text-[10px] font-semibold transition-colors cursor-pointer ${
                idx === activeSceneIdx
                  ? 'bg-[#00F0FF] text-[#05060B]'
                  : 'bg-black/60 text-slate-300 hover:text-white border border-white/10'
              }`}
            >
              {scene.label}
            </button>
          ))}
        </div>
      </div>

      {/* Kinetic editorial ad copy */}
      <div
        className={`absolute inset-x-5 bottom-14 z-10 flex flex-col ${
          activeScene.align === 'center'
            ? 'items-center text-center'
            : activeScene.align === 'right'
            ? 'items-end text-right'
            : 'items-start text-left'
        }`}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={`copy-${activeScene.id}`}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-[92%]"
          >
            <p className="text-[10px] font-bold tracking-[0.2em] text-[#00F0FF] uppercase">
              {activeScene.eyebrow}
            </p>
            <h4 className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-white leading-tight drop-shadow-md">
              {activeScene.headline}
            </h4>
            <p className="mt-1 text-xs text-slate-200/90 leading-snug line-clamp-2">
              {activeScene.subline}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom control bar & scrubber */}
      <div className="absolute inset-x-0 bottom-0 z-10 px-3.5 pb-2.5 pt-2 bg-gradient-to-t from-black/95 to-transparent">
        {/* Interactive timeline bar */}
        <div
          role="slider"
          aria-label="Video ad timeline"
          aria-valuemin={0}
          aria-valuemax={AD_DURATION_SEC}
          aria-valuenow={Math.round(elapsed)}
          tabIndex={0}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            setElapsed(pct * AD_DURATION_SEC);
          }}
          className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden cursor-pointer mb-2"
        >
          <div
            style={{ width: `${progressPct}%` }}
            className="h-full rounded-full bg-gradient-to-r from-[#7000FF] via-[#00F0FF] to-[#00F0FF]"
          />
        </div>

        <div className="flex items-center justify-between gap-2 text-white">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={playing ? 'Pause ad' : 'Play ad'}
              className="h-7 w-7 rounded-lg bg-white/12 hover:bg-white/22 inline-flex items-center justify-center cursor-pointer"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-white" />}
            </button>
            <button
              type="button"
              onClick={handleReplay}
              aria-label="Replay ad"
              className="h-7 w-7 rounded-lg bg-white/12 hover:bg-white/22 inline-flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono-num text-[11px] text-slate-300 ml-1">
              {formatSec(elapsed)} / 0:{AD_DURATION_SEC}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute audio cue' : 'Mute audio cue'}
            className="h-7 w-7 rounded-lg bg-white/12 hover:bg-white/22 inline-flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-slate-300" /> : <Volume2 className="w-3.5 h-3.5 text-[#00F0FF]" />}
          </button>
        </div>
      </div>
    </div>
  );
}
