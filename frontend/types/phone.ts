export type PhoneAgentKnowledge = {
  hours?: Record<string, string> | null;
  address?: string | null;
  phone?: string | null;
  menu_items?: Array<Record<string, unknown>> | null;
  services?: Array<Record<string, unknown>> | null;
  faqs?: Array<Record<string, string>> | null;
};

export type PhoneAgentConfig = {
  id: number;
  language: string;
  voice_style?: string | null;
  greeting?: string | null;
  closing?: string | null;
  fallback_message?: string | null;
  instructions?: string | null;
  knowledge?: PhoneAgentKnowledge | null;
  opening_hour?: string | null;
  closing_hour?: string | null;
  timezone?: string | null;
  order_notification_email?: string | null;
  order_webhook_url?: string | null;
  created_at: string;
  updated_at?: string | null;
};

export type PhoneKnowledgeEntry = {
  id: number;
  title: string;
  content: string;
  category?: string | null;
  source?: string | null;
  metadata?: Record<string, unknown> | null;
  is_active: boolean;
  created_at: string;
  updated_at?: string | null;
};

export type PhoneOrder = {
  id: number;
  phone_call_id: string;
  order_number?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  status: string;
  order_source: string;
  total_amount_cents?: number | null;
  currency: string;
  notification_status: string;
  webhook_status: string;
  scheduled_at?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at?: string | null;
};

export type PhoneCall = {
  id: string;
  status: string;
  direction: string;
  caller_name?: string | null;
  caller_phone?: string | null;
  intent?: string | null;
  outcome?: string | null;
  summary?: string | null;
  notes?: string | null;
  recording_url?: string | null;
  started_at: string;
  ended_at?: string | null;
  duration_seconds?: number | null;
  created_at: string;
  updated_at?: string | null;
};

export type TranscriptTurn = {
  speaker?: string;
  text?: string;
  [key: string]: unknown;
};

export type PhoneTranscript = {
  id: number;
  phone_call_id: string;
  transcript_text?: string | null;
  segments?: TranscriptTurn[] | null;
  analysis?: Record<string, unknown> | null;
  ai_summary?: string | null;
  sentiment?: string | null;
  created_at: string;
  updated_at?: string | null;
};

export type PhoneCallWithTranscript = PhoneCall & {
  transcript?: PhoneTranscript | null;
  orders?: PhoneOrder[];
};

export type PhoneCallSummary = {
  id: string;
  started_at: string;
  ended_at?: string | null;
  duration_seconds?: number | null;
  status: string;
  direction: string;
  caller_number_masked: string;
  has_order: boolean;
};

export type PhoneCallSummaryResponse = {
  items: PhoneCallSummary[];
};

