export type ProductSource = 'shein' | 'mercado_livre' | 'other';
export type DestinationPlatform = 'whatsapp' | 'telegram';
export type DestinationType = 'group' | 'channel' | 'private';
export type CampaignStatus =
  | 'draft'
  | 'scheduled'
  | 'queued'
  | 'pending'
  | 'processing'
  | 'sent'
  | 'completed'
  | 'partial'
  | 'failed'
  | 'cancelled'
  | 'canceled';

export interface ProductRow {
  id: string;
  user_id: string;
  source: string;
  title: string;
  description: string | null;
  price: number | null;
  original_price: number | null;
  image_url: string | null;
  affiliate_url: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductInput {
  source: ProductSource;
  title: string;
  description: string | null;
  price: number;
  original_price: number | null;
  image_url: string | null;
  affiliate_url: string;
  active: boolean;
}

export interface DestinationRow {
  id: string;
  user_id: string;
  platform: string;
  destination_type: string;
  title: string;
  external_chat_id: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DestinationInput {
  platform: DestinationPlatform;
  destination_type: DestinationType;
  title: string;
  external_chat_id: string;
  active: boolean;
}

export interface CampaignDestinationLink {
  id: string;
  destination_id: string;
  messaging_destinations: Pick<
    DestinationRow,
    'id' | 'title' | 'platform' | 'destination_type' | 'external_chat_id' | 'active'
  > | null;
}

export interface CampaignRow {
  id: string;
  user_id: string;
  product_id: string | null;
  title: string;
  message_text: string;
  status: string;
  scheduled_at: string | null;
  timezone: string;
  created_at: string;
  updated_at: string;
  products?: Pick<
    ProductRow,
    'id' | 'title' | 'price' | 'original_price' | 'image_url' | 'affiliate_url' | 'source'
  > | null;
  campaign_destinations?: CampaignDestinationLink[];
}

export interface CampaignInput {
  product_id: string | null;
  title: string;
  message_text: string;
  status: 'draft' | 'scheduled';
  scheduled_at: string | null;
  timezone: string;
  destination_ids: string[];
}

export interface MessageLogRow {
  id: string;
  user_id: string;
  campaign_id: string | null;
  destination_id: string | null;
  queue_id: string | null;
  platform: string | null;
  event: string;
  details: unknown;
  created_at: string;
  campaigns?: {
    id: string;
    title: string;
    status: string;
  } | null;
  messaging_destinations?: {
    id: string;
    title: string;
    platform: string;
    destination_type: string;
  } | null;
  message_queue?: {
    id: string;
    status: string;
    attempts: number | null;
    max_attempts: number | null;
    last_error: string | null;
    sent_at: string | null;
  } | null;
}
