# BLOCKCHEST

Private watch-only crypto portfolio tracker built with Next.js 16 App Router, TypeScript, Neon PostgreSQL, and Prisma 7.

- **Production domain:** `https://blockchest.falconit.xyz`
- **Access model:** Single master account (`singletonKey = "MASTER"` enforced in PostgreSQL), Argon2id password hashing, DB-backed revocable sessions, persistent login rate limiting, zero public signup.
- **Watch-only guarantee:** Never requests, accepts, or stores private keys, seed phrases, keystores, or signing permissions.

## Implementation Status

- **Phase 01 — Foundation & Infrastructure:** Complete.
- **Phase 02 — Design System & Dashboard UI:** Complete (5 Neon-persisted themes, responsive Cyberpunk Financial Terminal CSS, zero GSAP).
- **Phase 03 — Wallet Management:** Complete (per-network cryptographic address validation, anti-private-key guardrails, Neon persistence, archive/restore, backend ownership authorization).
- **Phase 04 — Blockchain Integration:** Complete (`BTC`, `ETH`, `SOL`, `BNB` server-side adapters, `BigInt` precision, TTL cache, fault isolation).
- **Phase 05 — Market Data:** Complete (`MarketDataService` + CoinGecko batch quotes & history, TTL cache, Neon `AssetPriceSnapshot` persistence, stale fallback).
- **Phase 06 — Portfolio Analytics & Snapshots:** Complete (exact `Decimal` valuation, idempotent `SyncService`, `SyncRun` / `WalletBalanceSnapshot` / `PortfolioSnapshot`, 100% real persisted views on `/dashboard`, `/wallets`, `/assets`, `/analytics`, `/settings`).
- **Phase 07 — Hardening & Deployment:** Complete (CSP & security headers, authorization & cron test suite, Vercel Schedules in `vercel.json`, structured secret-redacting operational logging, client bundle audit, and production runbook).

## Environment Setup

1. Copy `.env.example` to `.env` (or pull Neon variables via `neon deploy` / `neon env pull` into `.env.local`).
2. Required server-only environment variables:
   - `DATABASE_URL` — Neon **pooled** (`-pooler`) connection string for runtime traffic.
   - `DIRECT_URL` (or `DATABASE_URL_UNPOOLED`) — Neon **direct** connection string for Prisma migrations.
   - `AUTH_SECRET` — Random secret of at least 32 characters (`node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`).
   - `APP_URL` — `http://localhost:3000` locally; `https://blockchest.falconit.xyz` in production.
   - `CRON_SECRET` — Random secret of at least 16 characters protecting `/api/cron/sync` for Vercel Schedules.
3. Optional server-only provider overrides:
   - `BITCOIN_API_BASE_URL`, `ETHEREUM_RPC_URL`, `ETHEREUM_ALCHEMY_RPC_URL` (enables ERC-20 token discovery), `SOLANA_RPC_URL`, `BNB_RPC_URL`, `BLOCKCHAIN_CACHE_TTL_SECONDS`.
   - `COINGECKO_API_BASE_URL`, `MARKET_DATA_API_KEY`, `MARKET_DATA_CACHE_TTL_SECONDS`.
4. Never commit `.env` or `.env.local`, and never expose secrets via `NEXT_PUBLIC_*`.

## Master Account Management (Argon2id)

### Initial local setup (1 command)
```bash
npm run auth:setup -- --username <USERNAME> --email <EMAIL>
```

### Precomputed hash + idempotent seed
```bash
npm run auth:hash-password
npm run db:seed
```
`npm run db:seed` never overwrites an existing master account.

### Controlled password rotation (revokes all active sessions)
```bash
npm run auth:hash-password
NEW_MASTER_PASSWORD_HASH='$argon2id$...' npm run auth:reset-password -- --confirm
```

## Commands

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Generate Prisma Client and run production Next.js build |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript strict check |
| `npm test` | Run Vitest unit & Neon integration suite |
| `npm run verify` | Run full release gate (`typecheck`, `lint`, `test`, `build`) |
| `npm run db:generate` | Regenerate Prisma Client (`src/generated/prisma`) |
| `npm run db:deploy` | Apply pending migrations in CI/production via `DIRECT_URL` |
| `npm run db:status` | Inspect Prisma migration status |
| `npm run db:seed` | Seed base networks (`BTC`, `ETH`, `SOL`, `BNB`) and single master account |

## Production Deployment Runbook (`https://blockchest.falconit.xyz`)

1. **Git repository:** Initialize/push this project to a dedicated private Git repository (`.env*` and `.neon` are gitignored).
2. **Vercel project:** Create a dedicated Vercel project (separate from `falconit.xyz`) connected to the repository with Framework Preset `Next.js`.
3. **Custom domain:** Add `blockchest.falconit.xyz` in Vercel → Settings → Domains and create the exact DNS record (`CNAME` / `A`) in the DNS provider managing `falconit.xyz`. Wait for HTTPS certificate issuance.
4. **Environment variables (Vercel Production / Preview / Development):**
   - Set `DATABASE_URL` (pooled Neon URL), `DIRECT_URL` (direct Neon URL), `AUTH_SECRET`, `APP_URL="https://blockchest.falconit.xyz"`, `CRON_SECRET`, and any optional RPC/CoinGecko API keys.
   - Do **not** store `BLOCKCHEST_ADMIN_PASSWORD_HASH` in production runtime variables once the master account is seeded.
5. **Database migrations:** Run `npm run db:deploy` against the target Neon branch before promoting releases with schema changes.
6. **Scheduled Snapshots (Vercel Schedules):**
   - Configured in `vercel.json` under `schedules.portfolio-hourly-snapshot` (`0 * * * *` → `POST /api/cron/sync`).
   - Vercel automatically injects `Authorization: Bearer $CRON_SECRET` when `CRON_SECRET` is configured.
   - Handler is idempotent (skips duplicate snapshots within 60s and blocks overlapping concurrent runs).
7. **Post-deploy verification & observability:**
   - Confirm `https://blockchest.falconit.xyz/` redirects to `/login` over HTTPS and sets `__Host-blockchest_session` (`HttpOnly`, `Secure`, `SameSite=Lax`).
   - Verify `robots.txt` (`Disallow: /`) and `X-Robots-Tag: noindex, nofollow, noarchive`.
   - Inspect sync health and sanitized failure diagnostics under `/analytics` (**Recent Sync Runs**) and via `vercel logs --deployment <url>`.
   - Verify responsive rendering and zero horizontal overflow on mobile browsers.
