import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Cloud, CreditCard, ExternalLink, Lock, Mail, MapPin, ShieldCheck, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Order, ShippingDetails } from '../types';
import { calculateCartTotals, formatCurrencyExact } from '../utils/commerce';
import { SafeImage } from '../components/SafeImage';
import { DeliveryLocationPicker, type SelectedDeliveryLocation } from '../components/DeliveryLocationPicker';

export function CheckoutPage() {
  const {
    cart,
    products,
    promoCodes,
    promoInput,
    setPromoInput,
    settings,
    user,
    firebaseUser,
    signInWithGoogle,
    currency,
    placeOrder,
    requestOtp,
    pushToast,
  } = useStore();
  const navigate = useNavigate();

  const [form, setForm] = useState<ShippingDetails>({
    fullName: user.name,
    email: user.email,
    phone: user.phone,
    address: user.address,
    city: user.city,
    postalCode: user.postalCode,
    paymentMethod: 'Card',
  });
  const [formError, setFormError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const handleLocationChange = (loc: SelectedDeliveryLocation) => {
    setForm((prev) => ({
      ...prev,
      deliveryLat: loc.lat,
      deliveryLng: loc.lng,
      deliveryLocationLabel: loc.label,
      address: loc.address ? loc.address : prev.address,
      city: loc.city ? loc.city : prev.city,
      postalCode: loc.postalCode ? loc.postalCode : prev.postalCode,
    }));
  };

  const totals = useMemo(
    () =>
      calculateCartTotals(
        cart,
        products,
        promoInput,
        promoCodes,
        settings.taxRate,
        settings.freeShippingThreshold,
        settings.shippingFlatRate
      ),
    [cart, products, promoInput, promoCodes, settings]
  );

  const lineItems = useMemo(
    () =>
      cart
        .map((c) => {
          const p = products.find((item) => item.id === c.productId);
          return p ? { product: p, quantity: c.quantity } : null;
        })
        .filter((i): i is NonNullable<typeof i> => i !== null),
    [cart, products]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !form.fullName.trim() ||
      !form.email.includes('@') ||
      !form.phone.trim() ||
      !form.address.trim() ||
      !form.city.trim() ||
      !form.postalCode.trim()
    ) {
      setFormError('Please complete all required shipping fields with a valid email.');
      return;
    }
    setFormError('');

    const finalize = () => {
      const order = placeOrder(form, promoInput);
      setConfirmedOrder(order);
    };

    if (settings.requireOtpForCheckout) {
      requestOtp('Verify Checkout Order', form.email, finalize);
    } else {
      finalize();
    }
  };

  if (confirmedOrder) {
    return (
      <main className="mx-auto max-w-2xl px-4 sm:px-6 py-14">
        <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500 mb-5">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <p className="text-xs font-semibold text-emerald-500">Order Confirmed</p>
          <h1 className="mt-2 font-display text-3xl font-bold text-[var(--text-primary)]">
            Thank you, {confirmedOrder.shippingDetails.fullName.split(' ')[0]}
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Order ID:{' '}
            <span className="font-mono-num font-bold text-[#00F0FF]">{confirmedOrder.id}</span>
            {' '}· Preparing shipment to {confirmedOrder.shippingDetails.city}
          </p>
          <p className="mt-3 inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3.5 py-2">
            <Mail className="w-3.5 h-3.5 text-[#00F0FF] shrink-0" />
            <span>
              Your order summary and tracking ID are saved for{' '}
              <span className="font-semibold text-[var(--text-primary)]">
                {confirmedOrder.shippingDetails.email}
              </span>
            </span>
          </p>
          {typeof confirmedOrder.shippingDetails.deliveryLat === 'number' &&
            typeof confirmedOrder.shippingDetails.deliveryLng === 'number' && (
              <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-400">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>Pinned delivery location attached</span>
                <a
                  href={`https://www.google.com/maps?q=${confirmedOrder.shippingDetails.deliveryLat},${confirmedOrder.shippingDetails.deliveryLng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#00F0FF] hover:underline"
                >
                  View Map
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}

          <div className="mt-7 pt-6 border-t border-[var(--border-subtle)] text-left divide-y divide-[var(--border-subtle)]">
            {confirmedOrder.items.map((item) => (
              <div key={item.productId} className="py-3 flex items-center justify-between gap-4 text-sm">
                <span className="text-[var(--text-primary)]">
                  {item.quantity} × {item.name}
                </span>
                <span className="font-mono-num text-[var(--text-primary)] font-medium">
                  {formatCurrencyExact(item.price * item.quantity, currency)}
                </span>
              </div>
            ))}
            <div className="pt-4 flex items-center justify-between text-base font-bold text-[var(--text-primary)]">
              <span>Total Paid ({confirmedOrder.shippingDetails.paymentMethod})</span>
              <span className="font-mono-num">{formatCurrencyExact(confirmedOrder.total, currency)}</span>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate(`/track?id=${encodeURIComponent(confirmedOrder.id)}`)}
              className="btn-nerox-gradient h-11 px-6 rounded-xl text-sm font-semibold text-white cursor-pointer"
            >
              Track Order Live
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="h-11 px-6 rounded-xl border border-[var(--border-strong)] text-sm font-semibold text-[var(--text-primary)] hover:border-[#00F0FF] cursor-pointer"
            >
              Back to Store
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (lineItems.length === 0) {
    return (
      <main className="mx-auto max-w-2xl px-4 sm:px-6 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">Your cart is empty</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">Add hardware to your cart before checking out.</p>
        <Link
          to="/"
          className="mt-6 inline-flex h-11 items-center px-6 rounded-xl btn-nerox-gradient text-sm font-semibold text-white"
        >
          Browse Catalog
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-10">
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Storefront
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-7 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">Checkout</h1>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {settings.requireOtpForCheckout
                  ? 'A 6-digit verification code will be sent before finalizing your order.'
                  : 'Complete your shipping details and pin your delivery location below.'}
              </p>
            </div>
            {!firebaseUser && (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#00F0FF]/35 bg-[#00F0FF]/10 hover:bg-[#00F0FF]/20 text-[11px] font-semibold text-[#00F0FF] transition-colors cursor-pointer shrink-0"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>Sync with Google</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="chk-name" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Full Name *
              </label>
              <input
                id="chk-name"
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
              />
            </div>

            <div>
              <label htmlFor="chk-email" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Email Address *
              </label>
              <input
                id="chk-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
              />
            </div>

            <div>
              <label htmlFor="chk-phone" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Phone Number *
              </label>
              <input
                id="chk-phone"
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="chk-address" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Street Address *
              </label>
              <input
                id="chk-address"
                type="text"
                required
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
              />
            </div>

            <div>
              <label htmlFor="chk-city" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                City *
              </label>
              <input
                id="chk-city"
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
              />
            </div>

            <div>
              <label htmlFor="chk-postal" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Postal Code *
              </label>
              <input
                id="chk-postal"
                type="text"
                required
                value={form.postalCode}
                onChange={(e) => setForm((f) => ({ ...f, postalCode: e.target.value }))}
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
              />
            </div>
          </div>

          <DeliveryLocationPicker
            value={{
              lat: form.deliveryLat,
              lng: form.deliveryLng,
              label: form.deliveryLocationLabel,
            }}
            onChange={handleLocationChange}
          />

          <div className="pt-4 border-t border-[var(--border-subtle)]">
            <p className="text-xs font-semibold text-[var(--text-primary)] mb-3">Payment Method</p>
            <div className="grid grid-cols-2 gap-3">
              {(['Card', 'COD'] as const).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, paymentMethod: method }))}
                  className={`flex items-center gap-2.5 px-4 py-3.5 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                    form.paymentMethod === method
                      ? 'border-[#00F0FF] bg-[#00F0FF]/10 text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {method === 'Card' ? <CreditCard className="w-4 h-4 text-[#00F0FF]" /> : <Truck className="w-4 h-4 text-emerald-500" />}
                  <span>{method === 'Card' ? 'Credit / Debit Card' : 'Cash on Delivery'}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
            <span className="font-medium text-[var(--text-primary)]">Express Courier Dispatch</span>
            <span className="font-mono-num tracking-wide text-[var(--text-muted)]">DHL · FedEx · UPS · TCS · Leopards</span>
          </div>

          {formError && (
            <p className="text-xs text-rose-500 font-medium" role="alert">
              {formError}
            </p>
          )}

          <button
            type="submit"
            className="btn-nerox-gradient w-full h-12 rounded-xl inline-flex items-center justify-center gap-2 text-sm font-semibold text-white cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            {settings.requireOtpForCheckout
              ? `Verify & Place Order · ${formatCurrencyExact(totals.total, currency)}`
              : `Place Order · ${formatCurrencyExact(totals.total, currency)}`}
          </button>

          <p className="flex items-center justify-center gap-1.5 text-xs text-[var(--text-muted)]">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            Encrypted checkout with live cross-device order tracking.
          </p>
        </form>

        {/* Order Summary */}
        <aside className="lg:col-span-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-7">
          <h2 className="text-base font-bold text-[var(--text-primary)]">Order Summary</h2>
          <div className="mt-4 divide-y divide-[var(--border-subtle)]">
            {lineItems.map(({ product, quantity }) => (
              <div key={product.id} className="py-3.5 flex items-center gap-3">
                <SafeImage
                  src={product.image}
                  alt={product.name}
                  fallbackTitle={product.name}
                  className="w-16 h-12 rounded-lg object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[var(--text-primary)] truncate">{product.name}</p>
                  <p className="text-xs text-[var(--text-muted)]">Qty {quantity}</p>
                </div>
                <span className="font-mono-num text-sm font-semibold text-[var(--text-primary)]">
                  {formatCurrencyExact(product.price * quantity, currency)}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 flex gap-2">
            <input
              type="text"
              value={promoInput}
              onChange={(e) => setPromoInput(e.target.value)}
              placeholder="Promo code (NEROX10)"
              className="flex-1 h-10 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
            />
            <button
              type="button"
              onClick={() =>
                pushToast({
                  title: totals.appliedPromo ? `${totals.appliedPromo.code} active` : 'Promo not found',
                  variant: totals.appliedPromo ? 'success' : 'warning',
                })
              }
              className="px-4 h-10 rounded-xl border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              Check
            </button>
          </div>

          <dl className="mt-5 pt-4 border-t border-[var(--border-subtle)] space-y-2 text-sm">
            <div className="flex justify-between text-[var(--text-secondary)]">
              <dt>Subtotal</dt>
              <dd className="font-mono-num text-[var(--text-primary)]">{formatCurrencyExact(totals.subtotal, currency)}</dd>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between text-emerald-500">
                <dt>Discount ({totals.appliedPromo?.code})</dt>
                <dd className="font-mono-num">−{formatCurrencyExact(totals.discount, currency)}</dd>
              </div>
            )}
            <div className="flex justify-between text-[var(--text-secondary)]">
              <dt>Tax</dt>
              <dd className="font-mono-num text-[var(--text-primary)]">{formatCurrencyExact(totals.tax, currency)}</dd>
            </div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <dt>Shipping</dt>
              <dd className="font-mono-num text-[var(--text-primary)]">
                {totals.shipping === 0 ? 'Free' : formatCurrencyExact(totals.shipping, currency)}
              </dd>
            </div>
            <div className="pt-3 border-t border-[var(--border-subtle)] flex justify-between text-base font-bold text-[var(--text-primary)]">
              <dt>Total</dt>
              <dd className="font-mono-num">{formatCurrencyExact(totals.total, currency)}</dd>
            </div>
          </dl>
        </aside>
      </div>
    </main>
  );
}
