import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  MapPin,
  Package,
  PackageCheck,
  Search,
  ShieldCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Order, OrderStatus } from '../types';
import { formatCurrencyExact } from '../utils/commerce';
import { SafeImage } from '../components/SafeImage';

const TRACK_STEPS: Array<{
  key: Exclude<OrderStatus, 'Cancelled'>;
  label: string;
  desc: string;
  icon: typeof Clock;
}> = [
  { key: 'Pending', label: 'Order Placed', desc: 'Received & awaiting confirmation', icon: Clock },
  { key: 'Confirmed', label: 'Confirmed', desc: 'Quality check & packing at hub', icon: Package },
  { key: 'Shipped', label: 'Shipped', desc: 'Handed over to courier partner', icon: Truck },
  { key: 'Delivered', label: 'Delivered', desc: 'Signed & completed', icon: PackageCheck },
];

const STATUS_INDEX: Record<OrderStatus, number> = {
  Pending: 0,
  Confirmed: 1,
  Shipped: 2,
  Delivered: 3,
  Cancelled: -1,
};

export function TrackOrderPage() {
  const { orders, user, currency, pushToast } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = (searchParams.get('id') || '').trim().toUpperCase();

  const [queryId, setQueryId] = useState(initialId);
  const [submittedId, setSubmittedId] = useState(initialId);
  const [copiedTracking, setCopiedTracking] = useState(false);

  useEffect(() => {
    const paramId = (searchParams.get('id') || '').trim().toUpperCase();
    if (paramId && paramId !== submittedId) {
      setQueryId(paramId);
      setSubmittedId(paramId);
    }
  }, [searchParams, submittedId]);

  const userOrders = useMemo(() => {
    if (!user.isAuthenticated || !user.email.trim()) return [];
    const targetEmail = user.email.trim().toLowerCase();
    return orders.filter((o) => o.userEmail.trim().toLowerCase() === targetEmail);
  }, [orders, user.email, user.isAuthenticated]);

  const activeOrder: Order | null = useMemo(() => {
    if (!submittedId) {
      return userOrders[0] || null;
    }
    return orders.find((o) => o.id.toUpperCase() === submittedId.toUpperCase()) || null;
  }, [orders, submittedId, userOrders]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = queryId.trim().toUpperCase();
    if (!clean) {
      pushToast({ title: 'Enter an Order ID', description: 'Example: NRX-12345', variant: 'warning' });
      return;
    }
    setSubmittedId(clean);
    setSearchParams({ id: clean });
  };

  const handleCopyTracking = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTracking(true);
      pushToast({ title: 'Tracking number copied', variant: 'success' });
      window.setTimeout(() => setCopiedTracking(false), 1800);
    } catch {
      pushToast({ title: 'Copy failed', variant: 'warning' });
    }
  };

  const currentStep = activeOrder ? STATUS_INDEX[activeOrder.status] : -1;

  return (
    <main className="mx-auto max-w-[1040px] px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#00F0FF] mb-3">
          <Truck className="w-3.5 h-3.5" />
          Live Order Tracker
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--text-primary)]">
          Track Your Order
        </h1>
        <p className="mt-2.5 text-sm text-[var(--text-secondary)]">
          Enter your Nerox_shop Order ID to view real-time fulfillment status, courier details, and your delivery map pin.
        </p>

        {/* Search Form */}
        <form onSubmit={handleSearch} className="mt-7 flex flex-col sm:flex-row gap-2.5 max-w-xl mx-auto">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryId}
              onChange={(e) => setQueryId(e.target.value)}
              placeholder="Enter Order ID (e.g. NRX-12345)"
              aria-label="Order ID to track"
              className="w-full h-12 pl-10 pr-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-mono-num uppercase text-[var(--text-primary)] placeholder:normal-case placeholder:font-sans placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#00F0FF]"
            />
          </div>
          <button
            type="submit"
            className="btn-nerox-gradient h-12 px-6 rounded-xl text-sm font-semibold text-white cursor-pointer shrink-0"
          >
            Track Order
          </button>
        </form>
      </div>

      {/* Quick-pick user's orders when signed in */}
      {userOrders.length > 0 && (
        <div className="mt-8">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2.5 text-center">
            Your Recent Orders
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {userOrders.slice(0, 6).map((o) => {
              const isSelected = activeOrder?.id === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    setQueryId(o.id);
                    setSubmittedId(o.id);
                    setSearchParams({ id: o.id });
                  }}
                  className={`h-9 px-3.5 rounded-xl border text-xs font-mono-num font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#00F0FF] bg-[#00F0FF]/12 text-[#00F0FF]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {o.id} · {o.status}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Order View */}
      {activeOrder ? (
        <motion.section
          key={activeOrder.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          className="mt-10 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-xl space-y-8"
        >
          {/* Top summary bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">Order Reference</p>
              <div className="flex flex-wrap items-center gap-3 mt-1">
                <h2 className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">{activeOrder.id}</h2>
                <span
                  className={`px-3 py-1 rounded-lg border text-xs font-semibold ${
                    activeOrder.status === 'Delivered'
                      ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-400'
                      : activeOrder.status === 'Cancelled'
                      ? 'border-rose-500/35 bg-rose-500/12 text-rose-400'
                      : activeOrder.status === 'Shipped'
                      ? 'border-indigo-500/35 bg-indigo-500/12 text-indigo-300'
                      : activeOrder.status === 'Confirmed'
                      ? 'border-[#00F0FF]/35 bg-[#00F0FF]/12 text-[#00F0FF]'
                      : 'border-amber-500/35 bg-amber-500/12 text-amber-400'
                  }`}
                >
                  {activeOrder.status}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                Placed on {new Date(activeOrder.createdAt).toLocaleString()} · {activeOrder.shippingDetails.paymentMethod}
              </p>
            </div>

            <div className="sm:text-right">
              <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">Total Paid</p>
              <p className="font-mono-num text-2xl font-bold text-[#00F0FF] mt-1">
                {formatCurrencyExact(activeOrder.total, currency)}
              </p>
            </div>
          </div>

          {/* 4-Step Live Progress Timeline OR Cancelled Notice */}
          {activeOrder.status === 'Cancelled' ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 flex items-start gap-3">
              <XCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-rose-300">Order Cancelled</p>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  This order has been cancelled. If you believe this is a mistake, reach out via the live Support chat in the bottom corner.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 relative">
              {TRACK_STEPS.map((step, idx) => {
                const Icon = step.icon;
                const done = idx <= currentStep;
                const isCurrent = idx === currentStep;
                return (
                  <div
                    key={step.key}
                    className={`rounded-xl border p-4 transition-colors ${
                      isCurrent
                        ? 'border-[#00F0FF]/60 bg-[#00F0FF]/8'
                        : done
                        ? 'border-emerald-500/35 bg-emerald-500/6'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2.5">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                          isCurrent
                            ? 'bg-[#00F0FF] text-[#050508]'
                            : done
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-white/5 text-[var(--text-muted)]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      {done && <CheckCircle2 className={`w-4 h-4 ${isCurrent ? 'text-[#00F0FF]' : 'text-emerald-400'}`} />}
                    </div>
                    <p className="text-xs font-bold text-[var(--text-primary)]">{step.label}</p>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">{step.desc}</p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Courier & Tracking Number Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-4 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Courier &amp; Tracking
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-[var(--text-primary)]">
                  {activeOrder.courier || 'Nerox Express Dispatch (assigning courier)'}
                </span>
                {activeOrder.trackingNumber ? (
                  <button
                    type="button"
                    onClick={() => void handleCopyTracking(activeOrder.trackingNumber!)}
                    className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[#00F0FF]/35 bg-[#00F0FF]/10 text-[11px] font-mono-num font-semibold text-[#00F0FF] cursor-pointer"
                  >
                    {copiedTracking ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {activeOrder.trackingNumber}
                  </button>
                ) : (
                  <span className="text-[11px] text-[var(--text-muted)]">Tracking # pending pickup</span>
                )}
              </div>
              {activeOrder.trackingNote && (
                <p className="text-xs text-[var(--text-secondary)] pt-1 border-t border-[var(--border-subtle)]">
                  Update: {activeOrder.trackingNote}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-4 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Delivery Address
              </p>
              <p className="text-sm font-semibold text-[var(--text-primary)]">{activeOrder.shippingDetails.fullName}</p>
              <p className="text-xs text-[var(--text-secondary)]">
                {activeOrder.shippingDetails.address}, {activeOrder.shippingDetails.city} {activeOrder.shippingDetails.postalCode}
              </p>
              {typeof activeOrder.shippingDetails.deliveryLat === 'number' &&
                typeof activeOrder.shippingDetails.deliveryLng === 'number' && (
                  <a
                    href={`https://www.google.com/maps?q=${activeOrder.shippingDetails.deliveryLat},${activeOrder.shippingDetails.deliveryLng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#00F0FF] hover:underline"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Open Delivery Pin on Google Maps
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
            </div>
          </div>

          {/* Items Ordered */}
          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <p className="text-xs font-semibold text-[var(--text-primary)] mb-3">Items in Shipment</p>
            <div className="divide-y divide-[var(--border-subtle)]">
              {activeOrder.items.map((item) => (
                <div key={`${activeOrder.id}-${item.productId}`} className="py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <SafeImage
                      src={item.image}
                      alt={item.name}
                      fallbackTitle={item.name}
                      className="w-12 h-10 rounded-lg object-cover shrink-0 border border-[var(--border-subtle)]"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-primary)] truncate">{item.name}</p>
                      <p className="text-xs text-[var(--text-muted)]">Qty: {item.quantity}</p>
                    </div>
                  </div>
                  <span className="font-mono-num text-sm font-semibold text-[var(--text-primary)] shrink-0">
                    {formatCurrencyExact(item.price * item.quantity, currency)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </motion.section>
      ) : (
        <section className="mt-10 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#00F0FF]/10 border border-[#00F0FF]/25 flex items-center justify-center text-[#00F0FF] mx-auto mb-4">
            {submittedId ? <AlertCircle className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
          </div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            {submittedId ? `No order found for "${submittedId}"` : 'Sign in to view your live orders'}
          </h2>
          <p className="mt-2 text-xs text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
            {submittedId
              ? 'For customer privacy, order tracking only loads orders belonging to your signed-in account. Make sure you are signed in with the email used at checkout.'
              : 'Sign in to inspect real-time courier status, tracking numbers, and your delivery map pin.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {!user.isAuthenticated && (
              <Link
                to="/account"
                className="btn-nerox-gradient h-10 px-5 rounded-xl text-xs font-semibold text-white inline-flex items-center"
              >
                Sign In to Account
              </Link>
            )}
            <Link
              to="/"
              className="h-10 px-5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center"
            >
              Browse Store
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
