# MASTER PROMPT: Nerox_shop — Next-Gen Tech E-Commerce Platform

Build a complete, production-ready, dark-mode futuristic tech e-commerce web application called **Nerox_shop** with the tagline **"Next-Gen Tech. Delivered."**

## 1. CRITICAL ARCHITECTURE & DIRECT NETLIFY ZIP DEPLOYMENT (NO GITHUB REQUIRED)
- **100% Client-Side Single-Page App (SPA):** Do NOT create any Netlify Functions, Express servers, backend API routes, or external environment variable dependencies (`process.env`).
- **Direct ZIP Upload Ready:** Include a `public/_redirects` file containing `/* /index.html 200` and configure Vite cleanly so that running `npm run build` outputs a standalone `dist/` folder that can be dragged and dropped directly onto Netlify without GitHub.
- **Tech Stack:** React 18, TypeScript, Vite, Tailwind CSS, React Router (`HashRouter`), Framer Motion, `lucide-react`, and `recharts`.
- **Real-Time State & Cross-Tab Sync:** Use React Context + `localStorage` persistence + `BroadcastChannel('nerox_shop_sync')` so any change made in the **Admin Panel** (adding/editing/deleting products, changing prices/stock, updating order status) immediately updates the **User Storefront** in real time across tabs/windows without refreshing.
- **Strict File Integrity:** Ensure `index.html`, `src/main.tsx`, `src/App.tsx`, `vite.config.ts`, `package.json`, and all imports exist with exact matching paths and zero TypeScript errors.
- **Mobile-First Responsive Design:** Every screen, navigation bar, product grid, modal, and admin table must look crisp and function smoothly on both mobile screens and desktop monitors.

---

## 2. VISUAL IDENTITY, UI/UX & CURATED IMAGES
- **Theme:** Ultra-modern dark-mode tech storefront inspired by Apple Store minimalism, PriceOye clarity, and Bento-grid product showcases.
- **Color Palette:**
  - Background: `#050508` (Deep Obsidian) and `#0C0D12` (Carbon Card Surface)
  - Borders: `rgba(255, 255, 255, 0.08)` with subtle neon glow on hover
  - Primary Accent: `#00F0FF` (Cyber Cyan)
  - Secondary Accent: `#7000FF` (Electric Violet)
  - Success / In Stock: `#10B981`
  - Text: `#F8FAFC` (Primary), `#94A3B8` (Secondary/Muted)
- **Typography:** Clean modern sans-serif (`Inter` / system UI stack) with crisp font hierarchy, tabular numbers for prices, and generous padding.
- **Direct High-Res Image URLs (Use these & similar Unsplash tech images with a gradient `onError` fallback so zero images break):**
  - Hero / Flagship Tech: `https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&w=1200&q=80`
  - Smartphones: `https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=800&q=80`
  - Laptops: `https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=800&q=80`
  - Gaming PCs: `https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=800&q=80`
  - Tablets: `https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=800&q=80`
  - Smartwatches: `https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80`
  - Audio & Earbuds: `https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=800&q=80`
  - Headphones: `https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80`
  - Cameras & Drones: `https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80`
  - Gaming Consoles: `https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?auto=format&fit=crop&w=800&q=80`
  - Monitors: `https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=800&q=80`
  - Keyboards & Mice: `https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80`

---

## 3. PRODUCT CATALOG (15 CATEGORIES)
Pre-populate the store with at least **30 realistic, high-tech products** distributed across these exact **15 categories**:
1. Smartphones
2. Laptops & Ultrabooks
3. Gaming PCs & Rigs
4. Tablets & iPads
5. Smartwatches & Wearables
6. Wireless Audio & Earbuds
7. Headphones & Studio Gear
8. Cameras & Drones
9. Gaming Consoles & Controllers
10. PC Components (GPUs, CPUs, SSDs)
11. Monitors & Displays
12. Keyboards & Mice
13. Smart Home & IoT
14. Chargers, Power Banks & Cables
15. Tech Accessories & Bags

Each product object must include: `id`, `name`, `brand`, `category`, `price`, `originalPrice` (for discount badges), `stock`, `rating`, `reviewsCount`, `image`, `specs` (key-value array), `description`, `isFeatured`, `isNew`, and `badge`.

---

## 4. USER PANEL & STOREFRONT FEATURES
- **Sticky Glassmorphic Header:**
  - Brand logo (`Nerox_shop`) with subtle cyan accent.
  - Instant search bar with live dropdown suggestions.
  - Category quick-access bar/drawer.
  - Icons for: Wishlist (with count), Shopping Cart (with live badge), User Account / Orders, and a quick-switch button to the Admin Panel.
- **Hero Section (Bento Grid Style):** Large flagship product showcase on the left, 2 compact promotional highlight cards on the right (Flash Deals & New Releases), with smooth Framer Motion entrance animations.
- **Shop & Filtering:**
  - Filter by any of the 15 categories, brand, price range slider, and "In Stock Only" toggle.
  - Sort by: Featured, Price Low-to-High, Price High-to-Low, Top Rated, Newest.
- **Product Detail Modal / Page:** Large image preview, full tech specs table, stock status indicator, quantity selector, "Add to Cart", "Buy Now", and Wishlist toggle.
- **Slide-Over Cart Drawer:** Add/remove items, update quantities, automatic subtotal/discount/tax/total calculation, promo code box (include working demo code `NEROX10` for 10% off).
- **6-Digit OTP Verification System (Client-Side, Zero Backend Errors):**
  - Before completing Checkout, registering, or logging in, display a sleek **6-digit code verification modal** with 6 individual auto-focusing digit input boxes, paste support, and a 60-second Resend timer.
  - Generate a random 6-digit OTP code in the browser and immediately show it in a realistic on-screen **"Demo SMS/Email Verification Toast"** (so no email/SMTP server or API keys are needed and it works 100% reliably on static Netlify hosting).
- **Order Confirmation:** Unique Order ID (e.g., `NRX-84920`), full summary, and "Track Order" button.
- **User Account Dashboard:**
  - Login / Register flow with the 6-digit OTP verification.
  - Live Order History with status badges (`Pending`, `Confirmed`, `Shipped`, `Delivered`, `Cancelled`) that update instantly when changed in the Admin Panel.
  - Saved Wishlist grid and Profile Settings.

---

## 5. ADMIN PANEL FEATURES (SECURED VIEW)
- **Admin Login Gate:** Clean dark login screen with default demo credentials pre-hinted on the card (Email: `admin@neroxshop.com` | Password: `NeroxAdmin2026!`) plus an optional 6-digit OTP verification step.
- **Overview Dashboard (Analytics with Recharts):**
  - KPI Cards: Total Revenue, Total Orders, Active Products, Low Stock Alerts.
  - Interactive Area Chart: Revenue & Orders over the last 7/30 days.
  - Bar Chart: Sales breakdown by top categories.
- **Full Product Management (CRUD):**
  - Searchable, filterable product table with image thumbnails, category badge, price, stock, and status.
  - **Add New Product** and **Edit Product** modal/drawer (update name, category, price, discount price, stock, specs, image URL, featured toggle).
  - **Delete Product** with confirmation modal.
  - Quick inline stock +/- controls.
  - All changes broadcast instantly via `BroadcastChannel` to the live storefront.
- **Order Management:**
  - View all customer orders with customer details, items ordered, total amount, and timestamp.
  - Dropdown to change order status (`Pending` → `Confirmed` → `Shipped` → `Delivered` → `Cancelled`), which syncs live to the user's Order History.
- **Store Settings & Security Controls:**
  - Toggle 6-digit OTP requirement on/off for Checkout/Login.
  - Manage Promo Codes (add/delete discount codes).
  - "Reset Demo Data" button to restore the original 30+ products.
  - Security tab showing client-side input sanitization status, XSS protection notes, and active session info.

---

## 6. SECURITY & POLISH
- Sanitize all user/admin text inputs before rendering or saving.
- Use smooth loading skeletons, subtle hover glows, and clean toast notifications for every action (Added to Cart, OTP Sent, Product Updated, Order Placed).
- Footer with newsletter signup (with toast confirmation), quick links to top categories, customer support info, and Nerox_shop copyright.

Build the entire application now with clean, modular files inside `src/` (`src/data/products.ts`, `src/context/StoreContext.tsx`, `src/components/*`, `src/pages/*`). Ensure it compiles and runs with zero errors.