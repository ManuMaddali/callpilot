import { useEffect, useMemo, useState } from "react";

import { ActivePlatformTab, PLATFORM_OPTIONS, Platform, SocialVideo, SocialVideoIdea } from "./types";

type SocialIdeasSectionProps = {
  ideas: SocialVideoIdea[];
  activePlatform: ActivePlatformTab;
  onChangePlatformTab: (platform: ActivePlatformTab) => void;
  videosByIdea: Record<string, SocialVideo | undefined>;
  onGenerateVideo: (idea: SocialVideoIdea) => void;
  onPreviewVideo: (video: SocialVideo) => void;
  onRetryVideo: (videoId: string, ideaId: string) => void;
};

export function SocialIdeasSection({
  ideas,
  activePlatform,
  onChangePlatformTab,
  videosByIdea,
  onGenerateVideo,
  onPreviewVideo,
  onRetryVideo,
}: SocialIdeasSectionProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const ideaCounts = useMemo(() => {
    return PLATFORM_OPTIONS.reduce<Record<Platform, number>>((acc, option) => {
      acc[option.value] = ideas.filter((idea) => idea.platform === option.value).length;
      return acc;
    }, {} as Record<Platform, number>);
  }, [ideas]);

  const filteredIdeas =
    activePlatform === "all" ? ideas : ideas.filter((idea) => idea.platform === activePlatform);

  useEffect(() => {
    if (expandedId && !filteredIdeas.some((idea) => idea.id === expandedId)) {
      setExpandedId(null);
    }
  }, [expandedId, filteredIdeas]);

  const copyToClipboard = async (text: string) => {
    if (!navigator?.clipboard) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyCaption = (idea: SocialVideoIdea) => {
    if (!idea.caption) return;
    void copyToClipboard(idea.caption);
  };

  const handleCopyBeats = (idea: SocialVideoIdea) => {
    if (!idea.scriptBeats.length) return;
    void copyToClipboard(idea.scriptBeats.join("\n"));
  };

  const renderVideoControls = (idea: SocialVideoIdea) => {
    const video = videosByIdea[idea.id];
    if (!video) {
      return (
        <button type="button" className="btn-secondary px-3 py-1 text-xs" onClick={() => onGenerateVideo(idea)}>
          Generate video
        </button>
      );
    }

    if (video.status === "queued" || video.status === "rendering") {
      return (
        <div className="inline-flex items-center rounded-full bg-surface px-3 py-1 text-xs text-muted">
          <span className="mr-2 inline-flex h-3.5 w-3.5 animate-spin rounded-full border border-white/70 border-t-transparent"></span>
          Rendering video…
        </div>
      );
    }

    if (video.status === "ready") {
      const durationLabel = idea.durationSeconds ? `~${idea.durationSeconds}s` : "Short video";
      const downloadDisabled = !video.storage_url;
      return (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onPreviewVideo(video)}
            className="relative h-20 w-12 overflow-hidden rounded-lg border border-border/40"
          >
            {video.thumbnail_url ? (
              <img src={video.thumbnail_url} alt={idea.title} className="h-full w-full object-cover" />
            ) : (
              <div className="h-full w-full bg-surface-alt" />
            )}
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-xs">▶</div>
          </button>
          <div className="flex flex-col gap-1 text-xs">
            <p className="text-muted">
              {video.platform} · {durationLabel}
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={downloadDisabled ? undefined : video.storage_url ?? undefined}
                className={`btn-secondary text-xs ${downloadDisabled ? "pointer-events-none opacity-50" : ""}`}
                target="_blank"
                rel="noreferrer"
              >
                Download
              </a>
              <button type="button" className="btn-ghost text-xs" onClick={() => onPreviewVideo(video)}>
                Preview
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-1 text-xs text-red-300">
        <div className="flex items-center gap-2">
          Video render failed.
          <button type="button" className="btn-ghost text-[11px]" onClick={() => onRetryVideo(video.id, idea.id)}>
            Retry
          </button>
        </div>
        {video.error_message && <p className="text-[11px] text-red-200">{video.error_message}</p>}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <h2 className="text-base font-semibold">Ideas</h2>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={tabClasses(activePlatform === "all")}
          onClick={() => onChangePlatformTab("all")}
        >
          All ({ideas.length})
        </button>
        {PLATFORM_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={tabClasses(activePlatform === option.value)}
            onClick={() => onChangePlatformTab(option.value)}
          >
            {option.label} ({ideaCounts[option.value] ?? 0})
          </button>
        ))}
      </div>

      {filteredIdeas.length === 0 ? (
        <p className="muted">No ideas yet. Generate a campaign to see platform-specific results.</p>
      ) : (
        <div className="max-h-[80vh] space-y-3 overflow-y-auto pr-2">
          {filteredIdeas.map((idea) => {
            const platformLabel = PLATFORM_OPTIONS.find((option) => option.value === idea.platform)?.label ?? idea.platform;
            const durationLabel = idea.durationSeconds ? `~${idea.durationSeconds}s` : "Short form";
            const isExpanded = expandedId === idea.id;
            return (
              <div key={idea.id} className="space-y-2 rounded-2xl border border-border/40 bg-surface-alt/70 px-3 py-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                    {platformLabel} · {durationLabel}
                  </p>
                  <h3 className="text-sm font-semibold leading-tight">{idea.title}</h3>
                </div>
                {idea.hook && <p className="text-sm leading-snug text-white/80">{idea.hook}</p>}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button type="button" className="btn-secondary px-3 py-1 text-xs" onClick={() => handleCopyCaption(idea)}>
                    Copy caption
                  </button>
                  <button type="button" className="btn-secondary px-3 py-1 text-xs" onClick={() => handleCopyBeats(idea)}>
                    Copy beats
                  </button>
                  <button
                    type="button"
                    className="btn-ghost ml-auto text-xs text-white/80 hover:text-white"
                    onClick={() => setExpandedId((prev) => (prev === idea.id ? null : idea.id))}
                  >
                    {isExpanded ? "Hide details" : "Show details"}
                  </button>
                </div>
                {isExpanded && (
                  <div className="mt-2 border-t border-border/30 pt-2 text-xs space-y-2 whitespace-pre-line">
                    {idea.scriptBeats.length > 0 && (
                      <div>
                        <p className="mb-1 font-medium">Script beats</p>
                        <p>{idea.scriptBeats.join("\n")}</p>
                      </div>
                    )}
                    {idea.caption && (
                      <div>
                        <p className="mb-1 font-medium">Caption</p>
                        <p>{idea.caption}</p>
                      </div>
                    )}
                    {idea.cta && (
                      <div>
                        <p className="mb-1 font-medium">Call to action</p>
                        <p>{idea.cta}</p>
                      </div>
                    )}
                    {idea.suggestedAssets.length > 0 && (
                      <div>
                        <p className="mb-1 font-medium">Suggested assets</p>
                        <p>{idea.suggestedAssets.join(", ")}</p>
                      </div>
                    )}
                  </div>
                )}
                <div className="mt-3">{renderVideoControls(idea)}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const tabClasses = (active: boolean) =>
  `inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
    active
      ? "border-accent bg-accent-soft text-accent shadow-sm"
      : "border-border/40 bg-surface-alt/70 text-white/80 hover:text-white hover:border-accent"
  }`;


