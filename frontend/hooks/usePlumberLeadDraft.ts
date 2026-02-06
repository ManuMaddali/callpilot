import { useCallback, useEffect, useState } from "react";

export type PlumberLeadDraft = {
  businessName: string;
  businessPhone: string;
  serviceZip: string;
  afterHours: boolean;
  preferredContact: "sms" | "email";
  coverageStart: string;
  coverageEnd: string;
  createdAt?: string;
};

const STORAGE_KEY = "plumber_lead_draft";

const parseDraft = (value: string | null): PlumberLeadDraft | null => {
  if (!value) {
    return null;
  }
  try {
    return JSON.parse(value) as PlumberLeadDraft;
  } catch {
    return null;
  }
};

const withTimestamp = (draft: PlumberLeadDraft): PlumberLeadDraft => ({
  ...draft,
  createdAt: draft.createdAt ?? new Date().toISOString(),
});

export function usePlumberLeadDraft() {
  const [draft, setDraft] = useState<PlumberLeadDraft | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") {
      setLoading(false);
      return;
    }
    const stored = parseDraft(window.localStorage.getItem(STORAGE_KEY));
    setDraft(stored);
    setLoading(false);
  }, []);

  const saveDraft = useCallback((nextDraft: PlumberLeadDraft) => {
    const stamped = withTimestamp(nextDraft);
    setDraft(stamped);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stamped));
    }
  }, []);

  const clearDraft = useCallback(() => {
    setDraft(null);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  return {
    draft,
    loading,
    hasDraft: Boolean(draft),
    saveDraft,
    clearDraft,
  };
}
