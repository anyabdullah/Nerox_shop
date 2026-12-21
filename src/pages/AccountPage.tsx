import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ExternalLink, Heart, LogOut, MapPin, Package, Settings, ShieldCheck, User } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { OrderStatus } from '../types';
import { formatCurrencyExact } from '../utils/commerce';
import { ProductCard } from '../components/ProductCard';

const STATUS_STYLES: Record<OrderStatus, string> = {
  Pending: 'text-amber-500 border-amber-500/30 bg-amber-500/10',
  Confirmed: 'text-[#00F0FF] border-[#00F0FF]/30 bg-[#00F0FF]/10',
  Shipped: 'text-indigo-400 border-indigo-400/30 bg-indigo-500/10',
  Delivered: 'text-emerald-500 border-emerald-500/30 bg-emerald-500/10',
  Cancelled: 'text-rose-500 border-rose-500/30 bg-rose-500/10',
};

export function AccountPage() {
  const {
    user,
    firebaseUser,
    signInWithGoogle,
    updateUserProfile,
    signOutUser,
    orders,
    wishlist,
    products,
    settings,
    requestOtp,
    pushToast,
    currency,
  } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'wishlist' ? 'wishlist' : searchParams.get('tab') === 'profile' ? 'profile' : 'orders';
  const [activeTab, setActiveTab] = useState<'orders' | 'wishlist' | 'profile'>(initialTab);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authEmail, setAuthEmail] = useState(user.email);
  const [authName, setAuthName] = useState(user.name);
  const [profileDraft, setProfileDraft] = useState({
    name: user.name,
    email: user.email,
    phone: user.phone,
    address: user.address,
    city: user.city,
    postalCode: user.postalCode,
  });

  useEffect(() => {
    const param = searchParams.get('tab');
    if (param === 'wishlist' || param === 'profile' || param === 'orders') {
      setActiveTab(param);
    }
  }, [searchParams]);

  const handleTabChange = (tab: 'orders' | 'wishlist' | 'profile') => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail.includes('@')) {
      pushToast({ title: 'Enter a valid email address', variant: 'warning' });
      return;
    }

    const completeLogin = () => {
      updateUserProfile({
        email: authEmail,
        name: authMode === 'register' ? authName : user.name,
        isAuthenticated: true,
      });
      pushToast({
        title: authMode === 'register' ? 'Account created & verified' : 'Signed in successfully',
        description: `Welcome, ${authMode === 'register' ? authName : user.name}.`,
        variant: 'success',
      });
    };

    if (settings.requireOtpForLogin) {
      requestOtp(authMode === 'register' ? 'Verify New Account' : 'Sign In Verification', authEmail, completeLogin);
    } else {
      completeLogin();
    }
  };

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateUserProfile(profileDraft);
    pushToast({ title: 'Profile updated', variant: 'success' });
  };

  const wishlistProducts = products.filter((p) => wishlist.includes(p.id));

  if (!user.isAuthenticated) {
    return (
      <main className="mx-auto max-w-lg px-4 sm:px-6 py-16">
        <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-7 sm:p-9 shadow-xl">
          <div className="w-11 h-11 rounded-xl bg-[#00F0FF]/10 border border-[#00F0FF]/30 flex items-center justify-center text-[#00F0FF] mb-5">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            {authMode === 'login' ? 'Sign in to Nerox_shop' : 'Create your account'}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Access live order history, saved wishlist, and instant checkout details.
          </p>

          <div className="mt-6 grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-surface-elevated)]">
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                authMode === 'login' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-secondary)]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('register')}
              className={`h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                authMode === 'register' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-secondary)]'
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
            {authMode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
              />
            </div>

            <button
              type="submit"
              className="btn-nerox-gradient w-full h-11 rounded-xl text-sm font-semibold text-white cursor-pointer"
            >
              {settings.requireOtpForLogin ? 'Send 6-Digit Code' : authMode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <div className="my-4 flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
            <span className="flex-1 h-px bg-[var(--border-subtle)]" />
            <span>OR</span>
            <span className="flex-1 h-px bg-[var(--border-subtle)]" />
          </div>

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] hover:border-[#00F0FF]/60 inline-flex items-center justify-center gap-2.5 text-sm font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <p className="mt-5 text-xs text-[var(--text-muted)] text-center">
            Looking for store management?{' '}
            <Link to="/admin" className="text-[#00F0FF] hover:underline">
              Open Admin Console
            </Link>
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#00F0FF]/10 border border-[#00F0FF]/30 flex items-center justify-center text-[#00F0FF]">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">{user.name}</h1>
            <p className="text-sm text-[var(--text-secondary)]">
              {user.email}
              {firebaseUser && (
                <span className="ml-2 text-xs text-[#00F0FF] font-medium">· Cloud Synced</span>
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={signOutUser}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => handleTabChange('orders')}
          className={`inline-flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'orders'
              ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
              : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Package className="w-4 h-4" />
          Orders ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => handleTabChange('wishlist')}
          className={`inline-flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'wishlist'
              ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
              : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Heart className="w-4 h-4" />
          Wishlist ({wishlistProducts.length})
        </button>
        <button
          type="button"
          onClick={() => handleTabChange('profile')}
          className={`inline-flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'profile'
              ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
              : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Settings className="w-4 h-4" />
          Profile Settings
        </button>
      </div>

      {activeTab === 'orders' && (
        <section className="mt-6 space-y-4">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center">
              <p className="text-base font-semibold text-[var(--text-primary)]">No orders yet</p>
              <Link to="/" className="mt-4 inline-flex h-10 items-center px-5 rounded-xl bg-[var(--text-primary)] text-[var(--bg-canvas)] text-xs font-semibold">
                Start Shopping
              </Link>
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
                  <div>
                    <p className="font-mono-num text-sm font-bold text-[var(--text-primary)]">{order.id}</p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {new Date(order.createdAt).toLocaleDateString()} · {order.shippingDetails.city} · {order.shippingDetails.paymentMethod}
                    </p>
                    {typeof order.shippingDetails.deliveryLat === 'number' &&
                      typeof order.shippingDetails.deliveryLng === 'number' && (
                        <a
                          href={`https://www.google.com/maps?q=${order.shippingDetails.deliveryLat},${order.shippingDetails.deliveryLng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#00F0FF] hover:underline"
                        >
                          <MapPin className="w-3 h-3" />
                          <span>View Delivery Pin</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`px-3 py-1 rounded-lg border text-xs font-semibold ${STATUS_STYLES[order.status]}`}>
                      {order.status}
                    </span>
                    <span className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
                      {formatCurrencyExact(order.total, currency)}
                    </span>
                  </div>
                </div>
                <div className="pt-3 space-y-1.5 text-xs text-[var(--text-secondary)]">
                  {order.items.map((item) => (
                    <div key={`${order.id}-${item.productId}`} className="flex justify-between gap-3">
                      <span>{item.quantity} × {item.name}</span>
                      <span className="font-mono-num text-[var(--text-primary)]">
                        {formatCurrencyExact(item.price * item.quantity, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {activeTab === 'wishlist' && (
        <section className="mt-6">
          {wishlistProducts.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center">
              <p className="text-base font-semibold text-[var(--text-primary)]">Your wishlist is empty</p>
              <Link to="/" className="mt-4 inline-flex h-10 items-center px-5 rounded-xl bg-[var(--text-primary)] text-[var(--bg-canvas)] text-xs font-semibold">
                Explore Hardware
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {wishlistProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'profile' && (
        <form onSubmit={handleProfileSave} className="mt-6 max-w-2xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="prof-name" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                value={profileDraft.name}
                onChange={(e) => setProfileDraft((p) => ({ ...p, name: e.target.value }))}
                className="w-full h-10 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
              />
            </div>
            <div>
              <label htmlFor="prof-email" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Email
              </label>
              <input
                id="prof-email"
                type="email"
                value={profileDraft.email}
                onChange={(e) => setProfileDraft((p) => ({ ...p, email: e.target.value }))}
                className="w-full h-10 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
              />
            </div>
            <div>
              <label htmlFor="prof-phone" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Phone
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={profileDraft.phone}
                onChange={(e) => setProfileDraft((p) => ({ ...p, phone: e.target.value }))}
                className="w-full h-10 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="prof-addr" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Default Address
              </label>
              <input
                id="prof-addr"
                type="text"
                value={profileDraft.address}
                onChange={(e) => setProfileDraft((p) => ({ ...p, address: e.target.value }))}
                className="w-full h-10 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
              />
            </div>
            <div>
              <label htmlFor="prof-city" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                City
              </label>
              <input
                id="prof-city"
                type="text"
                value={profileDraft.city}
                onChange={(e) => setProfileDraft((p) => ({ ...p, city: e.target.value }))}
                className="w-full h-10 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
              />
            </div>
            <div>
              <label htmlFor="prof-postal" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Postal Code
              </label>
              <input
                id="prof-postal"
                type="text"
                value={profileDraft.postalCode}
                onChange={(e) => setProfileDraft((p) => ({ ...p, postalCode: e.target.value }))}
                className="w-full h-10 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
              />
            </div>
          </div>
          <button
            type="submit"
            className="btn-nerox-gradient h-10 px-6 rounded-xl text-sm font-semibold text-white cursor-pointer"
          >
            Save Changes
          </button>
        </form>
      )}
    </main>
  );
}
