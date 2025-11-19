Nesto AI

A multi-tenant AI platform for local businesses (restaurants, cafés, salons, barbers, spas) to automate growth using:

AI review replies

Social content generation

Phone agent (AI receptionist)

Google Reviews integration

Subscription plans with feature gating

Built with FastAPI, SQLAlchemy, Alembic, and OpenAI.

🚀 Features (Phases 1–8)
Phase 1–2: Auth + Multi-Tenant Core

Email/password signup & login (JWT)

Business + Membership model

Every user tied to one business

Multi-tenant scoping of data (get_current_business)

Secure JWT auth with python-jose

Phase 3: AI Review Engine

Store reviews (manual or imported)

Generate AI-crafted replies using OpenAI (gpt-4o-mini)

Save/approve replies

All review data scoped per business

Phase 4: Brand Tone System

Businesses define brand tone, voice, signature

AI replies use brand settings automatically

Phase 5: Google Reviews Integration

OAuth connection to Google Business Profile

Access + refresh token storage

Fetch & sync Google reviews

Upsert into unified Review model

Clean error handling

Phase 6: Social Content Generator

Generate weekly/daily posts for:

Instagram

TikTok

Google Business

Uses brand tone + reviews

Supports hashtags, content types, and platform-specific instructions

Phase 7: Phone Agent (Text Simulation)

Store agent config (hours, FAQs, menu, tone)

Simulate phone conversations in text

Instant AI answers to customer questions

Foundation for voice AI later

Phase 8: Subscription Plans + Feature Flags

Plan model with feature flags:

has_reviews

has_social

has_phone

Subscription model (one active plan per business)

Seeded plans:

Basic Reviews – $29

Social Pro – $49

Call Agent – $79

Full Suite – $119

Feature gating across all routers:

Reviews → requires has_reviews

Social → requires has_social

Phone agent → requires has_phone

🧱 Tech Stack

Backend

FastAPI

SQLAlchemy 2.0 (with Mapped and type hints)

Alembic

SQLite (dev)

Authentication

OAuth2PasswordBearer

JWT (python-jose)

passlib[bcrypt]

AI

OpenAI (gpt-4o-mini)

Configuration

Pydantic Settings

Multi-Tenant Architecture

Business + Membership

get_current_business enforces tenant isolation

All tables scoped by business_id

📁 Project Structure

backend/
app/
main.py
config.py
db.py
security.py
dependencies.py
models.py
schemas.py
routers/
auth.py
business.py
reviews.py
google.py
social.py
phone.py
subscription.py
services/
ai_reviews.py
google_integration.py
social_content.py
phone_agent.py
subscription.py
alembic/
versions/
.env
README.md

🔑 Authentication

All protected endpoints require:

Authorization: Bearer <JWT_TOKEN>

Signup requires:

email

password

business_name

business_category

🔌 Key Endpoints (High-Level)
Auth

POST /api/auth/signup

POST /api/auth/login

GET /api/me

Subscriptions & Plans

GET /api/plans

GET /api/subscription

POST /api/subscription/select

Reviews

GET /api/reviews

POST /api/reviews

POST /api/reviews/generate_reply

POST /api/reviews/import/google

Social

POST /api/social/generate

GET /api/social/posts

Phone Agent

GET /api/phone/context

POST /api/phone/context

POST /api/phone/simulate

Google Integration

GET /api/google/connect

GET /api/google/callback

POST /api/reviews/import/google

🧪 Testing

Each phase includes a complete Postman collection.

Phase 8 tests:

Plan listing

Subscription selection

Feature gating (403 responses)

Full suite plan unlocked features

🧭 Roadmap
Phase 9 — Stripe Billing

Stripe Checkout

Stripe Customer creation

Billing portal

Webhooks → update Subscription & feature flags

Phase 10 — Next.js Dashboard

Owner-facing UI

Full review management

Social post calendar

Phone agent editor

Stripe customer portal

Multi-tenant dashboards

Future

Real-time AI phone agent (voice)

Content scheduling

Yelp + DoorDash integrations

Call transcription and analytics

Admin portal

🧨 Status

Phases 1–8 fully implemented and tested.
Backend is production-grade and ready for Stripe + frontend.