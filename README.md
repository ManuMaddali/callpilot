# Local AI Growth Suite (Nesto AI)

An AI co-pilot for local businesses (restaurants, cafés, salons, barbers, spas) that automates growth with review intelligence, social content, and a phone agent—fully multi-tenant and feature-gated by plan.

## Overview
- Backend-first SaaS built with FastAPI, SQLAlchemy 2.0, Alembic, and OpenAI (gpt-4o-mini).
- Every user belongs to a single business via Membership; data isolation is enforced with `get_current_business`.
- Phase 8 introduced plans + feature flags.
- Phase 9 adds full Stripe Billing (Checkout, Portal, Webhooks) tied to those plans.
- Postman collections ship with every phase for manual testing.

## Feature Timeline (Phases 1–9)
| Phase | Focus | Key Capabilities |
| --- | --- | --- |
| 1–2 | Auth + Multi-Tenant Core | Email/password signup, JWT login, Business + Membership models, tenant scoping helpers |
| 3 | AI Review Engine | Manual/Google reviews, AI reply generation, reply selection workflow |
| 4 | Brand Tone | Business-level tone, voice, signature applied to all AI outputs |
| 5 | Google Reviews | OAuth flow, token storage, sync + upsert into unified `Review` model |
| 6 | Social Generator | Multi-platform (Instagram, TikTok, Google Business) content packs using brand tone & recent reviews |
| 7 | Phone Agent MVP | Structured business knowledge, AI receptionist text simulation |
| 8 | Plans & Feature Flags | Plan + Subscription models, seeded plans, endpoint gating (`require_*_feature`) |
| 9 | Stripe Billing | Checkout & Portal sessions, customer + subscription sync, Stripe webhooks |

## Subscription Plans
| Plan | Monthly | Reviews | Social | Phone |
| --- | --- | --- | --- | --- |
| Basic Reviews | $29 | ✅ | ❌ | ❌ |
| Social Pro | $49 | ❌ | ✅ | ❌ |
| Call Agent | $79 | ❌ | ❌ | ✅ |
| Full Suite | $119 | ✅ | ✅ | ✅ |

Endpoints such as `/api/reviews`, `/api/social/*`, and `/api/phone/*` enforce these flags via lightweight FastAPI dependencies.

## Tech Stack
**Backend**
- FastAPI + modern Python typing
- SQLAlchemy 2.0 ORM, SQLite (dev)
- Alembic migrations, seeded plans

**Authentication**
- OAuth2PasswordBearer, JWT (python-jose)
- Password hashing via passlib[bcrypt]

**AI & Integrations**
- OpenAI gpt-4o-mini for replies, posts, and phone agent answers
- Google Business Profile OAuth + sync service

**Configuration**
- Pydantic Settings for environment management
- `.env` for local overrides

## Multi-Tenant Architecture
- `Business` + `Membership` enforce one-business-per-user.
- `get_current_business` resolves the active tenant and is reused across routers.
- All tables include `business_id` FKs; service layers never trust client-provided IDs.
- Feature access relies on `Business.subscription.plan`.

## Project Structure
```
backend/
  app/
    main.py                - FastAPI factory + router wiring
    config.py              - Pydantic settings
    db.py                  - SQLAlchemy engine/session
    security.py            - JWT helpers
    dependencies.py        - Auth + feature flag dependencies
    models.py              - SQLAlchemy models (User, Business, Plan, Subscription, etc.)
    schemas.py             - Pydantic v2 schemas
    core/
      stripe_client.py     - Configured Stripe SDK access
    routers/
      auth.py, users.py
      business.py
      reviews.py (gated)
      google.py
      social.py (gated)
      phone.py (gated)
      billing.py           - Plan catalog, checkout, portal, subscription summary
      stripe_webhooks.py   - Signature-verified Stripe events
    services/
      ai_reviews.py, social_content.py, phone_agent.py, google_integration.py,
      billing_service.py
    schemas/
      billing.py           - Pydantic models for Billing API
  alembic/
    versions/              - Incremental migrations (Phase history)
  local_ai_growth.db       - Dev SQLite database
scripts/
  seed_stripe_prices.py    - Helper to persist Stripe price IDs onto plans
```

## Core Modules
- **Reviews**: CRUD, AI reply suggestions, Google import, brand-aware responses.
- **Social**: Multi-platform content generation, storage, listing.
- **Phone Agent**: Knowledge base persistence, simulated conversations.
- **Subscription**: Plan catalog, business subscription, feature enforcement.
- **Billing & Stripe**: Checkout sessions, billing portal, webhook sync, Stripe customer caching.
- **Google Integration**: OAuth connect/callback, sync service, status endpoint.

## API Highlights
| Area | Endpoint | Notes |
| --- | --- | --- |
| Auth | `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/me` | Returns JWT + business context |
| Billing | `GET /api/billing/plans`, `POST /api/billing/checkout-session`, `POST /api/billing/portal-session`, `GET /api/billing/subscription` | Creates Stripe Checkout/Billing Portal sessions & summarizes local subscription status |
| Reviews | `GET/POST /api/reviews`, `POST /api/reviews/{id}/generate-reply`, `POST /api/reviews/import/google` | All gated by `has_reviews` |
| Social | `POST /api/social/generate`, `GET /api/social/posts` | Gated by `has_social` |
| Phone | `GET/POST /api/phone/context`, `POST /api/phone/simulate` | Gated by `has_phone` |
| Google | `GET /api/google/connect`, `GET /api/google/callback`, `POST /api/reviews/import/google` | OAuth + sync |
| Stripe Webhooks | `POST /api/stripe/webhook` | Validates Stripe signatures, syncs subscriptions (`checkout.session.completed`, `customer.subscription.*`, `invoice.payment_failed`) |

## Authentication
- All protected routes require `Authorization: Bearer <JWT_TOKEN>`.
- Signup payload: `email`, `password`, `business_name`, `business_category`.
- Session helpers (`get_current_user`, `get_current_business`) centralize auth + tenancy logic.

## Stripe Billing Flow
1. Authenticated owner chooses a plan via UI → backend calls `POST /api/billing/checkout-session`.
2. Stripe Checkout creates/updates the subscription and redirects back to the app.
3. Stripe fires webhooks → `/api/stripe/webhook` verifies signature and calls `billing_service.sync_subscription_from_stripe`.
4. `Business.subscription` mirrors the Stripe status and mapped `SubscriptionPlan` (`has_reviews`, `has_social`, `has_phone`).
5. Existing gated routers continue to reference the updated subscription.

## Seeding Stripe Price IDs
```bash
cd backend
export STRIPE_PRICE_BASIC_REVIEWS=price_basic_123
export STRIPE_PRICE_SOCIAL_PRO=price_social_456
export STRIPE_PRICE_CALL_AGENT=price_phone_789
export STRIPE_PRICE_FULL_SUITE=price_full_999
python -m scripts.seed_stripe_prices
```
This maps the configured Stripe price IDs to the seeded plans so Checkout can look them up dynamically.

## Testing & Collections
- Every phase ships with a dedicated Postman collection (see `/` root files).
- Phase 9 collection (`local-ai-growth-phase9-stripe.postman_collection.json`) adds:
  - Auth login helper
  - Billing plan list, checkout session, billing portal, subscription summary
  - Stripe webhook replay with sample payload + signature variable
- Phase 8 collection (still included) covers feature gating workflows pre-Stripe.

## Roadmap
1. **Phase 10 – Next.js Dashboard**
   - Owner UI for reviews, social calendar, phone agent editor
   - Embedded Stripe portal, multi-tenant analytics
2. **Future Enhancements**
   - Real-time voice agent
   - Content scheduling (Instagram/TikTok/GBP)
   - Yelp & DoorDash integrations
   - Call transcription + analytics
   - Admin control plane

## Status
Phases 1–9 are fully implemented, gated, Stripe-synced, and manually tested. Backend is production-ready for the upcoming frontend dashboard.