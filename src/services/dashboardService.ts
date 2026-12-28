import { supabase } from '../lib/supabase';
import type { CampaignRow, MessageLogRow } from '../types/database';

export interface CampaignCounts {
  total: number;
  sent: number;
  scheduled: number;
  processing: number;
  failed: number;
  draft: number;
  cancelled: number;
}

export interface DashboardDataSnapshot {
  counts: CampaignCounts | null;
  countsError: string | null;
  upcomingCampaigns: CampaignRow[];
  upcomingError: string | null;
  logs: MessageLogRow[];
  logsError: string | null;
  fetchedAt: string;
}

function formatNowSaoPaulo(): string {
  return new Date().toLocaleTimeString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function classifyCampaignStatus(status: string | null | undefined): keyof CampaignCounts | null {
  const s = (status ?? '').toLowerCase().trim();
  if (s === 'sent' || s === 'completed') return 'sent';
  if (s === 'scheduled' || s === 'queued' || s === 'pending') return 'scheduled';
  if (s === 'processing') return 'processing';
  if (s === 'failed' || s === 'partial') return 'failed';
  if (s === 'draft') return 'draft';
  if (s === 'cancelled' || s === 'canceled') return 'cancelled';
  return null;
}

const UPCOMING_SELECT =
  'id, user_id, product_id, title, message_text, status, scheduled_at, timezone, created_at, updated_at, products(id, title, price, original_price, image_url, affiliate_url, source), campaign_destinations(id, destination_id, messaging_destinations(id, title, platform, destination_type, external_chat_id, active))';

const MESSAGE_LOGS_SELECT =
  'id, user_id, campaign_id, destination_id, queue_id, platform, event, details, created_at, campaigns(id, title, status), messaging_destinations(id, title, platform, destination_type), message_queue(id, status, attempts, max_attempts, last_error, sent_at)';

export async function fetchDashboardSnapshot(userId: string): Promise<DashboardDataSnapshot> {
  const fetchedAt = formatNowSaoPaulo();

  if (!supabase) {
    const err = 'Cliente Supabase não configurado neste ambiente.';
    return {
      counts: null,
      countsError: err,
      upcomingCampaigns: [],
      upcomingError: err,
      logs: [],
      logsError: err,
      fetchedAt,
    };
  }

  const client = supabase;

  const [campaignsRes, logsRes] = await Promise.all([
    client
      .from('campaigns')
      .select(UPCOMING_SELECT)
      .eq('user_id', userId)
      .order('scheduled_at', { ascending: true, nullsFirst: false }),
    client
      .from('message_logs')
      .select(MESSAGE_LOGS_SELECT)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  let counts: CampaignCounts | null = null;
  let countsError: string | null = null;
  let upcomingCampaigns: CampaignRow[] = [];
  let upcomingError: string | null = null;

  if (campaignsRes.error) {
    const msg = `Erro ao carregar campanhas: ${campaignsRes.error.message}`;
    countsError = msg;
    upcomingError = msg;
  } else {
    const rows = (campaignsRes.data ?? []) as unknown as CampaignRow[];
    const tally: CampaignCounts = {
      total: rows.length,
      sent: 0,
      scheduled: 0,
      processing: 0,
      failed: 0,
      draft: 0,
      cancelled: 0,
    };

    for (const row of rows) {
      const bucket = classifyCampaignStatus(row.status);
      if (bucket && bucket !== 'total') {
        tally[bucket] += 1;
      }
    }

    counts = tally;
    upcomingCampaigns = rows
      .filter((row) => {
        const s = (row.status ?? '').toLowerCase().trim();
        return s === 'scheduled' || s === 'queued' || s === 'pending' || s === 'processing';
      })
      .sort((a, b) => {
        const ta = a.scheduled_at ? new Date(a.scheduled_at).getTime() : Number.MAX_SAFE_INTEGER;
        const tb = b.scheduled_at ? new Date(b.scheduled_at).getTime() : Number.MAX_SAFE_INTEGER;
        return ta - tb;
      })
      .slice(0, 10);
  }

  let logs: MessageLogRow[] = [];
  let logsError: string | null = null;

  if (logsRes.error) {
    logsError = `Erro ao carregar histórico de envios: ${logsRes.error.message}`;
  } else {
    logs = (logsRes.data ?? []) as unknown as MessageLogRow[];
  }

  return {
    counts,
    countsError,
    upcomingCampaigns,
    upcomingError,
    logs,
    logsError,
    fetchedAt,
  };
}

export function formatLogEventLabel(event: string | null | undefined): string {
  const e = (event ?? '').toLowerCase().trim();
  switch (e) {
    case 'sent':
    case 'message_sent':
    case 'delivered':
      return 'Enviada';
    case 'failed':
    case 'error':
    case 'send_failed':
      return 'Falha';
    case 'queued':
    case 'enqueued':
      return 'Enfileirada';
    case 'processing':
    case 'sending':
      return 'Processando';
    case 'retry':
    case 'retried':
      return 'Nova tentativa';
    case 'cancelled':
    case 'canceled':
      return 'Cancelada';
    case 'skipped':
      return 'Ignorada';
    default:
      return event || 'Evento';
  }
}

export function extractLogDetailsText(
  details: unknown,
  queueLastError?: string | null
): { text: string; isError: boolean } {
  if (typeof queueLastError === 'string' && queueLastError.trim().length > 0) {
    return { text: queueLastError.trim(), isError: true };
  }

  if (details === null || details === undefined) {
    return { text: '—', isError: false };
  }

  if (typeof details === 'string') {
    return { text: details.trim() || '—', isError: false };
  }

  if (typeof details === 'object') {
    const obj = details as Record<string, unknown>;
    const errText =
      (typeof obj.error === 'string' && obj.error) ||
      (typeof obj.error_message === 'string' && obj.error_message) ||
      (typeof obj.last_error === 'string' && obj.last_error);
    if (errText) {
      return { text: errText, isError: true };
    }
    const msgText =
      (typeof obj.message === 'string' && obj.message) ||
      (typeof obj.status === 'string' && obj.status) ||
      (typeof obj.idMessage === 'string' && `ID: ${obj.idMessage}`);
    if (msgText) {
      return { text: msgText, isError: false };
    }
    const serialized = JSON.stringify(obj);
    return {
      text: serialized === '{}' ? '—' : serialized,
      isError: false,
    };
  }

  return { text: String(details), isError: false };
}
