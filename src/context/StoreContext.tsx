import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { INITIAL_ORDERS, INITIAL_PRODUCTS, INITIAL_PROMO_CODES, INITIAL_SETTINGS } from '../data/products';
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

const STORAGE_KEY = 'nerox_shop_state_v1';
const SYNC_CHANNEL = 'nerox_shop_sync';
export const ADMIN_EMAILS = ['abdullahh73838@gmail.com'];

export function isAdminEmail(email?: string | null): boolean {
  return Boolean(email && ADMIN_EMAILS.includes(email.trim().toLowerCase()));
}

function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Use Continue with Google or check your credentials in Firebase Console.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is disabled in Firebase Authentication. Enable it in Firebase Console or use Continue with Google.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a minute and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    default:
      return 'Sign-in failed. Check your credentials and try again.';
  }
}

const DEFAULT_USER: UserProfile = {
  name: 'Alex Morgan',
  email: 'alex.morgan@neroxshop.com',
  phone: '+1 (415) 555-0194',
  address: '420 Mission St, Suite 900',
  city: 'San Francisco',
  postalCode: '94105',
  isAuthenticated: false,
};

const DEFAULT_PERSISTED_STATE: PersistedStoreState = {
  products: INITIAL_PRODUCTS,
  orders: INITIAL_ORDERS,
  promoCodes: INITIAL_PROMO_CODES,
  settings: INITIAL_SETTINGS,
  user: DEFAULT_USER,
  wishlist: ['zenith-aero-x16', 'acoustik-studio-one'],
  cart: [{ productId: 'zenith-aero-x16', quantity: 1 }],
  currency: 'USD',
  theme: 'dark',
};

function loadInitialState(): PersistedStoreState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedStoreState>;
    return {
      products:
        Array.isArray(parsed.products) && parsed.products.length > 0
          ? mergeCatalogProducts(INITIAL_PRODUCTS, parsed.products)
          : INITIAL_PRODUCTS,
      orders: Array.isArray(parsed.orders) ? parsed.orders : INITIAL_ORDERS,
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
  expectedCode: string;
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
  addProduct: (product: Omit<Product, 'id'>) => Product;
  updateProduct: (id: string, patch: Partial<Product>) => void;
  adjustStock: (id: string, delta: number) => void;
  deleteProduct: (id: string) => void;
  addPromoCode: (code: string, discountPercent: number) => boolean;
  deletePromoCode: (code: string) => void;
  togglePromoCode: (code: string) => void;
  updateSettings: (patch: Partial<StoreSettings>) => void;
  updateUserProfile: (patch: Partial<UserProfile>) => void;
  signOutUser: () => void;
  resetDemoData: () => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  otpRequest: OtpRequestState | null;
  requestOtp: (title: string, destination: string, onSuccess: () => void) => void;
  verifyOtp: (code: string) => boolean;
  resendOtp: () => void;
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
  const [compareIds, setCompareIds] = useState<string[]>(['zenith-aero-x16', 'zenith-blade-14']);
  const [isCompareOpen, setCompareOpen] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'synced' | 'guest' | 'offline'>('guest');
  const [isAdminDocMember, setAdminDocMember] = useState(false);
  const [lastAuthError, setLastAuthError] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [otpRequest, setOtpRequest] = useState<OtpRequestState | null>(null);

  const senderIdRef = useRef(`tab-${Math.random().toString(36).slice(2, 10)}`);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const isFirestoreAdmin = Boolean(
    firebaseUser && ((firebaseUser.emailVerified && isAdminEmail(firebaseUser.email)) || isAdminDocMember)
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
        setAdminDocMember(false);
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

  // Optional Firestore /admins/{uid} lookup for direct UID-based admin accounts
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setAdminDocMember(false);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'admins', firebaseUser.uid),
      (snap) => {
        setAdminDocMember(snap.exists());
      },
      () => {
        setAdminDocMember(false);
      }
    );
    return unsub;
  }, [authReady, firebaseUser]);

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
        const remoteProducts = snapshot.docs.map((d) => d.data() as Product);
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
      (firebaseUser.emailVerified && isAdminEmail(firebaseUser.email)) || isAdminDocMember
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
          orders: isAdminUser || !snapshot.empty ? remoteOrders : prev.orders,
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
  }, [authReady, firebaseUser, isAdminDocMember, commitState]);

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
      if (!firebaseUser || !firebaseUser.emailVerified) return;
      const uid = firebaseUser.uid;
      const payload = {
        userId: uid,
        name: sanitizeText(nextState.user.name, 80) || 'Customer',
        email: sanitizeText(nextState.user.email, 160),
        phone: sanitizeText(nextState.user.phone, 40),
        address: sanitizeText(nextState.user.address, 200),
        city: sanitizeText(nextState.user.city, 80),
        postalCode: sanitizeText(nextState.user.postalCode, 20),
        wishlist: nextState.wishlist.slice(0, 100),
        cart: nextState.cart.slice(0, 50),
        updatedAt: new Date().toISOString(),
      };
      setDoc(doc(db, 'users', uid), payload).catch((error) => {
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
      setFirebaseUser(auth.currentUser);
      const snap = await getDocFromServer(doc(db, 'admins', current.uid));
      const exists = snap.exists();
      setAdminDocMember(exists);
      const granted = Boolean((current.emailVerified && isAdminEmail(current.email)) || exists);
      if (granted) {
        setLastAuthError('');
        pushToast({ title: 'Admin access verified', description: current.email || current.uid, variant: 'success' });
        return { ok: true };
      }
      const errMsg = `Signed in as ${current.email} (UID: ${current.uid}, emailVerified: ${current.emailVerified}), but no document exists at /admins/${current.uid} in database "${firebaseConfig.firestoreDatabaseId}".`;
      setLastAuthError(errMsg);
      return { ok: false, error: errMsg };
    } catch (err) {
      const code = (err as { code?: string; message?: string })?.code || (err as { message?: string })?.message || 'unknown';
      const errMsg = `Could not check /admins/${current.uid} (${code}).`;
      setLastAuthError(errMsg);
      return { ok: false, error: errMsg };
    }
  }, [pushToast]);

  const syncCatalogToFirestore = useCallback(async () => {
    if (!isFirestoreAdmin) {
      pushToast({
        title: 'Admin sign-in required',
        description: `Sign in with a verified admin account (${ADMIN_EMAILS.join(' or ')}) to publish to Firestore.`,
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

      if (firebaseUser && firebaseUser.emailVerified) {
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

      setPromoInput('');
      pushToast({
        title: `Order ${newOrder.id} placed`,
        description: firebaseUser ? 'Synced to Firestore in real time.' : 'Saved to your account history.',
        variant: 'success',
      });
      return newOrder;
    },
    [commitState, firebaseUser, persistUserToFirestore, pushToast, state.cart, state.products, state.promoCodes, state.settings]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus) => {
      commitState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status } : o)),
      }));
      if (isFirestoreAdmin) {
        updateDoc(doc(db, 'orders', orderId), {
          status,
          updatedAt: new Date().toISOString(),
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
          updated = {
            ...p,
            ...patch,
            name: patch.name !== undefined ? sanitizeText(patch.name, 120) : p.name,
            brand: patch.brand !== undefined ? sanitizeText(patch.brand, 60) : p.brand,
            description: patch.description !== undefined ? sanitizeText(patch.description, 800) : p.description,
            badge: patch.badge !== undefined ? sanitizeText(patch.badge, 40) : p.badge,
            image: patch.image !== undefined ? sanitizeImageUrl(patch.image) || p.image : p.image,
          };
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

  const signOutUser = useCallback(() => {
    void fbSignOut(auth).catch(() => {});
    commitState((prev) => ({ ...prev, user: { ...prev.user, isAuthenticated: false } }));
    pushToast({ title: 'Signed out', variant: 'info' });
  }, [commitState, pushToast]);

  const resetDemoData = useCallback(() => {
    commitState((prev) => ({
      ...DEFAULT_PERSISTED_STATE,
      theme: prev.theme,
      currency: prev.currency,
    }));
    pushToast({
      title: 'Demo catalog restored',
      description: `All ${INITIAL_PRODUCTS.length} products and sample orders reset.`,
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
        return { ok: false, error: `Only ${ADMIN_EMAILS[0]} is authorized for admin access.` };
      }
      try {
        const cred = await signInWithEmailAndPassword(auth, normalized, password);
        await cred.user.getIdToken(true);
        let hasAdminDoc = false;
        let docError = '';
        try {
          const snap = await getDocFromServer(doc(db, 'admins', cred.user.uid));
          hasAdminDoc = snap.exists();
        } catch (err) {
          docError = (err as { code?: string; message?: string })?.code || (err as { message?: string })?.message || 'read-error';
        }
        if (!cred.user.emailVerified && !hasAdminDoc) {
          const detail = docError
            ? `Failed reading /admins/${cred.user.uid}: ${docError}`
            : `No document found at /admins/${cred.user.uid} in database "${firebaseConfig.firestoreDatabaseId}".`;
          setLastAuthError(detail);
          return {
            ok: false,
            error: detail,
          };
        }
        setAdminDocMember(hasAdminDoc);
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

  const sendOtpToast = useCallback(
    (destination: string, code: string) => {
      pushToast({
        title: 'Verification Code',
        description: `6-digit code generated for ${destination}`,
        variant: 'otp',
        otpCode: code,
      });
    },
    [pushToast]
  );

  const requestOtp = useCallback(
    (title: string, destination: string, onSuccess: () => void) => {
      const code = generateOtpCode();
      setOtpRequest({
        isOpen: true,
        title,
        destination: sanitizeText(destination, 120),
        expectedCode: code,
        onSuccess,
      });
      sendOtpToast(destination, code);
    },
    [sendOtpToast]
  );

  const verifyOtp = useCallback(
    (code: string): boolean => {
      if (!otpRequest) return false;
      if (code.trim() === otpRequest.expectedCode) {
        const callback = otpRequest.onSuccess;
        setOtpRequest(null);
        callback();
        return true;
      }
      return false;
    },
    [otpRequest]
  );

  const resendOtp = useCallback(() => {
    if (!otpRequest) return;
    const code = generateOtpCode();
    setOtpRequest((prev) => (prev ? { ...prev, expectedCode: code } : null));
    sendOtpToast(otpRequest.destination, code);
  }, [otpRequest, sendOtpToast]);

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
      addProduct,
      updateProduct,
      adjustStock,
      deleteProduct,
      addPromoCode,
      deletePromoCode,
      togglePromoCode,
      updateSettings,
      updateUserProfile,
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
      addProduct,
      updateProduct,
      adjustStock,
      deleteProduct,
      addPromoCode,
      deletePromoCode,
      togglePromoCode,
      updateSettings,
      updateUserProfile,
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
