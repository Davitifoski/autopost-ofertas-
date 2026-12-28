import {
  hasCustomSupabaseUrl,
  hasSupabaseAnonKey,
  isSupabaseConfigured,
  supabase,
  supabaseKeyKind,
  SUPABASE_URL,
  urlMatchesExpectedProject,
} from '../lib/supabase';
import {
  EXPECTED_TABLES,
  type AuthAvailabilityCheck,
  type ConnectionSummary,
  type EnvCheckResult,
  type SessionCheckResult,
  type TableCheckStatus,
  type TableDiagnosticResult,
} from '../types/app';

function classifyPostgrestError(
  status: number | null,
  code: string | undefined,
  message: string
): TableCheckStatus {
  const normalized = message.toLowerCase();
  if (
    code === '42P01' ||
    code === 'PGRST205' ||
    normalized.includes('does not exist') ||
    normalized.includes('could not find the table')
  ) {
    return 'missing';
  }
  if (
    status === 401 ||
    status === 403 ||
    code === '42501' ||
    normalized.includes('permission denied') ||
    normalized.includes('row-level security') ||
    normalized.includes('jwt')
  ) {
    return 'restricted';
  }
  return 'error';
}

async function checkEndpointHealth(anonKey: string | undefined): Promise<{
  reachable: boolean;
  httpStatus: number | null;
  latencyMs: number;
  authVersion: string | null;
  message: string;
}> {
  const start = performance.now();
  try {
    const headers: Record<string, string> = {};
    if (anonKey) {
      headers.apikey = anonKey;
    }

    const response = await fetch(`${SUPABASE_URL}/auth/v1/health`, {
      method: 'GET',
      headers,
    });
    const latencyMs = Math.round(performance.now() - start);

    if (response.ok) {
      let authVersion: string | null = null;
      try {
        const json = (await response.json()) as { version?: string; name?: string };
        if (json.version) {
          authVersion = `${json.name ?? 'GoTrue'} ${json.version}`;
        }
      } catch {
        authVersion = null;
      }
      return {
        reachable: true,
        httpStatus: response.status,
        latencyMs,
        authVersion,
        message: 'Conexão estabelecida com o servidor Supabase.',
      };
    }

    if (response.status === 401) {
      return {
        reachable: true,
        httpStatus: 401,
        latencyMs,
        authVersion: null,
        message: hasSupabaseAnonKey
          ? 'Endpoint acessível, mas a chave VITE_SUPABASE_ANON_KEY foi recusada (HTTP 401).'
          : 'Endpoint acessível (online), aguardando configuração de VITE_SUPABASE_ANON_KEY.',
      };
    }

    return {
      reachable: true,
      httpStatus: response.status,
      latencyMs,
      authVersion: null,
      message: `Endpoint respondeu com HTTP ${response.status}.`,
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - start);
    const msg = err instanceof Error ? err.message : 'Falha de rede desconhecida.';
    return {
      reachable: false,
      httpStatus: null,
      latencyMs,
      authVersion: null,
      message: `Não foi possível alcançar o endpoint: ${msg}`,
    };
  }
}

async function checkAuthSettings(
  anonKey: string | undefined,
  authVersion: string | null
): Promise<AuthAvailabilityCheck> {
  if (!anonKey || supabaseKeyKind === 'secret-warning') {
    return {
      available: false,
      emailEnabled: null,
      googleEnabled: null,
      signupEnabled: null,
      authVersion,
      message:
        supabaseKeyKind === 'secret-warning'
          ? 'Chave secreta detectada no frontend. Substitua pela chave pública publishable.'
          : 'Aguardando VITE_SUPABASE_ANON_KEY para consultar provedores de autenticação.',
    };
  }

  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      method: 'GET',
      headers: { apikey: anonKey },
    });

    if (!response.ok) {
      return {
        available: false,
        emailEnabled: null,
        googleEnabled: null,
        signupEnabled: null,
        authVersion,
        message: `Não foi possível verificar provedores de autenticação (HTTP ${response.status}).`,
      };
    }

    const data = (await response.json()) as {
      external?: { email?: boolean; google?: boolean };
      disable_signup?: boolean;
    };
    const emailEnabled = Boolean(data.external?.email);
    const googleEnabled = Boolean(data.external?.google);
    const signupEnabled = data.disable_signup === undefined ? null : !data.disable_signup;

    return {
      available: true,
      emailEnabled,
      googleEnabled,
      signupEnabled,
      authVersion,
      message: 'Autenticação Supabase disponível.',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro desconhecido';
    return {
      available: false,
      emailEnabled: null,
      googleEnabled: null,
      signupEnabled: null,
      authVersion,
      message: `Falha ao verificar autenticação: ${msg}`,
    };
  }
}

export async function runDatabaseDiagnostics(): Promise<ConnectionSummary> {
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

  const env: EnvCheckResult = {
    urlLoaded: hasCustomSupabaseUrl,
    urlMatchesProject: urlMatchesExpectedProject,
    keyLoaded: hasSupabaseAnonKey,
    keyKind: supabaseKeyKind,
  };

  const endpoint = await checkEndpointHealth(anonKey);
  const auth = await checkAuthSettings(anonKey, endpoint.authVersion);

  const checkedAt = new Date().toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  if (!isSupabaseConfigured || !supabase) {
    const session: SessionCheckResult = {
      checked: false,
      hasSession: false,
      userEmail: null,
      error: null,
      message: 'getSession() não executado porque a chave pública não está pronta.',
    };

    const unconfiguredTables: TableDiagnosticResult[] = EXPECTED_TABLES.map((t) => ({
      table: t.name,
      label: t.label,
      purpose: t.purpose,
      status: 'unconfigured',
      rowCount: null,
      latencyMs: null,
      httpStatus: null,
      message: 'Aguardando variável VITE_SUPABASE_ANON_KEY válida para consultar a tabela.',
    }));

    return {
      checkedAt,
      env,
      endpointReachable: endpoint.reachable,
      endpointHttpStatus: endpoint.httpStatus,
      endpointLatencyMs: endpoint.latencyMs,
      endpointMessage: endpoint.message,
      auth,
      session,
      tables: unconfiguredTables,
    };
  }

  const client = supabase;

  let session: SessionCheckResult;
  try {
    const { data, error } = await client.auth.getSession();
    if (error) {
      session = {
        checked: true,
        hasSession: false,
        userEmail: null,
        error: error.message,
        message: `Erro em getSession(): ${error.message}`,
      };
    } else if (data.session?.user) {
      session = {
        checked: true,
        hasSession: true,
        userEmail: data.session.user.email ?? null,
        error: null,
        message: `Sessão ativa (${data.session.user.email ?? 'usuário autenticado'}).`,
      };
    } else {
      session = {
        checked: true,
        hasSession: false,
        userEmail: null,
        error: null,
        message: 'getSession() respondeu normalmente (nenhum usuário autenticado no momento).',
      };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro inesperado';
    session = {
      checked: true,
      hasSession: false,
      userEmail: null,
      error: msg,
      message: `Falha ao chamar getSession(): ${msg}`,
    };
  }

  const tables = await Promise.all(
    EXPECTED_TABLES.map(async (item): Promise<TableDiagnosticResult> => {
      const start = performance.now();
      try {
        const { count, error, status } = await client
          .from(item.name)
          .select('*', { count: 'exact', head: true });
        const latencyMs = Math.round(performance.now() - start);

        if (error) {
          const classified = classifyPostgrestError(status, error.code, error.message);
          return {
            table: item.name,
            label: item.label,
            purpose: item.purpose,
            status: classified,
            rowCount: null,
            latencyMs,
            httpStatus: status ?? null,
            message:
              classified === 'missing'
                ? `Tabela "${item.name}" não encontrada no schema public.`
                : classified === 'restricted'
                ? `Acesso restrito pela política de segurança/RLS (${error.message}).`
                : error.message,
          };
        }

        return {
          table: item.name,
          label: item.label,
          purpose: item.purpose,
          status: 'accessible',
          rowCount: typeof count === 'number' ? count : null,
          latencyMs,
          httpStatus: status ?? 200,
          message:
            typeof count === 'number'
              ? `Consulta HEAD concluída (HTTP ${status ?? 200}, ${count} registro${
                  count === 1 ? '' : 's'
                } visível${count === 1 ? '' : 'is'} pelo RLS atual).`
              : `Tabela acessível via PostgREST (HTTP ${status ?? 200}).`,
        };
      } catch (err) {
        const latencyMs = Math.round(performance.now() - start);
        const message = err instanceof Error ? err.message : 'Erro inesperado ao consultar tabela.';
        return {
          table: item.name,
          label: item.label,
          purpose: item.purpose,
          status: 'error',
          rowCount: null,
          latencyMs,
          httpStatus: null,
          message,
        };
      }
    })
  );

  return {
    checkedAt,
    env,
    endpointReachable: endpoint.reachable,
    endpointHttpStatus: endpoint.httpStatus,
    endpointLatencyMs: endpoint.latencyMs,
    endpointMessage: endpoint.message,
    auth,
    session,
    tables,
  };
}
