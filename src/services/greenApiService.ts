import { supabase } from '../lib/supabase';

export type GreenApiConnectionState = 'connected' | 'disconnected' | 'error';

export interface GreenApiCheckResult {
  connectionState: GreenApiConnectionState;
  stateInstanceRaw: string | null;
  stateInstanceLabel: string;
  statusInstanceRaw: string | null;
  statusInstanceLabel: string;
  message: string;
  checkedAt: string;
}

const STATE_INSTANCE_MAP: Record<
  string,
  { label: string; connected: boolean }
> = {
  authorized: {
    label: 'Autorizada (conectada ao WhatsApp)',
    connected: true,
  },
  notauthorized: {
    label: 'Não autorizada (escaneie o QR Code na Green API)',
    connected: false,
  },
  blocked: {
    label: 'Bloqueada',
    connected: false,
  },
  sleepmode: {
    label: 'Modo de suspensão',
    connected: false,
  },
  starting: {
    label: 'Iniciando instância',
    connected: false,
  },
  yellowcard: {
    label: 'Conectada com alerta (restrição temporária)',
    connected: true,
  },
};

const STATUS_INSTANCE_MAP: Record<string, string> = {
  online: 'Online',
  offline: 'Offline',
};

function translateStateInstance(raw: string | null): {
  label: string;
  connected: boolean | null;
} {
  if (!raw) {
    return { label: 'Não informado', connected: null };
  }
  const match = STATE_INSTANCE_MAP[raw.toLowerCase().trim()];
  if (match) {
    return match;
  }
  return { label: raw, connected: null };
}

function translateStatusInstance(raw: string | null): string {
  if (!raw) return 'Não informado';
  const match = STATUS_INSTANCE_MAP[raw.toLowerCase().trim()];
  return match ?? raw;
}

function extractStringField(
  source: Record<string, unknown>,
  keys: string[]
): string | null {
  for (const key of keys) {
    const val = source[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
    if (val && typeof val === 'object') {
      const nested = val as Record<string, unknown>;
      for (const nestedKey of keys) {
        const nVal = nested[nestedKey];
        if (typeof nVal === 'string' && nVal.trim().length > 0) {
          return nVal.trim();
        }
      }
    }
  }
  return null;
}

function formatCheckedAt(): string {
  return new Date().toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export async function checkGreenApiConnection(): Promise<GreenApiCheckResult> {
  const checkedAt = formatCheckedAt();

  if (!supabase) {
    return {
      connectionState: 'error',
      stateInstanceRaw: null,
      stateInstanceLabel: 'Não verificado',
      statusInstanceRaw: null,
      statusInstanceLabel: 'Não verificado',
      message: 'Cliente Supabase não configurado neste ambiente.',
      checkedAt,
    };
  }

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !sessionData.session) {
    return {
      connectionState: 'error',
      stateInstanceRaw: null,
      stateInstanceLabel: 'Não verificado',
      statusInstanceRaw: null,
      statusInstanceLabel: 'Não verificado',
      message: 'Sessão expirada ou não autenticada. Faça login novamente para testar a integração.',
      checkedAt,
    };
  }

  const { data, error } = await supabase.functions.invoke('green-api-check', {
    body: {},
  });

  if (error) {
    let detailMessage = error.message || 'Falha ao consultar a função green-api-check.';

    const errorWithContext = error as { context?: Response };
    if (errorWithContext.context && typeof errorWithContext.context.text === 'function') {
      try {
        const rawBody = await errorWithContext.context.text();
        if (rawBody) {
          const parsed = JSON.parse(rawBody) as Record<string, unknown>;
          const serverError =
            (typeof parsed.error === 'string' && parsed.error) ||
            (typeof parsed.message === 'string' && parsed.message) ||
            null;
          if (serverError) {
            detailMessage = serverError;
          }
        }
      } catch {
        // Mantém a mensagem original do SDK caso o corpo não seja JSON.
      }
    }

    return {
      connectionState: 'error',
      stateInstanceRaw: null,
      stateInstanceLabel: 'Indisponível',
      statusInstanceRaw: null,
      statusInstanceLabel: 'Indisponível',
      message: detailMessage,
      checkedAt,
    };
  }

  const payload =
    data && typeof data === 'object' ? (data as Record<string, unknown>) : {};

  if (payload.ok === false && typeof payload.error === 'string') {
    return {
      connectionState: 'error',
      stateInstanceRaw: null,
      stateInstanceLabel: 'Indisponível',
      statusInstanceRaw: null,
      statusInstanceLabel: 'Indisponível',
      message: payload.error,
      checkedAt,
    };
  }

  // Suporta resposta direta ou aninhada em data / result / state / status.
  const containers: Record<string, unknown>[] = [payload];
  for (const wrapperKey of ['data', 'result', 'greenApi', 'instance']) {
    const candidate = payload[wrapperKey];
    if (candidate && typeof candidate === 'object') {
      containers.push(candidate as Record<string, unknown>);
    }
  }

  let stateRaw: string | null = null;
  let statusRaw: string | null = null;

  for (const obj of containers) {
    if (!stateRaw) {
      stateRaw = extractStringField(obj, ['stateInstance', 'state_instance', 'state']);
    }
    if (!statusRaw) {
      statusRaw = extractStringField(obj, ['statusInstance', 'status_instance', 'status']);
    }
  }

  const translatedState = translateStateInstance(stateRaw);
  const translatedStatus = translateStatusInstance(statusRaw);

  let connectionState: GreenApiConnectionState = 'disconnected';
  if (typeof payload.connected === 'boolean') {
    connectionState = payload.connected ? 'connected' : 'disconnected';
  } else if (translatedState.connected === true) {
    connectionState = 'connected';
  } else if (translatedState.connected === false) {
    connectionState = 'disconnected';
  } else if (statusRaw?.toLowerCase() === 'online') {
    connectionState = 'connected';
  } else if (statusRaw?.toLowerCase() === 'offline') {
    connectionState = 'disconnected';
  } else if (!stateRaw && !statusRaw) {
    connectionState = 'error';
  }

  const defaultMessage =
    connectionState === 'connected'
      ? 'Instância WhatsApp conectada e pronta via Green API.'
      : connectionState === 'disconnected'
      ? 'A instância da Green API respondeu, mas o WhatsApp não está autorizado/conectado no momento.'
      : 'A função respondeu, mas não retornou os estados stateInstance ou statusInstance.';

  return {
    connectionState,
    stateInstanceRaw: stateRaw,
    stateInstanceLabel: translatedState.label,
    statusInstanceRaw: statusRaw,
    statusInstanceLabel: translatedStatus,
    message: defaultMessage,
    checkedAt,
  };
}

export interface GreenApiSendTestResult {
  ok: boolean;
  message: string;
  sentAt: string;
}

export async function sendGreenApiTestMessage(
  destinationId: string
): Promise<GreenApiSendTestResult> {
  const sentAt = formatCheckedAt();

  if (!destinationId || destinationId.trim().length === 0) {
    return {
      ok: false,
      message: 'Selecione um destino WhatsApp ativo antes de enviar.',
      sentAt,
    };
  }

  if (!supabase) {
    return {
      ok: false,
      message: 'Cliente Supabase não configurado neste ambiente.',
      sentAt,
    };
  }

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !sessionData.session) {
    return {
      ok: false,
      message: 'Sessão expirada ou não autenticada. Faça login novamente para enviar o teste.',
      sentAt,
    };
  }

  const { data, error } = await supabase.functions.invoke('green-api-send-test', {
    body: { destination_id: destinationId },
  });

  if (error) {
    let detailMessage = error.message || 'Falha ao chamar a função green-api-send-test.';

    const errorWithContext = error as { context?: Response };
    if (errorWithContext.context && typeof errorWithContext.context.text === 'function') {
      try {
        const rawBody = await errorWithContext.context.text();
        if (rawBody) {
          const parsed = JSON.parse(rawBody) as Record<string, unknown>;
          const serverError =
            (typeof parsed.error === 'string' && parsed.error) ||
            (typeof parsed.message === 'string' && parsed.message) ||
            null;
          if (serverError) {
            detailMessage = serverError;
          }
        }
      } catch {
        // Mantém a mensagem original do SDK caso o corpo não seja JSON.
      }
    }

    return {
      ok: false,
      message: detailMessage,
      sentAt,
    };
  }

  const payload =
    data && typeof data === 'object' ? (data as Record<string, unknown>) : {};

  if (payload.ok === false || payload.success === false) {
    const serverError =
      (typeof payload.error === 'string' && payload.error) ||
      (typeof payload.message === 'string' && payload.message) ||
      'A função green-api-send-test retornou falha no envio.';
    return {
      ok: false,
      message: serverError,
      sentAt,
    };
  }

  return {
    ok: true,
    message: 'Mensagem de teste enviada com sucesso',
    sentAt,
  };
}
