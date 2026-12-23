import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Heart,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Package,
  Settings,
  ShieldCheck,
  Truck,
  User,
} from 'lucide-react';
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
    signInWithGoogle,
    updateUserProfile,
    registerWithEmailPassword,
    loginWithEmailPassword,
    resetCustomerPassword,
    completeEmailAuth,
    signOutUser,
    orders,
    wishlist,
    products,
    requestOtp,
    pushToast,
    currency,
  } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'wishlist' ? 'wishlist' : searchParams.get('tab') === 'profile' ? 'profile' : 'orders';
  const [activeTab, setActiveTab] = useState<'orders' | 'wishlist' | 'profile'>(initialTab);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset'>('login');
  const [loginMethod, setLoginMethod] = useState<'password' | 'otp'>('password');
  const [authUsername, setAuthUsername] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [resetSentTo, setResetSentTo] = useState('');
  const [profileDraft, setProfileDraft] = useState({
    name: user.name,
    username: user.username || '',
    email: user.email,
    phone: user.phone,
    address: user.address,
    city: user.city,
    postalCode: user.postalCode,
  });

  useEffect(() => {
    setProfileDraft({
      name: user.name,
      username: user.username || '',
      email: user.email,
      phone: user.phone,
      address: user.address,
      city: user.city,
      postalCode: user.postalCode,
    });
  }, [user]);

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

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleanedEmail = authEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanedEmail)) {
      setAuthError('Enter a valid email address.');
      return;
    }

    if (authMode === 'reset') {
      setAuthBusy(true);
      const res = await resetCustomerPassword(cleanedEmail);
      setAuthBusy(false);
      if (!res.ok) {
        setAuthError(res.error || 'Could not send reset email.');
        return;
      }
      setResetSentTo(cleanedEmail);
      return;
    }

    if (authMode === 'register') {
      const cleanHandle = authUsername.trim().replace(/[^a-zA-Z0-9._-]/g, '').toLowerCase();
      if (cleanHandle.length < 3) {
        setAuthError('Choose a username with at least 3 characters (letters, numbers, . or _).');
        return;
      }
      if (authPassword.length < 6) {
        setAuthError('Create a password with at least 6 characters.');
        return;
      }

      const pendingUsername = cleanHandle;
      const pendingEmail = cleanedEmail;
      const pendingPassword = authPassword;

      // Require 6-digit email verification code BEFORE creating the account
      requestOtp('Verify Your Email', pendingEmail, () => {
        void (async () => {
          setAuthBusy(true);
          const result = await registerWithEmailPassword({
            username: pendingUsername,
            email: pendingEmail,
            password: pendingPassword,
          });
          setAuthBusy(false);
          if (!result.ok) {
            setAuthError(result.error || 'Could not create account.');
            return;
          }
          setAuthUsername('');
          setAuthEmail('');
          setAuthPassword('');
        })();
      });
      return;
    }

    // Sign In flow
    if (loginMethod === 'password') {
      if (authPassword.length < 6) {
        setAuthError('Enter your password (at least 6 characters).');
        return;
      }
      setAuthBusy(true);
      const result = await loginWithEmailPassword(cleanedEmail, authPassword);
      setAuthBusy(false);
      if (!result.ok) {
        setAuthError(result.error || 'Incorrect email or password.');
        return;
      }
      setAuthEmail('');
      setAuthPassword('');
      return;
    }

    // Email OTP sign-in fallback
    requestOtp('Email Login Verification', cleanedEmail, () => {
      completeEmailAuth({
        email: cleanedEmail,
        isNewAccount: false,
      });
      setAuthEmail('');
      pushToast({
        title: 'Signed in successfully',
        description: `Welcome back, ${cleanedEmail}.`,
        variant: 'success',
      });
    });
  };

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateUserProfile(profileDraft);
    pushToast({ title: 'Profile updated', variant: 'success' });
  };

  const userOrders = orders.filter(
    (o) =>
      user.email.trim() !== '' &&
      o.userEmail.trim().toLowerCase() === user.email.trim().toLowerCase()
  );
  const wishlistProducts = products.filter((p) => wishlist.includes(p.id));

  if (!user.isAuthenticated) {
    return (
      <main className="mx-auto max-w-lg px-4 sm:px-6 py-16">
        <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-7 sm:p-9 shadow-xl">
          <div className="w-11 h-11 rounded-xl bg-[#00F0FF]/10 border border-[#00F0FF]/30 flex items-center justify-center text-[#00F0FF] mb-5">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            {authMode === 'login'
              ? 'Sign in to Nerox_shop'
              : authMode === 'register'
              ? 'Create your account'
              : 'Reset your password'}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            {authMode === 'reset'
              ? 'Enter your account email and we will send a secure password reset link.'
              : 'Access your orders, saved wishlist, and checkout details.'}
          </p>

          {authMode !== 'reset' && (
            <div className="mt-6 grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-surface-elevated)]">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                  setResetSentTo('');
                }}
                className={`h-10 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  authMode === 'login' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-secondary)]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError('');
                  setResetSentTo('');
                }}
                className={`h-10 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  authMode === 'register' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-secondary)]'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {authMode === 'reset' && resetSentTo ? (
            <div className="mt-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2.5" />
              <p className="text-sm font-semibold text-[var(--text-primary)]">Reset link sent</p>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                Check <span className="font-semibold text-[var(--text-primary)]">{resetSentTo}</span> (including spam/promotions) for your password reset email.
              </p>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setResetSentTo('');
                  setAuthError('');
                }}
                className="mt-4 inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-xl bg-[var(--text-primary)] text-[var(--bg-canvas)] text-xs font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </button>
            </div>
          ) : (

          <form onSubmit={(e) => void handleAuthSubmit(e)} className="mt-5 space-y-4">
            {authMode === 'register' && (
              <div>
                <label htmlFor="auth-username" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Username
                </label>
                <input
                  id="auth-username"
                  type="text"
                  required
                  value={authUsername}
                  autoComplete="username"
                  placeholder="Choose your username"
                  onChange={(e) => setAuthUsername(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#00F0FF]"
                />
              </div>
            )}

            {authMode === 'login' && (
              <div>
                <div
                  role="tablist"
                  aria-label="Sign in method"
                  className="grid grid-cols-2 p-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/70"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={loginMethod === 'password'}
                    onClick={() => {
                      setLoginMethod('password');
                      setAuthError('');
                    }}
                    className={`h-9 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      loginMethod === 'password'
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Password
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={loginMethod === 'otp'}
                    onClick={() => {
                      setLoginMethod('otp');
                      setAuthError('');
                    }}
                    className={`h-9 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      loginMethod === 'otp'
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5 text-[#0099B8] dark:text-[#38BDF8]" />
                    <span>Email Code</span>
                  </button>
                </div>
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
                placeholder="you@example.com"
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#0099B8] dark:focus:border-[#38BDF8]"
              />
            </div>

            {(authMode === 'register' || (authMode === 'login' && loginMethod === 'password')) && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="auth-password" className="block text-xs font-medium text-[var(--text-secondary)]">
                    Password
                  </label>
                  {authMode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('reset');
                        setAuthError('');
                        setResetSentTo('');
                      }}
                      className="text-[11px] font-medium text-[#0099B8] dark:text-[#38BDF8] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={authPassword}
                    placeholder={authMode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    className="w-full h-11 pl-3.5 pr-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#0099B8] dark:focus:border-[#38BDF8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {authMode === 'login' && loginMethod === 'otp' && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 px-3.5 py-2.5 text-xs text-[var(--text-secondary)] leading-relaxed flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[#0099B8] dark:text-[#38BDF8] shrink-0 mt-0.5" />
                <span>
                  We will send a 6-digit verification code to your email address. Enter it on the next screen to sign in instantly.
                </span>
              </div>
            )}

            {authMode === 'register' && (
              <p className="flex items-start gap-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                <Mail className="w-4 h-4 text-[#0099B8] dark:text-[#38BDF8] shrink-0 mt-0.5" />
                <span>We&apos;ll send a 6-digit verification code to your email. Your account is created right after you enter and verify it.</span>
              </p>
            )}

            {authError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300" role="alert">
                <AlertCircle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="btn-nerox-gradient w-full h-11 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {authBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : authMode === 'reset' || authMode === 'register' || loginMethod === 'otp' ? (
                <Mail className="w-4 h-4" />
              ) : null}
              <span>
                {authMode === 'reset'
                  ? 'Send Reset Link'
                  : authMode === 'register'
                  ? 'Send Verification Code'
                  : loginMethod === 'password'
                  ? 'Sign In'
                  : 'Send Verification Code'}
              </span>
            </button>

            {authMode === 'reset' && (
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                  setResetSentTo('');
                }}
                className="w-full h-10 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </button>
            )}

            <p className="text-[11px] text-center text-[var(--text-muted)] leading-relaxed">
              New accounts start fresh with zero orders.
            </p>
          </form>
          )}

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

          <p className="mt-4 text-[11px] text-[var(--text-muted)] text-center leading-relaxed">
            Your account credentials and order history are protected and encrypted.
          </p>
          <p className="mt-3 text-xs text-[var(--text-muted)] text-center">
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
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                {user.username ? `@${user.username}` : user.name}
              </h1>
            </div>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">{user.email}</p>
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
          Orders ({userOrders.length})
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
          {userOrders.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center">
              <p className="text-base font-semibold text-[var(--text-primary)]">No orders yet</p>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                Your account is brand new and ready. Placed orders will appear here in real time.
              </p>
              <Link to="/" className="mt-5 inline-flex h-10 items-center px-5 rounded-xl bg-[var(--text-primary)] text-[var(--bg-canvas)] text-xs font-semibold">
                Explore Store
              </Link>
            </div>
          ) : (
            userOrders.map((order) => (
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
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      to={`/track?id=${encodeURIComponent(order.id)}`}
                      className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-[#00F0FF]/35 bg-[#00F0FF]/10 hover:bg-[#00F0FF]/20 text-[11px] font-semibold text-[#00F0FF] transition-colors"
                    >
                      <Truck className="w-3 h-3" />
                      Track Live
                    </Link>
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
            <div>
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
              <label htmlFor="prof-username" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Username
              </label>
              <input
                id="prof-username"
                type="text"
                value={profileDraft.username}
                onChange={(e) => setProfileDraft((p) => ({ ...p, username: e.target.value }))}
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
