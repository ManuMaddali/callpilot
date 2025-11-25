import { useCallback, useMemo, useState } from "react";

import { useApi } from "../../hooks/useApi";
import { useOnboardingStatus } from "../../hooks/useOnboardingStatus";
import { SocialCampaignSection } from "./SocialCampaignSection";
import { SocialHeader } from "./SocialHeader";
import { SocialIdeasSection } from "./SocialIdeasSection";
import { SocialMediaSection, deriveLabelFromFileName } from "./SocialMediaSection";
import { SocialPlatformThemeSection } from "./SocialPlatformThemeSection";
import {
  ActivePlatformTab,
  GOAL_OPTIONS,
  MediaAsset,
  MediaAssetInput,
  Platform,
  SocialVideoIdea,
  Theme,
} from "./types";

type ApiVideoIdea = {
  id: number;
  platform: Platform;
  title: string;
  hook: string;
  script_beats: string[];
  suggested_assets: string[];
  caption: string;
  cta: string;
  duration_seconds?: number;
};

type UploadedMediaPayload = {
  label: string;
  reference_url?: string;
  asset_id?: number;
};

type SocialGenerateResponse = {
  campaign_id: number;
  videos: ApiVideoIdea[];
};

type MediaUploadResponse = {
  asset_id: number;
  label: string;
  public_url: string;
  path: string;
  created_at: string;
};

type SocialMediaAnalyzeResponse = {
  label_suggestion: string;
  colors: string[];
  tags: string[];
};

type CampaignGoalsResponse = {
  goals: string[];
};

const MIN_DESCRIPTION_LENGTH = 20;
const DEFAULT_GOAL = GOAL_OPTIONS[0]?.label ?? "Promote a new item";

export function SocialWorkspace() {
  const api = useApi();
  const { status: onboardingStatus } = useOnboardingStatus();
  const verticalType = onboardingStatus?.vertical_type ?? "restaurant";
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);
  const [goal, setGoal] = useState<string>(DEFAULT_GOAL);
  const [description, setDescription] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] = useState<Platform[]>(["instagram_reels", "tiktok"]);
  const [theme, setTheme] = useState<Theme | undefined>();
  const [ideasPerPlatform, setIdeasPerPlatform] = useState(3);
  const [ideas, setIdeas] = useState<SocialVideoIdea[]>([]);
  const [activePlatform, setActivePlatform] = useState<ActivePlatformTab>("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [campaignId, setCampaignId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string>();
  const [suggestedGoals, setSuggestedGoals] = useState<string[]>([]);
  const [loadingGoals, setLoadingGoals] = useState(false);

  const meetsDescriptionRequirement = description.trim().length >= MIN_DESCRIPTION_LENGTH;
  const baseCanGenerate = selectedPlatforms.length > 0 && meetsDescriptionRequirement;
  const canSuggestGoals = description.trim().length > 0;

  const mediaTags = useMemo(() => {
    const tagSet = new Set<string>();
    mediaAssets.forEach((asset) => {
      (asset.tags ?? []).forEach((tag) => {
        if (tag) {
          tagSet.add(tag);
        }
      });
    });
    return Array.from(tagSet);
  }, [mediaAssets]);

  const analyzeMedia = useCallback(
    async (asset: MediaAsset) => {
      const sourceUrl = asset.referenceUrl ?? asset.publicUrl;
      if (!sourceUrl) {
        return;
      }
      try {
        const suggestion = await api.post<SocialMediaAnalyzeResponse>("/social/media/analyze", {
          media_id: asset.id,
          url: sourceUrl,
          context: verticalType || "local business",
        });
        setMediaAssets((prev) =>
          prev.map((candidate) =>
            candidate.id === asset.id
              ? {
                  ...candidate,
                  colors: suggestion.colors,
                  tags: suggestion.tags,
                  label:
                    candidate.label?.trim() && candidate.label !== "Untitled asset"
                      ? candidate.label
                      : suggestion.label_suggestion || candidate.label,
                }
              : candidate,
          ),
        );
      } catch (err) {
        console.error("Failed to analyze media", err);
      }
    },
    [api, verticalType],
  );

  const fetchSuggestedGoals = useCallback(async () => {
    if (!canSuggestGoals) {
      return;
    }
    setLoadingGoals(true);
    try {
      const response = await api.post<CampaignGoalsResponse>("/social/campaign/goals", {
        vertical_type: verticalType,
        description: description.trim(),
        media_tags: mediaTags,
      });
      setSuggestedGoals(response.goals ?? []);
    } catch (err) {
      console.error("Failed to fetch campaign goals", err);
    } finally {
      setLoadingGoals(false);
    }
  }, [api, canSuggestGoals, description, mediaTags, verticalType]);

  const handleAddAsset = (asset: MediaAssetInput) => {
    const referenceUrl = asset.referenceUrl ?? asset.publicUrl ?? asset.objectUrl;
    const newAsset: MediaAsset = {
      id: asset.id ?? crypto.randomUUID(),
      label: asset.label,
      referenceUrl,
      fileName: asset.fileName,
      objectUrl: asset.objectUrl,
      assetId: asset.assetId,
      publicUrl: asset.publicUrl ?? referenceUrl,
      createdAt: asset.createdAt,
      colors: asset.colors,
      tags: asset.tags,
    };
    setMediaAssets((prev) => [...prev, newAsset]);
    void analyzeMedia(newAsset);
  };

  const handleUploadFiles = async (files: FileList) => {
    if (!files.length) {
      return;
    }
    setUploadError(undefined);
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append("file", file);
        const uploaded = await api.postForm<MediaUploadResponse>("/uploads", formData);
        const derivedLabel = uploaded.label?.trim() || deriveLabelFromFileName(file.name);
        handleAddAsset({
          id: String(uploaded.asset_id),
          label: derivedLabel,
          referenceUrl: uploaded.public_url,
          fileName: file.name,
          assetId: uploaded.asset_id,
          publicUrl: uploaded.public_url,
          createdAt: uploaded.created_at,
        });
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Unable to upload media right now.");
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveAsset = (id: string) => {
    setMediaAssets((prev) => prev.filter((asset) => asset.id !== id));
  };

  const handleUpdateAssetLabel = (id: string, label: string) => {
    setMediaAssets((prev) =>
      prev.map((asset) => (asset.id === id ? { ...asset, label } : asset)),
    );
  };

  const handleTogglePlatform = (platform: Platform) => {
    setSelectedPlatforms((prev) =>
      prev.includes(platform) ? prev.filter((value) => value !== platform) : [...prev, platform],
    );
  };

  const handleThemeChange = (nextTheme: Theme) => {
    setTheme((current) => (current === nextTheme ? undefined : nextTheme));
  };

  const handleGenerate = async () => {
    if (!baseCanGenerate) {
      setError("Add a bit more campaign detail and select at least one platform.");
      return;
    }

    setLoading(true);
    setError(undefined);
    setIdeas([]);
    setCampaignId(null);

    const payload = {
      campaign_goal: goal,
      campaign_description: description,
      platforms: selectedPlatforms,
      theme,
      media_assets:
        mediaAssets.length > 0
          ? mediaAssets.map(
              (asset): UploadedMediaPayload => ({
                label: asset.label,
                reference_url: asset.referenceUrl || asset.publicUrl || asset.objectUrl,
                asset_id: asset.assetId,
              }),
            )
          : undefined,
      ideas_per_platform: ideasPerPlatform,
    };

    try {
      const response = await api.post<SocialGenerateResponse>("/social/generate", payload);
      const mappedIdeas = (response.videos ?? []).map((idea) => ({
        id: String(idea.id),
        platform: idea.platform,
        title: idea.title,
        hook: idea.hook,
        scriptBeats: idea.script_beats ?? [],
        suggestedAssets: idea.suggested_assets ?? [],
        caption: idea.caption,
        cta: idea.cta,
        durationSeconds: idea.duration_seconds ?? undefined,
      }));
      setIdeas(mappedIdeas);
      setCampaignId(response.campaign_id ?? null);
      setActivePlatform("all");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to generate ideas right now.");
    } finally {
      setLoading(false);
    }
  };

  const mediaLabels = useMemo(() => mediaAssets.map((asset) => asset.label), [mediaAssets]);

  return (
    <div className="space-y-6">
      <SocialHeader />
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start">
        <div className="card space-y-5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent-soft text-[10px] text-accent">
              1
            </span>
            Set up your campaign
          </div>
          <div className="space-y-6">
            <div className="space-y-3">
              <SocialMediaSection
                mediaAssets={mediaAssets}
                onAddAsset={handleAddAsset}
                onRemoveAsset={handleRemoveAsset}
                onUploadFiles={handleUploadFiles}
                uploading={uploading}
                uploadError={uploadError}
                onUpdateAssetLabel={handleUpdateAssetLabel}
              />
            </div>
            <div className="my-4 border-t border-border/30"></div>
            <div className="space-y-3">
              <SocialCampaignSection
                goal={goal}
                description={description}
                onChangeGoal={setGoal}
                onChangeDescription={setDescription}
                suggestedGoals={suggestedGoals}
                loadingGoalSuggestions={loadingGoals}
                onSuggestGoals={fetchSuggestedGoals}
                canSuggestGoals={canSuggestGoals}
              />
            </div>
            <div className="my-4 border-t border-border/30"></div>
            <div className="space-y-3">
              <SocialPlatformThemeSection
                selectedPlatforms={selectedPlatforms}
                theme={theme}
                ideasPerPlatform={ideasPerPlatform}
                onTogglePlatform={handleTogglePlatform}
                onChangeTheme={handleThemeChange}
                onChangeIdeasPerPlatform={(count) => setIdeasPerPlatform(Math.max(1, Math.min(6, count)))}
                onGenerate={handleGenerate}
                loading={loading}
                canGenerate={baseCanGenerate}
                meetsDescriptionRequirement={meetsDescriptionRequirement}
                minDescriptionLength={MIN_DESCRIPTION_LENGTH}
                error={error}
              />
            </div>
          </div>
        </div>

        <div className="space-y-4 lg:sticky lg:top-6">
          {campaignId && (
            <p className="muted text-xs">
              Saved campaign #{campaignId} · {mediaLabels.length || 0} asset labels
            </p>
          )}
          <div className="card space-y-4">
            <SocialIdeasSection ideas={ideas} activePlatform={activePlatform} onChangePlatformTab={setActivePlatform} />
          </div>
        </div>
      </div>
    </div>
  );
}


