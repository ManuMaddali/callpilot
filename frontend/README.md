# Local AI Growth Suite – Frontend

This folder contains the Next.js + TypeScript dashboard that covers pricing, onboarding, billing success/cancel flows, and feature-gated app screens.

## Getting started

```bash
cd frontend
npm install
cp env.local.example .env.local   # rename manually if dot-files are blocked
npm run dev
```

Environment variables:

- `NEXT_PUBLIC_API_BASE_URL` – defaults to the FastAPI gateway (`http://localhost:8000/api/v1`)
- `NEXT_PUBLIC_PRICE_*` – Stripe price IDs shown inside the pricing table

Additional templates:
- `env.staging.example` – staging deploy defaults
- `env.production.example` – production deploy defaults

## Available scripts

| Command       | Description                                   |
| ------------- | --------------------------------------------- |
| `npm run dev` | Start Next.js dev server on `http://localhost:3000` |
| `npm run build` | Production build output                      |
| `npm run start` | Serve the built app (used by Docker/hosting) |
| `npm run lint` | Run ESLint (extends `next/core-web-vitals`)   |

## Key pages

- `/login` – JWT login wired to `/api/v1/auth/login`
- `/dashboard` – shows current plan, feature gating, CTA links
- `/pricing` – plan selection with embedded Stripe price IDs and Checkout session creation
- `/billing/success` + `/billing/cancel` – post-Stripe messaging
- `/billing/manage` – opens the Stripe Billing Portal via API call
- `/onboarding/google` – obtains Google OAuth connect URL
- `/content/start` – “Start generating content” flow with feature gating

Shared hooks (`hooks/useApi.ts`, `hooks/useAuth.ts`, `hooks/useTenant.ts`) centralize backend communication and local storage of the JWT/access context. Components under `components/` keep layout + pricing UI consistent.
