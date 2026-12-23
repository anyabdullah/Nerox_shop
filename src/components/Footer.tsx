import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Mail, ShieldCheck, Truck, Zap } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { sanitizeText } from '../utils/commerce';

export function Footer() {
  const { pushToast } = useStore();
  const [email, setEmail] = useState('');
  const navigate = useNavigate();

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeText(email, 120);
    if (!cleaned || !cleaned.includes('@')) {
      pushToast({ title: 'Enter a valid email address', variant: 'warning' });
      return;
    }
    setEmail('');
    pushToast({
      title: 'Subscribed to Nerox_shop updates',
      description: `Release alerts will be sent to ${cleaned}.`,
      variant: 'success',
    });
  };

  const quickCategories = [
    { label: 'Smartphones', value: 'Smartphones & Foldables' },
    { label: 'Laptops', value: 'Laptops & Ultrabooks' },
    { label: 'Gaming PCs', value: 'Gaming PCs & Workstations' },
    { label: 'Monitors & Keyboards', value: 'Keyboards, Mice & Monitors' },
    { label: 'Audio', value: 'Audio & Headphones' },
  ];

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] mt-16">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4">
            <Link to="/" className="inline-flex items-center gap-2">
              <Zap className="w-5 h-5 text-[#7000FF] fill-[#7000FF]/20" />
              <span className="font-display text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                NEROX<span className="text-[#00F0FF]">_shop</span>
              </span>
            </Link>
            <p className="mt-3 text-sm text-[var(--text-secondary)] max-w-xs leading-relaxed">
              Next-Gen Tech. Delivered. Curated workstations, displays, audio hardware, and flagship devices backed by a 2-year warranty.
            </p>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-semibold text-[var(--text-primary)] mb-3.5">Categories</h3>
            <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
              {quickCategories.map((cat) => (
                <li key={cat.value}>
                  <button
                    type="button"
                    onClick={() => {
                      navigate(`/?category=${encodeURIComponent(cat.value)}`);
                      window.setTimeout(() => {
                        document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                      }, 80);
                    }}
                    className="hover:text-[var(--text-primary)] transition-colors text-left cursor-pointer"
                  >
                    {cat.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-semibold text-[var(--text-primary)] mb-3.5">Account & Store</h3>
            <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
              <li>
                <Link to="/track" className="hover:text-[#00F0FF] transition-colors">
                  Track Order
                </Link>
              </li>
              <li>
                <Link to="/account" className="hover:text-[var(--text-primary)] transition-colors">
                  Order History
                </Link>
              </li>
              <li>
                <Link to="/account?tab=wishlist" className="hover:text-[var(--text-primary)] transition-colors">
                  Saved Wishlist
                </Link>
              </li>
              <li>
                <Link to="/checkout" className="hover:text-[var(--text-primary)] transition-colors">
                  Checkout
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-[var(--text-primary)] transition-colors">
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-xs font-semibold text-[var(--text-primary)] mb-3.5">Release Alerts</h3>
            <p className="text-sm text-[var(--text-secondary)] mb-3">
              Receive notifications when flagship drops and restocks arrive.
            </p>
            <form onSubmit={handleSubscribe} className="flex gap-2">
              <div className="relative flex-1">
                <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  aria-label="Email address for newsletter"
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#00F0FF]"
                />
              </div>
              <button
                type="submit"
                aria-label="Subscribe to release alerts"
                className="h-10 px-4 rounded-xl bg-[var(--text-primary)] text-[var(--bg-canvas)] text-xs font-semibold hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                Join
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
            <p className="mt-4 text-xs text-[var(--text-muted)]">
              Support: support@neroxshop.com · Mon–Sun, 24/7 Dispatch Desk
            </p>
          </div>
        </div>

        {/* Shopify-style Payment & Courier Trust Badges */}
        <div className="mt-10 pt-8 border-t border-[var(--border-subtle)] grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-3">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              Accepted Payments
            </p>
            <div className="flex flex-wrap items-center gap-2" aria-label="Accepted payment methods">
              {/* Visa */}
              <span className="h-8 px-3 rounded-md bg-white border border-slate-200 inline-flex items-center justify-center shadow-xs">
                <span className="font-display font-black italic text-[13px] tracking-tight text-[#1434CB]">VISA</span>
              </span>
              {/* Mastercard */}
              <span className="h-8 px-2.5 rounded-md bg-white border border-slate-200 inline-flex items-center gap-1.5 shadow-xs">
                <svg className="w-6 h-4" viewBox="0 0 36 22" aria-hidden="true">
                  <circle cx="13" cy="11" r="9" fill="#EB001B" />
                  <circle cx="23" cy="11" r="9" fill="#F79E1B" fillOpacity="0.92" />
                </svg>
                <span className="text-[10px] font-bold text-slate-900">mastercard</span>
              </span>
              {/* Amex */}
              <span className="h-8 px-2.5 rounded-md bg-[#016FD0] border border-[#016FD0] inline-flex items-center justify-center shadow-xs">
                <span className="text-[10px] font-black tracking-wider text-white">AMEX</span>
              </span>
              {/* Apple Pay */}
              <span className="h-8 px-3 rounded-md bg-white border border-slate-200 inline-flex items-center justify-center shadow-xs">
                <span className="text-[11px] font-bold tracking-tight text-slate-950">Apple Pay</span>
              </span>
              {/* Google Pay */}
              <span className="h-8 px-3 rounded-md bg-white border border-slate-200 inline-flex items-center justify-center shadow-xs">
                <span className="text-[11px] font-semibold tracking-tight text-slate-700">
                  <span className="text-[#4285F4] font-bold">G</span> Pay
                </span>
              </span>
              {/* PayPal */}
              <span className="h-8 px-3 rounded-md bg-white border border-slate-200 inline-flex items-center justify-center shadow-xs">
                <span className="text-[11px] font-extrabold italic tracking-tight">
                  <span className="text-[#003087]">Pay</span>
                  <span className="text-[#0079C1]">Pal</span>
                </span>
              </span>
              {/* Cash on Delivery */}
              <span className="h-8 px-3 rounded-md bg-emerald-600/15 border border-emerald-500/35 inline-flex items-center justify-center">
                <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-500">COD</span>
              </span>
            </div>
          </div>

          <div className="lg:text-right">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-3">
              <Truck className="w-3.5 h-3.5 text-[#00F0FF]" />
              Trusted Courier Partners
            </p>
            <div className="flex flex-wrap items-center gap-2 lg:justify-end" aria-label="Shipping and courier partners">
              {/* DHL */}
              <span className="h-8 px-3 rounded-md bg-[#FFCC00] border border-[#E6B800] inline-flex items-center justify-center shadow-xs">
                <span className="font-display font-black italic text-[13px] tracking-tighter text-[#D40511]">DHL</span>
              </span>
              {/* FedEx */}
              <span className="h-8 px-3 rounded-md bg-white border border-slate-200 inline-flex items-center justify-center shadow-xs">
                <span className="font-display font-black text-[13px] tracking-tight">
                  <span className="text-[#4D148C]">Fed</span>
                  <span className="text-[#FF6200]">Ex</span>
                </span>
              </span>
              {/* UPS */}
              <span className="h-8 px-3 rounded-md bg-[#351C15] border border-[#FFB500]/40 inline-flex items-center justify-center shadow-xs">
                <span className="font-display font-black text-[12px] tracking-wide text-[#FFB500]">UPS</span>
              </span>
              {/* TCS */}
              <span className="h-8 px-3 rounded-md bg-[#E11D48] border border-[#BE123C] inline-flex items-center justify-center shadow-xs">
                <span className="font-display font-black italic text-[12px] tracking-wide text-white">TCS</span>
              </span>
              {/* Leopards */}
              <span className="h-8 px-3 rounded-md bg-[#F59E0B] border border-[#D97706] inline-flex items-center justify-center shadow-xs">
                <span className="text-[10px] font-black uppercase tracking-tight text-slate-950">Leopards</span>
              </span>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
          <p>© 2026 Nerox_shop. All rights reserved.</p>
          <p>SSL Encrypted Checkout · Insured Express Delivery Worldwide</p>
        </div>
      </div>
    </footer>
  );
}
