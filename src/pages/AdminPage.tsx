import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  CloudUpload,
  DollarSign,
  ExternalLink,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Minus,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Shield,
  ShoppingCart,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { ALL_CATEGORIES, REVENUE_SERIES_30D, REVENUE_SERIES_7D, SHOWCASE_MEDIA } from '../data/products';
import { useStore } from '../context/StoreContext';
import { db } from '../firebase';
import type { OrderStatus, Product, ProductCategory } from '../types';
import { buildCategorySalesData, formatCurrency, formatCurrencyExact } from '../utils/commerce';
import { SafeImage } from '../components/SafeImage';

type AdminTab = 'overview' | 'products' | 'orders' | 'users' | 'settings';

const COURIER_OPTIONS = [
  'DHL Express',
  'FedEx Priority',
  'UPS Worldwide',
  'TCS Express',
  'Leopards Courier',
  'Local Rider',
];

interface AdminUserRow {
  id: string;
  name?: string;
  username?: string;
  email?: string;
  phone?: string;
  city?: string;
  createdAt?: string;
}

interface AdminMailRow {
  id: string;
  to?: string;
  type?: string;
  status?: string;
  orderId?: string;
  subject?: string;
  createdAt?: string;
}

const ORDER_STATUSES: OrderStatus[] = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];

interface ProductFormState {
  name: string;
  brand: string;
  category: ProductCategory;
  price: string;
  originalPrice: string;
  stock: string;
  image: string;
  videoUrl: string;
  badge: string;
  description: string;
  isFeatured: boolean;
  isNew: boolean;
  specsText: string;
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  brand: '',
  category: 'Laptops & Ultrabooks',
  price: '999',
  originalPrice: '1199',
  stock: '12',
  image: SHOWCASE_MEDIA.laptop,
  videoUrl: '',
  badge: 'New Arrival',
  description: '',
  isFeatured: false,
  isNew: true,
  specsText: 'Processor: Next-Gen Neural Core\nMemory: 16GB Unified\nDisplay: 14" OLED',
};

export function AdminPage() {
  const {
    products,
    orders,
    promoCodes,
    settings,
    currency,
    isAdminAuthenticated,
    loginAdminWithEmail,
    resetAdminPassword,
    logoutAdmin,
    addProduct,
    updateProduct,
    adjustStock,
    deleteProduct,
    updateOrderStatus,
    updateOrderTracking,
    addPromoCode,
    deletePromoCode,
    togglePromoCode,
    updateSettings,
    resetDemoData,
    requestOtp,
    pushToast,
    firebaseUser,
    isFirestoreAdmin,
    cloudSyncStatus,
    lastAuthError,
    signInWithGoogle,
    refreshAdminStatus,
    syncCatalogToFirestore,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [range, setRange] = useState<'7d' | '30d'>('7d');

  // Admin Login state (real Firebase Auth — no hardcoded or pre-filled credentials)
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [useOtpGate, setUseOtpGate] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginInfo, setLoginInfo] = useState('');
  const [isAuthBusy, setIsAuthBusy] = useState(false);

  // Product CRUD state
  const [productSearch, setProductSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('All');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isProductModalOpen, setProductModalOpen] = useState(false);
  const [formState, setFormState] = useState<ProductFormState>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  // Promo form
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoPct, setNewPromoPct] = useState('15');
  const [isSyncingCatalog, setIsSyncingCatalog] = useState(false);

  // Order tracking drafts keyed by orderId
  const [trackingDrafts, setTrackingDrafts] = useState<
    Record<string, { status: OrderStatus; courier: string; trackingNumber: string; trackingNote: string }>
  >({});

  // Admin Users & Mail directory (read-only, bounded)
  const [dirUsers, setDirUsers] = useState<AdminUserRow[]>([]);
  const [dirMail, setDirMail] = useState<AdminMailRow[]>([]);
  const [isLoadingDir, setIsLoadingDir] = useState(false);
  const [dirError, setDirError] = useState('');

  const loadDirectory = useCallback(async () => {
    if (!isFirestoreAdmin) return;
    setIsLoadingDir(true);
    setDirError('');
    try {
      const [usersSnap, mailSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(50))),
        getDocs(query(collection(db, 'mail'), limit(50))),
      ]);
      const usersList: AdminUserRow[] = usersSnap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          name: typeof data.name === 'string' ? data.name : '',
          username: typeof data.username === 'string' ? data.username : '',
          email: typeof data.email === 'string' ? data.email : '',
          phone: typeof data.phone === 'string' ? data.phone : '',
          city: typeof data.city === 'string' ? data.city : '',
          createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
        };
      });
      usersList.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      const mailList: AdminMailRow[] = mailSnap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const msg = (data.message ?? {}) as Record<string, unknown>;
        return {
          id: d.id,
          to: typeof data.to === 'string' ? data.to : '',
          type: typeof data.type === 'string' ? data.type : '',
          status: typeof data.status === 'string' ? data.status : '',
          orderId: typeof data.orderId === 'string' ? data.orderId : '',
          subject: typeof msg.subject === 'string' ? msg.subject : '',
          createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
        };
      });
      mailList.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      setDirUsers(usersList);
      setDirMail(mailList);
    } catch (err) {
      setDirError(err instanceof Error ? err.message : 'Unable to load directory from Firestore.');
    } finally {
      setIsLoadingDir(false);
    }
  }, [isFirestoreAdmin]);

  useEffect(() => {
    if (tab === 'users' && isFirestoreAdmin) {
      void loadDirectory();
    }
  }, [tab, isFirestoreAdmin, loadDirectory]);

  const handleSyncCatalog = async () => {
    setIsSyncingCatalog(true);
    try {
      await syncCatalogToFirestore();
    } finally {
      setIsSyncingCatalog(false);
    }
  };

  const kpis = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'Cancelled');
    const revenue = validOrders.reduce((sum, o) => sum + o.total, 0);
    const lowStock = products.filter((p) => p.stock > 0 && p.stock <= 5).length;
    const outOfStock = products.filter((p) => p.stock === 0).length;
    return {
      revenue,
      totalOrders: orders.length,
      activeProducts: products.length,
      lowStock: lowStock + outOfStock,
    };
  }, [orders, products]);

  const categorySales = useMemo(() => buildCategorySalesData(orders, products), [orders, products]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'All' && p.category !== catFilter) return false;
      if (!q) return true;
      return `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(q);
    });
  }, [products, productSearch, catFilter]);

  const executeAuthSubmit = async () => {
    setIsAuthBusy(true);
    setLoginError('');
    setLoginInfo('');
    try {
      const res = await loginAdminWithEmail(adminEmail, adminPass);
      if (!res.ok) {
        setLoginError(res.error || 'Sign-in failed.');
      }
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminEmail.trim() || !adminPass) {
      setLoginError('Enter your admin email and password.');
      return;
    }
    setLoginError('');
    setLoginInfo('');
    if (useOtpGate) {
      requestOtp('Admin 2FA Verification', adminEmail, () => {
        void executeAuthSubmit();
      });
    } else {
      void executeAuthSubmit();
    }
  };

  const handleForgotPassword = async () => {
    setLoginError('');
    setLoginInfo('');
    setIsAuthBusy(true);
    try {
      const res = await resetAdminPassword(adminEmail);
      if (!res.ok) {
        setLoginError(res.error || 'Could not send reset link.');
      } else {
        setLoginInfo(`Password reset link sent to ${adminEmail.trim()}.`);
      }
    } finally {
      setIsAuthBusy(false);
    }
  };

  const openAddProduct = () => {
    setEditingProduct(null);
    setFormState(EMPTY_FORM);
    setProductModalOpen(true);
  };

  const openEditProduct = (product: Product) => {
    setEditingProduct(product);
    setFormState({
      name: product.name,
      brand: product.brand,
      category: product.category,
      price: String(product.price),
      originalPrice: String(product.originalPrice),
      stock: String(product.stock),
      image: product.image,
      videoUrl: product.videoUrl || '',
      badge: product.badge,
      description: product.description,
      isFeatured: product.isFeatured,
      isNew: product.isNew,
      specsText: product.specs.map((s) => `${s.label}: ${s.value}`).join('\n'),
    });
    setProductModalOpen(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim() || !formState.brand.trim()) {
      pushToast({ title: 'Product name and brand are required', variant: 'warning' });
      return;
    }
    const specs = formState.specsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const idx = line.indexOf(':');
        if (idx === -1) return { label: 'Feature', value: line };
        return { label: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() };
      });

    const payload = {
      name: formState.name,
      brand: formState.brand,
      category: formState.category,
      price: Math.max(1, Number(formState.price) || 1),
      originalPrice: Math.max(Number(formState.originalPrice) || 0, Number(formState.price) || 1),
      stock: Math.max(0, Math.floor(Number(formState.stock) || 0)),
      image: formState.image,
      ...(formState.videoUrl.trim() ? { videoUrl: formState.videoUrl.trim() } : { videoUrl: '' }),
      badge: formState.badge,
      description: formState.description || 'Flagship precision hardware available at Nerox_shop.',
      isFeatured: formState.isFeatured,
      isNew: formState.isNew,
      specs,
      rating: editingProduct?.rating ?? 4.8,
      reviewsCount: editingProduct?.reviewsCount ?? 1,
    };

    if (editingProduct) {
      updateProduct(editingProduct.id, payload);
    } else {
      addProduct(payload);
    }
    setProductModalOpen(false);
  };

  if (!isAdminAuthenticated) {
    return (
      <main className="mx-auto max-w-md px-4 sm:px-6 py-16">
        <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 shadow-2xl">
          <div className="w-12 h-12 rounded-xl bg-[#7000FF]/15 border border-[#7000FF]/40 flex items-center justify-center text-[#00F0FF] mb-5">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">Admin Console</h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Sign in with your authorized owner account to manage products, orders, and live store settings.
          </p>

          {firebaseUser && !isAdminAuthenticated && (
            <div className="mt-4 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs space-y-2">
              <p className="font-semibold text-amber-300">
                Signed in as {firebaseUser.email || 'Unknown'}, awaiting admin approval
              </p>
              <div className="space-y-1 text-[11px] text-[var(--text-secondary)] font-mono-num break-all">
                <p>UID: <span className="text-[var(--text-primary)] select-all">{firebaseUser.uid}</span></p>
                <p>Email Verified: <span className="text-[var(--text-primary)]">{String(firebaseUser.emailVerified)}</span></p>
                <p>DB: <span className="text-[var(--text-primary)]">ai-studio-neroxshop-475b8649-8d25-420a-b70d-74010b3655ac</span></p>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={isAuthBusy}
                  onClick={async () => {
                    setIsAuthBusy(true);
                    setLoginError('');
                    try {
                      const res = await refreshAdminStatus();
                      if (!res.ok && res.error) setLoginError(res.error);
                    } finally {
                      setIsAuthBusy(false);
                    }
                  }}
                  className="h-8 px-3 rounded-lg bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-[#00F0FF] text-[11px] font-semibold hover:bg-[#00F0FF]/25 cursor-pointer disabled:opacity-50"
                >
                  Check Admin Access
                </button>
                <button
                  type="button"
                  onClick={() => {
                    logoutAdmin();
                    setLoginError('');
                  }}
                  className="h-8 px-3 rounded-lg border border-[var(--border-strong)] text-[var(--text-secondary)] text-[11px] font-semibold hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Authorized Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="Enter authorized admin email"
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="admin-pass" className="block text-xs font-medium text-[var(--text-secondary)]">
                  Password
                </label>
                <button
                  type="button"
                  disabled={isAuthBusy}
                  onClick={() => void handleForgotPassword()}
                  className="text-[11px] font-medium text-[#00F0FF] hover:underline cursor-pointer disabled:opacity-50"
                >
                  Forgot password?
                </button>
              </div>
              <input
                id="admin-pass"
                type="password"
                required
                autoComplete="current-password"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                placeholder="Enter your password"
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={useOtpGate}
                onChange={(e) => setUseOtpGate(e.target.checked)}
                className="accent-[#00F0FF] w-4 h-4 rounded"
              />
              <span>Require 6-digit OTP verification step</span>
            </label>

            {(loginError || lastAuthError) && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400 font-medium break-words" role="alert">
                {loginError || lastAuthError}
              </p>
            )}

            {loginInfo && (
              <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-400 font-medium">
                {loginInfo}
              </p>
            )}

            <button
              type="submit"
              disabled={isAuthBusy}
              className="btn-nerox-gradient w-full h-11 rounded-xl text-sm font-semibold text-white cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isAuthBusy && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Sign In to Admin Console</span>
            </button>
          </form>

          <div className="my-4 flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
            <span className="flex-1 h-px bg-[var(--border-subtle)]" />
            <span>OR</span>
            <span className="flex-1 h-px bg-[var(--border-subtle)]" />
          </div>

          <button
            type="button"
            disabled={isAuthBusy}
            onClick={async () => {
              setLoginError('');
              await signInWithGoogle();
            }}
            className="w-full h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] hover:border-[#00F0FF]/60 inline-flex items-center justify-center gap-2 text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-60"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <Link
            to="/"
            className="mt-5 inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Storefront
          </Link>
        </div>
      </main>
    );
  }

  const revenueChartData = range === '7d' ? REVENUE_SERIES_7D : REVENUE_SERIES_30D;

  return (
    <main className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <p className="text-xs font-semibold text-[#00F0FF]">
            Admin Workspace · {firebaseUser?.email} ({cloudSyncStatus === 'synced' ? 'Live Cloud Sync' : 'Local Cache'})
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-0.5">
            Nerox_shop Control Center
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isFirestoreAdmin ? (
            <button
              type="button"
              disabled={isSyncingCatalog}
              onClick={() => void handleSyncCatalog()}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-[#00F0FF]/40 bg-[#00F0FF]/10 text-xs font-semibold text-[#00F0FF] hover:bg-[#00F0FF]/20 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              {isSyncingCatalog ? 'Syncing...' : 'Sync Catalog to Cloud'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-[#7000FF]/50 bg-[#7000FF]/10 text-xs font-semibold text-[#A78BFA] hover:bg-[#7000FF]/20 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              Connect Google Admin
            </button>
          )}
          <Link
            to="/"
            className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)] hover:border-[#00F0FF] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Storefront
          </Link>
          <button
            type="button"
            onClick={logoutAdmin}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-secondary)] hover:text-rose-500 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'overview', label: 'Overview', icon: BarChart3 },
            { id: 'products', label: `Products (${products.length})`, icon: Package },
            { id: 'orders', label: `Orders (${orders.length})`, icon: ShoppingCart },
            { id: 'users', label: 'Users & Mail', icon: Users },
            { id: 'settings', label: 'Settings & Security', icon: Settings },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`h-10 px-4 inline-flex items-center gap-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>Total Revenue</span>
                <DollarSign className="w-4 h-4 text-[#00F0FF]" />
              </div>
              <p className="mt-3 font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                {formatCurrencyExact(kpis.revenue, currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>Total Orders</span>
                <ShoppingCart className="w-4 h-4 text-[#7000FF]" />
              </div>
              <p className="mt-3 font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                {kpis.totalOrders}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>Active Products</span>
                <Package className="w-4 h-4 text-emerald-500" />
              </div>
              <p className="mt-3 font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                {kpis.activeProducts}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>Low Stock Alerts</span>
                <AlertTriangle className="w-4 h-4 text-amber-500" />
              </div>
              <p className="mt-3 font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                {kpis.lowStock}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-sm font-bold text-[var(--text-primary)]">Revenue &amp; Orders Trend</h2>
                <div className="inline-flex rounded-lg p-1 bg-[var(--bg-surface-elevated)] text-xs">
                  <button
                    type="button"
                    onClick={() => setRange('7d')}
                    className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                      range === '7d' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    7 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => setRange('30d')}
                    className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                      range === '30d' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    30 Days
                  </button>
                </div>
              </div>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenueChartData}>
                    <defs>
                      <linearGradient id="neroxRevGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#00F0FF" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#00F0FF" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                    <XAxis dataKey="label" stroke="#94A3B8" fontSize={12} />
                    <YAxis stroke="#94A3B8" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0C0D12',
                        borderColor: 'rgba(255,255,255,0.15)',
                        borderRadius: '12px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#00F0FF"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#neroxRevGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <h2 className="text-sm font-bold text-[var(--text-primary)] mb-5">Sales by Top Category</h2>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categorySales} layout="vertical" margin={{ left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" horizontal={false} />
                    <XAxis type="number" stroke="#94A3B8" fontSize={11} />
                    <YAxis dataKey="category" type="category" width={92} stroke="#94A3B8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0C0D12',
                        borderColor: 'rgba(255,255,255,0.15)',
                        borderRadius: '12px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="sales" fill="#7000FF" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTS CRUD */}
      {tab === 'products' && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search products..."
                  className="h-10 w-56 pl-9 pr-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
                />
              </div>
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                aria-label="Filter admin products by category"
                className="h-10 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF] cursor-pointer"
              >
                <option value="All">All Categories</option>
                {ALL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={openAddProduct}
              className="btn-nerox-gradient h-10 px-4 inline-flex items-center gap-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add Product
            </button>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-3.5 px-4 font-semibold">Product</th>
                    <th className="py-3.5 px-4 font-semibold">Category</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Price</th>
                    <th className="py-3.5 px-4 font-semibold text-center">Stock</th>
                    <th className="py-3.5 px-4 font-semibold">Status</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <SafeImage
                            src={p.image}
                            alt={p.name}
                            fallbackTitle={p.name}
                            className="w-11 h-9 rounded-lg object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-[var(--text-primary)] truncate max-w-[220px]">{p.name}</p>
                            <p className="text-[var(--text-muted)]">{p.brand}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[var(--text-secondary)]">{p.category.split(' & ')[0]}</td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold text-[var(--text-primary)]">
                        {formatCurrency(p.price, currency)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => adjustStock(p.id, -1)}
                            aria-label={`Decrease stock for ${p.name}`}
                            className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-[var(--border-subtle)] hover:border-[#00F0FF] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-8 text-center font-mono-num font-semibold text-[var(--text-primary)]">
                            {p.stock}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustStock(p.id, 1)}
                            aria-label={`Increase stock for ${p.name}`}
                            className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-[var(--border-subtle)] hover:border-[#00F0FF] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium">
                        {p.stock === 0 ? (
                          <span className="text-rose-500">Out of stock</span>
                        ) : p.stock <= 5 ? (
                          <span className="text-amber-500">Low stock</span>
                        ) : (
                          <span className="text-emerald-500">In stock</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditProduct(p)}
                            aria-label={`Edit ${p.name}`}
                            className="p-2 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[#00F0FF] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            aria-label={`Delete ${p.name}`}
                            className="p-2 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ORDERS */}
      {tab === 'orders' && (
        <div className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-3.5 px-4 font-semibold">Order ID</th>
                  <th className="py-3.5 px-4 font-semibold">Customer</th>
                  <th className="py-3.5 px-4 font-semibold">Items</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Total</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  <th className="py-3.5 px-4 font-semibold">Courier &amp; Tracking</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 px-4 text-center text-[var(--text-muted)]">
                      No orders placed yet.
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => {
                    const draft = trackingDrafts[order.id] ?? {
                      status: order.status,
                      courier: order.courier || '',
                      trackingNumber: order.trackingNumber || '',
                      trackingNote: order.trackingNote || '',
                    };
                    const setDraft = (patch: Partial<typeof draft>) =>
                      setTrackingDrafts((prev) => ({
                        ...prev,
                        [order.id]: { ...draft, ...patch },
                      }));
                    return (
                      <tr key={order.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02] align-top">
                        <td className="py-3.5 px-4">
                          <p className="font-mono-num font-bold text-[var(--text-primary)]">{order.id}</p>
                          <p className="mt-1 font-mono-num text-[11px] text-[var(--text-muted)]">
                            {new Date(order.createdAt).toLocaleDateString()}
                          </p>
                          <Link
                            to={`/track?id=${encodeURIComponent(order.id)}`}
                            className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#00F0FF] hover:underline"
                          >
                            <Truck className="w-3 h-3" />
                            <span>Live Track</span>
                          </Link>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-[var(--text-primary)]">{order.shippingDetails.fullName}</p>
                          <p className="text-[var(--text-muted)]">{order.userEmail}</p>
                          {typeof order.shippingDetails.deliveryLat === 'number' &&
                            typeof order.shippingDetails.deliveryLng === 'number' && (
                              <a
                                href={`https://www.google.com/maps?q=${order.shippingDetails.deliveryLat},${order.shippingDetails.deliveryLng}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#00F0FF] hover:underline"
                              >
                                <MapPin className="w-3 h-3" />
                                <span>View Map Pin</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                        </td>
                        <td className="py-3.5 px-4 text-[var(--text-secondary)] max-w-[220px]">
                          {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[var(--text-primary)]">
                          {formatCurrencyExact(order.total, currency)}
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            value={draft.status}
                            aria-label={`Order status for ${order.id}`}
                            onChange={(e) => {
                              const nextStatus = e.target.value as OrderStatus;
                              setDraft({ status: nextStatus });
                              updateOrderStatus(order.id, nextStatus);
                            }}
                            className="h-8 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF] cursor-pointer"
                          >
                            {ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3.5 px-4 min-w-[270px]">
                          <div className="space-y-1.5">
                            <div className="flex gap-1.5">
                              <select
                                value={draft.courier}
                                aria-label={`Courier for ${order.id}`}
                                onChange={(e) => setDraft({ courier: e.target.value })}
                                className="h-8 px-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[11px] text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF]"
                              >
                                <option value="">Select courier</option>
                                {COURIER_OPTIONS.map((c) => (
                                  <option key={c} value={c}>{c}</option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={draft.trackingNumber}
                                placeholder="Tracking #"
                                aria-label={`Tracking number for ${order.id}`}
                                onChange={(e) => setDraft({ trackingNumber: e.target.value })}
                                className="flex-1 min-w-0 h-8 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[11px] font-mono-num text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#00F0FF]"
                              />
                            </div>
                            <div className="flex gap-1.5">
                              <input
                                type="text"
                                value={draft.trackingNote}
                                placeholder="Dispatch note (optional)"
                                aria-label={`Tracking note for ${order.id}`}
                                onChange={(e) => setDraft({ trackingNote: e.target.value })}
                                className="flex-1 min-w-0 h-8 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#00F0FF]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateOrderTracking(order.id, {
                                    status: draft.status,
                                    courier: draft.courier,
                                    trackingNumber: draft.trackingNumber,
                                    trackingNote: draft.trackingNote,
                                  })
                                }
                                className="h-8 px-3 rounded-lg bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-[11px] font-semibold text-[#00F0FF] hover:bg-[#00F0FF]/25 cursor-pointer shrink-0"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: USERS & MAIL DIRECTORY */}
      {tab === 'users' && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">Registered Customers &amp; Email Queue</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Read-only snapshot (latest 50 each) from Firestore collections <span className="font-mono-num">users</span> and <span className="font-mono-num">mail</span>. Passwords remain managed exclusively by Firebase Auth.
              </p>
            </div>
            <button
              type="button"
              disabled={!isFirestoreAdmin || isLoadingDir}
              onClick={() => void loadDirectory()}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:border-[#00F0FF] cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              {isLoadingDir ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
              Refresh
            </button>
          </div>

          {!isFirestoreAdmin && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-300">
              Connect your verified Google Admin account using the button above to read customer accounts and queued transactional emails.
            </div>
          )}

          {dirError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-300">
              {dirError}
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#00F0FF]" />
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">Customers ({dirUsers.length})</h3>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[440px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-3 px-4 font-semibold">Name / Username</th>
                      <th className="py-3 px-4 font-semibold">Email</th>
                      <th className="py-3 px-4 font-semibold">City</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {dirUsers.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-8 px-4 text-center text-[var(--text-muted)]">
                          {isLoadingDir ? 'Loading customers...' : 'No customer profiles found.'}
                        </td>
                      </tr>
                    ) : (
                      dirUsers.map((u) => (
                        <tr key={u.id}>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[var(--text-primary)]">{u.name || 'Customer'}</p>
                            {u.username && <p className="text-[11px] text-[var(--text-muted)] font-mono-num">@{u.username}</p>}
                          </td>
                          <td className="py-3 px-4 text-[var(--text-secondary)]">{u.email || '—'}</td>
                          <td className="py-3 px-4 text-[var(--text-muted)]">{u.city || '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#A78BFA]" />
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">Queued Emails ({dirMail.length})</h3>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-3 px-4 font-semibold">Recipient</th>
                      <th className="py-3 px-4 font-semibold">Subject</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {dirMail.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-8 px-4 text-center text-[var(--text-muted)]">
                          {isLoadingDir ? 'Loading mail queue...' : 'No queued emails found.'}
                        </td>
                      </tr>
                    ) : (
                      dirMail.map((m) => (
                        <tr key={m.id}>
                          <td className="py-3 px-4">
                            <p className="font-medium text-[var(--text-primary)]">{m.to || '—'}</p>
                            <p className="text-[11px] text-[var(--text-muted)] font-mono-num">
                              {m.type || 'email'}{m.orderId ? ` · ${m.orderId}` : ''}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-[var(--text-secondary)] max-w-[210px] truncate">
                            {m.subject || '—'}
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-mono-num text-[11px] font-semibold text-emerald-400">
                              {m.status || 'queued'}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SETTINGS & SECURITY */}
      {tab === 'settings' && (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-6">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">Verification &amp; Controls</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Toggle client-side 6-digit OTP requirements across checkout and customer login.
              </p>
            </div>

            <div className="space-y-4">
              <label className="flex items-center justify-between gap-4 py-3 border-b border-[var(--border-subtle)] cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">Require OTP for Checkout</p>
                  <p className="text-xs text-[var(--text-muted)]">Sends a 6-digit verification code before order placement.</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.requireOtpForCheckout}
                  onChange={(e) => updateSettings({ requireOtpForCheckout: e.target.checked })}
                  className="accent-[#00F0FF] w-5 h-5 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-4 py-3 border-b border-[var(--border-subtle)] cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">Require OTP for Account Login</p>
                  <p className="text-xs text-[var(--text-muted)]">Prompts 6-digit code on user sign-in or register.</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.requireOtpForLogin}
                  onChange={(e) => updateSettings({ requireOtpForLogin: e.target.checked })}
                  className="accent-[#00F0FF] w-5 h-5 cursor-pointer"
                />
              </label>
            </div>

            <div className="pt-2">
              <h3 className="text-sm font-bold text-[var(--text-primary)] mb-3">Promo Codes</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (addPromoCode(newPromoCode, Number(newPromoPct))) {
                    setNewPromoCode('');
                  }
                }}
                className="flex gap-2 mb-4"
              >
                <input
                  type="text"
                  value={newPromoCode}
                  onChange={(e) => setNewPromoCode(e.target.value)}
                  placeholder="Code (e.g. SAVE20)"
                  className="flex-1 h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-xs text-[var(--text-primary)] uppercase"
                />
                <input
                  type="number"
                  min={1}
                  max={80}
                  value={newPromoPct}
                  onChange={(e) => setNewPromoPct(e.target.value)}
                  aria-label="Discount percent"
                  className="w-20 h-9 px-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-xs text-[var(--text-primary)] font-mono-num"
                />
                <button
                  type="submit"
                  className="px-4 h-9 rounded-lg bg-[var(--text-primary)] text-[var(--bg-canvas)] text-xs font-semibold cursor-pointer"
                >
                  Add
                </button>
              </form>

              <div className="divide-y divide-[var(--border-subtle)] text-xs">
                {promoCodes.map((p) => (
                  <div key={p.code} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num font-bold text-[var(--text-primary)]">{p.code}</span>
                      <span className="text-[var(--text-secondary)]">{p.discountPercent}% off</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => togglePromoCode(p.code)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                          p.active ? 'text-emerald-500 bg-emerald-500/10' : 'text-[var(--text-muted)] bg-white/5'
                        }`}
                      >
                        {p.active ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePromoCode(p.code)}
                        aria-label={`Delete promo ${p.code}`}
                        className="p-1 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Shield className="w-5 h-5 text-emerald-500" />
                <h2 className="text-base font-bold text-[var(--text-primary)]">Client-Side Security Summary</h2>
              </div>
              <ul className="space-y-2.5 text-xs text-[var(--text-secondary)]">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>All user and admin text inputs are sanitized before persistence and rendering to strip HTML tags and unsafe URL schemes.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>
                    Real-time cross-device sync powered by <span className="font-mono-num text-[var(--text-primary)]">Firebase Firestore</span>{' '}
                    ({isFirestoreAdmin ? `admin signed in as ${firebaseUser?.email}` : 'connect Google Admin to publish live updates'}).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>Cross-tab state broadcasts via <span className="font-mono-num text-[var(--text-primary)]">BroadcastChannel(&apos;nerox_shop_sync&apos;)</span> with optimistic local cache.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>Security rules enforce verified ownership on customer profiles and orders, and admin-only writes on catalog data.</span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <h2 className="text-base font-bold text-[var(--text-primary)]">Cloud Catalog &amp; Store Defaults</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Publish all {products.length} products, promo codes, and settings to Firestore so every device updates immediately.
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={!isFirestoreAdmin || isSyncingCatalog}
                  onClick={() => void handleSyncCatalog()}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-[#00F0FF]/40 bg-[#00F0FF]/10 text-xs font-semibold text-[#00F0FF] hover:bg-[#00F0FF]/20 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <CloudUpload className="w-4 h-4" />
                  {isSyncingCatalog ? 'Publishing...' : 'Publish Catalog to Firestore'}
                </button>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] mt-3">
                Restore baseline catalog (55 products across 10 categories, default promo codes):
              </p>
              <button
                type="button"
                onClick={resetDemoData}
                className="mt-4 inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs font-semibold text-amber-500 hover:bg-amber-500/20 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Restore Default Catalog
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {isProductModalOpen && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <form
            onSubmit={handleSaveProduct}
            role="dialog"
            aria-modal="true"
            aria-label={editingProduct ? 'Edit product' : 'Add new product'}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 sm:p-7 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                {editingProduct ? `Edit ${editingProduct.name}` : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                aria-label="Close product modal"
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-[var(--text-secondary)] mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={formState.name}
                  onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">Brand *</label>
                <input
                  type="text"
                  required
                  value={formState.brand}
                  onChange={(e) => setFormState((s) => ({ ...s, brand: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">Category</label>
                <select
                  value={formState.category}
                  onChange={(e) => setFormState((s) => ({ ...s, category: e.target.value as ProductCategory }))}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]"
                >
                  {ALL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">Price (USD)</label>
                <input
                  type="number"
                  min={1}
                  value={formState.price}
                  onChange={(e) => setFormState((s) => ({ ...s, price: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">Original Price (USD)</label>
                <input
                  type="number"
                  min={1}
                  value={formState.originalPrice}
                  onChange={(e) => setFormState((s) => ({ ...s, originalPrice: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">Stock</label>
                <input
                  type="number"
                  min={0}
                  value={formState.stock}
                  onChange={(e) => setFormState((s) => ({ ...s, stock: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">Badge Label</label>
                <input
                  type="text"
                  value={formState.badge}
                  onChange={(e) => setFormState((s) => ({ ...s, badge: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[var(--text-secondary)] mb-1">Image URL</label>
                <input
                  type="text"
                  value={formState.image}
                  onChange={(e) => setFormState((s) => ({ ...s, image: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[var(--text-secondary)] mb-1">
                  Product Video Ad URL <span className="text-[var(--text-muted)]">(optional MP4/WebM — auto 12s reel used if blank)</span>
                </label>
                <input
                  type="url"
                  value={formState.videoUrl}
                  placeholder="https://example.com/product-ad.mp4"
                  onChange={(e) => setFormState((s) => ({ ...s, videoUrl: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[var(--text-secondary)] mb-1">Description</label>
                <textarea
                  rows={2}
                  value={formState.description}
                  onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
                  className="w-full p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[var(--text-secondary)] mb-1">Specs (one per line, Label: Value)</label>
                <textarea
                  rows={3}
                  value={formState.specsText}
                  onChange={(e) => setFormState((s) => ({ ...s, specsText: e.target.value }))}
                  className="w-full p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-mono-num"
                />
              </div>
              <div className="sm:col-span-2 flex items-center gap-6">
                <label className="inline-flex items-center gap-2 text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formState.isFeatured}
                    onChange={(e) => setFormState((s) => ({ ...s, isFeatured: e.target.checked }))}
                    className="accent-[#00F0FF] w-4 h-4"
                  />
                  Featured on Storefront
                </label>
                <label className="inline-flex items-center gap-2 text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formState.isNew}
                    onChange={(e) => setFormState((s) => ({ ...s, isNew: e.target.checked }))}
                    className="accent-[#00F0FF] w-4 h-4"
                  />
                  Mark as New
                </label>
              </div>
            </div>

            <div className="pt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="h-10 px-4 rounded-xl border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-secondary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-nerox-gradient h-10 px-5 rounded-xl text-xs font-semibold text-white cursor-pointer"
              >
                {editingProduct ? 'Save Changes' : 'Create Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-2xl"
          >
            <h2 className="text-base font-bold text-[var(--text-primary)]">Delete Product?</h2>
            <p className="text-xs text-[var(--text-secondary)] mt-2 leading-relaxed">
              This will permanently remove <span className="font-semibold text-[var(--text-primary)]">{deleteTarget.name}</span> from the storefront across all open tabs.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-9 px-4 rounded-xl border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-secondary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteProduct(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
