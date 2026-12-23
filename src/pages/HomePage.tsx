import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion, useScroll, useSpring, useTransform } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BatteryCharging,
  Box,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Gamepad2,
  GitCompare,
  Headphones,
  Keyboard,
  Laptop,
  LayoutGrid,
  Lock,
  PcCase,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  Truck,
  Watch,
  X,
  Zap,
} from 'lucide-react';
import { ALL_CATEGORIES, SHOWCASE_MEDIA } from '../data/products';
import { useStore } from '../context/StoreContext';
import type { ProductCategory, SortOption } from '../types';
import { filterAndSortProducts, formatCurrency } from '../utils/commerce';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';
import { HeroProductStage3D } from '../components/HeroProductStage3D';
import { HeroAmbientCanvas } from '../components/HeroAmbientCanvas';

const CATEGORY_ICON_MAP: Record<ProductCategory, React.ComponentType<{ className?: string }>> = {
  'Laptops & Ultrabooks': Laptop,
  'Gaming PCs & Workstations': PcCase,
  'Smartphones & Foldables': Smartphone,
  'Tablets & E-Readers': Tablet,
  'Smartwatches & Wearables': Watch,
  'Gaming Consoles & Handhelds': Gamepad2,
  'PC Components (GPUs, CPUs & Storage)': Cpu,
  'Audio & Headphones': Headphones,
  'Keyboards, Mice & Monitors': Keyboard,
  'Accessories, Power & Smart Gear': BatteryCharging,
};

const heroContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.04,
    },
  },
};

const heroItemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.52, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] },
  },
};

interface DeskHotspot {
  id: string;
  label: string;
  left: string;
  top: string;
  tooltipSide: 'left' | 'right';
}

const DESK_HOTSPOTS: DeskHotspot[] = [
  { id: 'horizon-34-qd-oled', label: 'Display', left: '50%', top: '34%', tooltipSide: 'right' },
  { id: 'sonix-quietpro-anc', label: 'Studio Audio', left: '79%', top: '52%', tooltipSide: 'left' },
  { id: 'keyforge-75-aluminum', label: 'Keyboard', left: '47%', top: '70%', tooltipSide: 'right' },
  { id: 'featherlight-wireless-8k', label: 'Mouse', left: '68%', top: '70%', tooltipSide: 'left' },
];

const HERO_TOP_10_IDS: string[] = [
  'zenith-aero-x16-studio',
  'aether-titanium-16-pro',
  'obsidian-titan-r9',
  'canvas-pro-oled-13',
  'chrono-ultra-titanium',
  'prism-station-5-pro',
  'rtx-4090-obsidian-oc',
  'sonix-quietpro-anc',
  'horizon-34-qd-oled',
  'pulsebuds-ultra-3',
];

const CATEGORY_SHORT_LABELS: Partial<Record<ProductCategory, string>> = {
  'Laptops & Ultrabooks': 'Laptops',
  'Gaming PCs & Workstations': 'Gaming PCs',
  'Smartphones & Foldables': 'Smartphones',
  'Tablets & E-Readers': 'Tablets',
  'Smartwatches & Wearables': 'Wearables',
  'Gaming Consoles & Handhelds': 'Consoles',
  'PC Components (GPUs, CPUs & Storage)': 'Components',
  'Audio & Headphones': 'Audio',
  'Keyboards, Mice & Monitors': 'Peripherals',
  'Accessories, Power & Smart Gear': 'Accessories',
};

const SORT_TABS: Array<{ value: SortOption; label: string }> = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: Low' },
  { value: 'price-desc', label: 'Price: High' },
  { value: 'rating', label: 'Top Rated' },
  { value: 'newest', label: 'Newest' },
];

const MAX_PRICE_CEILING = 4500;
const PAGE_SIZE = 12;
const HERO_SLIDE_MS = 7000;

export function HomePage() {
  const {
    products,
    currency,
    theme,
    setSelectedProductId,
    setInspect3DProductId,
    setCompareOpen,
  } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlCategory = searchParams.get('category');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'All'>(() => {
    if (urlCategory && ALL_CATEGORIES.includes(urlCategory as ProductCategory)) {
      return urlCategory as ProductCategory;
    }
    return 'All';
  });
  const [selectedBrand, setSelectedBrand] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [maxPrice, setMaxPrice] = useState(MAX_PRICE_CEILING);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>('horizon-34-qd-oled');
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroDir, setHeroDir] = useState<1 | -1>(1);
  const [isDraggingStage, setIsDraggingStage] = useState(false);
  const [slideNonce, setSlideNonce] = useState(0);

  const deskSectionRef = useRef<HTMLDivElement | null>(null);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const heroCountRef = useRef(0);

  const { scrollYProgress: pageScroll } = useScroll();
  const scrollBarScale = useSpring(pageScroll, { stiffness: 180, damping: 28, restDelta: 0.001 });

  const { scrollYProgress: deskScroll } = useScroll({
    target: deskSectionRef,
    offset: ['start end', 'end start'],
  });
  const deskScale = useTransform(deskScroll, [0, 0.5, 1], [1.08, 1.0, 1.04]);
  const deskY = useTransform(deskScroll, [0, 1], ['-3%', '3%']);

  useEffect(() => {
    if (urlCategory && ALL_CATEGORIES.includes(urlCategory as ProductCategory)) {
      setSelectedCategory(urlCategory as ProductCategory);
    } else if (!urlCategory) {
      setSelectedCategory('All');
    }
  }, [urlCategory]);

  // Reset pagination whenever active catalog filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [selectedCategory, selectedBrand, searchQuery, maxPrice, inStockOnly, sortBy]);

  // Curate strictly the 10 best flagship products across distinct categories for the Hero 3D Rotate Stage
  const orderedHeroProducts = useMemo(() => {
    if (products.length === 0) return [];
    const byId = new Map(products.map((p) => [p.id, p]));
    const picked = HERO_TOP_10_IDS.map((id) => byId.get(id)).filter(
      (p): p is NonNullable<typeof p> => Boolean(p)
    );
    if (picked.length < 10) {
      const pickedIds = new Set(picked.map((p) => p.id));
      const extras = products
        .filter((p) => !pickedIds.has(p.id))
        .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || b.rating - a.rating)
        .slice(0, 10 - picked.length);
      return [...picked, ...extras];
    }
    return picked.slice(0, 10);
  }, [products]);

  const safeHeroIndex = orderedHeroProducts.length > 0 ? heroIndex % orderedHeroProducts.length : 0;
  const flagship = orderedHeroProducts[safeHeroIndex] ?? products[0];

  const laptopFlagship = useMemo(
    () => products.find((p) => p.id === 'zenith-aero-x16-studio') ?? products[0],
    [products]
  );

  heroCountRef.current = orderedHeroProducts.length;

  // Exact 5-second auto-advance loop matching the 360° turntable rotation
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || isDraggingStage || orderedHeroProducts.length <= 1) {
      return;
    }

    const timerId = window.setInterval(() => {
      if (!document.hidden) {
        setHeroDir(1);
        setHeroIndex((idx) => (idx + 1) % Math.max(1, heroCountRef.current));
        setSlideNonce((n) => n + 1);
      }
    }, HERO_SLIDE_MS);

    return () => window.clearInterval(timerId);
  }, [isDraggingStage, orderedHeroProducts.length, heroIndex, slideNonce]);

  const resetSlideTimer = () => {
    setSlideNonce((n) => n + 1);
  };

  const handleHeroPrev = () => {
    if (orderedHeroProducts.length === 0) return;
    setHeroDir(-1);
    setHeroIndex((idx) => (idx - 1 + orderedHeroProducts.length) % orderedHeroProducts.length);
    resetSlideTimer();
  };

  const handleHeroNext = () => {
    if (orderedHeroProducts.length === 0) return;
    setHeroDir(1);
    setHeroIndex((idx) => (idx + 1) % orderedHeroProducts.length);
    resetSlideTimer();
  };

  const phoneFlagship = useMemo(
    () => products.find((p) => p.id === 'aether-titanium-16-pro') ?? products[1],
    [products]
  );

  const headphonesFlagship = useMemo(
    () => products.find((p) => p.id === 'sonix-quietpro-anc') ?? products[2],
    [products]
  );

  const gamingRigFlagship = useMemo(
    () => products.find((p) => p.id === 'obsidian-titan-r9') ?? products[3],
    [products]
  );

  const cameraFlagship = useMemo(
    () => products.find((p) => p.id === 'hyperion-ultra-camera') ?? products[4],
    [products]
  );

  const deskItems = useMemo(
    () =>
      DESK_HOTSPOTS.map((spot) => ({
        ...spot,
        product: products.find((p) => p.id === spot.id),
      })).filter((entry): entry is DeskHotspot & { product: NonNullable<typeof entry.product> } => Boolean(entry.product)),
    [products]
  );

  const trendingDrops = useMemo(() => {
    const featured = products.filter((p) => p.isFeatured || p.isNew);
    const ordered = featured.length >= 8 ? featured : products;
    return ordered.slice(0, 10);
  }, [products]);

  const brands = useMemo(
    () => ['All', ...Array.from(new Set(products.map((p) => p.brand))).sort()],
    [products]
  );

  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        search: searchQuery,
        category: selectedCategory,
        brand: selectedBrand,
        maxPrice,
        inStockOnly,
        sortBy,
      }),
    [products, searchQuery, selectedCategory, selectedBrand, maxPrice, inStockOnly, sortBy]
  );

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<ProductCategory, number>();
    for (const p of products) {
      counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    }
    return counts;
  }, [products]);

  const handleCategoryChange = (cat: ProductCategory | 'All') => {
    setSelectedCategory(cat);
    if (cat === 'All') {
      setSearchParams({});
    } else {
      setSearchParams({ category: cat });
    }
  };

  const jumpToCategory = (cat: ProductCategory) => {
    handleCategoryChange(cat);
    const el = document.getElementById('catalog');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const scrollToCatalog = () => scrollToSection('catalog');

  const scrollCarousel = (dir: 'prev' | 'next') => {
    const el = carouselRef.current;
    if (!el) return;
    const distance = Math.max(300, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: dir === 'next' ? distance : -distance, behavior: 'smooth' });
  };

  const resetFilters = () => {
    setSelectedCategory('All');
    setSelectedBrand('All');
    setSearchQuery('');
    setMaxPrice(MAX_PRICE_CEILING);
    setInStockOnly(false);
    setSortBy('featured');
    setSearchParams({});
  };

  const activeFilterCount =
    (selectedCategory !== 'All' ? 1 : 0) +
    (selectedBrand !== 'All' ? 1 : 0) +
    (maxPrice < MAX_PRICE_CEILING ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (searchQuery.trim() !== '' ? 1 : 0);

  const remainingCount = Math.max(0, filteredProducts.length - visibleProducts.length);

  return (
    <main>
      {/* Ultra-thin scroll reading progress hairline */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: scrollBarScale }}
        className="fixed top-0 inset-x-0 h-[2px] z-[60] origin-left bg-[var(--text-primary)]/80 pointer-events-none"
      />

      {/* HERO SECTION — Serene Silk-Aurora Canvas + Persistent 3D 7s Auto-Showcase */}
      <section className="hero-section-cut relative overflow-hidden hero-ambient pt-8 sm:pt-14 pb-12 lg:pb-16">
        <HeroAmbientCanvas theme={theme} />

        <div className="relative z-10 mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-8 items-center min-h-[470px] lg:min-h-[540px]">
            {/* Left Copy & Primary Actions */}
            <motion.div
              variants={heroContainerVariants}
              initial="hidden"
              animate="visible"
              className="lg:col-span-5 z-10 py-2 lg:py-4"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`hero-copy-${flagship?.id ?? 'default'}`}
                  initial={{ opacity: 0, y: heroDir * 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: heroDir * -12 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sky-600 dark:text-sky-400 flex items-center gap-2">
                    <span>{flagship?.brand ?? 'Zenith'}</span>
                    <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
                    <span className="font-normal normal-case tracking-normal text-[var(--text-secondary)]">
                      {flagship ? (CATEGORY_SHORT_LABELS[flagship.category] ?? flagship.category) : 'Flagship'}
                    </span>
                  </p>

                  <h1 className="mt-3 font-display text-[clamp(2.2rem,4.3vw,3.9rem)] font-bold leading-[1.06] tracking-[-0.03em] text-[var(--text-primary)]">
                    {flagship?.name ?? 'Zenith Aero X16 Studio'}
                  </h1>

                  <p className="mt-4 text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-lg line-clamp-3">
                    {flagship?.description ??
                      'The ultra-thin workstation engineered for heavy creative computing, vapor-chamber cooling, and a calibrated OLED display.'}
                  </p>

                  {/* Unboxed quiet specs line */}
                  <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-[13px] text-[var(--text-secondary)]">
                    {(flagship?.specs.slice(0, 3) ?? []).map((spec, idx) => (
                      <span
                        key={spec.label}
                        className="inline-flex items-center gap-2 whitespace-nowrap font-medium text-[var(--text-primary)]/85"
                      >
                        {idx > 0 && <span className="w-1 h-1 rounded-full bg-[var(--text-muted)]/60" aria-hidden="true" />}
                        <span>{spec.value}</span>
                      </span>
                    ))}
                  </div>
                </motion.div>
              </AnimatePresence>

              {/* Calm action hierarchy */}
              <motion.div
                variants={heroItemVariants}
                className="mt-8 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3"
              >
                <button
                  type="button"
                  onClick={() => flagship && setSelectedProductId(flagship.id)}
                  className="btn-nerox-gradient h-12 px-6 rounded-xl inline-flex items-center justify-center gap-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer w-full sm:w-auto"
                >
                  <span>
                    Shop Now · {formatCurrency(flagship?.price ?? 1599, currency)}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => flagship && setInspect3DProductId(flagship.id)}
                    className="h-12 px-4 sm:px-5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/80 hover:border-[var(--text-primary)]/50 inline-flex items-center justify-center gap-2 text-sm font-medium text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Box className="w-4 h-4 text-[var(--text-secondary)]" />
                    <span>4D View</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCompareOpen(true)}
                    className="h-12 px-4 sm:px-5 rounded-xl border border-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface)]/60 inline-flex items-center justify-center gap-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <GitCompare className="w-4 h-4" />
                    <span>Compare</span>
                  </button>
                </div>
              </motion.div>

              <motion.div
                variants={heroItemVariants}
                className="mt-7 pt-5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs sm:text-[13px]"
              >
                <span className="text-[var(--text-muted)]">
                  Free express shipping · From{' '}
                  <span className="font-mono-num text-[var(--text-secondary)]">
                    {formatCurrency(Math.round((flagship?.price ?? 1599) / 24), currency)}/mo
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => scrollToSection('categories')}
                  className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)] hover:text-sky-600 dark:hover:text-sky-400 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>All {ALL_CATEGORIES.length} Categories</span>
                </button>
              </motion.div>
            </motion.div>

            {/* Right Persistent Three.js 3D Stage — Zero-Delay Switching + 7s 360° Auto-Turntable */}
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 relative flex flex-col items-center justify-center"
            >
              <div
                tabIndex={0}
                onKeyDown={(e) => {
                  if (orderedHeroProducts.length <= 1) return;
                  if (e.key === 'ArrowLeft') handleHeroPrev();
                  if (e.key === 'ArrowRight') handleHeroNext();
                }}
                aria-label="Featured products showcase — rotates automatically every 7 seconds, drag to spin manually, or use left and right arrow keys to switch"
                className="relative w-full max-w-[640px] flex items-center justify-center rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/50"
              >
                {/* Sleek Architectural Left Directional Trigger */}
                {orderedHeroProducts.length > 1 && (
                  <button
                    type="button"
                    onClick={handleHeroPrev}
                    aria-label="Previous featured product"
                    className="group stage-arrow-btn absolute left-1 sm:left-2 lg:-left-3 top-1/2 -translate-y-1/2 z-30 w-10 h-16 sm:w-11 sm:h-20 rounded-2xl flex flex-col items-center justify-center gap-1 text-[var(--text-primary)] hover:text-sky-500 dark:hover:text-sky-300 active:scale-95 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4 sm:w-[18px] sm:h-[18px] transition-transform duration-200 group-hover:-translate-x-0.5" />
                    <span className="h-3 w-[1.5px] rounded-full bg-current opacity-25 group-hover:opacity-60 transition-opacity" aria-hidden="true" />
                  </button>
                )}

                {/* Single persistent WebGL canvas — instant model swap with zero teardown or flicker */}
                {flagship && (
                  <HeroProductStage3D
                    product={flagship}
                    theme={theme}
                    autoShowcase
                    slideDurationMs={HERO_SLIDE_MS}
                    slideNonce={slideNonce}
                    onInteractChange={setIsDraggingStage}
                    onInspect={() => setInspect3DProductId(flagship.id)}
                  />
                )}

                {/* Sleek Architectural Right Directional Trigger */}
                {orderedHeroProducts.length > 1 && (
                  <button
                    type="button"
                    onClick={handleHeroNext}
                    aria-label="Next featured product"
                    className="group stage-arrow-btn absolute right-1 sm:right-2 lg:-right-3 top-1/2 -translate-y-1/2 z-30 w-10 h-16 sm:w-11 sm:h-20 rounded-2xl flex flex-col items-center justify-center gap-1 text-[var(--text-primary)] hover:text-sky-500 dark:hover:text-sky-300 active:scale-95 cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4 sm:w-[18px] sm:h-[18px] transition-transform duration-200 group-hover:translate-x-0.5" />
                    <span className="h-3 w-[1.5px] rounded-full bg-current opacity-25 group-hover:opacity-60 transition-opacity" aria-hidden="true" />
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* TRUST BAR — Calm unboxed hairline strip */}
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/50">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-medium text-[var(--text-secondary)]">
          <div className="flex items-center justify-center gap-2 whitespace-nowrap">
            <Lock className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
            <span>Encrypted Checkout</span>
          </div>
          <div className="flex items-center justify-center gap-2 whitespace-nowrap">
            <Zap className="w-3.5 h-3.5 text-[#0099B8] dark:text-[#38BDF8] shrink-0" />
            <span>Same-Day Dispatch</span>
          </div>
          <div className="flex items-center justify-center gap-2 whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>2-Year Warranty</span>
          </div>
          <div className="flex items-center justify-center gap-2 whitespace-nowrap">
            <Headphones className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
            <span>24/7 Support</span>
          </div>
        </div>
      </div>

      {/* CHAPTER 1 — CINEMATIC "SHOP THE SETUP" INTERACTIVE DESK SHOWCASE */}
      <section className="scroll-mt-24 mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 pt-14 sm:pt-18 pb-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-600 dark:text-sky-400">
              Shop the Setup
            </p>
            <h2 className="mt-1.5 font-display text-2xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
              The Complete Creator Desk
            </h2>
          </div>
          <p className="text-sm text-[var(--text-secondary)] max-w-sm">
            Tap any glowing hotspot on the studio desk to inspect specs, pricing, and instant dispatch details.
          </p>
        </div>

        <div
          ref={deskSectionRef}
          className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[#07080D] shadow-[0_24px_70px_-30px_rgba(0,0,0,0.65)]"
        >
          <div className="relative aspect-[16/9] min-h-[260px] w-full overflow-hidden">
            <motion.img
              src={SHOWCASE_MEDIA.creatorDesk}
              alt="Nerox Complete Creator Desk Setup featuring 4K OLED monitor, studio headphones, mechanical keyboard, and wireless mouse"
              style={{ scale: deskScale, y: deskY }}
              className="w-full h-full object-cover select-none will-change-transform"
              loading="eager"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/10"
            />

            {/* Interactive Hotspots */}
            {deskItems.map((spot) => {
              const isActive = activeHotspotId === spot.id;
              return (
                <div
                  key={spot.id}
                  style={{ left: spot.left, top: spot.top }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
                  onMouseEnter={() => setActiveHotspotId(spot.id)}
                  onFocus={() => setActiveHotspotId(spot.id)}
                >
                  <button
                    type="button"
                    aria-label={`Inspect ${spot.product.name}`}
                    onClick={() => setSelectedProductId(spot.product.id)}
                    className={`relative flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-white border-white text-[#050508] scale-110 shadow-[0_0_22px_rgba(255,255,255,0.55)]'
                        : 'bg-black/65 border-white/60 text-white hover:bg-white hover:text-[#050508] hover:border-white'
                    }`}
                  >
                    <Plus className={`w-4 h-4 transition-transform ${isActive ? 'rotate-45' : ''}`} />
                  </button>

                  {isActive && (
                    <motion.button
                      type="button"
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.18 }}
                      onClick={() => setSelectedProductId(spot.product.id)}
                      className={`hidden md:flex items-center gap-3 absolute top-1/2 -translate-y-1/2 ${
                        spot.tooltipSide === 'right' ? 'left-11' : 'right-11'
                      } w-60 p-3 rounded-2xl border border-white/20 bg-[#0A0C12]/90 backdrop-blur-md text-left shadow-2xl cursor-pointer hover:border-white/45 transition-colors`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                          {spot.label}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-white truncate">
                          {spot.product.name}
                        </p>
                        <p className="mt-0.5 font-mono-num text-xs font-bold text-white/90">
                          {formatCurrency(spot.product.price, currency)}
                        </p>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-sky-400 shrink-0" />
                    </motion.button>
                  )}
                </div>
              );
            })}

            {/* Bottom-left editorial caption */}
            <div className="hidden sm:flex absolute inset-x-0 bottom-0 p-6 lg:p-8 items-end justify-between gap-6 z-10 pointer-events-none">
              <div className="max-w-lg">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-white/75">
                  Curated Bundle · Calibrated Acoustics &amp; 4K OLED
                </p>
                <p className="mt-1.5 text-sm text-white/85">
                  Every component in this studio desk ships calibrated with matching obsidian finishes.
                </p>
              </div>
              <button
                type="button"
                onClick={scrollToCatalog}
                className="pointer-events-auto h-10 px-4 rounded-xl border border-white/25 bg-black/55 hover:bg-white hover:text-black text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Browse All {products.length} Items</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Quick-select desk hardware rail */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-white/10 bg-[#0A0C12]">
            {deskItems.map((spot) => {
              const isActive = activeHotspotId === spot.id;
              return (
                <button
                  key={`rail-${spot.id}`}
                  type="button"
                  onMouseEnter={() => setActiveHotspotId(spot.id)}
                  onClick={() => setSelectedProductId(spot.product.id)}
                  className={`px-4 py-3.5 text-left border-r border-b lg:border-b-0 border-white/10 last:border-r-0 transition-colors cursor-pointer ${
                    isActive ? 'bg-white/[0.06]' : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                    {spot.label}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-white truncate">
                    {spot.product.name}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="font-mono-num text-xs text-white/80">
                      {formatCurrency(spot.product.price, currency)}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-white/40" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* CHAPTER 2 — CURATED EDITORIAL TRIO (Generated Real Studio Photography) */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 pt-12 pb-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Tall Primary Collection Card */}
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
            onClick={() => jumpToCategory('Laptops & Ultrabooks')}
            className="group lg:col-span-7 relative min-h-[320px] sm:min-h-[420px] rounded-3xl overflow-hidden border border-[var(--border-subtle)] bg-[#090A10] text-left cursor-pointer"
          >
            <SafeImage
              src={SHOWCASE_MEDIA.laptop}
              alt="Nerox Studio Laptops and Ultrabooks"
              fallbackTitle="Laptops & Ultrabooks"
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-106"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"
            />
            <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sky-300">
                Laptops &amp; Ultrabooks · {categoryCounts.get('Laptops & Ultrabooks') ?? 0} Models
              </p>
              <h3 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
                {laptopFlagship?.name ?? 'Zenith Aero X16 Studio'}
              </h3>
              <p className="mt-2 text-sm text-white/80 max-w-md">
                Ultra-thin anodized workstations with vapor-chamber cooling and OLED color accuracy.
              </p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-white group-hover:text-sky-300 transition-colors">
                Explore Laptops
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </motion.button>

          {/* Right Stacked Pair */}
          <div className="lg:col-span-5 grid grid-cols-1 gap-5">
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.48, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => jumpToCategory('Smartphones & Foldables')}
              className="group relative min-h-[200px] rounded-3xl overflow-hidden border border-[var(--border-subtle)] bg-[#090A10] text-left cursor-pointer"
            >
              <SafeImage
                src={SHOWCASE_MEDIA.phone}
                alt="Flagship Titanium Smartphones"
                fallbackTitle="Smartphones & Foldables"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-106"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-black/88 via-black/50 to-transparent"
              />
              <div className="relative z-10 p-6 flex flex-col justify-end h-full">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-300">
                  Smartphones &amp; Foldables · {categoryCounts.get('Smartphones & Foldables') ?? 0} Models
                </p>
                <h3 className="mt-1.5 font-display text-xl font-bold text-white">
                  {phoneFlagship?.name ?? 'Aether Titanium 16 Pro'}
                </h3>
                <p className="mt-1 text-xs text-white/75 max-w-[240px]">
                  Natural titanium flagships, foldables, and 1-inch optics.
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-white group-hover:text-sky-300 transition-colors">
                  Shop Smartphones
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </motion.button>

            <motion.button
              type="button"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.48, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => jumpToCategory('Audio & Headphones')}
              className="group relative min-h-[200px] rounded-3xl overflow-hidden border border-[var(--border-subtle)] bg-[#090A10] text-left cursor-pointer"
            >
              <SafeImage
                src={SHOWCASE_MEDIA.headphones}
                alt="Reference Studio Headphones"
                fallbackTitle="Audio & Headphones"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-106"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-black/88 via-black/50 to-transparent"
              />
              <div className="relative z-10 p-6 flex flex-col justify-end h-full">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300">
                  Audio &amp; Headphones · {categoryCounts.get('Audio & Headphones') ?? 0} Models
                </p>
                <h3 className="mt-1.5 font-display text-xl font-bold text-white">
                  {headphonesFlagship?.name ?? 'Sonix QuietPro ANC'}
                </h3>
                <p className="mt-1 text-xs text-white/75 max-w-[240px]">
                  Lossless wireless acoustics engineered for mastering &amp; focus.
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-white group-hover:text-sky-300 transition-colors">
                  Shop Audio Gear
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </motion.button>
          </div>
        </div>
      </section>

      {/* CHAPTER 3 — MOST WANTED DROPS (Smooth Horizontal Glide Carousel) */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 pt-14 pb-6">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-600 dark:text-sky-400">
              Trending Now
            </p>
            <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              Most Wanted Drops
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollCarousel('prev')}
              aria-label="Scroll trending products left"
              className="w-10 h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--text-primary)]/45 text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel('next')}
              aria-label="Scroll trending products right"
              className="w-10 h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--text-primary)]/45 text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          ref={carouselRef}
          className="flex gap-5 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0"
        >
          {trendingDrops.map((product, idx) => (
            <div
              key={`drop-${product.id}`}
              className="snap-start shrink-0 w-[280px] sm:w-[304px] lg:w-[316px]"
            >
              <ProductCard product={product} index={Math.min(idx, 5)} />
            </div>
          ))}
        </div>
      </section>

      {/* CHAPTER 4 — DUAL CAMPAIGN SPLIT (Gaming Rigs vs Cinema Optics) */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 pt-12 pb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {gamingRigFlagship && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => setSelectedProductId(gamingRigFlagship.id)}
              className="group relative min-h-[290px] rounded-3xl overflow-hidden border border-[var(--border-subtle)] bg-[#08090F] text-left cursor-pointer"
            >
              <SafeImage
                src={SHOWCASE_MEDIA.gamingRig}
                alt={gamingRigFlagship.name}
                fallbackTitle={gamingRigFlagship.name}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-106"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/10"
              />
              <div className="relative z-10 p-6 sm:p-8 flex flex-col justify-end h-full">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sky-300">
                  Custom Liquid Rig
                </p>
                <h3 className="mt-1.5 font-display text-2xl font-bold text-white">
                  {gamingRigFlagship.name}
                </h3>
                <p className="mt-1.5 text-sm text-white/80 max-w-sm line-clamp-2">
                  {gamingRigFlagship.description}
                </p>
                <div className="mt-4 flex items-center justify-between gap-4">
                  <span className="font-mono-num text-lg font-bold text-white">
                    {formatCurrency(gamingRigFlagship.price, currency)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white group-hover:text-sky-300 transition-colors">
                    Inspect Build
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </div>
            </motion.button>
          )}

          {cameraFlagship && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => setSelectedProductId(cameraFlagship.id)}
              className="group relative min-h-[290px] rounded-3xl overflow-hidden border border-[var(--border-subtle)] bg-[#08090F] text-left cursor-pointer"
            >
              <SafeImage
                src={SHOWCASE_MEDIA.cameraDrone}
                alt={cameraFlagship.name}
                fallbackTitle={cameraFlagship.name}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-106"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/10"
              />
              <div className="relative z-10 p-6 sm:p-8 flex flex-col justify-end h-full">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-300">
                  Cinema Optics
                </p>
                <h3 className="mt-1.5 font-display text-2xl font-bold text-white">
                  {cameraFlagship.name}
                </h3>
                <p className="mt-1.5 text-sm text-white/80 max-w-sm line-clamp-2">
                  {cameraFlagship.description}
                </p>
                <div className="mt-4 flex items-center justify-between gap-4">
                  <span className="font-mono-num text-lg font-bold text-white">
                    {formatCurrency(cameraFlagship.price, currency)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white group-hover:text-sky-300 transition-colors">
                    Inspect Optics
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </div>
            </motion.button>
          )}
        </div>
      </section>

      {/* CHAPTER 5 — SHOP BY CATEGORY (Spacious Icon Grid on Laptop, Snap Rail on Mobile) */}
      <section id="categories" className="scroll-mt-24 mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 pt-14 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-600 dark:text-sky-400">
              Shop by Category
            </p>
            <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              Browse {ALL_CATEGORIES.length} Hardware Collections
            </h2>
          </div>
          {selectedCategory !== 'All' ? (
            <button
              type="button"
              onClick={() => handleCategoryChange('All')}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear category ({CATEGORY_SHORT_LABELS[selectedCategory] ?? selectedCategory})</span>
            </button>
          ) : (
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Tap any collection to jump straight to filtered products
            </p>
          )}
        </div>

        {/* Mobile horizontal snap rail / Laptop 5x3 balanced architectural grid */}
        <div className="flex md:grid md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-3.5 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar pb-2 -mx-4 px-4 md:mx-0 md:px-0">
          {ALL_CATEGORIES.map((cat) => {
            const Icon = CATEGORY_ICON_MAP[cat];
            const count = categoryCounts.get(cat) ?? 0;
            const label = CATEGORY_SHORT_LABELS[cat] ?? cat;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => jumpToCategory(cat)}
                className={`group snap-start shrink-0 min-w-[144px] md:min-w-0 flex items-center gap-3 p-3.5 sm:p-4 rounded-2xl border text-left transition-all duration-200 cursor-pointer ${
                  active
                    ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-canvas)] shadow-md'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:-translate-y-0.5'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    active
                      ? 'bg-[var(--bg-canvas)]/15 text-[var(--bg-canvas)]'
                      : 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] group-hover:bg-[var(--text-primary)] group-hover:text-[var(--bg-canvas)]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className={`text-xs sm:text-[13px] font-semibold truncate ${active ? 'text-[var(--bg-canvas)]' : 'text-[var(--text-primary)]'}`}>
                    {label}
                  </p>
                  <p className={`mt-0.5 text-[11px] font-mono-num ${active ? 'text-[var(--bg-canvas)]/70' : 'text-[var(--text-muted)]'}`}>
                    {count} {count === 1 ? 'item' : 'items'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* CHAPTER 6 — CATALOG & REDESIGNED FILTER SYSTEM */}
      <section id="catalog" className="scroll-mt-24 mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 pt-10 pb-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4 }}
          className="flex flex-col gap-4 pb-5 border-b border-[var(--border-subtle)]"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
                Explore Hardware
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)]">
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">{filteredProducts.length}</span>{' '}
                {filteredProducts.length === 1 ? 'result' : 'results'}
                {selectedCategory !== 'All' && (
                  <>
                    {' '}in <span className="text-[var(--text-primary)] font-semibold">{CATEGORY_SHORT_LABELS[selectedCategory] ?? selectedCategory}</span>
                  </>
                )}
                <span className="mx-1.5 text-[var(--text-muted)]" aria-hidden="true">·</span>
                Showing {visibleProducts.length} of {products.length}
              </p>
            </div>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="self-start sm:self-auto inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear all filters</span>
              </button>
            )}
          </div>

          {/* Unified Top Toolbar: Search + Inline Sort Tabs (No Popup!) + Filters Toggle */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search laptops, phones, GPUs, brands..."
                aria-label="Filter products by name or brand"
                className="h-11 w-full pl-10 pr-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--text-primary)]/60 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar shrink-0">
              {/* Inline Segmented Sort Tabs — zero browser popup */}
              <div
                role="tablist"
                aria-label="Sort products"
                className="inline-flex items-center gap-0.5 p-1 h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shrink-0"
              >
                {SORT_TABS.map((tab) => {
                  const active = sortBy === tab.value;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSortBy(tab.value)}
                      className={`relative h-9 px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'text-[var(--bg-canvas)] font-semibold'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="activeSortTab"
                          transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                          className="absolute inset-0 rounded-lg bg-[var(--text-primary)]"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                aria-expanded={filtersExpanded}
                aria-controls="inline-filter-panel"
                onClick={() => setFiltersExpanded((prev) => !prev)}
                className={`h-11 px-4 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filtersExpanded || activeFilterCount > 0
                    ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--text-primary)]/50'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
              </button>
            </div>
          </div>

          {/* Inline Expanding Dark Filter Panel (Zero Popup, Zero Modal, Zero White Tab) */}
          <AnimatePresence initial={false}>
            {filtersExpanded && (
              <motion.div
                id="inline-filter-panel"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden"
              >
                <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4">
                  {/* Category Selector Buttons */}
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)] mb-2.5">
                      Category
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleCategoryChange('All')}
                        className={`h-8 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          selectedCategory === 'All'
                            ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-canvas)] font-semibold'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        All ({products.length})
                      </button>
                      {ALL_CATEGORIES.map((cat) => {
                        const active = selectedCategory === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => handleCategoryChange(cat)}
                            className={`h-8 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                              active
                                ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-canvas)] font-semibold'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            {CATEGORY_SHORT_LABELS[cat] ?? cat} ({categoryCounts.get(cat) ?? 0})
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Brand, Price Slider & Stock Row */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-3 border-t border-[var(--border-subtle)] items-center">
                    <div className="md:col-span-4 flex items-center gap-2.5">
                      <label htmlFor="brand-filter" className="text-xs font-medium text-[var(--text-secondary)] shrink-0">
                        Brand
                      </label>
                      <select
                        id="brand-filter"
                        value={selectedBrand}
                        onChange={(e) => setSelectedBrand(e.target.value)}
                        className="flex-1 h-10 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--text-primary)]/60 cursor-pointer"
                      >
                        {brands.map((b) => (
                          <option key={b} value={b}>{b === 'All' ? 'All Brands' : b}</option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-5 flex items-center gap-3 text-xs text-[var(--text-secondary)]">
                      <label htmlFor="max-price-slider" className="whitespace-nowrap font-medium">
                        Up to{' '}
                        <span className="font-mono-num font-bold text-[var(--text-primary)]">
                          {formatCurrency(maxPrice, currency)}
                        </span>
                      </label>
                      <input
                        id="max-price-slider"
                        type="range"
                        min={50}
                        max={MAX_PRICE_CEILING}
                        step={50}
                        value={maxPrice}
                        onChange={(e) => setMaxPrice(Number(e.target.value))}
                        className="w-full accent-sky-600 dark:accent-sky-400 cursor-pointer"
                      />
                    </div>

                    <div className="md:col-span-3 flex items-center justify-between md:justify-end gap-3">
                      <label className="inline-flex items-center gap-2 h-10 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-xs font-medium text-[var(--text-primary)] cursor-pointer select-none whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={inStockOnly}
                          onChange={(e) => setInStockOnly(e.target.checked)}
                          className="rounded accent-sky-600 dark:accent-sky-400 w-4 h-4 cursor-pointer"
                        />
                        <span>In stock only</span>
                      </label>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Removable Active Filter Summary Chips */}
          {activeFilterCount > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              {selectedCategory !== 'All' && (
                <button
                  type="button"
                  onClick={() => handleCategoryChange('All')}
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-[var(--text-primary)]/25 bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-medium cursor-pointer"
                >
                  <span>{CATEGORY_SHORT_LABELS[selectedCategory] ?? selectedCategory}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {selectedBrand !== 'All' && (
                <button
                  type="button"
                  onClick={() => setSelectedBrand('All')}
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-medium cursor-pointer"
                >
                  <span>Brand: {selectedBrand}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {maxPrice < MAX_PRICE_CEILING && (
                <button
                  type="button"
                  onClick={() => setMaxPrice(MAX_PRICE_CEILING)}
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-medium font-mono-num cursor-pointer"
                >
                  <span>≤ {formatCurrency(maxPrice, currency)}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {inStockOnly && (
                <button
                  type="button"
                  onClick={() => setInStockOnly(false)}
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 font-medium cursor-pointer"
                >
                  <span>In Stock</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-medium cursor-pointer"
                >
                  <span>&ldquo;{searchQuery.trim()}&rdquo;</span>
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}
        </motion.div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-16 px-6 text-center">
            <p className="text-lg font-semibold text-[var(--text-primary)]">No matching hardware</p>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Try adjusting your price range, brand, or search query.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 px-5 py-2.5 rounded-xl bg-[var(--text-primary)] text-[var(--bg-canvas)] text-sm font-semibold cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <>
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
              {visibleProducts.map((product, idx) => (
                <ProductCard key={product.id} product={product} index={idx % 6} />
              ))}
            </div>

            {/* Smart Pagination Controls */}
            {remainingCount > 0 && (
              <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="h-11 px-6 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--text-primary)]/50 text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Load {Math.min(PAGE_SIZE, remainingCount)} More</span>
                  <span className="font-mono-num text-xs text-[var(--text-muted)]">
                    ({remainingCount} left)
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleCount(filteredProducts.length)}
                  className="h-11 px-5 rounded-xl text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Show All {filteredProducts.length}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* CHAPTER 6 — CLOSING BRAND PROMISE STRIP */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 pt-14 pb-10">
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 px-6 py-8 sm:px-10 sm:py-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            <div className="flex items-start gap-3.5">
              <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">2-Year Hardware Warranty</h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                  Direct manufacturer coverage on every laptop, rig, phone, and lens we dispatch.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <Truck className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">Insured Express Courier</h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                  Live Google Maps drop-pin delivery with DHL, FedEx, TCS, and Leopard tracking.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <RotateCcw className="w-5 h-5 text-[var(--text-secondary)] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">30-Day Returns</h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                  Test hardware in your real workflow with hassle-free prepaid return pickup.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <Headphones className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">24/7 Tech Support</h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                  Real hardware specialists available day and night for build and setup advice.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
