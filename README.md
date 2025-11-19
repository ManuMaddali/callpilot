# Local AI Growth Suite (Nesto AI)

An AI co-pilot for local businesses (restaurants, cafés, salons, barbers, spas) that automates growth with review intelligence, social content, and a phone agent—fully multi-tenant and feature-gated by plan.

## Overview
- Backend-first SaaS built with FastAPI, SQLAlchemy 2.0, Alembic, and OpenAI (gpt-4o-mini).
- Every user belongs to a single business via Membership; data isolation is enforced with `get_current_business`.
- Phase 8 introduces Plans + Subscriptions to unlock features per business (`has_reviews`, `has_social`, `has_phone`).
- Postman collections ship with every phase for manual testing.

## Feature Timeline (Phases 1–8)
| Phase | Focus | Key Capabilities |
| --- | --- | --- |
| 1–2 | Auth + Multi-Tenant Core | Email/password signup, JWT login, Business + Membership models, tenant scoping helpers |
| 3 | AI Review Engine | Manual/Google reviews, AI reply generation, reply selection workflow |
| 4 | Brand Tone | Business-level tone, voice, signature applied to all AI outputs |
| 5 | Google Reviews | OAuth flow, token storage, sync + upsert into unified `Review` model |
| 6 | Social Generator | Multi-platform (Instagram, TikTok, Google Business) content packs using brand tone & recent reviews |
| 7 | Phone Agent MVP | Structured business knowledge, AI receptionist text simulation |
| 8 | Plans & Feature Flags | Plan + Subscription models, seeded plans, endpoint gating (`require_*_feature`) |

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
    routers/
      auth.py              - Signup/login/me
      business.py          - Business profile
      reviews.py           - Review engine (gated)
      google.py            - Google OAuth + sync
      social.py            - Social generator (gated)
      phone.py             - Phone agent (gated)
      subscription.py      - Plans + subscription selection
    services/
      ai_reviews.py, social_content.py, phone_agent.py, google_integration.py, subscription.py
  alembic/
    versions/              - Incremental migrations (Phase history)
  local_ai_growth.db       - Dev SQLite database
```

## Core Modules
- **Reviews**: CRUD, AI reply suggestions, Google import, brand-aware responses.
- **Social**: Multi-platform content generation, storage, listing.
- **Phone Agent**: Knowledge base persistence, simulated conversations.
- **Subscription**: Plan catalog, business subscription, feature enforcement.
- **Google Integration**: OAuth connect/callback, sync service, status endpoint.

## API Highlights
| Area | Endpoint | Notes |
| --- | --- | --- |
| Auth | `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/me` | Returns JWT + business context |
| Plans | `GET /api/plans`, `GET /api/subscription`, `POST /api/subscription/select` | Select/update plan per business |
| Reviews | `GET/POST /api/reviews`, `POST /api/reviews/{id}/generate-reply`, `POST /api/reviews/import/google` | All gated by `has_reviews` |
| Social | `POST /api/social/generate`, `GET /api/social/posts` | Gated by `has_social` |
| Phone | `GET/POST /api/phone/context`, `POST /api/phone/simulate` | Gated by `has_phone` |
| Google | `GET /api/google/connect`, `GET /api/google/callback`, `POST /api/reviews/import/google` | OAuth + sync |

## Authentication
- All protected routes require `Authorization: Bearer <JWT_TOKEN>`.
- Signup payload: `email`, `password`, `business_name`, `business_category`.
- Session helpers (`get_current_user`, `get_current_business`) centralize auth + tenancy logic.

## Testing & Collections
- Every phase ships with a dedicated Postman collection (see `/` root files).
- Phase 8 collection covers:
  - Plan listing (`200`)
  - Subscription selection (`200`)
  - Feature gating (`403` when unsubscribed or mismatched plan)
  - Unlock verification after upgrading to Full Suite

## Roadmap
1. **Phase 9 – Stripe Billing**
   - Checkout + customer creation
   - Billing portal + webhooks to sync `Subscription`
2. **Phase 10 – Next.js Dashboard**
   - Owner UI for reviews, social calendar, phone agent editor
   - Embedded Stripe portal, multi-tenant analytics
3. **Future Enhancements**
   - Real-time voice agent
   - Content scheduling (Instagram/TikTok/GBP)
   - Yelp & DoorDash integrations
   - Call transcription + analytics
   - Admin control plane

## Status
Phases 1–8 are fully implemented, gated, and manually tested. Backend is production-ready for Stripe integration and the upcoming frontend dashboard.