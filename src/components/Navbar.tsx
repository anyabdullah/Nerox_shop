import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Heart,
  Menu,
  Moon,
  Search,
  Shield,
  ShoppingCart,
  Sun,
  User,
  X,
  Zap,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { CurrencyCode } from '../types';

export function Navbar() {
  const {
    cartCount,
    wishlist,
    currency,
    setCurrency,
    theme,
    toggleTheme,
    setCartOpen,
    setSearchOpen,
    user,
  } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const navLinks = [
    { label: 'Store', to: '/' },
    { label: 'Laptops', to: '/?category=Laptops%20%26%20Ultrabooks#catalog' },
    { label: 'Audio', to: '/?category=Headphones%20%26%20Studio%20Gear#catalog' },
    { label: 'Studio', to: '/?category=Monitors%20%26%20Displays#catalog' },
    { label: 'Admin', to: '/admin' },
  ];

  const handleNavClick = (to: string) => {
    setMobileOpen(false);
    if (to.includes('#catalog')) {
      const [pathWithQuery] = to.split('#');
      navigate(pathWithQuery);
      window.setTimeout(() => {
        document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      navigate(to);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const isAdmin = location.pathname.startsWith('/admin');

  return (
    <header className="sticky top-0 z-50 px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 pointer-events-none">
      <div className="mx-auto max-w-[1320px] pointer-events-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] backdrop-blur-xl shadow-[0_12px_40px_-20px_rgba(0,0,0,0.65)] px-4 sm:px-6 h-15 flex items-center justify-between gap-4">
        {/* Left: Brand + Nav Links */}
        <div className="flex items-center gap-7 lg:gap-9 min-w-0">
          <Link
            to="/"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2 shrink-0 whitespace-nowrap focus:outline-none"
          >
            <Zap className="w-5 h-5 text-[#7000FF] fill-[#7000FF]/20 shrink-0" />
            <span className="font-display text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
              NEROX<span className="text-[#00F0FF]">_shop</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
            {navLinks.map((item) => {
              const active =
                (item.to === '/admin' && isAdmin) ||
                (item.to === '/' && location.pathname === '/' && !location.search);
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleNavClick(item.to)}
                  className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right: Utilities & Sign In */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <label className="sr-only" htmlFor="currency-select">
            Select currency
          </label>
          <select
            id="currency-select"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="hidden sm:block h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/70 px-2.5 text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF] cursor-pointer"
          >
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
            <option value="PKR">PKR</option>
          </select>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => navigate('/account?tab=wishlist')}
            aria-label={`Wishlist (${wishlist.length} items)`}
            className="hidden sm:inline-flex relative h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <Heart className="w-4 h-4" />
            {wishlist.length > 0 && (
              <span className="absolute top-1 right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#7000FF] px-1 text-[9px] font-bold text-white tabular-nums">
                {wishlist.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={`Open shopping cart (${cartCount} items)`}
            className="relative h-9 w-9 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <ShoppingCart className="w-4 h-4" />
            {cartCount > 0 && (
              <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#00F0FF] px-1 text-[10px] font-bold text-[#050508] tabular-nums">
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search products"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/account')}
            className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]/70 hover:border-[#00F0FF]/60 text-xs font-semibold text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {user.isAuthenticated ? (
              <>
                <User className="w-3.5 h-3.5 text-[#00F0FF]" />
                <span>{user.name.split(' ')[0]}</span>
              </>
            ) : (
              <span>Sign In</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden h-9 w-9 inline-flex items-center justify-center rounded-lg text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="md:hidden pointer-events-auto mx-auto max-w-[1320px] mt-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 backdrop-blur-xl p-4 shadow-2xl"
          >
            <div className="flex flex-col gap-1">
              {navLinks.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleNavClick(item.to)}
                  className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  navigate('/account?tab=wishlist');
                }}
                className="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
              >
                <span>Wishlist</span>
                <span className="font-mono-num text-xs text-[var(--text-secondary)]">{wishlist.length}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  navigate('/account');
                }}
                className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-[#00F0FF] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
              >
                <User className="w-4 h-4" />
                {user.isAuthenticated ? `Account (${user.name})` : 'Sign In / Orders'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  navigate('/admin');
                }}
                className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
              >
                <Shield className="w-4 h-4" />
                Admin Console
              </button>
            </div>
            <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between px-3">
              <span className="text-xs text-[var(--text-secondary)]">Currency</span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2 text-xs font-medium text-[var(--text-primary)]"
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="PKR">PKR</option>
              </select>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
