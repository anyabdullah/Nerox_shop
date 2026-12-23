import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ALL_CATEGORIES, INITIAL_PRODUCTS, INITIAL_PROMO_CODES, INITIAL_SETTINGS } from '../data/products';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import type {
  CartItem,
  CurrencyCode,
  Order,
  OrderStatus,
  PersistedStoreState,
  Product,
  PromoCode,
  ShippingDetails,
  StoreSettings,
  SyncMessage,
  ToastMessage,
  UserProfile,
} from '../types';
import {
  calculateCartTotals,
  generateOrderId,
  generateOtpCode,
  mergeCatalogProducts,
  sanitizeImageUrl,
  sanitizeText,
} from '../utils/commerce';

const STORAGE_KEY = 'nerox_shop_state_v3';
const SYNC_CHANNEL = 'nerox_shop_sync';
export const ADMIN_EMAILS = ['abdullahprojects132@gmail.com'];

export function isAdminEmail(email?: string | null): boolean {
  return Boolean(email && ADMIN_EMAILS.includes(email.trim().toLowerCase()));
}

function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to Sign In instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet in Firebase Console → Authentication → Sign-in method. You can also use Continue with Google.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a minute and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    default:
      return 'Authentication failed. Check your details and try again.';
  }
}

const DEFAULT_USER: UserProfile = {
  name: '',
  username: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  postalCode: '',
  isAuthenticated: false,
};

const DEFAULT_PERSISTED_STATE: PersistedStoreState = {
  products: INITIAL_PRODUCTS,
  orders: [],
  promoCodes: INITIAL_PROMO_CODES,
  settings: INITIAL_SETTINGS,
  user: DEFAULT_USER,
  wishlist: [],
  cart: [],
  currency: 'USD',
  theme: 'dark',
};

const INITIAL_PRODUCT_ID_SET = new Set(INITIAL_PRODUCTS.map((p) => p.id));
const VALID_CATEGORY_SET = new Set<string>(ALL_CATEGORIES);

function filterCurrentCatalog(items: Product[]): Product[] {
  return items.filter((item) => {
    if (!item || typeof item.id !== 'string' || !VALID_CATEGORY_SET.has(item.category)) {
      return false;
    }
    const tagged = item as Product & { source?: string };
    return INITIAL_PRODUCT_ID_SET.has(item.id) || tagged.source === 'admin-v3';
  });
}

function loadInitialState(): PersistedStoreState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedStoreState>;
    const validCached = Array.isArray(parsed.products) ? filterCurrentCatalog(parsed.products) : [];
    return {
      products:
        validCached.length > 0
          ? mergeCatalogProducts(INITIAL_PRODUCTS, validCached)
          : INITIAL_PRODUCTS,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      promoCodes: Array.isArray(parsed.promoCodes) && parsed.promoCodes.length > 0 ? parsed.promoCodes : INITIAL_PROMO_CODES,
      settings: parsed.settings ? { ...INITIAL_SETTINGS, ...parsed.settings } : INITIAL_SETTINGS,
      user: parsed.user ? { ...DEFAULT_USER, ...parsed.user } : DEFAULT_USER,
      wishlist: Array.isArray(parsed.wishlist) ? parsed.wishlist : [],
      cart: Array.isArray(parsed.cart) ? parsed.cart : [],
      currency: parsed.currency ?? 'USD',
      theme: parsed.theme === 'light' ? 'light' : 'dark',
    };
  } catch {
    return DEFAULT_PERSISTED_STATE;
  }
}

interface OtpRequestState {
  isOpen: boolean;
  title: string;
  destination: string;
  challengeToken: string;
  emailSent: boolean;
  isSending: boolean;
  isVerifying: boolean;
  senderDomain: string;
  notice?: string;
  onSuccess: () => void;
}

interface StoreContextValue {
  products: Product[];
  orders: Order[];
  promoCodes: PromoCode[];
  settings: StoreSettings;
  user: UserProfile;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  isFirestoreAdmin: boolean;
  cloudSyncStatus: 'synced' | 'guest' | 'offline';
  lastAuthError: string;
  signInWithGoogle: () => Promise<boolean>;
  refreshAdminStatus: () => Promise<{ ok: boolean; error?: string }>;
  syncCatalogToFirestore: () => Promise<void>;
  wishlist: string[];
  cart: CartItem[];
  promoInput: string;
  setPromoInput: (code: string) => void;
  currency: CurrencyCode;
  setCurrency: (currency: CurrencyCode) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  isCartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  isSearchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  selectedProductId: string | null;
  setSelectedProductId: (id: string | null) => void;
  inspect3DProductId: string | null;
  setInspect3DProductId: (id: string | null) => void;
  compareIds: string[];
  toggleCompare: (id: string) => void;
  clearCompare: () => void;
  isCompareOpen: boolean;
  setCompareOpen: (open: boolean) => void;
  isAdminAuthenticated: boolean;
  loginAdminWithEmail: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  resetAdminPassword: (email: string) => Promise<{ ok: boolean; error?: string }>;
  logoutAdmin: () => void;
  addToCart: (productId: string, quantity?: number, openDrawer?: boolean) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  placeOrder: (shippingDetails: ShippingDetails, promoCode?: string) => Order;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  updateOrderTracking: (
    orderId: string,
    patch: { status?: OrderStatus; courier?: string; trackingNumber?: string; trackingNote?: string }
  ) => void;
  addProduct: (product: Omit<Product, 'id'>) => Product;
  updateProduct: (id: string, patch: Partial<Product>) => void;
  adjustStock: (id: string, delta: number) => void;
  deleteProduct: (id: string) => void;
  addPromoCode: (code: string, discountPercent: number) => boolean;
  deletePromoCode: (code: string) => void;
  togglePromoCode: (code: string) => void;
  updateSettings: (patch: Partial<StoreSettings>) => void;
  updateUserProfile: (patch: Partial<UserProfile>) => void;
  registerWithEmailPassword: (opts: {
    name?: string;
    username: string;
    email: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  loginWithEmailPassword: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  resetCustomerPassword: (email: string) => Promise<{ ok: boolean; error?: string }>;
  resendVerificationEmail: () => Promise<{ ok: boolean; error?: string }>;
  refreshEmailVerification: () => Promise<{ verified: boolean }>;
  completeEmailAuth: (opts: { email: string; name?: string; username?: string; isNewAccount: boolean }) => void;
  signOutUser: () => void;
  resetDemoData: () => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  otpRequest: OtpRequestState | null;
  requestOtp: (title: string, destination: string, onSuccess: () => void) => void;
  verifyOtp: (code: string) => Promise<{ ok: boolean; error?: string }>;
  resendOtp: () => Promise<void>;
  cancelOtp: () => void;
  cartCount: number;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedStoreState>(() => loadInitialState());
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [isCartOpen, setCartOpen] = useState(false);
  const [isSearchOpen, setSearchOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [inspect3DProductId, setInspect3DProductId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>(['zenith-aero-x16-studio', 'obsidian-blade-14']);
  const [isCompareOpen, setCompareOpen] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'synced' | 'guest' | 'offline'>('guest');
  const [lastAuthError, setLastAuthError] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [otpRequest, setOtpRequest] = useState<OtpRequestState | null>(null);

  const senderIdRef = useRef(`tab-${Math.random().toString(36).slice(2, 10)}`);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const isFirestoreAdmin = Boolean(
    firebaseUser && firebaseUser.emailVerified && isAdminEmail(firebaseUser.email)
  );
  const isAdminAuthenticated = isFirestoreAdmin;

  // Sync Tailwind .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (!fbUser) {
        return;
      }
      setState((prev) => ({
        ...prev,
        user: {
          ...prev.user,
          name: fbUser.displayName || prev.user.name,
          email: fbUser.email || prev.user.email,
          isAuthenticated: true,
        },
      }));
    });
    return unsub;
  }, []);

  // Cross-tab BroadcastChannel setup
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(SYNC_CHANNEL);
    channelRef.current = channel;
    channel.onmessage = (event: MessageEvent<SyncMessage>) => {
      const msg = event.data;
      if (msg && msg.type === 'STATE_UPDATE' && msg.senderId !== senderIdRef.current) {
        setState(msg.payload);
      }
    };
    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, []);

  // Also react to localStorage events (Safari / fallback)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          setState(JSON.parse(e.newValue) as PersistedStoreState);
        } catch {
          // ignore malformed external writes
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const commitState = useCallback((updater: (prev: PersistedStoreState) => PersistedStoreState) => {
    setState((prev) => {
      const next = updater(prev);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // storage quota fallback
      }
      if (channelRef.current) {
        const message: SyncMessage = {
          type: 'STATE_UPDATE',
          payload: next,
          timestamp: Date.now(),
          senderId: senderIdRef.current,
        };
        channelRef.current.postMessage(message);
      }
      return next;
    });
  }, []);

  // Real-time Firestore listener: public catalog (products)
  useEffect(() => {
    const q = query(collection(db, 'products'), limit(200));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        setCloudSyncStatus('synced');
        if (snapshot.empty) return;
        const remoteProducts = filterCurrentCatalog(snapshot.docs.map((d) => d.data() as Product));
        if (remoteProducts.length === 0) return;
        commitState((prev) => ({ ...prev, products: mergeCatalogProducts(INITIAL_PRODUCTS, remoteProducts) }));
      },
      (error) => {
        setCloudSyncStatus('offline');
        try {
          handleFirestoreError(error, OperationType.LIST, 'products');
        } catch {
          // gracefully fall back to cached catalog
        }
      }
    );
    return unsub;
  }, [commitState]);

  // Real-time Firestore listener: promo codes
  useEffect(() => {
    const q = query(collection(db, 'promoCodes'), limit(50));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) return;
        const remotePromos = snapshot.docs.map((d) => d.data() as PromoCode);
        commitState((prev) => ({ ...prev, promoCodes: remotePromos }));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'promoCodes');
        } catch {
          // keep local promo codes
        }
      }
    );
    return unsub;
  }, [commitState]);

  // Real-time Firestore listener: storefront settings
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'store'),
      (snap) => {
        if (!snap.exists()) return;
        commitState((prev) => ({ ...prev, settings: { ...INITIAL_SETTINGS, ...(snap.data() as StoreSettings) } }));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, 'settings/store');
        } catch {
          // keep local settings
        }
      }
    );
    return unsub;
  }, [commitState]);

  // Real-time Firestore listener: orders (strictly gated on authReady & firebaseUser)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const isAdminUser = Boolean(
      firebaseUser.emailVerified && isAdminEmail(firebaseUser.email)
    );
    const q = isAdminUser
      ? query(collection(db, 'orders'), limit(100))
      : query(collection(db, 'orders'), where('userId', '==', firebaseUser.uid), limit(50));

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const remoteOrders = snapshot.docs
          .map((d) => d.data() as Order)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        commitState((prev) => ({
          ...prev,
          orders: remoteOrders,
        }));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'orders');
        } catch {
          // fall back to local order cache
        }
      }
    );
    return unsub;
  }, [authReady, firebaseUser, commitState]);

  // Real-time Firestore listener: signed-in user's private profile, wishlist, and cart
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const userRef = doc(db, 'users', firebaseUser.uid);
    const unsub = onSnapshot(
      userRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as Partial<UserProfile & { wishlist: string[]; cart: CartItem[] }>;
        commitState((prev) => ({
          ...prev,
          wishlist: Array.isArray(data.wishlist) ? data.wishlist : prev.wishlist,
          cart: Array.isArray(data.cart) ? data.cart : prev.cart,
          user: {
            ...prev.user,
            name: data.name || prev.user.name,
            username: data.username ?? prev.user.username,
            email: data.email || prev.user.email,
            phone: data.phone ?? prev.user.phone,
            address: data.address ?? prev.user.address,
            city: data.city ?? prev.user.city,
            postalCode: data.postalCode ?? prev.user.postalCode,
            isAuthenticated: true,
          },
        }));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
        } catch {
          // ignore offline fallback
        }
      }
    );
    return unsub;
  }, [authReady, firebaseUser, commitState]);

  const persistUserToFirestore = useCallback(
    (nextState: PersistedStoreState) => {
      if (!firebaseUser) return;
      const uid = firebaseUser.uid;
      const payload = {
        userId: uid,
        name: sanitizeText(nextState.user.name, 80) || 'Customer',
        username: sanitizeText(nextState.user.username || '', 40),
        email: sanitizeText(nextState.user.email, 160),
        phone: sanitizeText(nextState.user.phone, 40),
        address: sanitizeText(nextState.user.address, 200),
        city: sanitizeText(nextState.user.city, 80),
        postalCode: sanitizeText(nextState.user.postalCode, 20),
        wishlist: nextState.wishlist.slice(0, 100),
        cart: nextState.cart.slice(0, 50),
        updatedAt: new Date().toISOString(),
      };
      setDoc(doc(db, 'users', uid), payload, { merge: true }).catch((error) => {
        try {
          handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
        } catch {
          // non-blocking
        }
      });
    },
    [firebaseUser]
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    const ttl = toast.variant === 'otp' ? 14000 : 4200;
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, ttl);
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setLastAuthError('');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const isOwner = Boolean(cred.user.emailVerified && isAdminEmail(cred.user.email));
      pushToast({
        title: isOwner ? 'Admin access granted' : 'Signed in with Google',
        description: isOwner
          ? `Live admin access active for ${cred.user.email}.`
          : `Signed in as ${cred.user.email}.`,
        variant: 'success',
      });
      return true;
    } catch (err) {
      const code = (err as { code?: string })?.code || 'unknown';
      const msg =
        code === 'auth/popup-blocked'
          ? 'Google sign-in popup was blocked by your browser. Allow popups or open the app in a new tab.'
          : code === 'auth/unauthorized-domain'
          ? `This domain is not in Firebase Authorized Domains (${code}).`
          : code === 'auth/popup-closed-by-user'
          ? 'Google sign-in popup was closed before finishing.'
          : `Google sign-in failed (${code}).`;
      setLastAuthError(msg);
      pushToast({ title: 'Google sign-in issue', description: msg, variant: 'warning' });
      return false;
    }
  }, [pushToast]);

  const refreshAdminStatus = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    const current = auth.currentUser;
    if (!current) {
      return { ok: false, error: 'Not signed in yet. Sign in first.' };
    }
    try {
      await current.reload();
      await current.getIdToken(true);
      const refreshed = auth.currentUser;
      setFirebaseUser(refreshed);
      const granted = Boolean(refreshed && refreshed.emailVerified && isAdminEmail(refreshed.email));
      if (granted) {
        setLastAuthError('');
        pushToast({ title: 'Admin access verified', description: refreshed?.email || refreshed?.uid || '', variant: 'success' });
        return { ok: true };
      }
      const errMsg = !isAdminEmail(refreshed?.email)
        ? 'This account is not authorized for admin access.'
        : 'Please verify your admin email address first (or sign in with Google) to activate admin access.';
      setLastAuthError(errMsg);
      return { ok: false, error: errMsg };
    } catch (err) {
      const code = (err as { code?: string; message?: string })?.code || (err as { message?: string })?.message || 'unknown';
      const errMsg = `Could not refresh admin status (${code}).`;
      setLastAuthError(errMsg);
      return { ok: false, error: errMsg };
    }
  }, [pushToast]);

  const syncCatalogToFirestore = useCallback(async () => {
    if (!isFirestoreAdmin) {
      pushToast({
        title: 'Admin sign-in required',
        description: 'Sign in with an authorized admin account to publish changes to Firestore.',
        variant: 'warning',
      });
      return;
    }
    try {
      const batch = writeBatch(db);
      for (const product of state.products) {
        batch.set(doc(db, 'products', product.id), {
          ...product,
          updatedAt: new Date().toISOString(),
        });
      }
      for (const promo of state.promoCodes) {
        batch.set(doc(db, 'promoCodes', promo.code), promo);
      }
      batch.set(doc(db, 'settings', 'store'), {
        ...state.settings,
        updatedAt: new Date().toISOString(),
      });
      await batch.commit();
      pushToast({
        title: 'Catalog synced to Firestore',
        description: `${state.products.length} products are now live across all devices.`,
        variant: 'success',
      });
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, 'products');
      } catch {
        pushToast({ title: 'Firestore sync failed', description: 'Check security rules or sign in again.', variant: 'error' });
      }
    }
  }, [isFirestoreAdmin, pushToast, state.products, state.promoCodes, state.settings]);

  const setCurrency = useCallback(
    (currency: CurrencyCode) => {
      commitState((prev) => ({ ...prev, currency }));
      pushToast({ title: `Currency updated to ${currency}`, variant: 'info' });
    },
    [commitState, pushToast]
  );

  const toggleTheme = useCallback(() => {
    commitState((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  }, [commitState]);

  const addToCart = useCallback(
    (productId: string, quantity = 1, openDrawer = true) => {
      const prod = state.products.find((p) => p.id === productId);
      if (!prod) return;
      if (prod.stock <= 0) {
        pushToast({ title: 'Out of stock', description: `${prod.name} is currently unavailable.`, variant: 'warning' });
        return;
      }
      commitState((prev) => {
        const existing = prev.cart.find((item) => item.productId === productId);
        const nextQty = Math.min(prod.stock, (existing?.quantity ?? 0) + quantity);
        const nextCart = existing
          ? prev.cart.map((item) => (item.productId === productId ? { ...item, quantity: nextQty } : item))
          : [...prev.cart, { productId, quantity: Math.min(prod.stock, quantity) }];
        const next = { ...prev, cart: nextCart };
        persistUserToFirestore(next);
        return next;
      });
      pushToast({
        title: 'Added to cart',
        description: `${quantity} × ${prod.name}`,
        variant: 'success',
      });
      if (openDrawer) {
        setCartOpen(true);
      }
    },
    [commitState, persistUserToFirestore, pushToast, state.products]
  );

  const updateCartQuantity = useCallback(
    (productId: string, quantity: number) => {
      const prod = state.products.find((p) => p.id === productId);
      commitState((prev) => {
        const nextCart =
          quantity <= 0
            ? prev.cart.filter((i) => i.productId !== productId)
            : prev.cart.map((i) =>
                i.productId === productId
                  ? { ...i, quantity: prod ? Math.min(Math.max(1, prod.stock), quantity) : quantity }
                  : i
              );
        const next = { ...prev, cart: nextCart };
        persistUserToFirestore(next);
        return next;
      });
    },
    [commitState, persistUserToFirestore, state.products]
  );

  const removeFromCart = useCallback(
    (productId: string) => {
      commitState((prev) => {
        const next = { ...prev, cart: prev.cart.filter((i) => i.productId !== productId) };
        persistUserToFirestore(next);
        return next;
      });
      pushToast({ title: 'Item removed from cart', variant: 'info' });
    },
    [commitState, persistUserToFirestore, pushToast]
  );

  const clearCart = useCallback(() => {
    commitState((prev) => {
      const next = { ...prev, cart: [] };
      persistUserToFirestore(next);
      return next;
    });
  }, [commitState, persistUserToFirestore]);

  const toggleWishlist = useCallback(
    (productId: string) => {
      const prod = state.products.find((p) => p.id === productId);
      let added = false;
      commitState((prev) => {
        const exists = prev.wishlist.includes(productId);
        added = !exists;
        const next = {
          ...prev,
          wishlist: exists ? prev.wishlist.filter((id) => id !== productId) : [...prev.wishlist, productId],
        };
        persistUserToFirestore(next);
        return next;
      });
      pushToast({
        title: added ? 'Saved to wishlist' : 'Removed from wishlist',
        description: prod?.name,
        variant: 'info',
      });
    },
    [commitState, persistUserToFirestore, pushToast, state.products]
  );

  const toggleCompare = useCallback(
    (id: string) => {
      setCompareIds((prev) => {
        if (prev.includes(id)) {
          return prev.filter((item) => item !== id);
        }
        if (prev.length >= 3) {
          pushToast({ title: 'Comparison full', description: 'Compare up to 3 products at once.', variant: 'warning' });
          return prev;
        }
        pushToast({ title: 'Added to compare', variant: 'info' });
        return [...prev, id];
      });
    },
    [pushToast]
  );

  const clearCompare = useCallback(() => setCompareIds([]), []);

  const placeOrder = useCallback(
    (shippingDetails: ShippingDetails, promoCode = ''): Order => {
      const cleanShipping: ShippingDetails = {
        fullName: sanitizeText(shippingDetails.fullName, 80),
        email: sanitizeText(shippingDetails.email, 120),
        phone: sanitizeText(shippingDetails.phone, 40),
        address: sanitizeText(shippingDetails.address, 200),
        city: sanitizeText(shippingDetails.city, 80),
        postalCode: sanitizeText(shippingDetails.postalCode, 20),
        paymentMethod: shippingDetails.paymentMethod === 'COD' ? 'COD' : 'Card',
      };
      if (typeof shippingDetails.deliveryLat === 'number' && Number.isFinite(shippingDetails.deliveryLat)) {
        cleanShipping.deliveryLat = shippingDetails.deliveryLat;
      }
      if (typeof shippingDetails.deliveryLng === 'number' && Number.isFinite(shippingDetails.deliveryLng)) {
        cleanShipping.deliveryLng = shippingDetails.deliveryLng;
      }
      if (shippingDetails.deliveryLocationLabel) {
        cleanShipping.deliveryLocationLabel = sanitizeText(shippingDetails.deliveryLocationLabel, 240);
      }

      const totals = calculateCartTotals(
        state.cart,
        state.products,
        promoCode,
        state.promoCodes,
        state.settings.taxRate,
        state.settings.freeShippingThreshold,
        state.settings.shippingFlatRate
      );

      const items = state.cart
        .map((c) => {
          const p = state.products.find((prod) => prod.id === c.productId);
          if (!p) return null;
          return {
            productId: p.id,
            name: p.name,
            image: p.image,
            price: p.price,
            quantity: c.quantity,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      const newOrder: Order = {
        id: generateOrderId(),
        userEmail: cleanShipping.email,
        items,
        subtotal: totals.subtotal,
        discount: totals.discount,
        tax: totals.tax,
        shipping: totals.shipping,
        total: totals.total,
        promoCode: totals.appliedPromo?.code,
        status: 'Pending',
        shippingDetails: cleanShipping,
        createdAt: new Date().toISOString(),
      };

      commitState((prev) => {
        const next: PersistedStoreState = {
          ...prev,
          orders: [newOrder, ...prev.orders],
          cart: [],
          products: prev.products.map((p) => {
            const ordered = items.find((i) => i.productId === p.id);
            if (!ordered) return p;
            return { ...p, stock: Math.max(0, p.stock - ordered.quantity) };
          }),
          user: {
            ...prev.user,
            name: cleanShipping.fullName || prev.user.name,
            email: cleanShipping.email || prev.user.email,
            phone: cleanShipping.phone || prev.user.phone,
            address: cleanShipping.address || prev.user.address,
            city: cleanShipping.city || prev.user.city,
            postalCode: cleanShipping.postalCode || prev.user.postalCode,
          },
        };
        persistUserToFirestore(next);
        return next;
      });

      if (firebaseUser) {
        const firestoreOrder = {
          ...newOrder,
          userId: firebaseUser.uid,
          updatedAt: new Date().toISOString(),
        };
        if (!firestoreOrder.promoCode) {
          delete firestoreOrder.promoCode;
        }
        setDoc(doc(db, 'orders', newOrder.id), firestoreOrder).catch((error) => {
          try {
            handleFirestoreError(error, OperationType.CREATE, `orders/${newOrder.id}`);
          } catch {
            // stays cached locally
          }
        });
      }

      // Queue transactional Order Confirmation email directly in Firestore /mail (Firebase Trigger Email schema)
      if (/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(cleanShipping.email)) {
        const mailId = `mail-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
        const escapeHtml = (val: string) =>
          val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        const mapLineText =
          typeof cleanShipping.deliveryLat === 'number' && typeof cleanShipping.deliveryLng === 'number'
            ? `\nDelivery Pin: https://www.google.com/maps?q=${cleanShipping.deliveryLat},${cleanShipping.deliveryLng}`
            : '';
        const itemLinesText = items
          .map((i) => `- ${i.quantity}x ${i.name} ($${(i.price * i.quantity).toFixed(2)})`)
          .join('\n');
        const itemRowsHtml = items
          .map(
            (i) =>
              `<tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;">${i.quantity} &times; ${escapeHtml(
                i.name
              )}</td><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;">$${(
                i.price * i.quantity
              ).toFixed(2)}</td></tr>`
          )
          .join('');
        const mailPayload: Record<string, unknown> = {
          id: mailId,
          to: cleanShipping.email,
          orderId: newOrder.id,
          type: 'order_confirmation',
          status: 'queued',
          createdAt: new Date().toISOString(),
          message: {
            subject: `Order Confirmed · ${newOrder.id} — Nerox_shop`.slice(0, 160),
            text: `Hi ${cleanShipping.fullName},\n\nThank you for shopping at Nerox_shop! Your order ${newOrder.id} has been received.\n\nItems:\n${itemLinesText}\n\nSubtotal: $${totals.subtotal.toFixed(2)}\nDiscount: -$${totals.discount.toFixed(2)}\nTax: $${totals.tax.toFixed(2)}\nShipping: $${totals.shipping.toFixed(2)}\nTotal: $${totals.total.toFixed(2)}\n\nShipping to: ${cleanShipping.address}, ${cleanShipping.city} ${cleanShipping.postalCode}${mapLineText}\nPayment: ${cleanShipping.paymentMethod}\n\nTrack your order live: ${window.location.origin}/#/track?id=${encodeURIComponent(newOrder.id)}`.slice(
              0,
              2500
            ),
            html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#090b12;color:#f8fafc;border-radius:16px;"><h2 style="margin:0 0 8px;color:#00F0FF;">Order Confirmed</h2><p style="margin:0 0 18px;color:#cbd5e1;font-size:14px;">Hi ${escapeHtml(
              cleanShipping.fullName
            )}, your order <strong>${escapeHtml(newOrder.id)}</strong> is confirmed and being prepared for dispatch.</p><table style="width:100%;border-collapse:collapse;font-size:13px;color:#f8fafc;background:#111420;padding:12px;border-radius:10px;">${itemRowsHtml}<tr><td style="padding:12px 0 0;font-weight:700;">Total (${escapeHtml(
              cleanShipping.paymentMethod
            )})</td><td style="padding:12px 0 0;text-align:right;font-weight:700;color:#00F0FF;font-family:monospace;">$${totals.total.toFixed(
              2
            )}</td></tr></table><p style="margin:18px 0 0;font-size:12px;color:#94a3b8;">Shipping to: ${escapeHtml(
              cleanShipping.address
            )}, ${escapeHtml(cleanShipping.city)} ${escapeHtml(cleanShipping.postalCode)}</p><p style="margin:14px 0 0;"><a href="${escapeHtml(
              `${window.location.origin}/#/track?id=${encodeURIComponent(newOrder.id)}`
            )}" style="display:inline-block;padding:10px 18px;background:#00F0FF;color:#050508;font-weight:700;font-size:12px;border-radius:8px;text-decoration:none;">Track Order Live</a></p></div>`.slice(0, 6000),
          },
        };
        if (firebaseUser) {
          mailPayload.userId = firebaseUser.uid;
        }
        setDoc(doc(db, 'mail', mailId), mailPayload).catch(() => {
          // Non-blocking: order itself is already confirmed and saved
        });
      }

      setPromoInput('');
      pushToast({
        title: `Order ${newOrder.id} placed`,
        description: `Order summary saved for ${cleanShipping.email}. Track live anytime.`,
        variant: 'success',
      });
      return newOrder;
    },
    [commitState, firebaseUser, persistUserToFirestore, pushToast, state.cart, state.products, state.promoCodes, state.settings]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus) => {
      const updatedAt = new Date().toISOString();
      commitState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status, updatedAt } : o)),
      }));
      if (isFirestoreAdmin) {
        updateDoc(doc(db, 'orders', orderId), {
          status,
          updatedAt,
        }).catch((error) => {
          try {
            handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
          } catch {
            // fallback
          }
        });
      }
      pushToast({
        title: `Order ${orderId} → ${status}`,
        description: isFirestoreAdmin ? 'Synced live via Firestore.' : 'Synced across open tabs.',
        variant: 'success',
      });
    },
    [commitState, isFirestoreAdmin, pushToast]
  );

  const updateOrderTracking = useCallback(
    (
      orderId: string,
      patch: { status?: OrderStatus; courier?: string; trackingNumber?: string; trackingNote?: string }
    ) => {
      const cleanPatch: Record<string, string> = {
        updatedAt: new Date().toISOString(),
      };
      if (patch.status) cleanPatch.status = patch.status;
      if (patch.courier !== undefined) cleanPatch.courier = sanitizeText(patch.courier, 40);
      if (patch.trackingNumber !== undefined) cleanPatch.trackingNumber = sanitizeText(patch.trackingNumber, 64);
      if (patch.trackingNote !== undefined) cleanPatch.trackingNote = sanitizeText(patch.trackingNote, 200);

      commitState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                ...(patch.status ? { status: patch.status } : {}),
                ...(patch.courier !== undefined ? { courier: cleanPatch.courier } : {}),
                ...(patch.trackingNumber !== undefined ? { trackingNumber: cleanPatch.trackingNumber } : {}),
                ...(patch.trackingNote !== undefined ? { trackingNote: cleanPatch.trackingNote } : {}),
                updatedAt: cleanPatch.updatedAt,
              }
            : o
        ),
      }));

      if (isFirestoreAdmin) {
        updateDoc(doc(db, 'orders', orderId), cleanPatch).catch((error) => {
          try {
            handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
          } catch {
            // fallback
          }
        });
      }

      pushToast({
        title: `Tracking updated for ${orderId}`,
        description: cleanPatch.trackingNumber
          ? `${cleanPatch.courier || 'Courier'} · ${cleanPatch.trackingNumber}`
          : 'Live order timeline updated.',
        variant: 'success',
      });
    },
    [commitState, isFirestoreAdmin, pushToast]
  );

  const addProduct = useCallback(
    (productData: Omit<Product, 'id'>): Product => {
      const sanitized: Product = {
        ...productData,
        id: `prod-${Date.now().toString(36)}`,
        name: sanitizeText(productData.name, 120),
        brand: sanitizeText(productData.brand, 60),
        description: sanitizeText(productData.description, 800),
        badge: sanitizeText(productData.badge, 40),
        image: sanitizeImageUrl(productData.image) || INITIAL_PRODUCTS[0].image,
        ...(productData.videoUrl && sanitizeImageUrl(productData.videoUrl)
          ? { videoUrl: sanitizeImageUrl(productData.videoUrl) }
          : {}),
        price: Math.max(1, Number(productData.price) || 1),
        originalPrice: Math.max(Number(productData.originalPrice) || 0, Number(productData.price) || 1),
        stock: Math.max(0, Math.floor(Number(productData.stock) || 0)),
        specs: productData.specs.map((s) => ({
          label: sanitizeText(s.label, 40),
          value: sanitizeText(s.value, 80),
        })),
      };
      commitState((prev) => ({ ...prev, products: [sanitized, ...prev.products] }));
      if (isFirestoreAdmin) {
        setDoc(doc(db, 'products', sanitized.id), {
          ...sanitized,
          source: 'admin-v3',
          updatedAt: new Date().toISOString(),
        }).catch((error) => {
          try {
            handleFirestoreError(error, OperationType.CREATE, `products/${sanitized.id}`);
          } catch {
            // fallback
          }
        });
      }
      pushToast({ title: 'Product added', description: `${sanitized.name} is now live.`, variant: 'success' });
      return sanitized;
    },
    [commitState, isFirestoreAdmin, pushToast]
  );

  const updateProduct = useCallback(
    (id: string, patch: Partial<Product>) => {
      let updated: Product | null = null;
      commitState((prev) => ({
        ...prev,
        products: prev.products.map((p) => {
          if (p.id !== id) return p;
          const cleanVideo = patch.videoUrl !== undefined ? sanitizeImageUrl(patch.videoUrl) : p.videoUrl;
          updated = {
            ...p,
            ...patch,
            name: patch.name !== undefined ? sanitizeText(patch.name, 120) : p.name,
            brand: patch.brand !== undefined ? sanitizeText(patch.brand, 60) : p.brand,
            description: patch.description !== undefined ? sanitizeText(patch.description, 800) : p.description,
            badge: patch.badge !== undefined ? sanitizeText(patch.badge, 40) : p.badge,
            image: patch.image !== undefined ? sanitizeImageUrl(patch.image) || p.image : p.image,
          };
          if (cleanVideo) {
            updated.videoUrl = cleanVideo;
          } else {
            delete updated.videoUrl;
          }
          return updated;
        }),
      }));
      if (isFirestoreAdmin && updated) {
        setDoc(doc(db, 'products', id), {
          ...(updated as Product),
          updatedAt: new Date().toISOString(),
        }).catch((error) => {
          try {
            handleFirestoreError(error, OperationType.UPDATE, `products/${id}`);
          } catch {
            // fallback
          }
        });
      }
      pushToast({ title: 'Product updated', description: 'Changes broadcast to storefront.', variant: 'success' });
    },
    [commitState, isFirestoreAdmin, pushToast]
  );

  const adjustStock = useCallback(
    (id: string, delta: number) => {
      let target: Product | null = null;
      commitState((prev) => ({
        ...prev,
        products: prev.products.map((p) => {
          if (p.id !== id) return p;
          target = { ...p, stock: Math.max(0, p.stock + delta) };
          return target;
        }),
      }));
      if (isFirestoreAdmin && target) {
        setDoc(doc(db, 'products', id), {
          ...(target as Product),
          updatedAt: new Date().toISOString(),
        }).catch((error) => {
          try {
            handleFirestoreError(error, OperationType.UPDATE, `products/${id}`);
          } catch {
            // fallback
          }
        });
      }
    },
    [commitState, isFirestoreAdmin]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
        cart: prev.cart.filter((c) => c.productId !== id),
        wishlist: prev.wishlist.filter((w) => w !== id),
      }));
      if (isFirestoreAdmin) {
        deleteDoc(doc(db, 'products', id)).catch((error) => {
          try {
            handleFirestoreError(error, OperationType.DELETE, `products/${id}`);
          } catch {
            // fallback
          }
        });
      }
      pushToast({ title: 'Product deleted', variant: 'info' });
    },
    [commitState, isFirestoreAdmin, pushToast]
  );

  const addPromoCode = useCallback(
    (codeRaw: string, discountPercent: number): boolean => {
      const code = sanitizeText(codeRaw, 20).toUpperCase().replace(/\s+/g, '');
      const pct = Math.min(80, Math.max(1, Math.round(discountPercent)));
      if (!code || state.promoCodes.some((p) => p.code.toUpperCase() === code)) {
        pushToast({ title: 'Invalid or duplicate promo code', variant: 'warning' });
        return false;
      }
      const promo: PromoCode = { code, discountPercent: pct, active: true };
      commitState((prev) => ({ ...prev, promoCodes: [...prev.promoCodes, promo] }));
      if (isFirestoreAdmin) {
        setDoc(doc(db, 'promoCodes', code), promo).catch((error) => {
          try {
            handleFirestoreError(error, OperationType.CREATE, `promoCodes/${code}`);
          } catch {
            // fallback
          }
        });
      }
      pushToast({ title: `Promo ${code} created (${pct}% off)`, variant: 'success' });
      return true;
    },
    [commitState, isFirestoreAdmin, pushToast, state.promoCodes]
  );

  const deletePromoCode = useCallback(
    (code: string) => {
      commitState((prev) => ({
        ...prev,
        promoCodes: prev.promoCodes.filter((p) => p.code !== code),
      }));
      if (isFirestoreAdmin) {
        deleteDoc(doc(db, 'promoCodes', code)).catch((error) => {
          try {
            handleFirestoreError(error, OperationType.DELETE, `promoCodes/${code}`);
          } catch {
            // fallback
          }
        });
      }
      pushToast({ title: `Promo ${code} removed`, variant: 'info' });
    },
    [commitState, isFirestoreAdmin, pushToast]
  );

  const togglePromoCode = useCallback(
    (code: string) => {
      let updated: PromoCode | null = null;
      commitState((prev) => ({
        ...prev,
        promoCodes: prev.promoCodes.map((p) => {
          if (p.code !== code) return p;
          updated = { ...p, active: !p.active };
          return updated;
        }),
      }));
      if (isFirestoreAdmin && updated) {
        setDoc(doc(db, 'promoCodes', code), updated as PromoCode).catch((error) => {
          try {
            handleFirestoreError(error, OperationType.UPDATE, `promoCodes/${code}`);
          } catch {
            // fallback
          }
        });
      }
    },
    [commitState, isFirestoreAdmin]
  );

  const updateSettings = useCallback(
    (patch: Partial<StoreSettings>) => {
      let nextSettings: StoreSettings | null = null;
      commitState((prev) => {
        nextSettings = { ...prev.settings, ...patch };
        return { ...prev, settings: nextSettings };
      });
      if (isFirestoreAdmin && nextSettings) {
        setDoc(doc(db, 'settings', 'store'), {
          ...(nextSettings as StoreSettings),
          updatedAt: new Date().toISOString(),
        }).catch((error) => {
          try {
            handleFirestoreError(error, OperationType.UPDATE, 'settings/store');
          } catch {
            // fallback
          }
        });
      }
      pushToast({ title: 'Store settings saved', variant: 'success' });
    },
    [commitState, isFirestoreAdmin, pushToast]
  );

  const updateUserProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      commitState((prev) => {
        const next: PersistedStoreState = {
          ...prev,
          user: {
            ...prev.user,
            ...patch,
            name: patch.name !== undefined ? sanitizeText(patch.name, 80) : prev.user.name,
            username: patch.username !== undefined ? sanitizeText(patch.username, 40).replace(/[^a-zA-Z0-9._-]/g, '') : prev.user.username,
            email: patch.email !== undefined ? sanitizeText(patch.email, 120) : prev.user.email,
            phone: patch.phone !== undefined ? sanitizeText(patch.phone, 40) : prev.user.phone,
            address: patch.address !== undefined ? sanitizeText(patch.address, 200) : prev.user.address,
            city: patch.city !== undefined ? sanitizeText(patch.city, 80) : prev.user.city,
            postalCode: patch.postalCode !== undefined ? sanitizeText(patch.postalCode, 20) : prev.user.postalCode,
          },
        };
        persistUserToFirestore(next);
        return next;
      });
    },
    [commitState, persistUserToFirestore]
  );

  const registerWithEmailPassword = useCallback(
    async ({
      name,
      username,
      email,
      password,
    }: {
      name?: string;
      username: string;
      email: string;
      password: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      const cleanEmail = sanitizeText(email, 120).toLowerCase();
      const cleanUsername = sanitizeText(username, 40).replace(/[^a-zA-Z0-9._-]/g, '').toLowerCase();
      const resolvedDisplay = sanitizeText(name || '', 80) || cleanUsername || cleanEmail.split('@')[0];
      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: resolvedDisplay }).catch(() => {});
        const nowIso = new Date().toISOString();
        const freshAccount = {
          userId: cred.user.uid,
          name: resolvedDisplay,
          username: cleanUsername || cleanEmail.split('@')[0],
          email: cleanEmail,
          phone: '',
          address: '',
          city: '',
          postalCode: '',
          wishlist: [] as string[],
          cart: [] as CartItem[],
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        await setDoc(doc(db, 'users', cred.user.uid), freshAccount);
        commitState((prev) => ({
          ...prev,
          user: {
            name: freshAccount.name,
            username: freshAccount.username,
            email: freshAccount.email,
            phone: '',
            address: '',
            city: '',
            postalCode: '',
            isAuthenticated: true,
          },
          orders: [],
          wishlist: [],
          cart: [],
        }));
        // Queue a welcome email record in Firestore /mail (picked up when Firebase Trigger Email is installed)
        const mailId = `welcome-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
        void setDoc(doc(db, 'mail', mailId), {
          id: mailId,
          userId: cred.user.uid,
          to: cleanEmail,
          type: 'welcome',
          status: 'queued',
          createdAt: nowIso,
          message: {
            subject: `Welcome to nerox-shop-newgen, @${freshAccount.username}`,
            text: `Hi @${freshAccount.username},\n\nWelcome to nerox-shop-newgen! Your account is now active and ready for orders, wishlist sync, and live order tracking.`,
            html: `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:28px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;color:#0F172A;"><p style="margin:0 0 12px;font-weight:700;">nerox-shop-newgen</p><h1 style="margin:0 0 10px;font-size:20px;">Welcome, @${freshAccount.username}</h1><p style="margin:0;font-size:14px;line-height:1.6;color:#475569;">Your account is now active and ready for orders, saved wishlists, and live order tracking.</p></div>`,
          },
        }).catch(() => {});

        pushToast({
          title: 'Account created',
          description: `Welcome, @${freshAccount.username}. Your account is ready.`,
          variant: 'success',
        });
        return { ok: true };
      } catch (err) {
        return { ok: false, error: formatAuthError(err) };
      }
    },
    [commitState, pushToast]
  );

  const loginWithEmailPassword = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const cleanEmail = sanitizeText(email, 120).toLowerCase();
      try {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        commitState((prev) => ({
          ...prev,
          user: {
            ...prev.user,
            name: cred.user.displayName || prev.user.name || cleanEmail.split('@')[0],
            email: cred.user.email || cleanEmail,
            isAuthenticated: true,
          },
        }));
        pushToast({
          title: 'Signed in successfully',
          description: `Welcome back, ${cred.user.displayName || cleanEmail}.`,
          variant: 'success',
        });
        return { ok: true };
      } catch (err) {
        return { ok: false, error: formatAuthError(err) };
      }
    },
    [commitState, pushToast]
  );

  const resetCustomerPassword = useCallback(
    async (email: string): Promise<{ ok: boolean; error?: string }> => {
      const normalized = sanitizeText(email, 160).toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(normalized)) {
        return { ok: false, error: 'Enter a valid email address first.' };
      }
      try {
        await sendPasswordResetEmail(auth, normalized);
        pushToast({
          title: 'Password reset link sent',
          description: `Check ${normalized} (including spam/promotions) for your reset email.`,
          variant: 'success',
        });
        return { ok: true };
      } catch (err) {
        return { ok: false, error: formatAuthError(err) };
      }
    },
    [pushToast]
  );

  const resendVerificationEmail = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (!auth.currentUser) {
      return { ok: false, error: 'Sign in first to resend your verification email.' };
    }
    try {
      await sendEmailVerification(auth.currentUser);
      pushToast({
        title: 'Verification link sent',
        description: `Check ${auth.currentUser.email || 'your inbox'} (including spam/junk) and click the link.`,
        variant: 'success',
      });
      return { ok: true };
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const msg =
        code === 'auth/too-many-requests'
          ? 'Verification email was just sent. Please wait a minute before trying again.'
          : 'Could not send verification email right now. Please try again in a moment.';
      return { ok: false, error: msg };
    }
  }, [pushToast]);

  const refreshEmailVerification = useCallback(async (): Promise<{ verified: boolean }> => {
    if (!auth.currentUser) return { verified: false };
    try {
      await reload(auth.currentUser);
      await auth.currentUser.getIdToken(true);
      const isNowVerified = Boolean(auth.currentUser.emailVerified);
      setFirebaseUser(auth.currentUser);
      pushToast({
        title: isNowVerified ? 'Email verified' : 'Still waiting for verification',
        description: isNowVerified
          ? 'Your account email is now verified.'
          : 'Open the link sent to your inbox, then tap Refresh again.',
        variant: isNowVerified ? 'success' : 'info',
      });
      return { verified: isNowVerified };
    } catch {
      return { verified: Boolean(auth.currentUser.emailVerified) };
    }
  }, [pushToast]);

  const completeEmailAuth = useCallback(
    ({
      email,
      name,
      username,
      isNewAccount,
    }: {
      email: string;
      name?: string;
      username?: string;
      isNewAccount: boolean;
    }) => {
      const cleanEmail = sanitizeText(email, 120).toLowerCase();
      const cleanName = sanitizeText(name || '', 80);
      const cleanUsername = sanitizeText(username || '', 40).replace(/[^a-zA-Z0-9._-]/g, '').toLowerCase();
      commitState((prev) => {
        const switchingAccount =
          isNewAccount ||
          (prev.user.email && prev.user.email.trim().toLowerCase() !== cleanEmail);
        const nextUser: UserProfile = switchingAccount
          ? {
              name: cleanName || cleanEmail.split('@')[0],
              username: cleanUsername || cleanEmail.split('@')[0],
              email: cleanEmail,
              phone: '',
              address: '',
              city: '',
              postalCode: '',
              isAuthenticated: true,
            }
          : {
              ...prev.user,
              name: cleanName || prev.user.name || cleanEmail.split('@')[0],
              username: cleanUsername || prev.user.username || cleanEmail.split('@')[0],
              email: cleanEmail,
              isAuthenticated: true,
            };
        return {
          ...prev,
          user: nextUser,
          orders: isNewAccount
            ? []
            : switchingAccount
            ? prev.orders.filter((o) => o.userEmail.trim().toLowerCase() === cleanEmail)
            : prev.orders,
          wishlist: isNewAccount ? [] : prev.wishlist,
          cart: isNewAccount ? [] : prev.cart,
        };
      });
    },
    [commitState]
  );

  const signOutUser = useCallback(() => {
    void fbSignOut(auth).catch(() => {});
    commitState((prev) => ({
      ...prev,
      user: DEFAULT_USER,
      orders: [],
      wishlist: [],
      cart: [],
    }));
    pushToast({ title: 'Signed out', variant: 'info' });
  }, [commitState, pushToast]);

  const resetDemoData = useCallback(() => {
    commitState((prev) => ({
      ...DEFAULT_PERSISTED_STATE,
      theme: prev.theme,
      currency: prev.currency,
    }));
    pushToast({
      title: 'Catalog restored',
      description: `All ${INITIAL_PRODUCTS.length} products and promo codes reset.`,
      variant: 'success',
    });
  }, [commitState, pushToast]);

  const loginAdminWithEmail = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ ok: boolean; error?: string }> => {
      setLastAuthError('');
      const normalized = email.trim().toLowerCase();
      if (!isAdminEmail(normalized)) {
        return { ok: false, error: 'This account is not authorized for admin access.' };
      }
      try {
        const cred = await signInWithEmailAndPassword(auth, normalized, password);
        await cred.user.getIdToken(true);
        if (!cred.user.emailVerified) {
          const detail =
            'Your admin email is not verified yet in Firebase Authentication. Verify your email or sign in with Google to activate admin access.';
          setLastAuthError(detail);
          return {
            ok: false,
            error: detail,
          };
        }
        pushToast({
          title: 'Admin access granted',
          description: `Real-time sync active for ${cred.user.email}.`,
          variant: 'success',
        });
        return { ok: true };
      } catch (err) {
        const formatted = formatAuthError(err);
        const rawCode = (err as { code?: string })?.code;
        const msg = rawCode ? `${formatted} [${rawCode}]` : formatted;
        setLastAuthError(msg);
        return { ok: false, error: msg };
      }
    },
    [pushToast]
  );

  const resetAdminPassword = useCallback(
    async (email: string): Promise<{ ok: boolean; error?: string }> => {
      const normalized = email.trim().toLowerCase();
      if (!normalized.includes('@')) {
        return { ok: false, error: 'Enter your admin email first.' };
      }
      try {
        await sendPasswordResetEmail(auth, normalized);
        pushToast({
          title: 'Password reset link sent',
          description: `Check ${normalized} for instructions.`,
          variant: 'info',
        });
        return { ok: true };
      } catch (err) {
        return { ok: false, error: formatAuthError(err) };
      }
    },
    [pushToast]
  );

  const logoutAdmin = useCallback(() => {
    void fbSignOut(auth).catch(() => {});
    commitState((prev) => ({ ...prev, user: { ...prev.user, isAuthenticated: false } }));
    pushToast({ title: 'Signed out of admin panel', variant: 'info' });
  }, [commitState, pushToast]);

  const dispatchOtpChallenge = useCallback(
    async (title: string, destination: string, onSuccess: () => void) => {
      const cleanDest = sanitizeText(destination, 120).toLowerCase();
      const safeTitle = sanitizeText(title, 80);

      setOtpRequest({
        isOpen: true,
        title: safeTitle,
        destination: cleanDest,
        challengeToken: '',
        emailSent: false,
        isSending: true,
        isVerifying: false,
        senderDomain: 'nerox-shop-newgen',
        onSuccess,
      });

      const isValidEmail = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(cleanDest);
      if (!isValidEmail) {
        setOtpRequest((prev) =>
          prev
            ? {
                ...prev,
                isSending: false,
                emailSent: false,
                notice: 'Please enter a valid email address to receive your verification code.',
              }
            : null
        );
        return;
      }

      // Send real 6-digit verification email immediately via backend (Resend transactional)
      try {
        const resp = await fetch('/.netlify/functions/send-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanDest, purpose: safeTitle }),
        });
        const data = (await resp.json().catch(() => ({}))) as {
          ok?: boolean;
          sent?: boolean;
          sender?: string;
          challengeToken?: string;
          error?: string;
        };

        if (resp.ok && data.ok && data.sent && data.challengeToken) {
          // Record a redacted audit entry in background (never blocks delivery, never stores plaintext code)
          const mailId = `otp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
          void setDoc(doc(db, 'mail', mailId), {
            id: mailId,
            to: cleanDest,
            type: 'otp_verification',
            status: 'queued',
            createdAt: new Date().toISOString(),
            message: {
              subject: `${safeTitle} — nerox-shop-newgen`.slice(0, 160),
              text: `Verification code dispatched to ${cleanDest} from nerox-shop-newgen.`.slice(0, 2500),
              html: `<p>Verification code dispatched to ${cleanDest} from nerox-shop-newgen.</p>`.slice(0, 6000),
            },
          }).catch(() => {});

          setOtpRequest((prev) =>
            prev
              ? {
                  ...prev,
                  isSending: false,
                  emailSent: true,
                  challengeToken: data.challengeToken!,
                  senderDomain: data.sender || 'nerox-shop-newgen',
                  notice: undefined,
                }
              : null
          );

          pushToast({
            title: 'Verification code sent',
            description: `Check ${cleanDest} for your 6-digit code from nerox-shop-newgen.`,
            variant: 'info',
          });
          return;
        }

        const errMsg =
          data.error ||
          'Could not send the verification email right now. Please check the email address and try again.';
        setOtpRequest((prev) =>
          prev
            ? {
                ...prev,
                isSending: false,
                emailSent: false,
                challengeToken: '',
                senderDomain: 'nerox-shop-newgen',
                notice: errMsg,
              }
            : null
        );
      } catch {
        setOtpRequest((prev) =>
          prev
            ? {
                ...prev,
                isSending: false,
                emailSent: false,
                challengeToken: '',
                senderDomain: 'nerox-shop-newgen',
                notice: 'Network issue while sending the verification code. Please try again.',
              }
            : null
        );
      }
    },
    [pushToast]
  );

  const requestOtp = useCallback(
    (title: string, destination: string, onSuccess: () => void) => {
      void dispatchOtpChallenge(title, destination, onSuccess);
    },
    [dispatchOtpChallenge]
  );

  const verifyOtp = useCallback(
    async (code: string): Promise<{ ok: boolean; error?: string }> => {
      if (!otpRequest) return { ok: false, error: 'No active verification session.' };
      const cleaned = code.replace(/\D/g, '').slice(0, 6);
      if (cleaned.length !== 6) {
        return { ok: false, error: 'Enter all 6 verification digits.' };
      }
      if (!otpRequest.challengeToken) {
        return { ok: false, error: 'Request a new verification code first.' };
      }

      setOtpRequest((prev) => (prev ? { ...prev, isVerifying: true } : null));

      try {
        const resp = await fetch('/.netlify/functions/verify-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: otpRequest.destination,
            code: cleaned,
            challengeToken: otpRequest.challengeToken,
          }),
        });
        const data = (await resp.json().catch(() => ({}))) as { ok?: boolean; verified?: boolean; error?: string };
        if (resp.ok && data.ok && data.verified) {
          const callback = otpRequest.onSuccess;
          setOtpRequest(null);
          callback();
          return { ok: true };
        }
        setOtpRequest((prev) => (prev ? { ...prev, isVerifying: false } : null));
        return { ok: false, error: data.error || 'Incorrect verification code.' };
      } catch {
        setOtpRequest((prev) => (prev ? { ...prev, isVerifying: false } : null));
        return { ok: false, error: 'Connection interrupted while verifying code. Please retry.' };
      }
    },
    [otpRequest]
  );

  const resendOtp = useCallback(async () => {
    if (!otpRequest) return;
    await dispatchOtpChallenge(otpRequest.title, otpRequest.destination, otpRequest.onSuccess);
  }, [dispatchOtpChallenge, otpRequest]);

  const cancelOtp = useCallback(() => {
    setOtpRequest(null);
  }, []);

  const cartCount = useMemo(
    () => state.cart.reduce((sum, item) => sum + item.quantity, 0),
    [state.cart]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      products: state.products,
      orders: state.orders,
      promoCodes: state.promoCodes,
      settings: state.settings,
      user: state.user,
      firebaseUser,
      authReady,
      isFirestoreAdmin,
      cloudSyncStatus,
      lastAuthError,
      signInWithGoogle,
      refreshAdminStatus,
      syncCatalogToFirestore,
      wishlist: state.wishlist,
      cart: state.cart,
      promoInput,
      setPromoInput,
      currency: state.currency,
      setCurrency,
      theme: state.theme,
      toggleTheme,
      isCartOpen,
      setCartOpen,
      isSearchOpen,
      setSearchOpen,
      selectedProductId,
      setSelectedProductId,
      inspect3DProductId,
      setInspect3DProductId,
      compareIds,
      toggleCompare,
      clearCompare,
      isCompareOpen,
      setCompareOpen,
      isAdminAuthenticated,
      loginAdminWithEmail,
      resetAdminPassword,
      logoutAdmin,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
      placeOrder,
      updateOrderStatus,
      updateOrderTracking,
      addProduct,
      updateProduct,
      adjustStock,
      deleteProduct,
      addPromoCode,
      deletePromoCode,
      togglePromoCode,
      updateSettings,
      updateUserProfile,
      registerWithEmailPassword,
      loginWithEmailPassword,
      resetCustomerPassword,
      resendVerificationEmail,
      refreshEmailVerification,
      completeEmailAuth,
      signOutUser,
      resetDemoData,
      toasts,
      pushToast,
      dismissToast,
      otpRequest,
      requestOtp,
      verifyOtp,
      resendOtp,
      cancelOtp,
      cartCount,
    }),
    [
      state,
      firebaseUser,
      authReady,
      isFirestoreAdmin,
      cloudSyncStatus,
      lastAuthError,
      signInWithGoogle,
      refreshAdminStatus,
      syncCatalogToFirestore,
      promoInput,
      setCurrency,
      toggleTheme,
      isCartOpen,
      isSearchOpen,
      selectedProductId,
      inspect3DProductId,
      compareIds,
      toggleCompare,
      clearCompare,
      isCompareOpen,
      isAdminAuthenticated,
      loginAdminWithEmail,
      resetAdminPassword,
      logoutAdmin,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
      placeOrder,
      updateOrderStatus,
      updateOrderTracking,
      addProduct,
      updateProduct,
      adjustStock,
      deleteProduct,
      addPromoCode,
      deletePromoCode,
      togglePromoCode,
      updateSettings,
      updateUserProfile,
      registerWithEmailPassword,
      loginWithEmailPassword,
      resetCustomerPassword,
      resendVerificationEmail,
      refreshEmailVerification,
      completeEmailAuth,
      signOutUser,
      resetDemoData,
      toasts,
      pushToast,
      dismissToast,
      otpRequest,
      requestOtp,
      verifyOtp,
      resendOtp,
      cancelOtp,
      cartCount,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
