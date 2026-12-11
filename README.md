# GardaGo — Cloudflare starter

A mobile-first MVP starter for a Gardabani delivery service.

Included:
- Georgian, Russian and English customer interface
- Demo restaurant/shop catalog and basket
- Cash/card payment selection (card processing is NOT integrated)
- Cloudflare Pages Functions order API
- Cloudflare D1 SQL migration

Before real launch:
1. Create a Cloudflare D1 database named `gardago-db`.
2. Apply `migrations/0001_init.sql`.
3. Bind the D1 database to the Pages project using binding name `DB`.
4. Replace the placeholder database ID in `wrangler.toml` if deploying with Wrangler.
5. Add admin/courier authentication, real partner listings, delivery fees/zones, notifications, legal pages, and payment-provider integration.

This is a starter MVP, not yet a production-ready commercial platform. Orders require the D1 binding to work.
