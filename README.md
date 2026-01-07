# Local AI Growth Suite

**An AI growth + front-desk operator for local, service-first businesses.**

Local AI Growth Suite helps restaurants, cafés, salons, barbers, spas, and service professionals **never miss a call, reply to every review, and stay visible online** — using AI agents that work out of the box.

No agencies.  
No extra headcount.  
Just operational results.

---

## Why now

AI voice agents and workflow automation are now proven at the enterprise level, but existing solutions are **complex, expensive, and inaccessible** for small and local businesses.

Local businesses still miss calls after hours, respond late to reviews, and struggle to stay consistent on social — not because they don’t care, but because existing tools are fragmented and time-intensive.

**Insight:**  
SMBs don’t want AI infrastructure or configuration-heavy systems.  
They want outcomes they can deploy **the same day**.

Local AI Growth Suite brings enterprise-grade AI capabilities to SMBs in a **simple, bundled, SMB-first product**.

---

## What this product does

Local AI Growth Suite combines growth and front-desk workflows into one AI system:

### 📞 AI Receptionist (Phone Agent)
- Answers calls 24/7, including after hours
- Handles FAQs, services, menus, and business hours
- Books appointments and captures leads
- Routes calls to staff when needed
- Produces call summaries and transcripts
- Supports simulation mode for safe testing

### ⭐ Review Copilot
- One-click, brand-aware review replies
- Escalates sensitive reviews to a human
- Syncs Google reviews automatically
- Tracks response status and sentiment

### 📅 Social Studio
- Generates promo-aware scripts and captions
- Fits content to a real posting calendar
- Uses brand tone and recent reviews
- Exports ready-to-post content for Instagram, TikTok, and Google Business

All activity flows into a **unified approval and automation queue**, allowing operators to stay in control while reducing manual work.

---

## Built for real operators

The platform is purpose-built for:
- Restaurants & cafés
- Salons, barbers, and spas
- Local service professionals

Each business category includes **tailored automation playbooks**, such as:
- Category-specific phone behavior
- Booking and upsell logic
- Review response best practices
- Channel-specific content templates

---

## How it works

**From zero to live in one afternoon:**

1. **Set your voice & hours**  
   Define brand tone, services, menus, and business hours.

2. **Connect channels**  
   Phone, Google reviews, and social platforms — no engineering required.

3. **Approve or autopilot**  
   Start in approval mode. Switch to full automation when ready.

---

## Screenshots (current state)

- Landing page  
  ![Landing](docs/screenshots/LandingPage1.png)

- Dashboard  
  ![Dashboard](docs/screenshots/dashboard.png)

- Pricing  
  ![Pricing](docs/screenshots/pricing.png)

- Social content packs  
  ![Social](docs/screenshots/social.png)

- Phone agent workspace  
  ![Phone Agent](docs/screenshots/phone.png)

- Team roster  
  ![Team Roster](docs/screenshots/team.png)

---

## Current status (Jan 2026)

🚧 **Actively building**

**Live today**
- Multi-tenant SaaS with plan-based feature gating
- AI review replies and social content generation
- Phone agent configuration and simulation
- Stripe billing, admin tooling, and observability
- Production-ready backend and frontend

**Next milestones**
- Full telephony integration (Twilio)
- Richer phone agent UI (call playback, analytics)
- Automated workflows from calls → follow-ups

---

## Subscription plans

| Plan | Monthly | Reviews | Social | Phone |
| --- | --- | --- | --- | --- |
| Basic Reviews | $29 | ✅ | ❌ | ❌ |
| Social Pro | $49 | ❌ | ✅ | ❌ |
| Call Agent | $79 | ❌ | ❌ | ✅ |
| Full Suite | $119 | ✅ | ✅ | ✅ |

Feature access is enforced at the API level via plan-based gating.

---

## Technical overview (high level)

This is a **backend-first, production-grade SaaS** designed for reliability and iteration speed:

- Stateful AI agents with interruption handling
- Tool-calling workflows for bookings, routing, and summaries
- Multi-tenant data isolation by design
- Feature gating enforced at the API layer
- Observability-first approach (logs, metrics, tracing)

---

## Architecture & stack

### Backend
- FastAPI (Python)
- SQLAlchemy 2.0 + Alembic
- Postgres (prod), SQLite (dev)
- Docker + Docker Compose
- Sentry + structured logging

### Frontend
- Next.js dashboard
- Auth, onboarding, and billing flows
- Role-based access (owner, staff, admin)

### AI & integrations
- OpenAI (gpt-4o-mini) for text and agent logic
- Google Business Profile OAuth + sync
- Stripe Billing (Checkout, Portal, Webhooks)
- Twilio (telephony integration in progress)

---

## Multi-tenant design

- Every user belongs to a single business via `Membership`
- All data is scoped by `business_id`
- Tenant resolution is centralized (`get_current_business`)
- Feature access enforced via subscription flags
- Service layers never trust client-provided IDs

---

## Feature development timeline

| Phase | Focus | Key Capabilities |
| --- | --- | --- |
| 1–2 | Core | Auth, multi-tenant data model |
| 3 | Reviews | AI replies and workflows |
| 4 | Brand Tone | Business-level voice |
| 5 | Google Reviews | OAuth + sync |
| 6 | Social | Multi-platform content |
| 7 | Phone Agent | AI receptionist simulation |
| 8 | Plans | Feature flags and gating |
| 9 | Stripe | Billing and webhooks |
| 10 | Hardening | Docker, admin tools, observability |

---

## Who this is for

- Local business owners who want automation without complexity
- Investors evaluating SMB-first AI platforms
- Product and AI teams building real-world agent systems

---

## Why I’m building this

I’m focused on building **practical AI agents that operate in the real world**, not demos.  
This project explores how LLMs can earn trust, handle live customer interactions, and deliver measurable outcomes for non-technical users.
