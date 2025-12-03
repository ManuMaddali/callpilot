export type MediaAsset = {
  id: string;
  label: string;
  referenceUrl?: string;
  fileName?: string;
  objectUrl?: string;
  assetId?: number;
  publicUrl?: string;
  createdAt?: string;
  colors?: string[];
  tags?: string[];
};

export type MediaAssetInput = Omit<MediaAsset, "id"> & { id?: string };

export type CampaignGoal =
  | "promote_new_item"
  | "drive_bookings"
  | "behind_scenes"
  | "special_event"
  | "other";

export type Platform = "instagram_reels" | "instagram_posts" | "tiktok";

export type Theme = "clean" | "playful" | "luxury" | "high_energy" | "calm";

export type SocialVideoIdea = {
  id: string;
  platform: Platform;
  title: string;
  hook: string;
  scriptBeats: string[];
  suggestedAssets: string[];
  caption: string;
  cta: string;
  durationSeconds?: number;
};

export type ActivePlatformTab = "all" | Platform;

export type SocialVideoStatus = "queued" | "rendering" | "ready" | "failed";

export type SocialVideo = {
  id: string;
  social_idea_id: string;
  status: SocialVideoStatus;
  platform: string;
  aspect_ratio: string;
  style?: string | null;
  tts_enabled: boolean;
  stock_broll_enabled: boolean;
  storage_url?: string | null;
  thumbnail_url?: string | null;
  error_message?: string | null;
  created_at: string;
  updated_at: string;
};

export const PLATFORM_OPTIONS: { value: Platform; label: string }[] = [
  { value: "instagram_reels", label: "Instagram Reels" },
  { value: "instagram_posts", label: "Instagram Posts" },
  { value: "tiktok", label: "TikTok" },
];

export const GOAL_OPTIONS: { value: CampaignGoal; label: string }[] = [
  { value: "promote_new_item", label: "Promote a new item" },
  { value: "drive_bookings", label: "Drive bookings or appointments" },
  { value: "behind_scenes", label: "Behind the scenes" },
  { value: "special_event", label: "Special event or holiday" },
  { value: "other", label: "Other" },
];

export const THEME_OPTIONS: { value: Theme; label: string }[] = [
  { value: "clean", label: "Clean" },
  { value: "playful", label: "Playful" },
  { value: "luxury", label: "Luxury" },
  { value: "high_energy", label: "High energy" },
  { value: "calm", label: "Calm" },
];


