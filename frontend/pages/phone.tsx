import Link from "next/link";
import type { ChangeEvent, FormEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { withProtectedPage } from "../components/ProtectedRoute";
import PhoneOrderDetailsDrawer from "../components/phone/PhoneOrderDetailsDrawer";
import PhoneOrdersTable from "../components/phone/PhoneOrdersTable";
import { ApiError, useApi } from "../hooks/useApi";
import { useTenant } from "../hooks/useTenant";
import { isFeatureEnabled } from "../lib/featureFlags";
import type {
  PhoneAgentConfig,
  PhoneCall,
  PhoneCallSummary,
  PhoneCallSummaryResponse,
  PhoneCallWithTranscript,
  PhoneKnowledgeEntry,
  PhoneOrder,
  PhoneOrderStatus,
  PhoneTranscript,
} from "../types/phone";

type AgentFormState = {
  language: string;
  voiceStyle: string;
  greeting: string;
  closing: string;
  fallbackMessage: string;
  instructions: string;
  openingHour: string;
  closingHour: string;
  timezone: string;
  orderNotificationEmail: string;
  orderWebhookUrl: string;
};

type KnowledgeFormState = {
  title: string;
  content: string;
  tags: string;
};

const defaultAgentForm = (): AgentFormState => ({
  language: "en",
  voiceStyle: "",
  greeting: "",
  closing: "",
  fallbackMessage: "",
  instructions: "",
  openingHour: "",
  closingHour: "",
  timezone: "",
  orderNotificationEmail: "",
  orderWebhookUrl: "",
});

const defaultKnowledgeForm: KnowledgeFormState = {
  title: "",
  content: "",
  tags: "",
};

const formatDateTime = (value?: string | null) => {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
};

const formatDateParts = (value?: string | null) => {
  if (!value) {
    return { date: "", time: "" };
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { date: value, time: "" };
  }
  return {
    date: date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }),
    time: date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }),
  };
};

const formatDateCompact = (value?: string | null) => {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return `${date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })} · ${date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
};

const normalizeCallStatus = (call: PhoneCallSummary) => {
  const base = call.status || "unknown";
  if (base === "in_progress" && call.started_at) {
    const started = new Date(call.started_at).getTime();
    if (!Number.isNaN(started)) {
      const elapsedMs = Date.now() - started;
      // Stale in-progress calls older than 30 minutes are treated as completed for display.
      if (elapsedMs > 30 * 60 * 1000) {
        return "completed";
      }
    }
  }
  return base;
};

const formatDuration = (seconds?: number | null) => {
  if (seconds == null) {
    return "";
  }
  if (seconds <= 0) {
    return "0s";
  }
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  if (!minutes) {
    return `${remaining}s`;
  }
  if (!remaining) {
    return `${minutes}m`;
  }
  return `${minutes}m ${remaining}s`;
};

const toTimeInputValue = (value?: string | null) => {
  if (!value) {
    return "";
  }
  return value.slice(0, 5);
};

const toApiTimeValue = (value?: string) => {
  if (!value) {
    return null;
  }
  return value.length === 5 ? `${value}:00` : value;
};

const getEntryTags = (entry: PhoneKnowledgeEntry) => {
  const raw = entry.metadata && "tags" in entry.metadata ? entry.metadata.tags : null;
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter((tag): tag is string => typeof tag === "string" && tag.trim().length > 0);
};

const PHONE_ORDER_STATUSES: { label: string; value: PhoneOrderStatus }[] = [
  { label: "New", value: "new" },
  { label: "In progress", value: "in_progress" },
  { label: "Ready", value: "ready" },
  { label: "Completed", value: "completed" },
  { label: "Cancelled", value: "cancelled" },
  { label: "Sent to POS", value: "sent_to_pos" },
];

const ORDERS_PER_PAGE = 6;

type OrdersFilter = {
  status: PhoneOrderStatus | "all";
};

function PhonePage() {
  const api = useApi();
  const { subscription, loading, error, refresh } = useTenant();
  const hasPhone = useMemo(() => isFeatureEnabled(subscription, "phone"), [subscription]);

  const [agentConfig, setAgentConfig] = useState<PhoneAgentConfig | null>(null);
  const [agentForm, setAgentForm] = useState<AgentFormState>(defaultAgentForm);
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentSaving, setAgentSaving] = useState(false);
  const [agentMessage, setAgentMessage] = useState<string | null>(null);
  const [agentError, setAgentError] = useState<string | null>(null);

  const [knowledgeEntries, setKnowledgeEntries] = useState<PhoneKnowledgeEntry[]>([]);
  const [knowledgeForm, setKnowledgeForm] = useState<KnowledgeFormState>(defaultKnowledgeForm);
  const [knowledgeLoading, setKnowledgeLoading] = useState(false);
  const [knowledgeSubmitting, setKnowledgeSubmitting] = useState(false);
  const [knowledgeError, setKnowledgeError] = useState<string | null>(null);
  const [deletingEntryId, setDeletingEntryId] = useState<number | null>(null);


  type CallsFilter = "recent" | "problem";

  const [callSummaries, setCallSummaries] = useState<PhoneCallSummary[]>([]);
  const [callsFilter, setCallsFilter] = useState<CallsFilter>("recent");
  const [callsLoading, setCallsLoading] = useState(false);
  const [callsError, setCallsError] = useState<string | null>(null);
  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);
  const [selectedCall, setSelectedCall] = useState<PhoneCall | null>(null);
  const [selectedTranscript, setSelectedTranscript] = useState<PhoneTranscript | null>(null);
  const [transcriptLoading, setTranscriptLoading] = useState(false);
  const [transcriptError, setTranscriptError] = useState<string | null>(null);
  const [simulatingCall, setSimulatingCall] = useState(false);
  const [phoneOrders, setPhoneOrders] = useState<PhoneOrder[]>([]);
  const [ordersFilter, setOrdersFilter] = useState<OrdersFilter>({ status: "all" });
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [orderUpdatingId, setOrderUpdatingId] = useState<number | null>(null);
  const [ordersSearch, setOrdersSearch] = useState("");
  const [ordersPage, setOrdersPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<PhoneOrder | null>(null);

  const selectedCallIdRef = useRef<string | null>(null);
  useEffect(() => {
    selectedCallIdRef.current = selectedCallId;
  }, [selectedCallId]);

  const filteredOrders = useMemo(() => {
    const query = ordersSearch.trim().toLowerCase();
    if (!query) {
      return phoneOrders;
    }
    return phoneOrders.filter((order) => {
      const haystacks = [
        order.customer_name,
        order.customer_phone,
        order.order_type,
        order.allergies,
        order.notes,
      ]
        .filter(Boolean)
        .map((value) => value!.toLowerCase());
      if (haystacks.some((value) => value.includes(query))) {
        return true;
      }
      return order.items.some((item) => item.menu_item_name.toLowerCase().includes(query));
    });
  }, [ordersSearch, phoneOrders]);

  const totalOrderPages = Math.max(1, Math.ceil(filteredOrders.length / ORDERS_PER_PAGE));
  const paginatedOrders = useMemo(() => {
    const start = (ordersPage - 1) * ORDERS_PER_PAGE;
    return filteredOrders.slice(start, start + ORDERS_PER_PAGE);
  }, [filteredOrders, ordersPage]);

  useEffect(() => {
    if (ordersPage > totalOrderPages) {
      setOrdersPage(totalOrderPages);
    }
  }, [ordersPage, totalOrderPages]);

  const orderStatusSummary = useMemo(() => {
    return phoneOrders.reduce<Record<PhoneOrderStatus, number>>((acc, order) => {
      acc[order.status as PhoneOrderStatus] = (acc[order.status as PhoneOrderStatus] || 0) + 1;
      return acc;
    }, {} as Record<PhoneOrderStatus, number>);
  }, [phoneOrders]);

  const mapConfigToForm = useCallback((config: PhoneAgentConfig | null): AgentFormState => {
    if (!config) {
      return defaultAgentForm();
    }
    return {
      language: config.language ?? "en",
      voiceStyle: config.voice_style ?? "",
      greeting: config.greeting ?? "",
      closing: config.closing ?? "",
      fallbackMessage: config.fallback_message ?? "",
      instructions: config.instructions ?? "",
      openingHour: toTimeInputValue(config.opening_hour),
      closingHour: toTimeInputValue(config.closing_hour),
      timezone: config.timezone ?? "",
      orderNotificationEmail: config.order_notification_email ?? "",
      orderWebhookUrl: config.order_webhook_url ?? "",
    };
  }, []);

  const fetchAgentConfig = useCallback(async () => {
    setAgentLoading(true);
    setAgentError(null);
    setAgentMessage(null);
    try {
      const config = await api.get<PhoneAgentConfig>("/phone/agent");
      setAgentConfig(config);
      setAgentForm(mapConfigToForm(config));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setAgentConfig(null);
        setAgentForm(defaultAgentForm());
      } else {
        setAgentError(err instanceof Error ? err.message : "Failed to load agent configuration.");
      }
    } finally {
      setAgentLoading(false);
    }
  }, [api, mapConfigToForm]);

  const fetchKnowledgeEntries = useCallback(async () => {
    setKnowledgeLoading(true);
    setKnowledgeError(null);
    try {
      const entries = await api.get<PhoneKnowledgeEntry[]>("/phone/knowledge");
      setKnowledgeEntries(Array.isArray(entries) ? entries : []);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setKnowledgeEntries([]);
      } else {
        setKnowledgeError(err instanceof Error ? err.message : "Unable to load knowledge entries.");
      }
    } finally {
      setKnowledgeLoading(false);
    }
  }, [api]);

  const fetchPhoneOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const params = ordersFilter.status !== "all" ? `?status=${ordersFilter.status}` : "";
      const orders = await api.get<PhoneOrder[]>(`/phone/orders${params}`);
      setPhoneOrders(Array.isArray(orders) ? orders : []);
      setOrdersPage(1);
      setSelectedOrder(null);
    } catch (err) {
      setOrdersError(err instanceof Error ? err.message : "Unable to load phone orders.");
    } finally {
      setOrdersLoading(false);
    }
  }, [api, ordersFilter.status]);

  const fetchCallSummaries = useCallback(
    async (filter: CallsFilter, options?: { preferLatest?: boolean }) => {
      setCallsLoading(true);
      setCallsError(null);
      try {
        const endpoint =
          filter === "problem" ? "/phone/analytics/problem-calls" : "/phone/analytics/calls?limit=50";
        const response = await api.get<PhoneCallSummaryResponse>(endpoint);
        const list = Array.isArray(response?.items) ? response.items : [];
        setCallSummaries(list);

        const currentSelection = selectedCallIdRef.current;
        if (!list.length) {
          setSelectedCallId(null);
          setSelectedCall(null);
          setSelectedTranscript(null);
        } else if (options?.preferLatest) {
          setSelectedCallId(list[0].id);
        } else if (!currentSelection || !list.some((call) => call.id === currentSelection)) {
          setSelectedCallId(list[0].id);
        }
      } catch (err) {
        setCallsError(err instanceof Error ? err.message : "Unable to load call analytics.");
      } finally {
        setCallsLoading(false);
      }
    },
    [api],
  );

  useEffect(() => {
    if (loading || !hasPhone) {
      return;
    }
    void fetchAgentConfig();
    void fetchKnowledgeEntries();
    void fetchCallSummaries(callsFilter);
    void fetchPhoneOrders();
  }, [
    callsFilter,
    fetchAgentConfig,
    fetchKnowledgeEntries,
    fetchCallSummaries,
    fetchPhoneOrders,
    hasPhone,
    loading,
  ]);

  useEffect(() => {
    if (!selectedCallId) {
      setSelectedCall(null);
      setSelectedTranscript(null);
      return;
    }
    setTranscriptLoading(true);
    setTranscriptError(null);
    api
      .get<PhoneCallWithTranscript>(`/phone/calls/${selectedCallId}`)
      .then((call) => {
        setSelectedCall(call);
        setSelectedTranscript(call.transcript ?? null);
      })
      .catch((err) => {
        setTranscriptError(err instanceof Error ? err.message : "Unable to load transcript.");
      })
      .finally(() => {
        setTranscriptLoading(false);
      });
  }, [api, selectedCallId]);

  const handleAgentInputChange =
    (field: keyof AgentFormState) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { value } = event.target;
      setAgentForm((prev) => ({ ...prev, [field]: value }));
    };

  const handleSaveAgent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAgentSaving(true);
    setAgentMessage(null);
    setAgentError(null);
    const payload = {
      language: agentForm.language || "en",
      voice_style: agentForm.voiceStyle || null,
      greeting: agentForm.greeting || null,
      closing: agentForm.closing || null,
      fallback_message: agentForm.fallbackMessage || null,
      instructions: agentForm.instructions || null,
      opening_hour: toApiTimeValue(agentForm.openingHour),
      closing_hour: toApiTimeValue(agentForm.closingHour),
      timezone: agentForm.timezone || null,
      order_notification_email: agentForm.orderNotificationEmail || null,
      order_webhook_url: agentForm.orderWebhookUrl || null,
    };
    try {
      const updated = await api.put<PhoneAgentConfig>("/phone/agent", payload);
      setAgentConfig(updated);
      setAgentMessage("Agent configuration saved.");
    } catch (err) {
      setAgentError(err instanceof Error ? err.message : "Unable to save configuration.");
    } finally {
      setAgentSaving(false);
    }
  };

  const handleKnowledgeInputChange =
    (field: keyof KnowledgeFormState) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { value } = event.target;
      setKnowledgeForm((prev) => ({ ...prev, [field]: value }));
    };

  const handleSubmitKnowledge = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!knowledgeForm.title.trim() || !knowledgeForm.content.trim()) {
      setKnowledgeError("Title and content are required.");
      return;
    }
    setKnowledgeSubmitting(true);
    setKnowledgeError(null);
    const tags = knowledgeForm.tags
      .split(",")
      .map((tag) => tag.trim())
      .filter((tag) => tag.length > 0);
    const payload = {
      title: knowledgeForm.title.trim(),
      content: knowledgeForm.content.trim(),
      metadata: tags.length ? { tags } : undefined,
    };
    try {
      const entry = await api.post<PhoneKnowledgeEntry>("/phone/knowledge", payload);
      setKnowledgeEntries((prev) => [entry, ...prev]);
      setKnowledgeForm(defaultKnowledgeForm);
    } catch (err) {
      setKnowledgeError(err instanceof Error ? err.message : "Unable to add entry.");
    } finally {
      setKnowledgeSubmitting(false);
    }
  };

  const handleDeleteKnowledge = async (entryId: number) => {
    setDeletingEntryId(entryId);
    setKnowledgeError(null);
    try {
      await api.del(`/phone/knowledge/${entryId}`);
      setKnowledgeEntries((prev) => prev.filter((entry) => entry.id !== entryId));
    } catch (err) {
      setKnowledgeError(err instanceof Error ? err.message : "Unable to delete this entry.");
    } finally {
      setDeletingEntryId(null);
    }
  };

  const handleSimulateCall = async () => {
    setSimulatingCall(true);
    setCallsError(null);
    try {
      const simulated = await api.post<PhoneCallWithTranscript>("/phone/calls/debug-simulate", {
        direction: "inbound",
        caller_name: "Test caller",
        caller_phone: "+15555550123",
        status: "completed",
        summary: "Test call created from the dashboard.",
        transcript_text: "Caller asked if the kitchen was open. Agent confirmed hours.",
        transcript_segments: [
          { speaker: "caller", text: "Hi, is the kitchen open?" },
          { speaker: "agent", text: "Yes! We're open until 9 PM tonight." },
        ],
        transcript_analysis: { intent: "test_call" },
      });
      selectedCallIdRef.current = simulated.id;
      await fetchCallSummaries(callsFilter, { preferLatest: true });
      setSelectedCallId(simulated.id);
    } catch (err) {
      setCallsError(err instanceof Error ? err.message : "Unable to simulate a call right now.");
    } finally {
      setSimulatingCall(false);
    }
  };

  const handleOrdersFilterChange = (status: PhoneOrderStatus | "all") => {
    setOrdersFilter({ status });
  };

  const handleCallsFilterChange = (nextFilter: CallsFilter) => {
    if (nextFilter === callsFilter) {
      return;
    }
    setCallsFilter(nextFilter);
  };

  const handleOrderSearchChange = (event: ChangeEvent<HTMLInputElement>) => {
    setOrdersSearch(event.target.value);
    setOrdersPage(1);
  };

  const handleOrdersPageChange = (page: number) => {
    setOrdersPage(page);
  };

  const handleOrderSelect = (order: PhoneOrder) => {
    setSelectedOrder(order);
  };

  const handleCloseOrderDetails = () => {
    setSelectedOrder(null);
  };

  const handleUpdateOrderStatus = useCallback(
    async (orderId: number, nextStatus: PhoneOrderStatus) => {
      setOrderUpdatingId(orderId);
      setOrdersError(null);
      try {
        const updated = await api.patch<PhoneOrder>(`/phone/orders/${orderId}`, { status: nextStatus });
        setPhoneOrders((prev) => prev.map((order) => (order.id === orderId ? updated : order)));
        setSelectedOrder((prev) => (prev && prev.id === orderId ? updated : prev));
      } catch (err) {
        setOrdersError(err instanceof Error ? err.message : "Unable to update order status.");
      } finally {
        setOrderUpdatingId(null);
      }
    },
    [api],
  );

  const renderLockedCard = () => (
    <div className="card space-y-4">
      <h2 className="text-xl font-semibold text-text">Unlock the AI phone agent</h2>
      <p className="muted">
        Upgrade to configure custom greetings, manage your knowledge base, and triage call transcripts in one view.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/pricing">
          <button type="button">See plans</button>
        </Link>
        <Link href="/dashboard" className="app-login">
          Back to dashboard
        </Link>
      </div>
    </div>
  );

  const renderKnowledgeEntries = () => {
    if (knowledgeLoading) {
      return <p className="muted text-sm">Loading knowledge entries…</p>;
    }
    if (!knowledgeEntries.length) {
      return (
        <div className="rounded-2xl border border-border bg-surface-alt px-4 py-3 text-sm text-muted">
          Knowledge entries will show up here once added. Upload your menus, pricing, and policies to get started.
        </div>
      );
    }
    return (
      <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
        {knowledgeEntries.map((entry) => {
          const tags = getEntryTags(entry);
          return (
            <div key={entry.id} className="rounded-2xl border border-border bg-surface-alt p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-text">{entry.title}</h3>
                  <p className="muted text-xs">{formatDateTime(entry.created_at)}</p>
                </div>
                <button
                  type="button"
                  className="btn-ghost text-xs text-danger hover:text-danger"
                  onClick={() => handleDeleteKnowledge(entry.id)}
                  disabled={deletingEntryId === entry.id}
                >
                  {deletingEntryId === entry.id ? "Deleting…" : "Delete"}
                </button>
              </div>
              <p className="mt-2 text-sm text-muted">
                {entry.content.length > 200 ? `${entry.content.slice(0, 200)}…` : entry.content}
              </p>
              {tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {tags.map((tag) => (
                    <span key={tag} className="app-pill app-pill--accent text-xs">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderCallsTable = () => {
    if (callsLoading) {
      return <p className="muted text-sm">Loading calls…</p>;
    }
    if (!callSummaries.length) {
      return (
        <div className="rounded-2xl border border-border bg-surface-alt px-4 py-3 text-sm text-muted">
          Incoming and missed calls will populate here. Select a call to review transcripts and follow-ups.
        </div>
      );
    }
    return (
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface-alt">
        <table className="w-full min-w-[760px] table-fixed text-left text-sm">
          <colgroup>
            <col style={{ width: "180px" }} />
            <col />
            <col style={{ width: "140px" }} />
            <col style={{ width: "110px" }} />
            <col style={{ width: "110px" }} />
            <col style={{ width: "120px" }} />
          </colgroup>
          <thead>
            <tr className="text-xs uppercase text-muted tracking-wide">
              <th className="py-3 px-4 font-semibold">Time</th>
              <th className="py-3 px-4 font-semibold">Caller</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 text-center font-semibold">Duration</th>
              <th className="py-3 px-4 text-center font-semibold">Order?</th>
              <th className="py-3 px-4 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {callSummaries.map((call) => {
              const isActive = call.id === selectedCallId;
              const { date, time } = formatDateParts(call.started_at);
              const normalizedStatus = normalizeCallStatus(call);
              const statusLabel = (normalizedStatus || "unknown").replace("_", " ");
              const statusTone =
                normalizedStatus === "completed"
                  ? "app-pill--success"
                  : normalizedStatus === "missed"
                    ? "app-pill--warning"
                    : normalizedStatus === "in_progress"
                      ? "app-pill--accent"
                      : "bg-surface text-muted border border-border";
              return (
                <tr
                  key={call.id}
                  onClick={() => setSelectedCallId(call.id)}
                  className={`border-t border-border text-sm align-middle transition-colors cursor-pointer ${
                    isActive ? "bg-accent-soft/25" : "hover:bg-surface/60"
                  }`}
                >
                  <td className="py-3.5 px-4">
                    {date ? (
                      <div className="leading-tight">
                        <div className="text-sm font-medium text-text">{date}</div>
                        {time ? <div className="text-xs text-muted">{time}</div> : null}
                      </div>
                    ) : (
                      <div className="text-sm text-muted">—</div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 font-medium text-text">
                    <span className="block truncate whitespace-nowrap">
                      {call.caller_number_masked || "Unknown"}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusTone}`}
                    >
                      {statusLabel}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-center">{formatDuration(call.duration_seconds) || "—"}</td>
                  <td className="py-3.5 px-4 text-center">
                    {call.has_order ? (
                      <span className="inline-flex items-center rounded-full bg-success/10 px-3 py-1 text-xs font-semibold text-success">
                        Yes
                      </span>
                    ) : (
                      <span className="text-sm text-muted">No</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      className="inline-flex items-center justify-center rounded-full bg-accent px-3 py-1.5 text-sm font-semibold text-white hover:opacity-90 focus:outline-none shadow-sm focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface-alt"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedCallId(call.id);
                      }}
                    >
                      View
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  const renderTranscript = () => {
    if (!selectedCallId) {
      return (
        <div className="rounded-2xl border border-border bg-surface-alt px-4 py-6 text-sm text-muted">
          No call selected. Choose one from the list to see the AI summary, key actions, and raw transcript.
        </div>
      );
    }
    if (transcriptLoading) {
      return (
        <div className="rounded-2xl border border-border bg-surface-alt px-4 py-6 text-sm text-muted">
          Loading transcript…
        </div>
      );
    }
    if (transcriptError) {
      return (
        <div className="rounded-2xl border border-border bg-surface-alt px-4 py-6 text-sm text-danger">
          {transcriptError}
        </div>
      );
    }
    if (!selectedCall) {
      return (
        <div className="rounded-2xl border border-border bg-surface-alt px-4 py-6 text-sm text-muted">
          Transcript not available for this call.
        </div>
      );
    }
    return (
      <div className="space-y-4">
        {selectedCall.summary && (
          <div className="rounded-2xl border border-border bg-surface-alt px-4 py-3">
            <p className="text-sm font-semibold text-text">Summary</p>
            <p className="text-sm text-muted">{selectedCall.summary}</p>
          </div>
        )}
        {selectedTranscript?.segments?.length ? (
          <div className="space-y-3">
            {selectedTranscript.segments.map((turn, index) => (
              <div key={`${turn.speaker ?? "segment"}-${index}`} className="rounded-2xl border border-border bg-surface px-4 py-3">
                <p className="text-xs font-semibold uppercase text-muted">{turn.speaker ?? "Agent"}</p>
                <p className="text-sm text-text">{turn.text ?? JSON.stringify(turn)}</p>
              </div>
            ))}
          </div>
        ) : selectedTranscript?.transcript_text ? (
          <div className="rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-muted whitespace-pre-line">
            {selectedTranscript.transcript_text}
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-surface-alt px-4 py-3 text-sm text-muted">
            Transcript not available yet.
          </div>
        )}
      </div>
    );
  };

  const renderWorkspace = () => (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start">
      <div className="space-y-4">
        <section className="card space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-text">Agent configuration</h2>
            <p className="muted text-sm">Name, greeting, availability, and fallbacks.</p>
          </div>
          <form className="space-y-3" onSubmit={handleSaveAgent}>
            <div>
              <label htmlFor="agentName">Agent display name</label>
              <input
                id="agentName"
                type="text"
                placeholder="e.g. LAG Concierge"
                value={agentForm.voiceStyle}
                onChange={handleAgentInputChange("voiceStyle")}
                disabled={agentLoading || agentSaving}
              />
            </div>
            <div>
              <label htmlFor="agentGreeting">Greeting message</label>
              <textarea
                id="agentGreeting"
                rows={3}
                placeholder="Thanks for calling…"
                value={agentForm.greeting}
                onChange={handleAgentInputChange("greeting")}
                disabled={agentLoading || agentSaving}
              />
            </div>
            <div>
              <label htmlFor="agentClosing">Closing message</label>
              <textarea
                id="agentClosing"
                rows={3}
                placeholder="It was great speaking with you…"
                value={agentForm.closing}
                onChange={handleAgentInputChange("closing")}
                disabled={agentLoading || agentSaving}
              />
            </div>
            <div>
              <label htmlFor="agentFallback">Fallback message</label>
              <textarea
                id="agentFallback"
                rows={2}
                placeholder="I’m not sure about that, but let me take a message."
                value={agentForm.fallbackMessage}
                onChange={handleAgentInputChange("fallbackMessage")}
                disabled={agentLoading || agentSaving}
              />
            </div>
            <div>
              <label htmlFor="agentInstructions">Additional instructions</label>
              <p className="muted text-xs">
                Do not paste passwords, API keys, or secrets. This text may be read to callers.
              </p>
              <textarea
                id="agentInstructions"
                rows={3}
                placeholder="Always mention our seasonal specials."
                value={agentForm.instructions}
                onChange={handleAgentInputChange("instructions")}
                disabled={agentLoading || agentSaving}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="hoursStart">Opening hour</label>
                <input
                  id="hoursStart"
                  type="time"
                  value={agentForm.openingHour}
                  onChange={handleAgentInputChange("openingHour")}
                  disabled={agentLoading || agentSaving}
                />
              </div>
              <div>
                <label htmlFor="hoursEnd">Closing hour</label>
                <input
                  id="hoursEnd"
                  type="time"
                  value={agentForm.closingHour}
                  onChange={handleAgentInputChange("closingHour")}
                  disabled={agentLoading || agentSaving}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="agentTimezone">Timezone</label>
                <input
                  id="agentTimezone"
                  type="text"
                  placeholder="America/New_York"
                  value={agentForm.timezone}
                  onChange={handleAgentInputChange("timezone")}
                  disabled={agentLoading || agentSaving}
                />
              </div>
              <div>
                <label htmlFor="agentLanguage">Language</label>
                <input
                  id="agentLanguage"
                  type="text"
                  placeholder="en"
                  value={agentForm.language}
                  onChange={handleAgentInputChange("language")}
                  disabled={agentLoading || agentSaving}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="agentOrderEmail">Order notification email</label>
                <input
                  id="agentOrderEmail"
                  type="email"
                  placeholder="orders@business.com"
                  value={agentForm.orderNotificationEmail}
                  onChange={handleAgentInputChange("orderNotificationEmail")}
                  disabled={agentLoading || agentSaving}
                />
              </div>
              <div>
                <label htmlFor="agentWebhook">Order webhook URL</label>
                <input
                  id="agentWebhook"
                  type="url"
                  placeholder="https://example.com/webhook"
                  value={agentForm.orderWebhookUrl}
                  onChange={handleAgentInputChange("orderWebhookUrl")}
                  disabled={agentLoading || agentSaving}
                />
              </div>
            </div>
            {agentError && <p className="text-sm text-danger">{agentError}</p>}
            {agentMessage && <p className="text-sm text-success">{agentMessage}</p>}
            <div className="flex justify-end">
              <button type="submit" disabled={agentLoading || agentSaving}>
                {agentSaving ? "Saving…" : "Save configuration"}
              </button>
            </div>
          </form>
        </section>

        <section className="card space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-text">Phone orders</h2>
            <p className="muted text-sm">Track AI captured orders, view details, and keep staff in sync.</p>
          </div>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={`app-pill text-xs ${
                  ordersFilter.status === "all" ? "app-pill--accent" : "bg-surface-alt text-muted"
                }`}
                onClick={() => handleOrdersFilterChange("all")}
                disabled={ordersLoading && ordersFilter.status === "all"}
              >
                All
              </button>
              {PHONE_ORDER_STATUSES.map((status) => (
                <button
                  type="button"
                  key={status.value}
                  className={`app-pill text-xs ${
                    ordersFilter.status === status.value ? "app-pill--accent" : "bg-surface-alt text-muted"
                  }`}
                  onClick={() => handleOrdersFilterChange(status.value)}
                  disabled={ordersLoading && ordersFilter.status === status.value}
                >
                  {status.label}
                </button>
              ))}
            </div>
            <div className="w-full md:w-72">
              <input
                type="search"
                placeholder="Search name, phone, item…"
                value={ordersSearch}
                onChange={handleOrderSearchChange}
              />
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-surface-alt px-3 py-3">
            <div className="flex flex-wrap gap-2">
              {PHONE_ORDER_STATUSES.map((status) => (
                <span key={status.value} className="app-pill text-xs">
                  <span className="font-semibold">{orderStatusSummary[status.value] || 0}</span> {status.label}
                </span>
              ))}
            </div>
          </div>
          {ordersError && <p className="text-sm text-danger">{ordersError}</p>}
          <PhoneOrdersTable
            orders={paginatedOrders}
            loading={ordersLoading}
            onRefresh={fetchPhoneOrders}
            updatingId={orderUpdatingId}
            onUpdateStatus={handleUpdateOrderStatus}
            onSelectOrder={handleOrderSelect}
            page={ordersPage}
            totalPages={totalOrderPages}
            onPageChange={handleOrdersPageChange}
          />
          <PhoneOrderDetailsDrawer
            order={selectedOrder}
            onClose={handleCloseOrderDetails}
            onUpdateStatus={handleUpdateOrderStatus}
            updatingId={orderUpdatingId}
          />
        </section>

        <section className="card space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-text">Knowledge base</h2>
            <p className="muted text-sm">Key FAQs and playbooks referenced by the agent.</p>
          </div>
          {knowledgeError && <p className="text-sm text-danger">{knowledgeError}</p>}
          {renderKnowledgeEntries()}
          <form className="space-y-3" onSubmit={handleSubmitKnowledge}>
            <div>
              <label htmlFor="knowledgeTitle">Title</label>
              <input
                id="knowledgeTitle"
                type="text"
                placeholder="e.g. Curbside pickup policy"
                value={knowledgeForm.title}
                onChange={handleKnowledgeInputChange("title")}
                disabled={knowledgeSubmitting}
              />
            </div>
            <div>
              <label htmlFor="knowledgeContent">Content</label>
              <p className="muted text-xs">
                Avoid secrets or internal-only details. This content may be spoken to callers.
              </p>
              <textarea
                id="knowledgeContent"
                rows={3}
                placeholder="Detail the policy or FAQ for the agent to cite."
                value={knowledgeForm.content}
                onChange={handleKnowledgeInputChange("content")}
                disabled={knowledgeSubmitting}
              />
            </div>
            <div>
              <label htmlFor="knowledgeTags">
                Tags <span className="muted">(optional, comma-separated)</span>
              </label>
              <input
                id="knowledgeTags"
                type="text"
                placeholder="menu, pickup, curbside"
                value={knowledgeForm.tags}
                onChange={handleKnowledgeInputChange("tags")}
                disabled={knowledgeSubmitting}
              />
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={knowledgeSubmitting}>
                {knowledgeSubmitting ? "Adding…" : "Add entry"}
              </button>
            </div>
          </form>
        </section>
      </div>

      <div className="space-y-4">
        <section className="card space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-text">Recent calls</h2>
              <p className="muted text-sm">Latest activity</p>
            </div>
            <button type="button" onClick={handleSimulateCall} disabled={simulatingCall}>
              {simulatingCall ? "Simulating…" : "Simulate test call"}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={`app-pill text-xs ${
                callsFilter === "recent" ? "app-pill--accent" : "bg-surface-alt text-muted"
              }`}
              onClick={() => handleCallsFilterChange("recent")}
              disabled={callsLoading && callsFilter === "recent"}
            >
              All calls
            </button>
            <button
              type="button"
              className={`app-pill text-xs ${
                callsFilter === "problem" ? "app-pill--warning" : "bg-surface-alt text-muted"
              }`}
              onClick={() => handleCallsFilterChange("problem")}
              disabled={callsLoading && callsFilter === "problem"}
            >
              Problem calls
            </button>
            {callsFilter === "problem" && (
              <span className="text-xs text-muted">Showing calls that need human review.</span>
            )}
          </div>
          {callsError && <p className="text-sm text-danger">{callsError}</p>}
          {renderCallsTable()}
        </section>

        <section className="card space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-text">Transcript</h2>
            <p className="muted text-sm">Pick a call to inspect the conversation.</p>
          </div>
          {renderTranscript()}
        </section>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">AI phone agent</h1>
        <p className="muted">Configure your agent, manage its knowledge, and review call transcripts.</p>
      </div>

      {loading ? (
        <div className="card">
          <p className="muted">Loading subscription details…</p>
        </div>
      ) : error ? (
        <div className="card space-y-4">
          <p className="text-danger">{error}</p>
          <button type="button" onClick={refresh}>
            Retry
          </button>
        </div>
      ) : !hasPhone ? (
        renderLockedCard()
      ) : (
        renderWorkspace()
      )}
    </div>
  );
}

export default withProtectedPage(PhonePage);

