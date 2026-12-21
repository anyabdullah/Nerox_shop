export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'PKR';

export type ProductCategory =
  | 'Smartphones'
  | 'Laptops & Ultrabooks'
  | 'Gaming PCs & Rigs'
  | 'Tablets & iPads'
  | 'Smartwatches & Wearables'
  | 'Wireless Audio & Earbuds'
  | 'Headphones & Studio Gear'
  | 'Cameras & Drones'
  | 'Gaming Consoles & Controllers'
  | 'PC Components (GPUs, CPUs, SSDs)'
  | 'Monitors & Displays'
  | 'Keyboards & Mice'
  | 'Smart Home & IoT'
  | 'Chargers, Power Banks & Cables'
  | 'Tech Accessories & Bags';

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
  shippingDetails: ShippingDetails;
  createdAt: string;
}

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  isAuthenticated: boolean;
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
  otpCode?: string;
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
