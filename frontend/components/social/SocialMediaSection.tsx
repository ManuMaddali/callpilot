import { useState } from "react";

import { useApi } from "../../hooks/useApi";

import { MediaAsset, MediaAssetInput } from "./types";

type SocialMediaSectionProps = {
  mediaAssets: MediaAsset[];
  onAddAsset: (asset: MediaAssetInput) => void;
  onRemoveAsset: (id: string) => void;
  onUploadFiles: (files: FileList) => Promise<void>;
  uploading: boolean;
  uploadError?: string;
  onUpdateAssetLabel: (id: string, label: string) => void;
};

export function deriveLabelFromFileName(fileName: string): string {
  const base = fileName.replace(/\.[^/.]+$/, "");
  const cleaned = base
    .replace(/^https?:\/\/[^/]+\/?/, "")
    .replace(/[_\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function SocialMediaSection({
  mediaAssets,
  onAddAsset,
  onRemoveAsset,
  onUploadFiles,
  uploading,
  uploadError,
  onUpdateAssetLabel,
}: SocialMediaSectionProps) {
  const api = useApi();
  const [label, setLabel] = useState("");
  const [referenceUrl, setReferenceUrl] = useState("");
  const [analyzingAssetId, setAnalyzingAssetId] = useState<string | null>(null);

  const resolveFileNameFromReference = (reference: string) => {
    if (!reference) return "";
    try {
      const url = new URL(reference);
      const candidate = url.pathname.split("/").filter(Boolean).pop();
      return candidate ?? url.hostname;
    } catch {
      const parts = reference.split("/").filter(Boolean);
      return parts.pop() ?? reference;
    }
  };

  const handleAdd = () => {
    const trimmedLabel = label.trim();
    const trimmedReferenceUrl = referenceUrl.trim();

    if (!trimmedLabel && !trimmedReferenceUrl) {
      return;
    }

    const derivedFromReference =
      trimmedLabel || !trimmedReferenceUrl
        ? trimmedLabel
        : deriveLabelFromFileName(resolveFileNameFromReference(trimmedReferenceUrl));

    onAddAsset({
      label: derivedFromReference || "Untitled asset",
      referenceUrl: trimmedReferenceUrl || undefined,
      fileName: trimmedReferenceUrl ? resolveFileNameFromReference(trimmedReferenceUrl) : undefined,
    });
    setLabel("");
    setReferenceUrl("");
  };

  const handleAutoLabel = () => {
    if (!mediaAssets.length) {
      return;
    }
    const lastAsset = mediaAssets[mediaAssets.length - 1];
    const cleanedLabel = lastAsset.label?.trim();
    const hasMeaningfulLabel = cleanedLabel && cleanedLabel !== "Untitled asset";
    const fallbackSource =
      lastAsset.fileName || lastAsset.referenceUrl || lastAsset.publicUrl || lastAsset.objectUrl || "Asset";
    const derivedLabel = deriveLabelFromFileName(fallbackSource);
    setLabel((hasMeaningfulLabel ? cleanedLabel : derivedLabel) ?? "");
  };

  return (
    <section className="space-y-5">
      <div className="space-y-2">
        <h3 className="text-base font-semibold">Media library</h3>
        <p className="muted text-sm">
          Give each upload a simple nickname so the AI knows what visuals it can reference when drafting ideas.
        </p>
      </div>
      <div className="space-y-2">
        <label htmlFor="mediaUpload" className="text-xs font-medium text-white/90 tracking-tight uppercase">
          Upload files (images or short clips)
        </label>
        <input
          id="mediaUpload"
          type="file"
          accept="image/*,video/*"
          multiple
          disabled={uploading}
          onChange={(event) => {
            if (event.target.files) {
              void onUploadFiles(event.target.files);
            }
            event.target.value = "";
          }}
          className="w-full"
        />
        {uploadError && <p className="muted text-xs">{uploadError}</p>}
        {uploading && <p className="muted text-xs">Uploading assets…</p>}
      </div>
      <div className="space-y-3">
        {mediaAssets.length === 0 && (
          <p className="muted text-sm">No assets yet. Upload media or add labels you want the AI to reference.</p>
        )}
        {mediaAssets.length > 0 && (
          <ul className="flex flex-col gap-2">
            {mediaAssets.map((asset) => {
              const previewImageUrl = asset.publicUrl ?? asset.referenceUrl;
              const previewLinkUrl = asset.publicUrl ?? asset.referenceUrl ?? asset.objectUrl;
              const imageDetectionSource = asset.fileName ?? previewImageUrl ?? "";
              const isImageFile = imageDetectionSource.match(/\.(jpg|jpeg|png|gif|webp|avif)$/i);
              const thumbnailAlt = asset.label || deriveLabelFromFileName(asset.fileName || "Asset");
              const secondaryText =
                asset.fileName ?? asset.publicUrl ?? asset.referenceUrl ?? asset.objectUrl ?? "Linked asset";

              const handleRowAutoLabel = async () => {
                const sourceUrl = asset.publicUrl ?? asset.referenceUrl;
                if (!sourceUrl) {
                  return;
                }
                setAnalyzingAssetId(asset.id);
                try {
                  const response = await api.post<{
                    label_suggestion?: string;
                  }>("/social/media/analyze", {
                    media_id: asset.assetId ?? asset.id,
                    url: asset.publicUrl,
                  });
                  if (response?.label_suggestion) {
                    onUpdateAssetLabel(asset.id, response.label_suggestion);
                  }
                } catch (err) {
                  console.error("Auto label failed", err);
                } finally {
                  setAnalyzingAssetId((current) => (current === asset.id ? null : current));
                }
              };

              return (
                <li key={asset.id} className="flex flex-col gap-2 rounded-2xl border border-border/40 bg-surface-alt/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      {previewImageUrl ? (
                        isImageFile ? (
                          <img
                            src={asset.publicUrl ?? asset.referenceUrl ?? asset.objectUrl ?? ""}
                            alt={thumbnailAlt}
                            className="h-10 w-10 flex-shrink-0 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-surface text-xs text-muted">
                            🎬
                          </div>
                        )
                      ) : (
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-surface-alt text-xs text-muted">
                          ?
                        </div>
                      )}
                      <div className="min-w-0 space-y-1">
                        <input
                          type="text"
                          className="w-full rounded-md border border-transparent bg-transparent text-sm font-medium text-white/90 outline-none placeholder:text-muted focus:border-border focus:bg-surface focus:px-2 focus:py-1"
                          value={asset.label ?? ""}
                          placeholder="Add a label for this asset"
                          onChange={(event) => onUpdateAssetLabel(asset.id, event.target.value)}
                        />
                        <p className="muted truncate text-xs">{secondaryText}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        className="btn-ghost text-[11px] font-medium text-white/80 hover:text-white"
                        onClick={handleRowAutoLabel}
                        disabled={!asset.publicUrl || analyzingAssetId === asset.id}
                      >
                        {analyzingAssetId === asset.id ? "Auto…" : "Auto"}
                      </button>
                      {previewLinkUrl && (
                        <a
                          href={previewLinkUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-ghost text-[11px] font-medium text-accent"
                        >
                          Open
                        </a>
                      )}
                      <button
                        type="button"
                        className="btn-ghost text-[11px] font-medium text-red-300 hover:text-red-200"
                        onClick={() => onRemoveAsset(asset.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  {asset.colors && asset.colors.length > 0 && (
                    <div>
                      <div className="flex gap-1">
                        {asset.colors.slice(0, 4).map((color) => (
                          <span
                            key={`${asset.id}-${color}`}
                            className="h-3 w-3 rounded-full border border-border/60"
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>
                      <p className="mt-1 text-[10px] text-muted">Detected colors from this clip.</p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="space-y-3">
        <h3 className="text-xs font-medium text-white/80 tracking-tight">External media (optional)</h3>
        <p className="text-xs text-muted">
          Use this if your clips live on Google Drive, Dropbox, or another platform. If you uploaded files above, you
          can ignore this.
        </p>
        <label htmlFor="mediaReference" className="text-xs font-medium text-white/90 tracking-tight">
          External link (optional)
        </label>
        <p className="text-xs text-muted">
          Paste a link to Google Drive, Dropbox, or another host if you’re not uploading the file directly.
        </p>
        <input
          id="mediaReference"
          type="url"
          placeholder="https://drive.google.com/..."
          value={referenceUrl}
          onChange={(event) => setReferenceUrl(event.target.value)}
        />
        <label htmlFor="mediaLabel" className="text-xs font-medium text-white/90 tracking-tight">
          Label <span className="text-muted">(what this external clip/photo shows)</span>
        </label>
        <div className="flex items-center gap-2">
          <input
            id="mediaLabel"
            type="text"
            placeholder="e.g. Mezcal margarita slow pour"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            className="flex-1"
          />
          <button
            type="button"
            className="btn-ghost text-[11px] px-2 font-medium text-white/80 hover:text-white"
            onClick={handleAutoLabel}
          >
            <span className="mr-1">✨</span>
            Auto
          </button>
        </div>
        <button type="button" onClick={handleAdd} className="btn-primary w-full sm:w-auto">
          Add external asset
        </button>
      </div>
    </section>
  );
}


