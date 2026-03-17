import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import type { ComponentType, ReactElement } from "react";

import AuthOnboardingLayout from "../components/plumbers/AuthOnboardingLayout";
import { withProtectedPage } from "../components/ProtectedRoute";
import { useAuth } from "../hooks/useAuth";
import { useApi } from "../hooks/useApi";
import { useOnboardingStatus } from "../hooks/useOnboardingStatus";
import { useGoogleStatus } from "../hooks/useGoogleStatus";

type VerticalType = "restaurant" | "barbershop" | "nail_salon" | "other";

type ApiBusinessProfile = {
  vertical_type: VerticalType;
  target_audience?: string | null;
  price_level?: string | null;
  city?: string | null;
  tagline?: string | null;
  voice_casual_to_formal?: number | null;
  voice_playful_to_serious?: number | null;
  voice_luxury_to_budget?: number | null;
  voice_guardrails?: string | null;
  cuisine_types?: string[] | null;
  top_dishes?: string[] | null;
  signature_dish?: string | null;
  supports_dine_in?: boolean | null;
  supports_takeout?: boolean | null;
  supports_delivery?: boolean | null;
  core_services_barber?: string[] | null;
  vibe?: string | null;
  core_services_nail?: string[] | null;
  style_keywords?: string[] | null;
};

type BusinessProfileForm = {
  vertical_type: VerticalType;
  target_audience: string;
  price_level: string;
  city: string;
  tagline: string;
  voice_casual_to_formal: number;
  voice_playful_to_serious: number;
  voice_luxury_to_budget: number;
  voice_guardrails: string;
  cuisine_types: string[];
  top_dishes: string[];
  signature_dish: string;
  supports_dine_in: boolean;
  supports_takeout: boolean;
  supports_delivery: boolean;
  core_services_barber: string[];
  vibe: string;
  core_services_nail: string[];
  style_keywords: string[];
};

type ChipInputProps = {
  label: string;
  placeholder?: string;
  helperText?: string;
  value: string[];
  onChange: (items: string[]) => void;
  suggestions?: string[];
};

const ONBOARDING_DRAFT_KEY = "lag_onboarding_draft";
const ONBOARDING_STEP_KEY = "lag_onboarding_step";

const DEFAULT_FORM: BusinessProfileForm = {
  vertical_type: "restaurant",
  target_audience: "",
  price_level: "$$",
  city: "",
  tagline: "",
  voice_casual_to_formal: 5,
  voice_playful_to_serious: 5,
  voice_luxury_to_budget: 5,
  voice_guardrails: "",
  cuisine_types: [],
  top_dishes: [],
  signature_dish: "",
  supports_dine_in: true,
  supports_takeout: true,
  supports_delivery: false,
  core_services_barber: [],
  vibe: "",
  core_services_nail: [],
  style_keywords: [],
};

const priceLevels = ["$", "$$", "$$$"];
const verticalOptions: { value: VerticalType; label: string }[] = [
  { value: "restaurant", label: "Restaurant" },
  { value: "barbershop", label: "Barbershop" },
  { value: "nail_salon", label: "Nail salon" },
  { value: "other", label: "Other" },
];

const targetAudiencePresets: Record<VerticalType, string[]> = {
  restaurant: ["Neighborhood foodies", "Busy lunch crowd", "Weekend brunch families", "Corporate catering clients"],
  barbershop: ["Young professionals", "College students", "High-end grooming clients", "Family cuts"],
  nail_salon: ["Self-care regulars", "Bridal parties", "Luxury manicure fans", "Walk-in traffic"],
  other: ["Local community", "Tourists", "Online followers", "Returning customers"],
};

const categoryVerticalMatchers: Array<{ pattern: RegExp; value: VerticalType }> = [
  { pattern: /(restaurant|food|cafe|pizza|bar|brew|kitchen)/i, value: "restaurant" },
  { pattern: /(barber|barbershop|groom|fade|haircut)/i, value: "barbershop" },
  { pattern: /(nail|salon|spa|manicure|pedicure)/i, value: "nail_salon" },
];

function deriveVerticalFromCategory(category?: string | null): VerticalType | undefined {
  if (!category) {
    return undefined;
  }
  const match = categoryVerticalMatchers.find((entry) => entry.pattern.test(category));
  return match?.value;
}

const cuisineSuggestions = ["Neapolitan pizza", "Tacos", "Plant-based comfort", "Sushi bar", "Brunch cafe"];
const dishSuggestions = ["Smash burger", "Yuzu tart", "Chicken tikka", "House gelato"];
const barberServiceSuggestions = ["Skin fade", "Razor shave", "Beard sculpt", "Kids cut"];
const nailServiceSuggestions = ["Gel manicure", "Acrylic set", "BIAB overlay", "Pedicure"];
const nailStyleSuggestions = ["Minimal", "Bold chrome", "Ombré", "Seasonal art"];
const vibes = [
  { value: "", label: "Select vibe" },
  { value: "old_school", label: "Old school" },
  { value: "trendy", label: "Trendy" },
  { value: "family", label: "Family friendly" },
  { value: "luxury", label: "Luxury" },
];
const stepLabels = ["Basics", "Vertical details", "Brand voice", "Review & connect"];
const voiceGuidance: Array<{
  label: string;
  description: string;
  field: "voice_casual_to_formal" | "voice_playful_to_serious" | "voice_luxury_to_budget";
}> = [
  {
    label: "Casual ↔ Formal",
    description: "Neighborhood feel vs. white-tablecloth polish.",
    field: "voice_casual_to_formal" as const,
  },
  {
    label: "Playful ↔ Serious",
    description: "Are we cracking jokes or staying composed?",
    field: "voice_playful_to_serious" as const,
  },
  {
    label: "Luxury ↔ Budget",
    description: "Emphasize premium touches or value-driven offers.",
    field: "voice_luxury_to_budget" as const,
  },
];

const restaurantSuggestionProfiles: Array<{
  pattern: RegExp;
  cuisines: string[];
  dishes: string[];
}> = [
  {
    pattern: /(bbq|barbecue|smokehouse|pit)/i,
    cuisines: ["Central Texas BBQ", "Carolina smokehouse", "Memphis pit barbecue"],
    dishes: ["Smoked brisket platter", "St. Louis spare ribs", "Burnt ends sliders"],
  },
  {
    pattern: /(burger|smash|diner)/i,
    cuisines: ["Smash burger joint", "Modern diner", "Gastropub classics"],
    dishes: ["Double smash burger", "Loaded truffle fries", "Patty melt"],
  },
  {
    pattern: /(pizza|pizzeria|neapolitan|slice)/i,
    cuisines: ["Neapolitan pies", "Detroit-style pan pizza", "Wood-fired pizza"],
    dishes: ["Spicy soppressata pie", "Vodka square slice", "White truffle pie"],
  },
  {
    pattern: /(ice cream|gelato|creamery|dessert)/i,
    cuisines: ["Small-batch ice cream", "Artisan gelato", "Dessert bar"],
    dishes: ["Sea salt caramel scoop", "Matcha swirl", "Cookie flight"],
  },
  {
    pattern: /(smoothie|juice|acai|protein)/i,
    cuisines: ["Superfood smoothies", "Cold-pressed juices", "Açaí bowl bar"],
    dishes: ["Pitaya bowl", "Green detox smoothie", "Peanut butter protein shake"],
  },
  {
    pattern: /(coffee|espresso|cafe|roast)/i,
    cuisines: ["Third-wave coffee", "Espresso bar", "Specialty latte lab"],
    dishes: ["Oat milk cortado", "Cardamom latte", "Espresso tonic"],
  },
  {
    pattern: /(taco|cantina|mexican)/i,
    cuisines: ["Street taco stand", "Modern taqueria", "Coastal Mexican"],
    dishes: ["Birria tacos", "Al pastor plate", "Ceviche tostada"],
  },
  {
    pattern: /(sushi|ramen|izakaya|poke)/i,
    cuisines: ["Sushi and sashimi", "Ramen shop", "Izakaya small plates"],
    dishes: ["Chef nigiri flight", "Spicy tuna crispy rice", "Tonkotsu ramen"],
  },
];

const barberSuggestionProfiles: Array<{ pattern: RegExp; services: string[] }> = [
  {
    pattern: /(lux|gentlemen|executive|vip)/i,
    services: ["Hot towel shaves", "Scissor cuts", "Temple massages", "Executive beard sculpt"],
  },
  {
    pattern: /(fade|urban|street|modern)/i,
    services: ["Skin fades", "Drop fades", "Burst fades", "Line-up + beard trim"],
  },
  {
    pattern: /(kids|family)/i,
    services: ["Kids cuts", "Family cuts", "First haircut package", "Clipper trims"],
  },
  {
    pattern: /(loc|braid|texture|multicultural)/i,
    services: ["Loc retwist", "Two-strand twists", "Protective styles", "Braid touch-ups"],
  },
];

const nailSuggestionProfiles: Array<{ pattern: RegExp; services: string[]; styles: string[] }> = [
  {
    pattern: /(luxury|spa|resort)/i,
    services: ["Gel overlays", "Paraffin spa mani", "Signature pedicure", "Chrome finish add-on"],
    styles: ["Milky ombré", "Chrome aura", "Swarovski accents"],
  },
  {
    pattern: /(bridal|wedding)/i,
    services: ["Bridal trial set", "Soft-gel extensions", "French refill"],
    styles: ["Soft French", "Pearl shimmer", "Pressed flowers"],
  },
  {
    pattern: /(art|design|creative)/i,
    services: ["Hand-painted art", "Sculpted 3D art", "Color drops"],
    styles: ["Anime panels", "Pop chrome", "Graphic lines"],
  },
  {
    pattern: /(natural|clean|nontoxic|wellness)/i,
    services: ["BIAB natural overlay", "Strengthening treatment", "Cuticle rehab"],
    styles: ["Barely-there nude", "Sheer blush", "Glossy buff"],
  },
];

function formatList(list?: string[]) {
  if (!list || list.length === 0) {
    return "";
  }
  return list.join(", ");
}

function hasMeaningfulProfileData(payload?: ApiBusinessProfile | null): boolean {
  if (!payload) {
    return false;
  }
  const arrays = [
    payload.cuisine_types,
    payload.top_dishes,
    payload.core_services_barber,
    payload.core_services_nail,
    payload.style_keywords,
  ];
  if (arrays.some((arr) => Array.isArray(arr) && arr.length > 0)) {
    return true;
  }
  const strings = [payload.city, payload.target_audience, payload.tagline, payload.signature_dish, payload.vibe];
  if (strings.some((value) => typeof value === "string" && value.trim().length > 0)) {
    return true;
  }
  const booleans = [payload.supports_delivery, payload.supports_dine_in, payload.supports_takeout];
  if (booleans.some((value) => value !== null && value !== undefined)) {
    return true;
  }
  const numbers = [payload.voice_casual_to_formal, payload.voice_playful_to_serious, payload.voice_luxury_to_budget];
  if (numbers.some((value) => typeof value === "number")) {
    return true;
  }
  return false;
}

function ChipInput({ label, placeholder, helperText, value, onChange, suggestions }: ChipInputProps) {
  const [inputValue, setInputValue] = useState("");

  const addValue = (token: string) => {
    const trimmed = token.trim();
    if (!trimmed || value.includes(trimmed)) {
      setInputValue("");
      return;
    }
    onChange([...value, trimmed]);
    setInputValue("");
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addValue(inputValue);
    }
    if (event.key === "Backspace" && !inputValue && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  const handleRemove = (token: string) => {
    onChange(value.filter((current) => current !== token));
  };

  const handleRemoveKey = (event: React.KeyboardEvent<HTMLSpanElement>, token: string) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleRemove(token);
    }
  };

  const handleSuggestionKey = (event: React.KeyboardEvent<HTMLSpanElement>, token: string) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      addValue(token);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="space-y-1">
        <label>{label}</label>
        {helperText && <p className="muted">{helperText}</p>}
      </div>
      <div className="flex flex-wrap gap-2 rounded-2xl border border-border bg-surface-alt px-3 py-2">
        {value.map((item) => (
          <span
            key={item}
            className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-sm text-text shadow-soft"
          >
            {item}
            <span
              role="button"
              tabIndex={0}
              aria-label={`Remove ${item}`}
              onClick={() => handleRemove(item)}
              onKeyDown={(event) => handleRemoveKey(event, item)}
              className="cursor-pointer text-xs text-muted transition hover:text-text focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              ×
            </span>
          </span>
        ))}
        <input
          type="text"
          value={inputValue}
          placeholder={placeholder}
          onChange={(event) => setInputValue(event.target.value)}
          onKeyDown={handleKeyDown}
          className="flex-1 min-w-[150px] border-none bg-transparent text-sm text-text placeholder:text-muted focus:outline-none focus:ring-0"
        />
      </div>
      {suggestions && suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((suggestion) => {
            const isActive = value.includes(suggestion);
            return (
              <span
                key={suggestion}
                role="button"
                tabIndex={0}
                aria-pressed={isActive}
                onClick={() => addValue(suggestion)}
                onKeyDown={(event) => handleSuggestionKey(event, suggestion)}
                className={`inline-flex cursor-pointer items-center rounded-full border px-3 py-1 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                  isActive
                    ? "border-accent bg-accent text-white"
                    : "border-border text-muted hover:bg-surface hover:text-text"
                }`}
              >
                {suggestion}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

function normalizeProfile(payload: ApiBusinessProfile | null | undefined, fallbackVertical?: VerticalType): BusinessProfileForm {
  if (!payload) {
    return {
      ...DEFAULT_FORM,
      vertical_type: fallbackVertical ?? DEFAULT_FORM.vertical_type,
    };
  }
  return {
    vertical_type: payload.vertical_type ?? fallbackVertical ?? "other",
    target_audience: payload.target_audience ?? "",
    price_level: payload.price_level ?? DEFAULT_FORM.price_level,
    city: payload.city ?? "",
    tagline: payload.tagline ?? "",
    voice_casual_to_formal: payload.voice_casual_to_formal ?? DEFAULT_FORM.voice_casual_to_formal,
    voice_playful_to_serious: payload.voice_playful_to_serious ?? DEFAULT_FORM.voice_playful_to_serious,
    voice_luxury_to_budget: payload.voice_luxury_to_budget ?? DEFAULT_FORM.voice_luxury_to_budget,
    voice_guardrails: payload.voice_guardrails ?? "",
    cuisine_types: payload.cuisine_types ?? [],
    top_dishes: payload.top_dishes ?? [],
    signature_dish: payload.signature_dish ?? "",
    supports_dine_in: payload.supports_dine_in ?? DEFAULT_FORM.supports_dine_in,
    supports_takeout: payload.supports_takeout ?? DEFAULT_FORM.supports_takeout,
    supports_delivery: payload.supports_delivery ?? DEFAULT_FORM.supports_delivery,
    core_services_barber: payload.core_services_barber ?? [],
    vibe: payload.vibe ?? "",
    core_services_nail: payload.core_services_nail ?? [],
    style_keywords: payload.style_keywords ?? [],
  };
}

function buildBusinessProfilePayload(form: BusinessProfileForm) {
  return {
    vertical_type: form.vertical_type,
    target_audience: form.target_audience || undefined,
    price_level: form.price_level || undefined,
    city: form.city || undefined,
    tagline: form.tagline || undefined,
    voice_casual_to_formal: form.voice_casual_to_formal,
    voice_playful_to_serious: form.voice_playful_to_serious,
    voice_luxury_to_budget: form.voice_luxury_to_budget,
    voice_guardrails: form.voice_guardrails || undefined,
    cuisine_types: form.cuisine_types.length ? form.cuisine_types : undefined,
    top_dishes: form.top_dishes.length ? form.top_dishes : undefined,
    signature_dish: form.signature_dish || undefined,
    supports_dine_in: form.supports_dine_in,
    supports_takeout: form.supports_takeout,
    supports_delivery: form.supports_delivery,
    core_services_barber: form.core_services_barber.length ? form.core_services_barber : undefined,
    vibe: form.vibe || undefined,
    core_services_nail: form.core_services_nail.length ? form.core_services_nail : undefined,
    style_keywords: form.style_keywords.length ? form.style_keywords : undefined,
  };
}

function OnboardingPage() {
  const router = useRouter();
  const api = useApi();
  const { refresh, business } = useAuth();
  const { status, loading: statusLoading, refresh: refreshStatus } = useOnboardingStatus();
  const googleStatus = useGoogleStatus();
  const isPlumber = business?.category === "plumber";

  useEffect(() => {
    // Plumber accounts use the plumber-specific setup flow.
    if (isPlumber) {
      void router.replace("/plumbers/setup");
    }
  }, [isPlumber, router]);
  const defaultVertical = useMemo(
    () => deriveVerticalFromCategory(business?.category) ?? DEFAULT_FORM.vertical_type,
    [business?.category],
  );
  const [form, setForm] = useState<BusinessProfileForm>(() => {
    if (typeof window !== "undefined") {
      const stored = window.localStorage.getItem(ONBOARDING_DRAFT_KEY);
      if (stored) {
        try {
          const parsed = JSON.parse(stored) as Partial<BusinessProfileForm>;
          return {
            ...DEFAULT_FORM,
            ...parsed,
            vertical_type: (parsed.vertical_type as VerticalType) ?? defaultVertical,
          };
        } catch {
          // ignore malformed draft
        }
      }
    }
    return normalizeProfile(undefined, defaultVertical);
  });
  const [step, setStep] = useState(0);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [audiencePreset, setAudiencePreset] = useState("custom");
  const [taglineLoading, setTaglineLoading] = useState(false);
  const [taglineError, setTaglineError] = useState<string | null>(null);

  useEffect(() => {
    if (!statusLoading && status?.onboarding_complete) {
      // Plumber accounts should never land on the legacy SMB dashboard.
      void router.replace(isPlumber ? "/plumbers/app/overview" : "/dashboard");
    }
  }, [isPlumber, router, status, statusLoading]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    window.localStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(form));
  }, [form]);

  useEffect(() => {
    let isMounted = true;
    setLoadingProfile(true);
    setError(null);
    api
      .get<ApiBusinessProfile>("/onboarding/profile")
      .then((response) => {
        if (isMounted && hasMeaningfulProfileData(response)) {
          const normalized = normalizeProfile(response, defaultVertical);
          setForm(normalized);
          if (typeof window !== "undefined") {
            window.localStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(normalized));
          }
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Unable to load onboarding profile.");
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoadingProfile(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, [api, defaultVertical]);

  useEffect(() => {
    const options = targetAudiencePresets[form.vertical_type] || [];
    if (!form.target_audience) {
      setAudiencePreset("custom");
      return;
    }
    const match = options.find((option) => option === form.target_audience);
    setAudiencePreset(match ?? "custom");
  }, [form.target_audience, form.vertical_type]);

  const totalSteps = stepLabels.length;

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const storedStepValue = window.localStorage.getItem(ONBOARDING_STEP_KEY);
    if (!storedStepValue) {
      return;
    }
    const parsed = Number(storedStepValue);
    if (!Number.isNaN(parsed)) {
      setStep(Math.min(Math.max(parsed, 0), totalSteps - 1));
    }
  }, [totalSteps]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    window.localStorage.setItem(ONBOARDING_STEP_KEY, String(step));
  }, [step]);
  const businessCategoryText = `${business?.category ?? ""} ${business?.name ?? ""}`.toLowerCase();

  const restaurantProfile = useMemo(() => {
    if (!businessCategoryText) {
      return null;
    }
    return restaurantSuggestionProfiles.find((profile) => profile.pattern.test(businessCategoryText)) ?? null;
  }, [businessCategoryText]);

  const barberProfile = useMemo(() => {
    if (!businessCategoryText) {
      return null;
    }
    return barberSuggestionProfiles.find((profile) => profile.pattern.test(businessCategoryText)) ?? null;
  }, [businessCategoryText]);

  const nailProfile = useMemo(() => {
    if (!businessCategoryText) {
      return null;
    }
    return nailSuggestionProfiles.find((profile) => profile.pattern.test(businessCategoryText)) ?? null;
  }, [businessCategoryText]);

  const dynamicCuisineSuggestions =
    restaurantProfile?.cuisines && restaurantProfile.cuisines.length > 0 ? restaurantProfile.cuisines : cuisineSuggestions;
  const dynamicDishSuggestions =
    restaurantProfile?.dishes && restaurantProfile.dishes.length > 0 ? restaurantProfile.dishes : dishSuggestions;
  const dynamicBarberServices =
    barberProfile?.services && barberProfile.services.length > 0 ? barberProfile.services : barberServiceSuggestions;
  const dynamicNailServices =
    nailProfile?.services && nailProfile.services.length > 0 ? nailProfile.services : nailServiceSuggestions;
  const dynamicNailStyles =
    nailProfile?.styles && nailProfile.styles.length > 0 ? nailProfile.styles : nailStyleSuggestions;

  const verticalLabel = useMemo(
    () => verticalOptions.find((option) => option.value === form.vertical_type)?.label ?? form.vertical_type,
    [form.vertical_type],
  );

  const summaryEntries = useMemo(() => {
    const entries: Array<{ label: string; value: string }> = [
      { label: "Vertical", value: verticalLabel },
      { label: "City / neighborhood", value: form.city || "Not set" },
      { label: "Target audience", value: form.target_audience || "Not set" },
      { label: "Price level", value: form.price_level || "Not set" },
      { label: "Tagline", value: form.tagline || "Not set" },
    ];

    if (form.vertical_type === "restaurant") {
      if (form.cuisine_types.length) {
        entries.push({ label: "Cuisine styles", value: formatList(form.cuisine_types) });
      }
      if (form.top_dishes.length) {
        entries.push({ label: "Top dishes", value: formatList(form.top_dishes) });
      }
      if (form.signature_dish) {
        entries.push({ label: "Signature dish", value: form.signature_dish });
      }
      const serviceModes = [
        form.supports_dine_in ? "Dine-in" : null,
        form.supports_takeout ? "Takeout" : null,
        form.supports_delivery ? "Delivery" : null,
      ].filter(Boolean);
      if (serviceModes.length) {
        entries.push({ label: "Service modes", value: serviceModes.join(", ") });
      }
    }

    if (form.vertical_type === "barbershop") {
      if (form.core_services_barber.length) {
        entries.push({ label: "Core services", value: formatList(form.core_services_barber) });
      }
      if (form.vibe) {
        const vibeLabel = vibes.find((option) => option.value === form.vibe)?.label ?? form.vibe;
        entries.push({ label: "Shop vibe", value: vibeLabel });
      }
    }

    if (form.vertical_type === "nail_salon") {
      if (form.core_services_nail.length) {
        entries.push({ label: "Core nail services", value: formatList(form.core_services_nail) });
      }
      if (form.style_keywords.length) {
        entries.push({ label: "Style keywords", value: formatList(form.style_keywords) });
      }
    }

    return entries;
  }, [
    form.city,
    form.core_services_barber,
    form.core_services_nail,
    form.cuisine_types,
    form.price_level,
    form.signature_dish,
    form.style_keywords,
    form.supports_delivery,
    form.supports_dine_in,
    form.supports_takeout,
    form.target_audience,
    form.tagline,
    form.top_dishes,
    form.vibe,
    form.vertical_type,
    verticalLabel,
  ]);

  const isStepValid = (currentStep: number) => {
    if (currentStep === 0) {
      return Boolean(
        form.vertical_type && form.price_level && form.city.trim().length && form.target_audience.trim().length,
      );
    }
    return true;
  };

  const currentStepIsValid = isStepValid(step);

  const handleNext = () => {
    if (!currentStepIsValid) {
      return;
    }
    setStep((current) => Math.min(totalSteps - 1, current + 1));
  };

  const handleBack = () => {
    setStep((current) => Math.max(0, current - 1));
  };

  const handleAudiencePresetChange = (value: string) => {
    setAudiencePreset(value);
    if (value === "custom") {
      return;
    }
    setForm((prev) => ({ ...prev, target_audience: value }));
  };

  const requestTagline = async () => {
    setTaglineLoading(true);
    setTaglineError(null);
    try {
      const response = await api.post<{ tagline: string }>("/onboarding/tagline", {
        vertical_type: form.vertical_type,
        target_audience: form.target_audience || undefined,
        city: form.city || undefined,
        price_level: form.price_level || undefined,
        vibe: form.vibe || undefined,
        business_name: business?.name,
      });
      setForm((prev) => ({ ...prev, tagline: response.tagline }));
    } catch (err) {
      setTaglineError(err instanceof Error ? err.message : "Unable to generate a tagline right now.");
    } finally {
      setTaglineLoading(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await saveProfile();
  };

  const saveProfile = async () => {
    setSaving(true);
    setError(null);
    const payload = buildBusinessProfilePayload(form);
    try {
      await api.post("/onboarding/profile", payload);
      await refresh();
      await refreshStatus();
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(ONBOARDING_DRAFT_KEY);
        window.localStorage.removeItem(ONBOARDING_STEP_KEY);
      }
      void router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save onboarding profile.");
    } finally {
      setSaving(false);
    }
  };

  type ChipField =
    | "cuisine_types"
    | "top_dishes"
    | "core_services_barber"
    | "core_services_nail"
    | "style_keywords";

  const renderChipInput = useCallback(
    (props: Omit<ChipInputProps, "value" | "onChange">, field: ChipField) => (
      <ChipInput
        {...props}
        value={form[field]}
        onChange={(items) => setForm((prev) => ({ ...prev, [field]: items }))}
      />
    ),
    [form],
  );

  const verticalSpecificFields = useMemo(() => {
    if (form.vertical_type === "restaurant") {
      return (
        <div className="space-y-6">
          {renderChipInput(
            {
              label: "Cuisine styles",
              placeholder: "E.g. izakaya, vegan comfort, tasting menu",
              helperText: "Press Enter or comma to add each style. Click a suggestion to add instantly.",
              suggestions: dynamicCuisineSuggestions,
            },
            "cuisine_types",
          )}
          {renderChipInput(
            {
              label: "Top dishes",
              placeholder: "E.g. smash burger, truffle pasta",
              helperText: "Highlight the dishes guests rave about.",
              suggestions: dynamicDishSuggestions,
            },
            "top_dishes",
          )}
          <div className="space-y-2">
            <label htmlFor="signatureDish">Signature dish</label>
            <input
              id="signatureDish"
              type="text"
              placeholder="Wood-fired spicy pepperoni pie"
              value={form.signature_dish}
              onChange={(event) => setForm((prev) => ({ ...prev, signature_dish: event.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold text-text">Service modes</p>
            <div className="flex flex-wrap gap-4">
              <label className="inline-flex items-center gap-2 text-sm text-text">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border text-accent focus:ring-accent"
                  checked={form.supports_dine_in}
                  onChange={(event) => setForm((prev) => ({ ...prev, supports_dine_in: event.target.checked }))}
                />
                Dine-in
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-text">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border text-accent focus:ring-accent"
                  checked={form.supports_takeout}
                  onChange={(event) => setForm((prev) => ({ ...prev, supports_takeout: event.target.checked }))}
                />
                Takeout
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-text">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border text-accent focus:ring-accent"
                  checked={form.supports_delivery}
                  onChange={(event) => setForm((prev) => ({ ...prev, supports_delivery: event.target.checked }))}
                />
                Delivery
              </label>
            </div>
          </div>
        </div>
      );
    }

    if (form.vertical_type === "barbershop") {
      return (
        <div className="space-y-6">
          {renderChipInput(
            {
              label: "Core services",
              placeholder: "Skin fades, beard trims, kids cuts…",
              helperText: "List the appointments you want us to prioritize.",
              suggestions: dynamicBarberServices,
            },
            "core_services_barber",
          )}
          <div className="space-y-2">
            <label htmlFor="barberVibe">Shop vibe</label>
            <select
              id="barberVibe"
              value={form.vibe}
              onChange={(event) => setForm((prev) => ({ ...prev, vibe: event.target.value }))}
            >
              {vibes.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      );
    }

    if (form.vertical_type === "nail_salon") {
      return (
        <div className="space-y-6">
          {renderChipInput(
            {
              label: "Core nail services",
              placeholder: "E.g. gel sets, BIAB overlays, pedis",
              helperText: "Add each service so we can speak to it.",
              suggestions: dynamicNailServices,
            },
            "core_services_nail",
          )}
          {renderChipInput(
            {
              label: "Style keywords",
              placeholder: "Minimal, bold chrome, ombré, seasonal art…",
              helperText: "Think Pinterest board descriptors.",
              suggestions: dynamicNailStyles,
            },
            "style_keywords",
          )}
        </div>
      );
    }

    return (
      <p className="muted">
        Tell us about your flagship services or signature offerings. Even outside the spotlight verticals, we&apos;ll tailor
        prompts to your niche.
      </p>
    );
  }, [
    dynamicBarberServices,
    dynamicCuisineSuggestions,
    dynamicDishSuggestions,
    dynamicNailServices,
    dynamicNailStyles,
    form,
    renderChipInput,
  ]);

  if (loadingProfile || statusLoading) {
    return (
      <div className="card">
        <p className="muted">Loading your onboarding wizard…</p>
      </div>
    );
  }

  return (
    <AuthOnboardingLayout
      title="Set up your business profile"
      subtitle="Configure your workspace once so responses and workflows stay consistent."
    >
      <div className="space-y-6">
        <header className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {stepLabels.map((label, index) => {
              const isActive = index === step;
              return (
                <div
                  key={label}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
                    isActive ? "border-accent bg-accent text-white shadow-soft" : "border-border bg-surface text-muted"
                  }`}
                >
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                      isActive ? "bg-white text-text" : "bg-surface-alt text-muted"
                    }`}
                  >
                    {index + 1}
                  </span>
                  {label}
                </div>
              );
            })}
          </div>
        </header>

        {error && (
          <div className="rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</div>
        )}

        <form className="space-y-6" onSubmit={handleSubmit}>
        {step === 0 && (
          <section className="card space-y-6">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Step 1 · Basics</p>
              <h2 className="text-xl font-semibold text-text">Business basics</h2>
              <p className="muted">
                Share the essentials so we can tailor every AI touchpoint to your neighborhood and guests.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="verticalType">Vertical</label>
                <select
                  id="verticalType"
                  value={form.vertical_type}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, vertical_type: event.target.value as VerticalType }))
                  }
                >
                  {verticalOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label htmlFor="city">City or neighborhood</label>
                <input
                  id="city"
                  type="text"
                  value={form.city}
                  onChange={(event) => setForm((prev) => ({ ...prev, city: event.target.value }))}
                  placeholder="e.g. Brooklyn, NY"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label htmlFor="targetAudience">Target audience</label>
                <div className="grid gap-3 md:grid-cols-[minmax(200px,1fr)_2fr]">
                  <select
                    id="targetAudiencePreset"
                    value={audiencePreset}
                    onChange={(event) => handleAudiencePresetChange(event.target.value)}
                  >
                    <option value="custom">Custom (type your own)</option>
                    {targetAudiencePresets[form.vertical_type].map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  <input
                    id="targetAudience"
                    type="text"
                    value={form.target_audience}
                    onChange={(event) => setForm((prev) => ({ ...prev, target_audience: event.target.value }))}
                    placeholder="Busy parents, office lunch crowd, etc."
                  />
                </div>
                <p className="muted text-xs">Use a preset for inspiration or describe your dream customers.</p>
              </div>
              <div className="space-y-2">
                <label htmlFor="priceLevel">Price level</label>
                <select
                  id="priceLevel"
                  value={form.price_level}
                  onChange={(event) => setForm((prev) => ({ ...prev, price_level: event.target.value }))}
                >
                  {priceLevels.map((level) => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor="tagline">Tagline or short description</label>
              <div className="flex flex-col gap-2 md:flex-row">
                <input
                  id="tagline"
                  type="text"
                  value={form.tagline}
                  onChange={(event) => setForm((prev) => ({ ...prev, tagline: event.target.value }))}
                  placeholder="Neighborhood pasta bar with wood-fired pies"
                  className="flex-1"
                />
                <button
                  type="button"
                  onClick={requestTagline}
                  disabled={taglineLoading}
                  className="w-full justify-center md:w-auto"
                >
                  {taglineLoading ? "Generating…" : "Generate with AI"}
                </button>
              </div>
              {taglineError && <p className="text-sm text-danger">{taglineError}</p>}
            </div>
          </section>
        )}

        {step === 1 && (
          <section className="card space-y-6">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Step 2 · Vertical details</p>
              <h2 className="text-xl font-semibold text-text">Dial in your offerings</h2>
              <p className="muted">
                Highlight the specifics people rave about—whether it&apos;s signature dishes, shop vibes, or style cues.
              </p>
            </div>
            {verticalSpecificFields}
          </section>
        )}

        {step === 2 && (
          <section className="card space-y-6">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Step 3 · Brand voice</p>
              <h2 className="text-xl font-semibold text-text">Teach us your voice</h2>
              <p className="muted">
                These sliders become your mini style guide so every AI reply feels on-brand.
              </p>
            </div>
            <div className="space-y-4">
              {voiceGuidance.map((config) => (
                <div key={config.field} className="space-y-2 rounded-2xl border border-border bg-surface-alt/80 px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor={config.field} className="font-semibold text-text">
                      {config.label}
                    </label>
                    <span className="text-sm font-medium text-text">{form[config.field]}/10</span>
                  </div>
                  <p className="muted text-sm">{config.description}</p>
                  <input
                    id={config.field}
                    type="range"
                    min={0}
                    max={10}
                    value={form[config.field]}
                    onChange={(event) => setForm((prev) => ({ ...prev, [config.field]: Number(event.target.value) }))}
                    className="w-full accent-accent"
                  />
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <label htmlFor="voiceGuardrails">Things to avoid</label>
              <textarea
                id="voiceGuardrails"
                rows={4}
                value={form.voice_guardrails}
                placeholder="No slang, avoid profanity, don’t mention long wait times, etc."
                onChange={(event) => setForm((prev) => ({ ...prev, voice_guardrails: event.target.value }))}
              />
            </div>
          </section>
        )}

        {step === 3 && (
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">Step 4 · Review</p>
                <h2 className="text-xl font-semibold text-text">Snapshot before we launch</h2>
                <p className="muted">Make sure the highlights match how you describe the business in real life.</p>
              </div>
              <div className="space-y-3">
                {summaryEntries.map((entry, index) => (
                  <div
                    key={`${entry.label}-${index.toString()}`}
                    className="rounded-2xl border border-border bg-surface-alt/70 px-4 py-3"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">{entry.label}</p>
                    <p className="text-sm text-text">{entry.value}</p>
                  </div>
                ))}
              </div>
            </section>
            <section className="card space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">Google Business Profile</p>
                <h2 className="text-xl font-semibold text-text">Review sync</h2>
                <p className="muted">Connect Google so we can pull reviews and draft AI responses automatically.</p>
              </div>
              {googleStatus.loading ? (
                <p className="muted">Checking connection…</p>
              ) : googleStatus.connected ? (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
                    Connected as {googleStatus.account_name || "your Google Business Profile"}
                  </div>
                  <Link href="/onboarding/google" className="text-sm font-semibold text-accent hover:underline">
                    Manage or reconnect
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="muted text-sm">You&apos;re not connected yet—link Google to unlock review syncing.</p>
                  <Link
                    href="/onboarding/google"
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-transparent bg-accent px-4 py-2 text-sm font-medium text-white shadow-soft transition hover:bg-accent-strong"
                  >
                    Connect Google
                  </Link>
                </div>
              )}
            </section>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBack}
            disabled={step === 0 || saving}
            className="border border-border bg-surface text-text shadow-soft hover:bg-surface-alt disabled:opacity-60"
          >
            Back
          </button>
          {step < totalSteps - 1 ? (
            <button type="button" onClick={handleNext} disabled={!currentStepIsValid || saving}>
              Next
            </button>
          ) : (
            <div className="flex flex-wrap gap-3">
              <Link
                href="/social"
                className="inline-flex items-center rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-text shadow-soft transition hover:bg-surface-alt"
              >
                Jump into Social AI
              </Link>
              <button type="submit" disabled={saving}>
                {saving ? "Finishing…" : "Finish & go to dashboard"}
              </button>
            </div>
          )}
        </div>
        </form>
      </div>
    </AuthOnboardingLayout>
  );
}

const ProtectedOnboardingPage = withProtectedPage(OnboardingPage, { allowIncompleteOnboarding: true });
(ProtectedOnboardingPage as ComponentType<unknown> & { getLayout?: (page: ReactElement) => ReactElement }).getLayout = (
  page: ReactElement,
) => page;

export default ProtectedOnboardingPage;


