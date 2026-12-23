export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'PKR';

export type ProductCategory =
  | 'Laptops & Ultrabooks'
  | 'Gaming PCs & Workstations'
  | 'Smartphones & Foldables'
  | 'Tablets & E-Readers'
  | 'Smartwatches & Wearables'
  | 'Gaming Consoles & Handhelds'
  | 'PC Components (GPUs, CPUs & Storage)'
  | 'Audio & Headphones'
  | 'Keyboards, Mice & Monitors'
  | 'Accessories, Power & Smart Gear';

export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: ProductCategory;
  price: number;
  originalPrice: number;
  stock: number;
  rating: number;
  reviewsCount: number;
  image: string;
  specs: ProductSpec[];
  description: string;
  isFeatured: boolean;
  isNew: boolean;
  badge: string;
  videoUrl?: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export type OrderStatus = 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled';

export interface OrderItem {
  productId: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
}

export interface ShippingDetails {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  paymentMethod: 'Card' | 'COD';
  deliveryLat?: number;
  deliveryLng?: number;
  deliveryLocationLabel?: string;
}

export interface Order {
  id: string;
  userEmail: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  tax: number;
  shipping: number;
  total: number;
  promoCode?: string;
  status: OrderStatus;
  courier?: string;
  trackingNumber?: string;
  trackingNote?: string;
  shippingDetails: ShippingDetails;
  createdAt: string;
  updatedAt?: string;
}

export interface UserProfile {
  name: string;
  username?: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  isAuthenticated: boolean;
}

export interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  helpfulCount: number;
  createdAt: string;
}

export interface PromoCode {
  code: string;
  discountPercent: number;
  active: boolean;
}

export interface StoreSettings {
  requireOtpForCheckout: boolean;
  requireOtpForLogin: boolean;
  taxRate: number;
  freeShippingThreshold: number;
  shippingFlatRate: number;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'info' | 'success' | 'warning' | 'error' | 'otp';
}

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating' | 'newest';

export interface ProductFilterState {
  search: string;
  category: ProductCategory | 'All';
  brand: string;
  maxPrice: number;
  inStockOnly: boolean;
  sortBy: SortOption;
}

export interface SyncMessage {
  type: 'STATE_UPDATE';
  payload: PersistedStoreState;
  timestamp: number;
  senderId: string;
}

export interface PersistedStoreState {
  products: Product[];
  orders: Order[];
  promoCodes: PromoCode[];
  settings: StoreSettings;
  user: UserProfile;
  wishlist: string[];
  cart: CartItem[];
  currency: CurrencyCode;
  theme: 'dark' | 'light';
}
