import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  History,
  Layers,
  Loader2,
  MessageCircle,
  Plus,
  RefreshCw,
  Send,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { DatabaseDiagnosticsPanel } from '../components/DatabaseDiagnosticsPanel';
import { SupabaseConfigNotice } from '../components/SupabaseConfigNotice';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  extractLogDetailsText,
  fetchDashboardSnapshot,
  formatLogEventLabel,
  type DashboardDataSnapshot,
} from '../services/dashboardService';
import {
  checkGreenApiConnection,
  type GreenApiCheckResult,
} from '../services/greenApiService';
import type { ConnectionSummary, NavSection } from '../types/app';
import {
  formatDateTimeSaoPaulo,
  getCampaignStatusMeta,
  getPlatformLabel,
} from '../utils/formatters';

interface DashboardPageProps {
  diagnostics: ConnectionSummary | null;
  diagnosticsLoading: boolean;
  onRunDiagnostics: () => void;
  onNavigate: (section: NavSection) => void;
}

const AUTO_REFRESH_INTERVAL_MS = 60_000;

export function DashboardPage({
  diagnostics,
  diagnosticsLoading,
  onRunDiagnostics,
  onNavigate,
}: DashboardPageProps) {
  const { user, isConfigured } = useAuth();

  const [snapshot, setSnapshot] = useState<DashboardDataSnapshot | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [whatsappStatus, setWhatsappStatus] = useState<GreenApiCheckResult | null>(null);
  const [whatsappLoading, setWhatsappLoading] = useState(false);

  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  const dataInFlightRef = useRef(false);
  const whatsappInFlightRef = useRef(false);

  const loadDashboardData = useCallback(
    async (isManualOrBackgroundRefresh = false) => {
      if (!user || !isConfigured) {
        setDataLoading(false);
        return;
      }
      if (dataInFlightRef.current) return;
      dataInFlightRef.current = true;

      if (isManualOrBackgroundRefresh) {
        setRefreshing(true);
      } else {
        setDataLoading(true);
      }

      try {
        const result = await fetchDashboardSnapshot(user.id);
        setSnapshot(result);
      } finally {
        dataInFlightRef.current = false;
        setDataLoading(false);
        setRefreshing(false);
      }
    },
    [user, isConfigured]
  );

  const loadWhatsappStatus = useCallback(async () => {
    if (!user || !isConfigured) return;
    if (whatsappInFlightRef.current) return;
    whatsappInFlightRef.current = true;
    setWhatsappLoading(true);
    try {
      const result = await checkGreenApiConnection();
      setWhatsappStatus(result);
    } finally {
      whatsappInFlightRef.current = false;
      setWhatsappLoading(false);
    }
  }, [user, isConfigured]);

  const handleRefreshAll = useCallback(async () => {
    await Promise.all([loadDashboardData(true), loadWhatsappStatus()]);
  }, [loadDashboardData, loadWhatsappStatus]);

  useEffect(() => {
    void loadDashboardData(false);
    void loadWhatsappStatus();
  }, [loadDashboardData, loadWhatsappStatus]);

  useEffect(() => {
    if (!autoRefresh || !user || !isConfigured) return;

    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void loadDashboardData(true);
      void loadWhatsappStatus();
    }, AUTO_REFRESH_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [autoRefresh, user, isConfigured, loadDashboardData, loadWhatsappStatus]);

  const counts = snapshot?.counts ?? null;

  const formatMetricValue = (value: number | undefined): string => {
    if (dataLoading && !snapshot) return '...';
    if (!counts || value === undefined) return '—';
    return value.toLocaleString('pt-BR');
  };

  const kpiCards = [
    {
      label: 'Total de campanhas',
      value: formatMetricValue(counts?.total),
      icon: Layers,
      iconClass: 'text-[#CBD5E1]',
      valueClass: 'text-[#F1F5F9]',
      target: 'new-post' as NavSection,
    },
    {
      label: 'Enviadas',
      value: formatMetricValue(counts?.sent),
      icon: CheckCircle2,
      iconClass: 'text-emerald-400',
      valueClass: 'text-emerald-300',
      target: 'new-post' as NavSection,
    },
    {
      label: 'Agendadas',
      value: formatMetricValue(counts?.scheduled),
      icon: CalendarClock,
      iconClass: 'text-blue-400',
      valueClass: 'text-blue-300',
      target: 'new-post' as NavSection,
    },
    {
      label: 'Em processamento',
      value: formatMetricValue(counts?.processing),
      icon: Clock,
      iconClass: 'text-amber-400',
      valueClass: 'text-amber-300',
      target: 'new-post' as NavSection,
    },
    {
      label: 'Com falha',
      value: formatMetricValue(counts?.failed),
      icon: XCircle,
      iconClass: 'text-red-400',
      valueClass: 'text-red-300',
      target: 'new-post' as NavSection,
    },
  ];

  const distributionSegments =
    counts && counts.total > 0
      ? [
          {
            label: 'Enviadas',
            count: counts.sent,
            colorClass: 'bg-emerald-500',
          },
          {
            label: 'Agendadas',
            count: counts.scheduled,
            colorClass: 'bg-blue-500',
          },
          {
            label: 'Em processamento',
            count: counts.processing,
            colorClass: 'bg-amber-400',
          },
          {
            label: 'Com falha',
            count: counts.failed,
            colorClass: 'bg-red-500',
          },
          {
            label: 'Rascunhos',
            count: counts.draft,
            colorClass: 'bg-slate-400',
          },
          {
            label: 'Canceladas',
            count: counts.cancelled,
            colorClass: 'bg-slate-600',
          },
        ].filter((seg) => seg.count > 0)
      : [];

  return (
    <div className="space-y-7">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F1F5F9]">
            Monitoramento da automação
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Indicadores reais, próximas publicações e histórico de envios da sua conta
            {snapshot?.fetchedAt ? (
              <span className="ml-2 font-mono text-xs tabular-nums text-[#64748B]">
                · Atualizado às {snapshot.fetchedAt}
              </span>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setAutoRefresh((prev) => !prev)}
            aria-pressed={autoRefresh}
            className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              autoRefresh
                ? 'border-blue-500/40 bg-blue-500/10 text-blue-300'
                : 'border-[#242B35] bg-[#12161B] text-[#94A3B8] hover:text-[#E2E8F0]'
            }`}
          >
            {autoRefresh ? 'Atualização automática: 60s' : 'Atualização automática: pausada'}
          </button>

          <button
            type="button"
            onClick={() => void handleRefreshAll()}
            disabled={refreshing || whatsappLoading || dataLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-[#2E3744] bg-[#171C23] px-3.5 py-2 text-xs font-medium text-[#F1F5F9] hover:border-blue-500/50 hover:bg-[#1E252F] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing || whatsappLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Atualizar dados</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('new-post')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Nova publicação</span>
          </button>
        </div>
      </header>

      {!isSupabaseConfigured && <SupabaseConfigNotice />}

      {snapshot?.countsError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
          <span>{snapshot.countsError}</span>
        </div>
      )}

      <section
        aria-label="Indicadores reais de campanhas"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.target)}
              className="flex flex-col justify-between rounded-xl border border-[#242B35] bg-[#12161B] p-5 text-left transition-colors hover:border-[#334155] hover:bg-[#161B22]"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#94A3B8]">{card.label}</p>
                <Icon className={`h-4 w-4 shrink-0 ${card.iconClass}`} aria-hidden="true" />
              </div>
              <p
                className={`mt-4 font-mono text-3xl font-semibold tabular-nums ${card.valueClass}`}
              >
                {card.value}
              </p>
            </button>
          );
        })}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section
          aria-labelledby="whatsapp-status-heading"
          className={`${
            distributionSegments.length > 0 ? 'lg:col-span-5' : 'lg:col-span-12'
          } rounded-xl border border-[#242B35] bg-[#12161B] p-5 flex flex-col justify-between gap-4`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#242B35] bg-[#0B0E11]">
                <MessageCircle className="h-5 w-5 text-emerald-400" aria-hidden="true" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <h2
                  id="whatsapp-status-heading"
                  className="font-display text-sm font-semibold text-[#F1F5F9]"
                >
                  Status do WhatsApp
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Consulta real via <span className="font-mono text-[#CBD5E1]">green-api-check</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void loadWhatsappStatus()}
              disabled={whatsappLoading || !isConfigured}
              aria-label="Verificar status do WhatsApp"
              className="rounded-lg border border-[#2E3744] bg-[#171C23] p-2 text-[#CBD5E1] hover:bg-[#1E252F] disabled:opacity-50 transition-colors shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${whatsappLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          {whatsappLoading && !whatsappStatus ? (
            <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
              <Loader2 className="h-4 w-4 animate-spin text-blue-400" aria-hidden="true" />
              <span>Consultando instância WhatsApp...</span>
            </div>
          ) : whatsappStatus ? (
            <div className="space-y-2.5 border-t border-[#1E252E] pt-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-sm font-semibold ${
                    whatsappStatus.connectionState === 'connected'
                      ? 'text-emerald-400'
                      : whatsappStatus.connectionState === 'disconnected'
                      ? 'text-amber-400'
                      : 'text-red-400'
                  }`}
                >
                  {whatsappStatus.connectionState === 'connected' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : whatsappStatus.connectionState === 'disconnected' ? (
                    <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {whatsappStatus.connectionState === 'connected'
                      ? 'Conectado'
                      : whatsappStatus.connectionState === 'disconnected'
                      ? 'Desconectado'
                      : 'Erro na consulta'}
                  </span>
                </span>

                <span className="font-mono text-[11px] tabular-nums text-[#64748B]">
                  {whatsappStatus.checkedAt}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
                <span className="truncate">
                  {whatsappStatus.stateInstanceLabel} · {whatsappStatus.statusInstanceLabel}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('settings')}
                  className="text-blue-400 hover:text-blue-300 font-medium whitespace-nowrap"
                >
                  Abrir integrações
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#94A3B8]">
              Status indisponível no momento. Clique em atualizar para consultar novamente.
            </p>
          )}
        </section>

        {distributionSegments.length > 0 && counts && (
          <section
            aria-labelledby="distribution-heading"
            className="lg:col-span-7 rounded-xl border border-[#242B35] bg-[#12161B] p-5 flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2
                  id="distribution-heading"
                  className="font-display text-sm font-semibold text-[#F1F5F9]"
                >
                  Distribuição das campanhas
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Proporção real calculada sobre {counts.total.toLocaleString('pt-BR')} campanha
                  {counts.total === 1 ? '' : 's'} cadastrada{counts.total === 1 ? '' : 's'}.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="h-3 w-full overflow-hidden rounded-full bg-[#0B0E11]">
                <svg
                  viewBox="0 0 100 12"
                  preserveAspectRatio="none"
                  className="h-full w-full block"
                  role="img"
                  aria-label="Distribuição proporcional de campanhas por status"
                >
                  {(() => {
                    let offset = 0;
                    const colorHexMap: Record<string, string> = {
                      'bg-emerald-500': '#10B981',
                      'bg-blue-500': '#3B82F6',
                      'bg-amber-400': '#FBBF24',
                      'bg-red-500': '#EF4444',
                      'bg-slate-400': '#94A3B8',
                      'bg-slate-600': '#475569',
                    };
                    return distributionSegments.map((seg) => {
                      const pct = (seg.count / counts.total) * 100;
                      const x = offset;
                      offset += pct;
                      return (
                        <rect
                          key={seg.label}
                          x={x}
                          y={0}
                          width={pct}
                          height={12}
                          fill={colorHexMap[seg.colorClass] ?? '#64748B'}
                        >
                          <title>{`${seg.label}: ${seg.count} (${Math.round(pct)}%)`}</title>
                        </rect>
                      );
                    });
                  })()}
                </svg>
              </div>

              <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3 text-xs">
                {distributionSegments.map((seg) => {
                  const pct = Math.round((seg.count / counts.total) * 100);
                  return (
                    <div key={seg.label} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-[#CBD5E1] min-w-0">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${seg.colorClass}`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{seg.label}</span>
                      </span>
                      <span className="font-mono tabular-nums text-[#94A3B8] shrink-0">
                        {seg.count} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}
      </div>

      <section
        aria-labelledby="upcoming-heading"
        className="rounded-xl border border-[#242B35] bg-[#12161B] overflow-hidden"
      >
        <div className="flex flex-col gap-3 border-b border-[#242B35] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <CalendarClock className="h-[18px] w-[18px] text-blue-400" aria-hidden="true" />
            <div>
              <h2
                id="upcoming-heading"
                className="font-display text-base font-semibold text-[#F1F5F9]"
              >
                Próximas publicações
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Campanhas agendadas, na fila ou em processamento (fuso{' '}
                <span className="font-mono">America/Sao_Paulo</span>).
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('new-post')}
            className="self-start sm:self-auto text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap"
          >
            Gerenciar campanhas
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#242B35] text-xs text-[#64748B]">
                <th className="px-5 py-3 font-medium">Produto / Campanha</th>
                <th className="px-4 py-3 font-medium">Data e horário</th>
                <th className="px-4 py-3 font-medium">Destinos selecionados</th>
                <th className="px-5 py-3 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E252E]">
              {dataLoading && !snapshot ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={idx} className="h-14">
                    <td className="px-5 py-3">
                      <div className="h-3.5 w-44 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-3.5 w-28 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-3.5 w-36 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="ml-auto h-3.5 w-16 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : snapshot?.upcomingError ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-xs text-red-300">
                    {snapshot.upcomingError}
                  </td>
                </tr>
              ) : (snapshot?.upcomingCampaigns.length ?? 0) === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-10 text-center">
                    <CalendarClock
                      className="mx-auto mb-2.5 h-7 w-7 text-[#475569]"
                      aria-hidden="true"
                    />
                    <p className="text-sm font-medium text-[#CBD5E1]">
                      Nenhuma publicação agendada no momento
                    </p>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Agende uma campanha em Nova publicação para acompanhá-la aqui.
                    </p>
                  </td>
                </tr>
              ) : (
                snapshot?.upcomingCampaigns.map((camp) => {
                  const statusMeta = getCampaignStatusMeta(camp.status);
                  const links = camp.campaign_destinations ?? [];
                  return (
                    <tr key={camp.id} className="transition-colors hover:bg-[#161B22]">
                      <td className="px-5 py-3.5 align-top">
                        <p className="font-medium text-[#F1F5F9]">
                          {camp.products?.title || camp.title}
                        </p>
                        {camp.products?.title && camp.products.title !== camp.title && (
                          <p className="mt-0.5 text-xs text-[#64748B]">{camp.title}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top font-mono text-xs tabular-nums text-[#CBD5E1] whitespace-nowrap">
                        {formatDateTimeSaoPaulo(camp.scheduled_at)}
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs text-[#CBD5E1]">
                        {links.length === 0 ? (
                          <span className="text-[#64748B]">Nenhum destino vinculado</span>
                        ) : (
                          <span>
                            {links
                              .map((l) =>
                                l.messaging_destinations
                                  ? `${l.messaging_destinations.title} (${getPlatformLabel(
                                      l.messaging_destinations.platform
                                    )})`
                                  : 'Destino removido'
                              )
                              .join(', ')}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 align-top text-right whitespace-nowrap">
                        <span className={`text-xs font-medium ${statusMeta.textClass}`}>
                          {statusMeta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section
        aria-labelledby="logs-heading"
        className="rounded-xl border border-[#242B35] bg-[#12161B] overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#242B35] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <History className="h-[18px] w-[18px] text-emerald-400" aria-hidden="true" />
            <div>
              <h2
                id="logs-heading"
                className="font-display text-base font-semibold text-[#F1F5F9]"
              >
                Histórico de envios
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Últimos 20 registros reais de <span className="font-mono">message_logs</span> da
                sua conta.
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#242B35] text-xs text-[#64748B]">
                <th className="px-5 py-3 font-medium">Destino</th>
                <th className="px-4 py-3 font-medium">Plataforma</th>
                <th className="px-4 py-3 font-medium">Evento</th>
                <th className="px-4 py-3 font-medium">Data e horário</th>
                <th className="px-5 py-3 font-medium">Detalhes / Erro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E252E]">
              {dataLoading && !snapshot ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="h-12">
                    <td className="px-5 py-3">
                      <div className="h-3.5 w-36 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-3.5 w-20 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-3.5 w-20 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-3.5 w-28 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-5 py-3">
                      <div className="h-3.5 w-44 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : snapshot?.logsError ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-red-300">
                    {snapshot.logsError}
                  </td>
                </tr>
              ) : (snapshot?.logs.length ?? 0) === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center">
                    <History
                      className="mx-auto mb-2.5 h-7 w-7 text-[#475569]"
                      aria-hidden="true"
                    />
                    <p className="text-sm font-medium text-[#CBD5E1]">
                      Nenhum registro em message_logs ainda
                    </p>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Os eventos e erros de envio aparecerão aqui assim que o processamento de fila
                      registrar atividades.
                    </p>
                  </td>
                </tr>
              ) : (
                snapshot?.logs.map((log) => {
                  const platformValue =
                    log.platform || log.messaging_destinations?.platform || '';
                  const isWhatsapp = platformValue.toLowerCase() === 'whatsapp';
                  const detailInfo = extractLogDetailsText(
                    log.details,
                    log.message_queue?.last_error
                  );
                  const eventLower = (log.event ?? '').toLowerCase();
                  const eventColor =
                    eventLower.includes('fail') || eventLower.includes('error')
                      ? 'text-red-400'
                      : eventLower.includes('sent') || eventLower.includes('deliver')
                      ? 'text-emerald-400'
                      : eventLower.includes('process') || eventLower.includes('queue')
                      ? 'text-blue-400'
                      : 'text-[#CBD5E1]';

                  return (
                    <tr key={log.id} className="transition-colors hover:bg-[#161B22]">
                      <td className="px-5 py-3 align-top">
                        <p className="font-medium text-[#F1F5F9]">
                          {log.messaging_destinations?.title || '—'}
                        </p>
                        {log.campaigns?.title && (
                          <p className="mt-0.5 text-xs text-[#64748B] truncate max-w-xs">
                            {log.campaigns.title}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        {platformValue ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-[#CBD5E1]">
                            {isWhatsapp ? (
                              <MessageCircle
                                className="h-3.5 w-3.5 text-emerald-400"
                                aria-hidden="true"
                              />
                            ) : (
                              <Send
                                className="h-3.5 w-3.5 text-blue-400"
                                aria-hidden="true"
                              />
                            )}
                            <span>{getPlatformLabel(platformValue)}</span>
                          </span>
                        ) : (
                          <span className="text-xs text-[#64748B]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <span className={`text-xs font-medium ${eventColor}`}>
                          {formatLogEventLabel(log.event)}
                        </span>
                      </td>
                      <td className="px-4 py-3 align-top font-mono text-xs tabular-nums text-[#CBD5E1] whitespace-nowrap">
                        {formatDateTimeSaoPaulo(log.created_at)}
                      </td>
                      <td className="px-5 py-3 align-top text-xs max-w-sm">
                        <p
                          className={`break-words ${
                            detailInfo.isError ? 'text-red-300' : 'text-[#94A3B8]'
                          }`}
                        >
                          {detailInfo.text}
                        </p>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="border-t border-[#242B35] pt-4 space-y-4">
        <button
          type="button"
          onClick={() => setShowDiagnostics((prev) => !prev)}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] transition-colors"
        >
          <span>
            {showDiagnostics
              ? 'Ocultar diagnóstico técnico das tabelas'
              : 'Mostrar diagnóstico técnico das tabelas'}
          </span>
          {showDiagnostics ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        {showDiagnostics && (
          <DatabaseDiagnosticsPanel
            summary={diagnostics}
            loading={diagnosticsLoading}
            onRunCheck={onRunDiagnostics}
          />
        )}
      </div>
    </div>
  );
}
