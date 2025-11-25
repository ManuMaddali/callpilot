# Onboarding Code Map

## Backend files
- `backend/app/routers/onboarding.py` – FastAPI endpoints (`GET/POST /onboarding/profile`, `GET /status`, `POST /tagline`).
- `backend/app/services/onboarding_ai.py` – tagline generation helper invoked by `/onboarding/tagline`.
- `backend/app/models.py` – defines `BusinessProfile` columns used during onboarding.
- `backend/app/schemas/__init__.py` – exposes `BusinessProfileUpsert`, `BusinessProfileResponse`, `OnboardingStatusResponse`, etc.
- `backend/app/main.py`, `backend/app/routers/__init__.py` – include the onboarding router in the API.
- `backend/alembic/versions/202411260930_add_business_profile_and_onboarding.py` – migration adding the profile table + fields.

## Frontend files
- `frontend/pages/onboarding.tsx` – multi-step wizard and form state.
- `frontend/pages/onboarding/google.tsx` – separate Google auth step.
- `frontend/hooks/useOnboardingStatus.ts` – polls `/onboarding/status`.
- `frontend/hooks/useAuth.tsx`, `frontend/pages/login.tsx`, `frontend/pages/signup.tsx`, `frontend/pages/dashboard.tsx`, `frontend/components/Layout.tsx`, `frontend/components/ProtectedRoute.tsx` – gate users into onboarding until `onboarding_complete` is true.

Other references: `frontend/README.md`, root `README.md`, and any file matching `rg -n "onboarding" /Users/manumaddali/SMBs-Agent`.

## UI field → backend mapping
All inputs live in `frontend/pages/onboarding.tsx`. The form submits to `POST /onboarding/profile` with a `BusinessProfileUpsert` payload, persisted to `BusinessProfile` columns.

| UI label / control | Frontend state key | API payload key | DB column (`BusinessProfile`) |
| --- | --- | --- | --- |
| Vertical (select) | `form.vertical_type` | `vertical_type` | `vertical_type` |
| City or neighborhood | `form.city` | `city` | `city` |
| Target audience (preset + text) | `form.target_audience` | `target_audience` | `target_audience` |
| Price level ($/$$/$$$) | `form.price_level` | `price_level` | `price_level` |
| Tagline / Generate with AI | `form.tagline` | `tagline` | `tagline` |
| Voice sliders (Casual↔Formal, Playful↔Serious, Luxury↔Budget) | `form.voice_*` | `voice_casual_to_formal`, `voice_playful_to_serious`, `voice_luxury_to_budget` | same column names |
| Things to avoid (textarea) | `form.voice_guardrails` | `voice_guardrails` | `voice_guardrails` |
| Review step (read-only summary) | n/a | n/a | n/a |

### Vertical-specific controls
- **Restaurant step (step 1 when `vertical_type === "restaurant"`):**  
  - Cuisine styles chips → `cuisine_types` array.  
  - Top dishes chips → `top_dishes` array.  
  - Signature dish input → `signature_dish`.  
  - Dine-in/Takeout/Delivery toggles → `supports_dine_in`, `supports_takeout`, `supports_delivery`.
- **Barbershop step:**  
  - Core services chips → `core_services_barber`.  
  - Shop vibe select → `vibe`.
- **Nail salon step:**  
  - Core nail services chips → `core_services_nail`.  
  - Style keywords chips → `style_keywords`.
- **Other verticals:** rely on the generic fields; backend just stores whatever columns are provided.

### Tagline generator
- Triggered by “Generate with AI” button in step 0.
- Frontend payload (`POST /onboarding/tagline`): `{ vertical_type, target_audience?, city?, price_level?, vibe?, business_name }`.
- Backend schema: `OnboardingTaglineRequest` (in `app/schemas`).  
- Response: `{ tagline }`, injected back into `form.tagline`.

### Status checks and redirects
- `useOnboardingStatus` calls `GET /onboarding/status`; response includes `onboarding_complete`, `vertical_type`, `city`, `has_profile`.
- `useAuth` refresh + `refreshStatus()` are invoked after saving to mark onboarding complete (`business.onboarding_complete = True` in router).

Use this file as the authoritative map when tracing any onboarding UI control back to API payloads and database columns.
