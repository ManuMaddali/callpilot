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
  vertical_type?: string | null;
  vertical_config_json?: Record<string, unknown> | null;
  twilio_phone_number?: string | null;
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
  activation_status?: "paused" | "test" | "active" | string | null;
  test_allowlist?: string[] | null;
  forward_to_number?: string | null;
  not_active_message?: string | null;
  is_disabled?: boolean | null;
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

export type PhoneOrderItem = {
  id: number;
  menu_item_id?: number | null;
  menu_item_name: string;
  raw_item_name: string;
  quantity: number;
  unit_price_cents?: number | null;
  total_price_cents?: number | null;
  special_instructions?: string | null;
  allergies?: string[] | null;
  allergen_tags?: string[] | null;
};

export type PhoneOrderDeliveryAddress = {
  line1?: string;
  line2?: string;
  city?: string;
  instructions?: string;
};

export type PhoneOrderStatus =
  | "pending"
  | "new"
  | "confirmed"
  | "in_progress"
  | "ready"
  | "completed"
  | "cancelled"
  | "sent_to_pos";

export type PhoneOrder = {
  id: number;
  business_id: number;
  phone_call_id: string;
  order_number?: string | null;
  order_type: string;
  scheduled_for?: string | null;
  delivery_address?: PhoneOrderDeliveryAddress | null;
  delivery_instructions?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  allergies?: string | null;
  notes?: string | null;
  status: PhoneOrderStatus;
  subtotal_cents: number;
  tax_cents: number;
  total_cents: number;
  notification_status?: string | null;
  created_at: string;
  updated_at: string;
  items: PhoneOrderItem[];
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

