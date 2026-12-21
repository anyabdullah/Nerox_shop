import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BatteryCharging,
  Box,
  Briefcase,
  Camera,
  Cpu,
  Gamepad2,
  GitCompare,
  Headphones,
  Home,
  Keyboard,
  Laptop,
  Lock,
  Monitor,
  PcCase,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Speaker,
  Tablet,
  Watch,
  Zap,
} from 'lucide-react';
import { ALL_CATEGORIES } from '../data/products';
import { useStore } from '../context/StoreContext';
import type { ProductCategory, SortOption } from '../types';
import { filterAndSortProducts, formatCurrency } from '../utils/commerce';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';
import { HeroLaptop3D } from '../components/HeroLaptop3D';

const CATEGORY_ICON_MAP: Record<ProductCategory, React.ComponentType<{ className?: string }>> = {
  Smartphones: Smartphone,
  'Laptops & Ultrabooks': Laptop,
  'Gaming PCs & Rigs': PcCase,
  'Tablets & iPads': Tablet,
  'Smartwatches & Wearables': Watch,
  'Wireless Audio & Earbuds': Speaker,
  'Headphones & Studio Gear': Headphones,
  'Cameras & Drones': Camera,
  'Gaming Consoles & Controllers': Gamepad2,
  'PC Components (GPUs, CPUs, SSDs)': Cpu,
  'Monitors & Displays': Monitor,
  'Keyboards & Mice': Keyboard,
  'Smart Home & IoT': Home,
  'Chargers, Power Banks & Cables': BatteryCharging,
  'Tech Accessories & Bags': Briefcase,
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
  const [maxPrice, setMaxPrice] = useState(3500);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [showAllCategories, setShowAllCategories] = useState(false);

  useEffect(() => {
    if (urlCategory && ALL_CATEGORIES.includes(urlCategory as ProductCategory)) {
      setSelectedCategory(urlCategory as ProductCategory);
    } else if (!urlCategory) {
      setSelectedCategory('All');
    }
  }, [urlCategory]);

  const flagship = useMemo(
    () => products.find((p) => p.id === 'zenith-aero-x16') ?? products[0],
    [products]
  );

  const flashDealProduct = useMemo(
    () =>
      products.find((p) => p.id === 'lumina-view-32-oled') ??
      products.find((p) => p.originalPrice > p.price && p.id !== flagship?.id) ??
      products[1],
    [products, flagship]
  );

  const newReleaseProduct = useMemo(
    () =>
      products.find((p) => p.id === 'acoustik-buds-pro') ??
      products.find((p) => p.isNew && p.id !== flagship?.id) ??
      products[2],
    [products, flagship]
  );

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

  const categoryCounts = useMemo(() => {
    const counts = new Map<ProductCategory, number>();
    for (const p of products) {
      counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    }
    return counts;
  }, [products]);

  const topMarqueeCategories = useMemo(() => ALL_CATEGORIES.slice(0, 8), []);
  const bottomMarqueeCategories = useMemo(() => ALL_CATEGORIES.slice(8), []);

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
    setShowAllCategories(true);
    const el = document.getElementById('catalog');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const resetFilters = () => {
    setSelectedCategory('All');
    setSelectedBrand('All');
    setSearchQuery('');
    setMaxPrice(3500);
    setInStockOnly(false);
    setSortBy('featured');
    setSearchParams({});
  };

  const visibleCategories = showAllCategories ? ALL_CATEGORIES : ALL_CATEGORIES.slice(0, 6);

  return (
    <main>
      {/* HERO SECTION — Studio Left Category Path + Right Interactive 3D Laptop */}
      <section className="relative overflow-hidden hero-ambient pt-6 sm:pt-10 pb-8 lg:pb-0">
        {/* Precision studio grid + drifting aurora halos */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="hero-grid-bg absolute inset-0 opacity-75" />
          <div className="hero-orb-indigo absolute left-[-6%] top-[6%] w-[460px] h-[460px] rounded-full" />
          <div className="hero-orb-violet absolute right-[18%] top-[10%] w-[480px] h-[480px] rounded-full" />
          <div className="hero-orb-cyan absolute right-[-2%] top-[8%] w-[400px] h-[400px] rounded-full" />
          <div className="hero-beam absolute inset-x-0 bottom-0 h-px" />
        </div>

        <div className="relative z-10 mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-4 items-center min-h-[500px] lg:min-h-[560px]">
            {/* Left Copy & Primary Actions */}
            <motion.div
              variants={heroContainerVariants}
              initial="hidden"
              animate="visible"
              className="lg:col-span-6 z-10 py-4 lg:py-8"
            >
              <motion.p
                variants={heroItemVariants}
                className="text-sm font-semibold text-[#00F0FF] tracking-wide"
              >
                {flagship?.brand ?? 'Zenith'} · Flagship Drop 2026
              </motion.p>

              <motion.h1
                variants={heroItemVariants}
                className="mt-4 font-display text-[clamp(2.65rem,5.2vw,4.5rem)] font-extrabold leading-[1.03] tracking-tight text-[var(--text-primary)]"
              >
                {flagship?.name ?? 'Zenith Aero X16 Studio'}
              </motion.h1>

              <motion.p
                variants={heroItemVariants}
                className="mt-5 text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-xl"
              >
                {flagship?.description ??
                  'The ultra-thin workstation engineered for heavy creative computing. Powered by Next-Gen 16-Core Neural Architecture, vapor-chamber cooling, and 16-inch Pro-Motion Liquid Retina OLED display.'}
              </motion.p>

              {/* Spec strip matching crisp reference styling */}
              <motion.div
                variants={heroItemVariants}
                className="mt-6 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]"
              >
                {(flagship?.specs.slice(0, 4) ?? []).map((spec, idx) => (
                  <React.Fragment key={spec.label}>
                    {idx > 0 && (
                      <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
                    )}
                    <span className="whitespace-nowrap px-2.5 py-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/75">
                      {spec.value}
                    </span>
                  </React.Fragment>
                ))}
              </motion.div>

              {/* Action buttons matching reference silhouette */}
              <motion.div
                variants={heroItemVariants}
                className="mt-8 flex flex-wrap items-center gap-3"
              >
                <button
                  type="button"
                  onClick={() => flagship && setSelectedProductId(flagship.id)}
                  className="btn-nerox-gradient cta-shimmer h-12 px-6 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>
                    Shop Now · {formatCurrency(flagship?.price ?? 1599, currency)}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => flagship && setInspect3DProductId(flagship.id)}
                  className="h-12 px-5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[#00F0FF]/60 inline-flex items-center gap-2 text-sm font-medium text-[var(--text-primary)] transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Box className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>Inspect in 3D</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCompareOpen(true)}
                  className="h-12 px-5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[#7000FF]/70 inline-flex items-center gap-2 text-sm font-medium text-[var(--text-primary)] transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <GitCompare className="w-4 h-4 text-[#00F0FF]" />
                  <span>Compare Specs</span>
                </button>
              </motion.div>

              <motion.p
                variants={heroItemVariants}
                className="mt-5 text-xs sm:text-sm text-[var(--text-muted)]"
              >
                Free shipping &amp; 30-day returns. Financing from {formatCurrency(Math.round((flagship?.price ?? 1599) / 24), currency)}/mo.
              </motion.p>

              {/* Animated left-to-right & right-to-left category showcase path */}
              <motion.div
                variants={heroItemVariants}
                className="mt-7 pt-5 border-t border-[var(--border-subtle)]"
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-[11px] font-semibold tracking-wider uppercase text-[var(--text-muted)]">
                    Explore {ALL_CATEGORIES.length} Categories · {products.length} Products
                  </span>
                  <span className="text-[11px] text-[#00F0FF] font-medium whitespace-nowrap">
                    Click to filter
                  </span>
                </div>

                <div className="space-y-2.5">
                  <div className="marquee-viewport">
                    <div className="marquee-track-left gap-2.5 pr-2.5">
                      {[...topMarqueeCategories, ...topMarqueeCategories].map((cat, idx) => {
                        const Icon = CATEGORY_ICON_MAP[cat];
                        const count = categoryCounts.get(cat) ?? 0;
                        const shortLabel = cat.split(' & ')[0].replace(' (GPUs, CPUs, SSDs)', '');
                        return (
                          <button
                            key={`top-${cat}-${idx}`}
                            type="button"
                            onClick={() => jumpToCategory(cat)}
                            className="group/cat inline-flex items-center gap-2 h-9 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 hover:border-[#00F0FF]/55 hover:bg-[#00F0FF]/10 text-xs font-medium text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Icon className="w-3.5 h-3.5 text-[#00F0FF] group-hover/cat:scale-110 transition-transform" />
                            <span>{shortLabel}</span>
                            <span className="font-mono-num text-[10px] text-[var(--text-muted)]">{count}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="marquee-viewport">
                    <div className="marquee-track-right gap-2.5 pr-2.5">
                      {[...bottomMarqueeCategories, ...bottomMarqueeCategories].map((cat, idx) => {
                        const Icon = CATEGORY_ICON_MAP[cat];
                        const count = categoryCounts.get(cat) ?? 0;
                        const shortLabel = cat.split(' & ')[0].replace(' (GPUs, CPUs, SSDs)', '');
                        return (
                          <button
                            key={`bot-${cat}-${idx}`}
                            type="button"
                            onClick={() => jumpToCategory(cat)}
                            className="group/cat inline-flex items-center gap-2 h-9 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 hover:border-[#7000FF]/60 hover:bg-[#7000FF]/12 text-xs font-medium text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Icon className="w-3.5 h-3.5 text-[#A78BFA] group-hover/cat:scale-110 transition-transform" />
                            <span>{shortLabel}</span>
                            <span className="font-mono-num text-[10px] text-[var(--text-muted)]">{count}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>

            {/* Right Interactive Three.js 3D Laptop on Obsidian Pedestal */}
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.72, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 lg:self-end relative flex items-center justify-center -mb-8 lg:mb-0"
            >
              <HeroLaptop3D
                theme={theme}
                onInspect={() => flagship && setInspect3DProductId(flagship.id)}
              />
            </motion.div>
          </div>
        </div>
      </section>

      {/* TRUST BAR — full-width row below hero matching reference chips */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 0.4 }}
        className="border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]/85"
      >
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-center gap-3 sm:gap-5 text-xs font-medium text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 whitespace-nowrap">
            <Lock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            Encrypted Checkout
          </span>
          <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 whitespace-nowrap">
            <Zap className="w-3.5 h-3.5 text-[#00F0FF]" />
            Same-Day Dispatch
          </span>
          <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            2-Year Warranty
          </span>
          <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 whitespace-nowrap">
            <Headphones className="w-3.5 h-3.5 text-[#7000FF]" />
            24/7 Support
          </span>
        </div>
      </motion.div>

      {/* BENTO SPOTLIGHT — 2 Compact Promotional Cards (Flash Deals & New Releases) */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 pt-14 pb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {flashDealProduct && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              whileHover={{ y: -4 }}
              onClick={() => setSelectedProductId(flashDealProduct.id)}
              className="group relative rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col sm:flex-row items-start sm:items-center gap-6 text-left hover:border-[#00F0FF]/45 hover:shadow-[0_20px_48px_-24px_rgba(0,240,255,0.25)] transition-colors cursor-pointer overflow-hidden"
            >
              <div className="flex-1 min-w-0 z-10">
                <p className="text-xs font-semibold text-[#00F0FF]">Flash Deal</p>
                <h2 className="mt-1.5 text-xl font-bold text-[var(--text-primary)] leading-snug">
                  {flashDealProduct.name}
                </h2>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)] line-clamp-2">
                  {flashDealProduct.description}
                </p>
                <div className="mt-4 flex items-baseline gap-2.5">
                  <span className="font-mono-num text-lg font-bold text-[var(--text-primary)]">
                    {formatCurrency(flashDealProduct.price, currency)}
                  </span>
                  <span className="font-mono-num text-xs text-[var(--text-muted)] line-through">
                    {formatCurrency(flashDealProduct.originalPrice, currency)}
                  </span>
                </div>
              </div>
              <div className="w-full sm:w-44 aspect-[4/3] rounded-xl overflow-hidden shrink-0 bg-[var(--bg-surface-elevated)]">
                <SafeImage
                  src={flashDealProduct.image}
                  alt={flashDealProduct.name}
                  fallbackTitle={flashDealProduct.name}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-108"
                />
              </div>
            </motion.button>
          )}

          {newReleaseProduct && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              whileHover={{ y: -4 }}
              onClick={() => setSelectedProductId(newReleaseProduct.id)}
              className="group relative rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col sm:flex-row items-start sm:items-center gap-6 text-left hover:border-[#7000FF]/55 hover:shadow-[0_20px_48px_-24px_rgba(112,0,255,0.28)] transition-colors cursor-pointer overflow-hidden"
            >
              <div className="flex-1 min-w-0 z-10">
                <p className="text-xs font-semibold text-[#7000FF] dark:text-[#A78BFA]">New Release</p>
                <h2 className="mt-1.5 text-xl font-bold text-[var(--text-primary)] leading-snug">
                  {newReleaseProduct.name}
                </h2>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)] line-clamp-2">
                  {newReleaseProduct.description}
                </p>
                <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                  <span className="font-mono-num text-lg font-bold">
                    {formatCurrency(newReleaseProduct.price, currency)}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#00F0FF] transition-transform group-hover:translate-x-1" />
                </div>
              </div>
              <div className="w-full sm:w-44 aspect-[4/3] rounded-xl overflow-hidden shrink-0 bg-[var(--bg-surface-elevated)]">
                <SafeImage
                  src={newReleaseProduct.image}
                  alt={newReleaseProduct.name}
                  fallbackTitle={newReleaseProduct.name}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-108"
                />
              </div>
            </motion.button>
          )}
        </div>
      </section>

      {/* CATALOG & FILTERING */}
      <section id="catalog" className="scroll-mt-24 mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 pt-12 pb-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.4 }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]"
        >
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              Explore Hardware
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {filteredProducts.length} of {products.length} products across {ALL_CATEGORIES.length} categories
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by name or brand..."
                aria-label="Filter products by name or brand"
                className="h-10 w-56 sm:w-64 pl-9 pr-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#00F0FF]"
              />
            </div>

            <label className="sr-only" htmlFor="sort-select">
              Sort products
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-10 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF] cursor-pointer"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Top Rated</option>
              <option value="newest">Newest</option>
            </select>
          </div>
        </motion.div>

        {/* Category Filter Buttons */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCategoryChange('All')}
            className={`h-9 px-3.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === 'All'
                ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[#00F0FF]/40'
            }`}
          >
            All Categories
          </button>
          {visibleCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => handleCategoryChange(cat)}
              className={`h-9 px-3.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#00F0FF] text-[#050508] font-semibold'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[#00F0FF]/40'
              }`}
            >
              {cat.split(' & ')[0]}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowAllCategories((s) => !s)}
            className="h-9 px-3.5 rounded-lg text-xs font-medium text-[#00F0FF] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showAllCategories ? 'Show less' : `+${ALL_CATEGORIES.length - 6} more`}
          </button>
        </div>

        {/* Secondary Filter Strip: Brand, Price Range, In Stock */}
        <div className="mt-4 py-3.5 px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-wrap items-center gap-5 text-xs">
          <div className="flex items-center gap-2 text-[var(--text-secondary)]">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <label htmlFor="brand-filter">Brand:</label>
            <select
              id="brand-filter"
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              className="h-8 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF] cursor-pointer"
            >
              {brands.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2.5 text-[var(--text-secondary)]">
            <label htmlFor="max-price-slider" className="whitespace-nowrap">
              Max Price: <span className="font-mono-num font-semibold text-[var(--text-primary)]">{formatCurrency(maxPrice, currency)}</span>
            </label>
            <input
              id="max-price-slider"
              type="range"
              min={50}
              max={3500}
              step={50}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-32 sm:w-44 accent-[#00F0FF] cursor-pointer"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-[var(--text-secondary)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="rounded border-[var(--border-strong)] accent-[#00F0FF] w-4 h-4 cursor-pointer"
            />
            <span>In stock only</span>
          </label>

          <button
            type="button"
            onClick={resetFilters}
            className="ml-auto inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>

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
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
            {filteredProducts.map((product, idx) => (
              <ProductCard key={product.id} product={product} index={idx} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
