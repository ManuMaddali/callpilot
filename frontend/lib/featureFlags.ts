import type { SubscriptionSummary } from "../hooks/useTenant";

export type FeatureName = "reviews" | "social" | "phone";

export function isFeatureEnabled(subscription: SubscriptionSummary | null, feature: FeatureName): boolean {
  if (!subscription) {
    return false;
  }
  const flags = subscription.feature_flags;
  if (!flags) {
    return false;
  }
  if (feature === "reviews") {
    return flags.has_reviews;
  }
  if (feature === "social") {
    return flags.has_social;
  }
  return flags.has_phone;
}

