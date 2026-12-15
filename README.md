# Hotel Room Management (v2)

Clean rebuild of the Woliso Hotel room management system.

## What this is
- **Desktop app**: Electron + Vite + React + TypeScript (offline-first)
- **Cloud**: Supabase (Postgres + Auth + RLS + Storage) for multi-branch sync
- **Domain**: shared business rules/types in `packages/domain`

## Core business rules
- Roles: `admin` (all branches) and `receptionist` (own branch only)
- Multiple receptionist accounts per branch supported (different shifts/devices)
- One active rental per room (enforced server-side)
- Cancelled rentals stay in history but are excluded from revenue
- Revenue = completed + active rentals
- Extend stay adds payment and updates total/checkout
- Auto-checkout overdue rentals after 12:00 (preserved rule)
- ID scans stored locally then uploaded to cloud storage

## Offline/online sync
- Local SQLite is the working DB (app works without internet)
- Changes are queued in a local outbox and pushed when online
- Pulls remote changes by `updated_at` watermark
- Conflict rule: last-write-wins per record (`updated_at`); meal/payment records are append-only
- Sync runs on startup, every ~30s when online, and manually

## Repo layout
- `apps/desktop` - Electron desktop app
- `packages/domain` - shared types/validation/business rules
- `supabase/migrations` - Postgres schema + RLS policies

## Dev setup
1. `pnpm install`
2. Copy `apps/desktop/.env.example` to `apps/desktop/.env` and set Supabase values
3. Apply SQL migrations in `supabase/migrations/` to your Supabase project
4. `pnpm dev`

## Status
Phase 1 foundation scaffold: app shell, domain package, DB schema/RLS. Business modules and sync engine are next.
