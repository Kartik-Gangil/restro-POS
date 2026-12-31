# Customer & Delivery API (Phase 1 Foundation)

Additive backend foundation inside this Next.js monolith for connecting:
- Customer Ordering App (`/api/customer/*`, JWT `kind: "customer"`, `role: "CUSTOMER"`)
- Delivery Partner App (`/api/delivery/*`, JWT `kind: "rider"`, `role: "RIDER"`)

## Included in Phase 1
- Additive Prisma schema + SQL migration (`20261223175000_add_customer_delivery_api`)
- Role-scoped JWT auth & proxy isolation (`src/lib/mobile-session.ts`, `src/lib/scoped-api.ts`, `src/proxy.ts`)
- Repositories: `customer`, `customer-address`, `delivery-partner`, `order-delivery`, and extended `push-token`
- Delivery lifecycle state machine (`src/services/delivery-lifecycle.service.ts` + `.spec.ts`)
- API routes for `/api/customer/*` and `/api/delivery/*`

## Next Steps (Phase 2)
1. Wire `POST /api/customer/auth/verify-otp` and `POST /api/delivery/auth/verify-otp` to Firebase ID token verification.
2. Add public restaurant/menu reads + `POST /api/customer/orders/quote` and `POST /api/customer/orders` using server-side `computeBill()`.
3. Add `POST /api/customer/webhooks/payments/[provider]` with HMAC verification and `webhookEventId` idempotency.
4. Connect high-frequency 3-5s live rider GPS pings to Supabase Realtime.
5. Run `npm run db:generate && npm run db:migrate && npm test` on Node 22.
