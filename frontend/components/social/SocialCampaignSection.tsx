import { GOAL_OPTIONS } from "./types";

type SocialCampaignSectionProps = {
  goal: string;
  description: string;
  suggestedGoals: string[];
  loadingGoalSuggestions: boolean;
  canSuggestGoals: boolean;
  onChangeGoal: (goal: string) => void;
  onChangeDescription: (value: string) => void;
  onSuggestGoals: () => void;
};

export function SocialCampaignSection({
  goal,
  description,
  suggestedGoals,
  loadingGoalSuggestions,
  canSuggestGoals,
  onChangeGoal,
  onChangeDescription,
  onSuggestGoals,
}: SocialCampaignSectionProps) {
  const canShowSuggestedGoals = description.trim().length >= 20;
  const hasSuggestedGoals = suggestedGoals.length > 0;

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-xs font-medium text-white/90 tracking-tight">Campaign brief</p>
        <label htmlFor="campaignDescription" className="text-xs font-medium text-white/90 tracking-tight">
          Describe what you want to promote
        </label>
        <p className="mt-1 text-xs text-muted">Add enough context so AI can draft strong hooks and captions.</p>
      </div>
      <textarea
        id="campaignDescription"
        rows={5}
        value={description}
        placeholder="We just added a smoky mezcal margarita flight for happy hour…"
        onChange={(event) => onChangeDescription(event.target.value)}
      />
      <p className="mt-1 text-xs text-muted">Add at least 20 characters so the AI understands the campaign.</p>

      <p className="text-xs font-medium text-white/90 tracking-tight">Preset goals</p>
      <div className="flex flex-wrap gap-2">
        {GOAL_OPTIONS.map((option) => (
          <button
            type="button"
            key={option.value}
            className="inline-flex items-center rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent transition hover:bg-accent/20"
            onClick={() => onChangeGoal(option.label)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {canShowSuggestedGoals && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-white/90 tracking-tight">AI suggested goals</p>
          {hasSuggestedGoals ? (
            <div className="flex flex-wrap gap-2">
              {suggestedGoals.map((suggested) => (
                <button
                  type="button"
                  key={suggested}
                  className="inline-flex items-center rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent transition hover:bg-accent/20"
                  onClick={() => onChangeGoal(suggested)}
                >
                  {suggested}
                </button>
              ))}
            </div>
          ) : (
            <button
              type="button"
              className="btn-ghost text-xs font-medium text-white/80 hover:text-white disabled:opacity-50 disabled:hover:text-white/80"
              onClick={onSuggestGoals}
              disabled={loadingGoalSuggestions || !canSuggestGoals}
            >
              {loadingGoalSuggestions ? "Thinking…" : "Suggest goals with AI"}
            </button>
          )}
        </div>
      )}

      <div className="space-y-1">
        <label htmlFor="campaignGoal" className="text-xs font-medium text-white/90 tracking-tight">
          Goal
        </label>
        <p className="mt-1 text-xs text-muted">Tap a preset or AI suggestion, or type your own.</p>
      </div>
      <input
        id="campaignGoal"
        value={goal}
        placeholder="Promote the new lunch menu"
        onChange={(event) => onChangeGoal(event.target.value)}
      />
    </div>
  );
}


