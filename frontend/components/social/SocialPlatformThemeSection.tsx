import { PLATFORM_OPTIONS, THEME_OPTIONS, Platform, Theme } from "./types";

type SocialPlatformThemeSectionProps = {
  selectedPlatforms: Platform[];
  theme?: Theme;
  ideasPerPlatform: number;
  onTogglePlatform: (platform: Platform) => void;
  onChangeTheme: (theme: Theme) => void;
  onChangeIdeasPerPlatform: (count: number) => void;
  onGenerate: () => void;
  loading: boolean;
  canGenerate: boolean;
  meetsDescriptionRequirement: boolean;
  minDescriptionLength: number;
  error?: string;
};

export function SocialPlatformThemeSection({
  selectedPlatforms,
  theme,
  ideasPerPlatform,
  onTogglePlatform,
  onChangeTheme,
  onChangeIdeasPerPlatform,
  onGenerate,
  loading,
  canGenerate,
  meetsDescriptionRequirement,
  minDescriptionLength,
  error,
}: SocialPlatformThemeSectionProps) {
  const isDisabled = !canGenerate || loading;
  const chipClasses = (active: boolean) =>
    `inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
      active
        ? "border-accent bg-accent-soft text-accent shadow-sm"
        : "border-border/50 bg-surface-alt/60 text-white/80 hover:text-white hover:border-accent"
    }`;

  return (
    <div className="space-y-4">
      <h3 className="text-xs font-medium text-white/90 tracking-tight">Platforms &amp; vibe</h3>
      <div className="space-y-4">
        <div className="space-y-2">
          <p className="text-xs font-medium text-white/90 tracking-tight">Platforms</p>
          <div className="flex flex-wrap gap-2">
            {PLATFORM_OPTIONS.map((option) => {
              const isActive = selectedPlatforms.includes(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onTogglePlatform(option.value)}
                  className={chipClasses(isActive)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-white/90 tracking-tight">Theme</p>
          <div className="flex flex-wrap gap-2">
            {THEME_OPTIONS.map((option) => {
              const isActive = option.value === theme;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onChangeTheme(option.value)}
                  className={chipClasses(isActive)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="ideasPerPlatform" className="text-xs font-medium text-white/90 tracking-tight">
            Ideas per platform
          </label>
          <input
            id="ideasPerPlatform"
            type="number"
            min={1}
            max={6}
            value={ideasPerPlatform}
            onChange={(event) => onChangeIdeasPerPlatform(Number(event.target.value))}
            className="max-w-[200px]"
          />
        </div>
      </div>

      <div className="space-y-2" data-description-min={minDescriptionLength}>
        <h4 className="text-sm font-semibold">Generate ideas</h4>
        <button type="button" onClick={onGenerate} disabled={isDisabled} className="btn-primary w-full sm:w-auto">
          {loading ? "Generating…" : "Generate video ideas"}
        </button>
        <p className="text-xs text-muted">
          • Requires at least one platform
          <br />
          • Uses your uploaded visuals
          <br />
          • Best results with a clear description
        </p>
        <p className="muted text-xs">
          Results will appear on the right. Include at least one platform and a detailed campaign description.
        </p>
        {error && (
          <div className="rounded-2xl border border-danger/30 bg-danger/5 px-3 py-2">
            <p className="text-xs font-medium text-danger">{error}</p>
          </div>
        )}
      </div>
    </div>
  );
}


