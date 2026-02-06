Prompt #1: Plumber UI (dashboard + onboarding)

Section A: Plumber UI routes (paths + summary)
- `frontend/pages/plumbers/index.tsx`: Plumber landing page; marketing-only, uses hardcoded stats/summaries; no state persistence or API calls.
- `frontend/pages/plumbers/setup.tsx`: Step 1 onboarding form; stores draft in localStorage; collects business hours; routes to `/plumbers/activate` or `/signup?next=/plumbers/activate`.
- `frontend/pages/plumbers/activate.tsx`: Protected loading screen; reads localStorage draft; PATCHes `/phone/agent/hours`; clears draft; redirects to `/plumbers/app/overview`.
- `frontend/pages/plumbers/app/overview.tsx`: Plumber dashboard overview; uses `/onboarding/status`; all cards and lists are hardcoded.
- `frontend/pages/plumbers/app/calls.tsx`: Calls inbox + transcript drawer; hardcoded calls and transcripts; local component state only.
- `frontend/pages/plumbers/app/leads.tsx`: Lead pipeline; hardcoded data; no API calls.
- `frontend/pages/plumbers/app/after-hours.tsx`: After-hours metrics + recent calls; hardcoded data.
- `frontend/pages/plumbers/app/settings.tsx`: Intake script toggles + keywords + hours + escalation; local component state only.

Section B: Onboarding fields + submit behavior
- Fields collected in `frontend/pages/plumbers/setup.tsx`:
  - Business name (`businessName`)
  - Business phone (`businessPhone`)
  - Primary service zip (`serviceZip`)
  - After-hours coverage (`afterHours`)
  - Preferred lead follow-up (`preferredContact`)
  - Business hours (`coverageStart`, `coverageEnd`)
- State storage:
  - React state in `PlumberSetupPage` via `useState`.
  - Draft persisted in localStorage via `usePlumberLeadDraft` (`plumber_lead_draft`).
- Submit behavior:
  - Saves draft to localStorage.
  - If authenticated, routes to `/plumbers/activate`.
  - If unauthenticated, routes to `/signup?next=/plumbers/activate`.
- Activation behavior:
  - If no draft, redirect to `/plumbers/setup`.
  - After 1.4s: PATCH `/phone/agent/hours` with `opening_hour` + `closing_hour`, then clear draft and redirect to `/plumbers/app/overview`.
- API calls used in plumber onboarding flow:
  - `/onboarding/status` (GET) via `useOnboardingStatus` for checklist gating in the dashboard.
  - `/phone/agent/hours` (PATCH) to persist plumber business hours during activation.

Form submit and API call snippets (only):
```42:50:frontend/pages/plumbers/setup.tsx
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    saveDraft(formValues);
    if (isAuthenticated) {
      void router.push("/plumbers/activate");
      return;
    }
    void router.push("/signup?next=/plumbers/activate");
  };
```

```25:36:frontend/hooks/useOnboardingStatus.ts
  const refresh = useCallback(async () => {
    if (!enabled || !isAuthenticated) {
      setStatus(null);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<OnboardingStatus>("/onboarding/status");
      setStatus(response);
    } catch (err) {
```

```20:33:frontend/pages/plumbers/activate.tsx
    const persistHours = async () => {
      if (!draft.coverageStart || !draft.coverageEnd) {
        return;
      }
      await api.patch("/phone/agent/hours", {
        opening_hour: draft.coverageStart,
        closing_hour: draft.coverageEnd,
      });
    };
```

Section C: Dashboard components + data sources
- `PlumberLayout` (`frontend/components/plumbers/PlumberLayout.tsx`): Layout + nav; uses auth state (`useAuth`) only.
- `PlumberSetupChecklist` (`frontend/components/plumbers/PlumberSetupChecklist.tsx`): Checklist UI; receives items from `PlumberOverviewPage` based on `useOnboardingStatus`; no API calls inside component.
- `PlumberCallList` + transcript drawer (`frontend/pages/plumbers/app/calls.tsx`, `frontend/components/plumbers/PlumberCallList.tsx`):
  - Data source: hardcoded `allCalls` + `transcripts` arrays; local state for selection/filter.
  - No API or hooks used.
- Analytics cards:
  - `PlumberStatTile` used in `leads.tsx` and `after-hours.tsx`.
  - `overview.tsx` cards computed from hardcoded `serviceRequests`.
  - No API calls for any stats.
- Leads list (`leads.tsx`): hardcoded `leads` array; no API calls.
- After-hours list (`after-hours.tsx`): hardcoded `afterHoursCalls` array; no API calls.
- Settings (`settings.tsx`): local state toggles/inputs only; no API calls.


Prompt #2: Plumber onboarding/config storage (backend)

Endpoint table
| Endpoint | Purpose | Writes To (model/table) | Used by Phone Agent? | Notes |
| --- | --- | --- | --- | --- |
| GET `/onboarding/status` | Onboarding status for current business | None (read-only) | Indirectly (UI gating only) | Reads `Business.onboarding_complete` + `BusinessProfile` |
| GET `/onboarding/profile` | Fetch business profile | None (read-only) | No | `BusinessProfile` is not read by plumber agent |
| POST `/onboarding/profile` | Upsert business profile + mark onboarding complete | `BusinessProfile` + `Business.onboarding_complete` | No | Schema: `BusinessProfileUpsert` |
| POST `/onboarding/tagline` | Generate tagline | None | No | AI-only, no DB write |
| POST `/phone/context` | Create/update phone agent config | `PhoneAgentConfig` | Yes | Schema: `PhoneAgentConfigCreate` |
| PUT `/phone/agent` | Update phone agent config | `PhoneAgentConfig` | Yes | Same schema as above |
| GET `/phone/agent` | Fetch phone agent config | None | Yes | Returns config for UI/ops |
| PATCH `/phone/agent/hours` | Update business hours/timezone | `PhoneAgentConfig` | Yes | Schema: `PhoneAgentHoursUpdate` |
| POST `/phone/knowledge` | Add phone knowledge entry | `PhoneKnowledgeEntry` | Yes | Business-scoped KB |
| GET `/phone/calls` | List calls for business | None (read-only) | Yes (for dashboards) | Business-scoped |
| GET `/phone/calls/{call_id}` | Call detail + transcript | None (read-only) | Yes (for dashboards) | Business-scoped |
| GET `/phone/analytics/calls` | Call summary list | None (read-only) | Yes (dashboards) | Business-scoped summary list |
| GET `/phone/analytics/problem-calls` | Problem calls list | None (read-only) | Yes (dashboards) | Business-scoped |
| POST `/phone/calls/debug-simulate` | Debug create call + transcript (+ order) | `PhoneCall`, `PhoneTranscript`, `PhoneOrder` | N/A | Dev/debug endpoint |

Plumber-related models and how they connect
- `User` (`users`): basic auth identity. Connected to businesses via `Membership`.
- `Business` (`businesses`): core business fields; includes `name`, `category`, `phone`, `time_zone`, `onboarding_complete`. FK via `Membership`.
- `Membership` (`memberships`): `user_id` ↔ `business_id` join, with `role`.
- `BusinessProfile` (`business_profiles`): onboarding profile; has `vertical_type`, `city`, `tagline`, etc. No plumber-specific fields.
- `PhoneAgentConfig` (`phone_agent_configs`): primary phone agent config; includes `vertical_type`, `vertical_config_json`, `greeting`, `instructions`, `opening_hour`, `timezone`, `twilio_phone_number`.
- `PhoneCall` (`phone_calls`): call logs; includes intake fields like `issue_summary`, address fields, `urgency`, `missing_fields`, `metadata_json`, etc.

Current Truth
- Plumber onboarding in frontend persists business hours to DB via `/phone/agent/hours`; other plumber fields (name/phone/zip/after-hours/preferred contact) still only live in localStorage (`plumber_lead_draft`).
- The existing onboarding persistence in backend is `BusinessProfile` + `Business.onboarding_complete` via `/onboarding/profile`, but that schema is generic and restaurant-leaning (no plumber fields).
- Plumber agent prompt uses `Business` + `PhoneAgentConfig` fields (name, category, address, phone, timezone, greeting, fallback, instructions, knowledge). It does NOT read `BusinessProfile`.
- Inbound calls map to config via Twilio `To` number → `PhoneAgentConfig.twilio_phone_number` → `business_id` (`get_business_and_agent_for_twilio_number`).

Missing Link
- There is still no endpoint that accepts plumber onboarding fields from `plumbers/setup` besides hours.
- No DB fields capture service zip, after-hours, or preferred contact from the plumber flow.

Best place to store plumber onboarding
- If the data drives AI behavior (after-hours routing, intake toggles, service area), store in `PhoneAgentConfig.vertical_config_json` (or a new plumber-specific table) so the agent can read it consistently.
- If the data is general business identity (name/phone), store in `Business`.


Prompt #3: Plumber dashboard (call summaries + analytics)

Existing endpoints (paths + file paths)
- GET `/phone/calls` (`backend/app/routers/phone.py`): Business-scoped recent calls list; accepts `limit` and `status`.
- GET `/phone/calls/{call_id}` (`backend/app/routers/phone.py`): Business-scoped call detail + transcript + orders.
- GET `/phone/analytics/calls` (`backend/app/routers/phone_analytics.py`): Business-scoped call summary list.
- GET `/phone/analytics/problem-calls` (`backend/app/routers/phone_analytics.py`): Business-scoped problem calls list.

Plumber-specific or generic?
- All are generic SMB endpoints but scoped by `business_id`, which works for plumbers. No vertical filter needed if each plumber is its own business.

Missing endpoints we should add
- GET `/api/plumber/calls?limit=&offset=` → paginated list of calls scoped to plumber business (could proxy `/phone/calls`).
- GET `/api/plumber/calls/{call_id}` → call detail + transcript (could proxy `/phone/calls/{call_id}`).
- GET `/api/plumber/analytics/overview?range=7d|30d` → totals (calls, emergency count, booked count, avg duration) for the range.
