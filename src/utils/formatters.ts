export const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

export function formatCurrencyBRL(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value));
}

export function normalizeSourceValue(source: string | null | undefined): 'shein' | 'mercado_livre' | 'other' {
  const s = (source ?? '').toLowerCase().trim();
  if (s === 'shein') return 'shein';
  if (s === 'mercado_livre' || s === 'mercado livre' || s === 'mercadolivre' || s === 'ml') {
    return 'mercado_livre';
  }
  return 'other';
}

export function getSourceLabel(source: string | null | undefined): string {
  const norm = normalizeSourceValue(source);
  if (norm === 'shein') return 'SHEIN';
  if (norm === 'mercado_livre') return 'Mercado Livre';
  return 'Outros';
}

export function getPlatformLabel(platform: string | null | undefined): string {
  const p = (platform ?? '').toLowerCase().trim();
  if (p === 'whatsapp') return 'WhatsApp';
  if (p === 'telegram') return 'Telegram';
  return platform || '—';
}

export function getDestinationTypeLabel(type: string | null | undefined): string {
  const t = (type ?? '').toLowerCase().trim();
  if (t === 'group' || t === 'grupo') return 'Grupo';
  if (t === 'channel' || t === 'canal') return 'Canal';
  if (t === 'private' || t === 'privado') return 'Privado';
  return type || '—';
}

export function getCampaignStatusMeta(status: string | null | undefined): {
  label: string;
  textClass: string;
  cancellable: boolean;
} {
  const s = (status ?? '').toLowerCase().trim();
  switch (s) {
    case 'draft':
      return { label: 'Rascunho', textClass: 'text-[#CBD5E1]', cancellable: true };
    case 'scheduled':
      return { label: 'Agendada', textClass: 'text-blue-400', cancellable: true };
    case 'queued':
    case 'pending':
      return { label: 'Na fila', textClass: 'text-amber-400', cancellable: true };
    case 'processing':
      return { label: 'Processando', textClass: 'text-blue-300', cancellable: false };
    case 'sent':
    case 'completed':
      return { label: 'Enviada', textClass: 'text-emerald-400', cancellable: false };
    case 'partial':
      return { label: 'Parcial', textClass: 'text-amber-400', cancellable: false };
    case 'failed':
      return { label: 'Falhou', textClass: 'text-red-400', cancellable: false };
    case 'cancelled':
    case 'canceled':
      return { label: 'Cancelada', textClass: 'text-[#64748B]', cancellable: false };
    default:
      return { label: status || 'Desconhecido', textClass: 'text-[#94A3B8]', cancellable: false };
  }
}

/**
 * Converte string de input datetime-local (YYYY-MM-DDTHH:mm) interpretada no fuso
 * America/Sao_Paulo para ISO UTC correto, independente do fuso do navegador.
 */
export function saoPauloLocalToIso(localDateTime: string): string | null {
  if (!localDateTime || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(localDateTime)) {
    return null;
  }
  const [datePart, timePart] = localDateTime.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.slice(0, 5).split(':').map(Number);

  // America/Sao_Paulo atualmente utiliza UTC-03:00 sem horário de verão.
  const guessUtcMs = Date.UTC(year, month - 1, day, hour + 3, minute, 0, 0);
  const probe = new Date(guessUtcMs);

  // Calcula dinamicamente o offset real em America/Sao_Paulo para segurança.
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: DEFAULT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(probe);

  const partMap = Object.fromEntries(parts.map((p) => [p.type, Number(p.value)]));
  const renderedHour = partMap.hour === 24 ? 0 : partMap.hour;
  const renderedUtcEquivalent = Date.UTC(
    partMap.year,
    partMap.month - 1,
    partMap.day,
    renderedHour,
    partMap.minute,
    0,
    0
  );
  const targetUtcEquivalent = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const diffMs = targetUtcEquivalent - renderedUtcEquivalent;

  return new Date(guessUtcMs + diffMs).toISOString();
}

export function formatDateTimeSaoPaulo(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    timeZone: DEFAULT_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isoToSaoPauloInput(isoString: string | null | undefined): string {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: DEFAULT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === '24' ? '00' : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildDefaultOfferMessage(product: {
  title: string;
  description?: string | null;
  price?: number | null;
  original_price?: number | null;
  affiliate_url: string;
  source?: string | null;
}): string {
  const lines: string[] = [];
  const sourceLabel = getSourceLabel(product.source);
  lines.push(`🔥 OFERTA ${sourceLabel.toUpperCase()}: ${product.title}`);

  if (product.description?.trim()) {
    lines.push('');
    lines.push(product.description.trim());
  }

  lines.push('');
  if (
    product.original_price !== null &&
    product.original_price !== undefined &&
    product.price !== null &&
    product.price !== undefined &&
    Number(product.original_price) > Number(product.price)
  ) {
    lines.push(`De: ${formatCurrencyBRL(product.original_price)}`);
    lines.push(`Por: ${formatCurrencyBRL(product.price)}`);
  } else if (product.price !== null && product.price !== undefined) {
    lines.push(`Preço: ${formatCurrencyBRL(product.price)}`);
  }

  lines.push('');
  lines.push(`Aproveite aqui: ${product.affiliate_url}`);
  return lines.join('\n');
}
