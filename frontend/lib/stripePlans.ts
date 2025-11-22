export type PlanCatalogEntry = {
  key: string;
  name: string;
  description: string;
  priceMonthly: number;
  features: string[];
  stripePriceId?: string;
};

export const planCatalog: PlanCatalogEntry[] = [
  {
    key: "basic",
    name: "Basic Reviews",
    description: "Automated review replies and inbox management.",
    priceMonthly: 29,
    features: [
      "AI review replies",
      "Basic sentiment tagging",
      "Up to 500 replies / month",
    ],
    stripePriceId: process.env.NEXT_PUBLIC_PRICE_BASIC_REVIEWS || "",
  },
  {
    key: "social",
    name: "Social Pro",
    description: "AI-generated social content plus scheduling.",
    priceMonthly: 49,
    features: ["Everything in Basic", "Content templates", "Calendar export"],
    stripePriceId: process.env.NEXT_PUBLIC_PRICE_SOCIAL_PRO || "",
  },
  {
    key: "phone",
    name: "Call Agent",
    description: "Voice agent that books appointments for you.",
    priceMonthly: 79,
    features: ["Custom voice", "Knowledge ingestion", "Call transcripts"],
    stripePriceId: process.env.NEXT_PUBLIC_PRICE_CALL_AGENT || "",
  },
  {
    key: "suite",
    name: "Full Suite",
    description: "All AI assistants plus priority support.",
    priceMonthly: 129,
    features: ["Everything in Phone", "Usage analytics", "Live support"],
    stripePriceId: process.env.NEXT_PUBLIC_PRICE_FULL_SUITE || "",
  },
];
