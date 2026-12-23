# Nerox_shop Firestore Security Spec

## Data Invariants
1. Public catalog reads (`/products`, `/promoCodes`, `/settings`) are allowed for shoppers; all writes require a verified administrator (`isAdmin()`).
2. Order records (`/orders/{orderId}`) contain PII (email, phone, shipping address) and can only be read or listed by the authenticated owner (`resource.data.userId == request.auth.uid`) or a verified administrator.
3. Order creation requires `request.auth.uid == incoming().userId`, valid server timestamp `createdAt == request.time`, initial status `'Pending'`, and strict key validation (`hasAll` + `hasOnly`).
4. Order status updates and deletions are restricted exclusively to verified administrators. Terminal statuses (`Delivered`, `Cancelled`) are locked except for admin overrides.
5. Private user documents (`/users/{userId}`) containing profile PII, wishlist (bounded `<= 100`), and cart (bounded `<= 50`) are readable and writable only by `request.auth.uid == userId` or `isAdmin()`.
6. All document IDs are validated against `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
7. Admin privileges require `request.auth.token.email_verified == true` exclusively for `abdullahprojects132@gmail.com`. All other accounts and legacy `/admins/{uid}` documents are denied.

## Dirty Dozen Attack Payloads
1. Unauthenticated product creation (`POST /products/hacked`) -> DENIED.
2. Non-admin updating product price (`PATCH /products/zenith-aero-x16 { price: 1 }`) -> DENIED.
3. Shadow field injection on product create (`{ ...valid, isVerified: true }`) -> DENIED via `hasOnly`.
4. Unverified admin email spoof (`email: 'abdullahprojects132@gmail.com', email_verified: false`) -> DENIED.
5. Cross-user order read (`GET /orders/NRX-84920` as different UID) -> DENIED.
6. Unscoped order list scraping (`LIST /orders` without matching `userId`) -> DENIED.
7. Order creation spoofing another user's `userId` -> DENIED.
8. Order creation jumping straight to `status: 'Delivered'` -> DENIED (must be `'Pending'`).
9. Order creation with forged client timestamp `createdAt` -> DENIED (`request.time` enforced).
10. Customer modifying their own order status after creation -> DENIED (`isAdmin()` required).
11. Unbounded wishlist array injection (150 items) -> DENIED (`.size() <= 100`).
12. Poisoned 2KB document ID string -> DENIED (`isValidId` regex + size guard).
