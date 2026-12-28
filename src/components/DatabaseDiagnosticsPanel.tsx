import { CheckCircle2, Clock, Database, Lock, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import type { ConnectionSummary, TableCheckStatus } from '../types/app';

interface DatabaseDiagnosticsPanelProps {
  summary: ConnectionSummary | null;
  loading: boolean;
  onRunCheck: () => void;
  compact?: boolean;
}

const STATUS_META: Record<
  TableCheckStatus,
  { label: string; textClass: string; Icon: typeof CheckCircle2 }
> = {
  accessible: {
    label: 'Acessível',
    textClass: 'text-emerald-400',
    Icon: CheckCircle2,
  },
  restricted: {
    label: 'Restrita (RLS)',
    textClass: 'text-amber-400',
    Icon: Lock,
  },
  missing: {
    label: 'Não encontrada',
    textClass: 'text-red-400',
    Icon: XCircle,
  },
  error: {
    label: 'Erro',
    textClass: 'text-red-400',
    Icon: XCircle,
  },
  unconfigured: {
    label: 'Sem chave pública',
    textClass: 'text-[#94A3B8]',
    Icon: Clock,
  },
};

function keyKindLabel(kind: ConnectionSummary['env']['keyKind']): string {
  switch (kind) {
    case 'publishable':
      return 'Chave publishable válida';
    case 'jwt':
      return 'Chave anon JWT';
    case 'secret-warning':
      return 'Chave secreta bloqueada';
    case 'unknown':
      return 'Formato não reconhecido';
    case 'missing':
      return 'Ausente';
  }
}

export function DatabaseDiagnosticsPanel({
  summary,
  loading,
  onRunCheck,
  compact = false,
}: DatabaseDiagnosticsPanelProps) {
  const accessibleCount =
    summary?.tables.filter((t) => t.status === 'accessible').length ?? 0;
  const totalTables = summary?.tables.length ?? 7;

  const connectionOk =
    summary !== null &&
    summary.endpointReachable === true &&
    summary.endpointHttpStatus === 200 &&
    summary.env.keyLoaded &&
    summary.env.keyKind !== 'secret-warning';

  const authOk =
    summary !== null &&
    summary.auth.available &&
    summary.session.checked &&
    !summary.session.error;

  const tablesOk = summary !== null && accessibleCount === totalTables;

  return (
    <section
      aria-labelledby="diagnostics-heading"
      className="rounded-xl border border-[#242B35] bg-[#12161B] overflow-hidden"
    >
      <div className="flex flex-col gap-4 border-b border-[#242B35] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <Database className="h-[18px] w-[18px] text-blue-400" aria-hidden="true" />
            <h2
              id="diagnostics-heading"
              className="font-display text-base font-semibold text-[#F1F5F9]"
            >
              Diagnóstico da conexão Supabase
            </h2>
          </div>
          <p className="text-xs text-[#94A3B8]">
            Verificação somente leitura via SDK, sem criar/alterar tabelas e sem desativar RLS.
          </p>
        </div>

        <button
          type="button"
          onClick={onRunCheck}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 self-start sm:self-auto rounded-lg border border-[#2E3744] bg-[#171C23] px-3.5 py-2 text-xs font-medium text-[#F1F5F9] hover:border-blue-500/50 hover:bg-[#1E252F] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{loading ? 'Verificando...' : 'Testar conexão'}</span>
        </button>
      </div>

      {summary && (
        <div
          className={`grid grid-cols-1 divide-y divide-[#242B35] border-b border-[#242B35] bg-[#0F1318] ${
            compact ? '' : 'md:grid-cols-3 md:divide-x md:divide-y-0'
          }`}
        >
          <div className="px-5 py-3.5 space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium">
              {connectionOk ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <XCircle className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
              )}
              <span className={connectionOk ? 'text-emerald-300' : 'text-amber-300'}>
                {connectionOk ? 'Conexão estabelecida' : 'Conexão pendente ou com alerta'}
              </span>
            </div>
            <p className="text-xs text-[#94A3B8]">
              URL {summary.env.urlLoaded ? 'lida' : 'padrão'} · {keyKindLabel(summary.env.keyKind)}
            </p>
            <p className="font-mono text-[11px] tabular-nums text-[#64748B]">
              HTTP {summary.endpointHttpStatus ?? '—'} · {summary.endpointLatencyMs ?? '—'} ms
            </p>
          </div>

          <div className="px-5 py-3.5 space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium">
              {authOk ? (
                <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <XCircle className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
              )}
              <span className={authOk ? 'text-emerald-300' : 'text-amber-300'}>
                {authOk ? 'Autenticação disponível' : 'Autenticação indisponível'}
              </span>
            </div>
            <p className="text-xs text-[#94A3B8]">
              E-mail: {summary.auth.emailEnabled === true ? 'ativo' : summary.auth.emailEnabled === false ? 'inativo' : '—'} ·{' '}
              Google: {summary.auth.googleEnabled === true ? 'ativo' : summary.auth.googleEnabled === false ? 'inativo' : '—'}
            </p>
            <p className="text-[11px] text-[#64748B] truncate" title={summary.session.message}>
              getSession(): {summary.session.error ? 'erro' : summary.session.hasSession ? 'sessão ativa' : 'sem sessão ativa'}
            </p>
          </div>

          <div className="px-5 py-3.5 space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium">
              {tablesOk ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <Clock className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
              )}
              <span className={tablesOk ? 'text-emerald-300' : 'text-amber-300'}>
                {tablesOk ? 'Tabelas acessíveis' : 'Verificar tabelas'}
              </span>
            </div>
            <p className="font-mono text-xs tabular-nums text-[#CBD5E1]">
              {accessibleCount}/{totalTables} acessíveis via PostgREST
            </p>
            <p className="text-[11px] text-[#64748B]">
              Verificado em {summary.checkedAt}
            </p>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className={`w-full border-collapse text-left text-sm ${compact ? '' : 'min-w-[680px]'}`}>
          <thead>
            <tr className="border-b border-[#242B35] text-xs font-medium text-[#64748B]">
              <th className="px-5 py-3 font-medium">Tabela</th>
              {!compact && <th className="px-4 py-3 font-medium">Finalidade</th>}
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Registros</th>
              <th className="px-5 py-3 font-medium text-right">Latência</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E252E]">
            {loading && !summary ? (
              Array.from({ length: 7 }).map((_, idx) => (
                <tr key={idx} className="h-11">
                  <td className="px-5 py-3">
                    <div className="h-3.5 w-32 rounded bg-[#1E252E] animate-pulse" />
                  </td>
                  {!compact && (
                    <td className="px-4 py-3">
                      <div className="h-3.5 w-52 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <div className="h-3.5 w-20 rounded bg-[#1E252E] animate-pulse" />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="ml-auto h-3.5 w-8 rounded bg-[#1E252E] animate-pulse" />
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="ml-auto h-3.5 w-12 rounded bg-[#1E252E] animate-pulse" />
                  </td>
                </tr>
              ))
            ) : summary ? (
              summary.tables.map((row) => {
                const meta = STATUS_META[row.status];
                const Icon = meta.Icon;
                return (
                  <tr
                    key={row.table}
                    title={row.message}
                    className="transition-colors hover:bg-[#161B22]"
                  >
                    <td className="px-5 py-2.5 align-top">
                      <p className="font-mono text-[13px] font-medium text-[#E2E8F0]">
                        {row.table}
                      </p>
                      {!compact && (
                        <p className="mt-0.5 text-xs text-[#64748B]">{row.label}</p>
                      )}
                    </td>
                    {!compact && (
                      <td className="px-4 py-2.5 align-top text-xs text-[#94A3B8]">
                        <p>{row.purpose}</p>
                        {row.status !== 'accessible' && (
                          <p className="mt-1 text-[11px] text-[#64748B]">{row.message}</p>
                        )}
                      </td>
                    )}
                    <td className="px-4 py-2.5 align-top whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${meta.textClass}`}>
                        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{meta.label}</span>
                      </span>
                    </td>
                    <td className="px-4 py-2.5 align-top text-right font-mono text-xs tabular-nums text-[#E2E8F0]">
                      {row.rowCount !== null ? row.rowCount : '—'}
                    </td>
                    <td className="px-5 py-2.5 align-top text-right font-mono text-xs tabular-nums text-[#94A3B8]">
                      {row.latencyMs !== null ? `${row.latencyMs} ms` : '—'}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td
                  colSpan={compact ? 4 : 5}
                  className="px-5 py-8 text-center text-sm text-[#94A3B8]"
                >
                  Clique em &ldquo;Testar conexão&rdquo; para verificar o projeto Supabase.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
