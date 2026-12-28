import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
  ShieldCheck,
  UserCheck,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  hasSupabaseAnonKey,
  SUPABASE_PROJECT_ID,
  supabaseKeyKind,
  SUPABASE_URL,
} from '../lib/supabase';
import {
  checkGreenApiConnection,
  sendGreenApiTestMessage,
  type GreenApiCheckResult,
  type GreenApiSendTestResult,
} from '../services/greenApiService';
import { listDestinations } from '../services/destinationsService';
import type { DestinationRow } from '../types/database';
import { getDestinationTypeLabel } from '../utils/formatters';
import { SupabaseConfigNotice } from '../components/SupabaseConfigNotice';

interface SettingsPageProps {
  onRunDiagnostics: () => void;
  diagnosticsLoading: boolean;
}

const BACKEND_SECRETS = [
  'GREEN_API_INSTANCE_ID',
  'GREEN_API_TOKEN',
  'GREEN_API_BASE_URL',
  'TELEGRAM_BOT_TOKEN',
];

function formatKeyStatus(): { text: string; className: string } {
  if (!hasSupabaseAnonKey) {
    return { text: 'Pendente de configuração', className: 'text-amber-400' };
  }
  if (supabaseKeyKind === 'secret-warning') {
    return { text: 'Chave secreta bloqueada (substitua pela publishable)', className: 'text-red-400' };
  }
  if (supabaseKeyKind === 'publishable') {
    return { text: 'Configurada (publishable)', className: 'text-emerald-400' };
  }
  return { text: 'Configurada no ambiente', className: 'text-emerald-400' };
}

export function SettingsPage({
  onRunDiagnostics,
  diagnosticsLoading,
}: SettingsPageProps) {
  const {
    user,
    session,
    isConfigured,
    authEvents,
    profileCheck,
    refreshProfileCheck,
    updatePassword,
  } = useAuth();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const [greenApiLoading, setGreenApiLoading] = useState(false);
  const [greenApiResult, setGreenApiResult] = useState<GreenApiCheckResult | null>(null);

  const [whatsappDestinations, setWhatsappDestinations] = useState<DestinationRow[]>([]);
  const [destinationsLoading, setDestinationsLoading] = useState(false);
  const [destinationsError, setDestinationsError] = useState<string | null>(null);
  const [selectedDestinationId, setSelectedDestinationId] = useState('');
  const [confirmingTestSend, setConfirmingTestSend] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [sendTestResult, setSendTestResult] = useState<GreenApiSendTestResult | null>(null);

  const fetchWhatsappDestinations = useCallback(async () => {
    if (!user || !isConfigured) {
      setWhatsappDestinations([]);
      return;
    }
    setDestinationsLoading(true);
    setDestinationsError(null);
    try {
      const all = await listDestinations(user.id);
      const onlyActiveWhatsapp = all.filter(
        (d) => d.platform.toLowerCase() === 'whatsapp' && d.active
      );
      setWhatsappDestinations(onlyActiveWhatsapp);
      setSelectedDestinationId((prev) =>
        onlyActiveWhatsapp.some((d) => d.id === prev) ? prev : ''
      );
    } catch (err) {
      setDestinationsError(
        err instanceof Error ? err.message : 'Erro ao carregar destinos WhatsApp.'
      );
    } finally {
      setDestinationsLoading(false);
    }
  }, [user, isConfigured]);

  useEffect(() => {
    void fetchWhatsappDestinations();
  }, [fetchWhatsappDestinations]);

  const selectedDestination =
    whatsappDestinations.find((d) => d.id === selectedDestinationId) ?? null;

  const handleTestGreenApi = async () => {
    setGreenApiLoading(true);
    try {
      const result = await checkGreenApiConnection();
      setGreenApiResult(result);
    } finally {
      setGreenApiLoading(false);
    }
  };

  const handleRequestSendTest = () => {
    if (!selectedDestination) return;
    setSendTestResult(null);
    setConfirmingTestSend(true);
  };

  const handleConfirmSendTest = async () => {
    if (!selectedDestination) return;
    setSendingTest(true);
    setSendTestResult(null);
    try {
      const result = await sendGreenApiTestMessage(selectedDestination.id);
      setSendTestResult(result);
      setConfirmingTestSend(false);
    } finally {
      setSendingTest(false);
    }
  };

  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    'Usuário autenticado';
  const provider =
    (user?.app_metadata?.provider as string | undefined) || 'email';
  const sessionExpiresAt = session?.expires_at
    ? new Date(session.expires_at * 1000).toLocaleString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
      })
    : '—';

  const keyStatus = formatKeyStatus();

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (newPassword.length < 6) {
      setPasswordError('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('As senhas digitadas não conferem.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await updatePassword(newPassword);
      if (res.error) {
        setPasswordError(res.error);
      } else {
        setPasswordSuccess(res.message ?? 'Senha atualizada com sucesso.');
        setNewPassword('');
        setConfirmPassword('');
      }
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <header className="space-y-1.5">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F1F5F9]">
          Configurações
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Dados da conta autenticada, verificação do perfil em <span className="font-mono text-xs text-[#CBD5E1]">profiles</span> e alteração de senha.
        </p>
      </header>

      {!isConfigured && <SupabaseConfigNotice />}

      <section
        aria-labelledby="integrations-heading"
        className="rounded-xl border border-[#242B35] bg-[#12161B] p-6 space-y-5"
      >
        <div className="space-y-1">
          <h2
            id="integrations-heading"
            className="font-display text-base font-semibold text-[#F1F5F9]"
          >
            Integrações
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Verifique o status real da conexão dos provedores no backend usando sua sessão
            autenticada. Nenhuma credencial é exibida ou solicitada no navegador.
          </p>
        </div>

        <div className="border-t border-[#242B35] pt-5 space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#242B35] bg-[#0B0E11]">
                <MessageCircle className="h-5 w-5 text-emerald-400" aria-hidden="true" />
              </div>
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[#F1F5F9]">
                  WhatsApp — Green API
                </p>
                <p className="text-xs text-[#94A3B8]">
                  Consulta autenticada à Edge Function{' '}
                  <span className="font-mono text-[#CBD5E1]">green-api-check</span> (sem envio de
                  mensagens).
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleTestGreenApi()}
              disabled={greenApiLoading || !isConfigured}
              className="inline-flex items-center justify-center gap-2 self-start sm:self-auto rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              {greenApiLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Consultando...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Testar conexão</span>
                </>
              )}
            </button>
          </div>

          {greenApiLoading && (
            <div className="flex items-center gap-2.5 rounded-lg border border-[#242B35] bg-[#0B0E11] px-4 py-3 text-xs text-[#CBD5E1]">
              <Loader2 className="h-4 w-4 animate-spin text-blue-400 shrink-0" aria-hidden="true" />
              <span>Consultando o status real da instância Green API no Supabase...</span>
            </div>
          )}

          {!greenApiLoading && greenApiResult && (
            <div
              role="status"
              className={`rounded-lg border px-4 py-4 space-y-3 ${
                greenApiResult.connectionState === 'connected'
                  ? 'border-emerald-500/30 bg-emerald-500/[0.07]'
                  : greenApiResult.connectionState === 'disconnected'
                  ? 'border-amber-500/30 bg-amber-500/[0.07]'
                  : 'border-red-500/30 bg-red-500/[0.07]'
              }`}
            >
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  {greenApiResult.connectionState === 'connected' ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                      <span className="text-emerald-300">Conectado</span>
                    </>
                  ) : greenApiResult.connectionState === 'disconnected' ? (
                    <>
                      <WifiOff className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
                      <span className="text-amber-300">Desconectado</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />
                      <span className="text-red-300">Erro</span>
                    </>
                  )}
                </div>
                <span className="font-mono text-[11px] tabular-nums text-[#94A3B8]">
                  Verificado em {greenApiResult.checkedAt}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-[#CBD5E1]">
                {greenApiResult.message}
              </p>

              <dl className="grid grid-cols-1 gap-3 border-t border-white/10 pt-3 sm:grid-cols-2 text-xs">
                <div>
                  <dt className="text-[#94A3B8]">
                    Estado da instância (<span className="font-mono">stateInstance</span>)
                  </dt>
                  <dd className="mt-1 font-medium text-[#F1F5F9]">
                    {greenApiResult.stateInstanceLabel}
                    {greenApiResult.stateInstanceRaw &&
                      greenApiResult.stateInstanceLabel !== greenApiResult.stateInstanceRaw && (
                        <span className="ml-1.5 font-mono text-[11px] font-normal text-[#94A3B8]">
                          ({greenApiResult.stateInstanceRaw})
                        </span>
                      )}
                  </dd>
                </div>

                <div>
                  <dt className="text-[#94A3B8]">
                    Status da instância (<span className="font-mono">statusInstance</span>)
                  </dt>
                  <dd className="mt-1 font-medium text-[#F1F5F9]">
                    {greenApiResult.statusInstanceLabel}
                    {greenApiResult.statusInstanceRaw &&
                      greenApiResult.statusInstanceLabel !== greenApiResult.statusInstanceRaw && (
                        <span className="ml-1.5 font-mono text-[11px] font-normal text-[#94A3B8]">
                          ({greenApiResult.statusInstanceRaw})
                        </span>
                      )}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          <div className="border-t border-[#242B35] pt-5 space-y-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#F1F5F9]">
                  Envio de mensagem de teste (WhatsApp)
                </h3>
                <p className="text-xs text-[#94A3B8]">
                  Envie uma única mensagem de validação via{' '}
                  <span className="font-mono text-[#CBD5E1]">green-api-send-test</span> para um
                  destino ativo da sua conta.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void fetchWhatsappDestinations()}
                disabled={destinationsLoading || !isConfigured}
                className="inline-flex items-center gap-1.5 self-start sm:self-auto text-xs font-medium text-blue-400 hover:text-blue-300 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${destinationsLoading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Atualizar destinos</span>
              </button>
            </div>

            {destinationsError && (
              <div
                role="alert"
                className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200"
              >
                {destinationsError}
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1.5">
                <label
                  htmlFor="green-api-test-destination"
                  className="block text-xs font-medium text-[#CBD5E1]"
                >
                  Destino WhatsApp ativo
                </label>
                <select
                  id="green-api-test-destination"
                  disabled={destinationsLoading || sendingTest || whatsappDestinations.length === 0}
                  value={selectedDestinationId}
                  onChange={(e) => {
                    setSelectedDestinationId(e.target.value);
                    setConfirmingTestSend(false);
                    setSendTestResult(null);
                  }}
                  className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-[#F1F5F9] focus:border-blue-500 focus:outline-none disabled:opacity-60"
                >
                  <option value="">
                    {destinationsLoading
                      ? 'Carregando destinos WhatsApp...'
                      : whatsappDestinations.length === 0
                      ? 'Nenhum destino WhatsApp ativo cadastrado'
                      : 'Selecione um destino'}
                  </option>
                  {whatsappDestinations.map((dest) => (
                    <option key={dest.id} value={dest.id}>
                      {dest.title} ({getDestinationTypeLabel(dest.destination_type)})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleRequestSendTest}
                disabled={!selectedDestination || sendingTest || confirmingTestSend}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-blue-500/40 bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Enviar mensagem de teste</span>
              </button>
            </div>

            {!destinationsLoading && whatsappDestinations.length === 0 && !destinationsError && (
              <p className="text-xs text-[#64748B]">
                Cadastre e ative um destino do tipo WhatsApp na aba Destinos para liberar o envio
                de teste.
              </p>
            )}

            {confirmingTestSend && selectedDestination && (
              <div
                role="dialog"
                aria-label="Confirmar envio de mensagem de teste"
                className="rounded-lg border border-blue-500/30 bg-blue-500/[0.07] px-4 py-4 space-y-3"
              >
                <p className="text-sm text-[#F1F5F9]">
                  Confirmar o envio de uma mensagem de teste para{' '}
                  <span className="font-semibold text-white">
                    {selectedDestination.title}
                  </span>{' '}
                  ({getDestinationTypeLabel(selectedDestination.destination_type)})?
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={sendingTest}
                    onClick={() => void handleConfirmSendTest()}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
                  >
                    {sendingTest ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        <span>Enviando...</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Confirmar envio</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={sendingTest}
                    onClick={() => setConfirmingTestSend(false)}
                    className="rounded-lg border border-[#2E3744] bg-[#171C23] px-4 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[#1E252F] disabled:opacity-50 transition-colors"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            {sendingTest && !confirmingTestSend && (
              <div className="flex items-center gap-2.5 rounded-lg border border-[#242B35] bg-[#0B0E11] px-4 py-3 text-xs text-[#CBD5E1]">
                <Loader2 className="h-4 w-4 animate-spin text-blue-400 shrink-0" aria-hidden="true" />
                <span>Enviando mensagem de teste pela Green API...</span>
              </div>
            )}

            {!sendingTest && sendTestResult && (
              <div
                role="status"
                className={`flex flex-col gap-1 rounded-lg border px-4 py-3.5 text-xs ${
                  sendTestResult.ok
                    ? 'border-emerald-500/30 bg-emerald-500/[0.07] text-emerald-200'
                    : 'border-red-500/30 bg-red-500/[0.07] text-red-200'
                }`}
              >
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    {sendTestResult.ok ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />
                    )}
                    <span>{sendTestResult.message}</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#94A3B8]">
                    {sendTestResult.sentAt}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-[#242B35] bg-[#12161B] p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-[18px] w-[18px] text-emerald-400" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-[#F1F5F9]">
            Conta autenticada (getSession)
          </h2>
        </div>

        <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2 border-t border-[#242B35] pt-5 text-sm">
          <div>
            <dt className="text-xs text-[#64748B]">Nome</dt>
            <dd className="mt-1 font-medium text-[#F1F5F9]">{displayName}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#64748B]">E-mail</dt>
            <dd className="mt-1 font-medium text-[#F1F5F9]">{user?.email ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#64748B]">Provedor de autenticação</dt>
            <dd className="mt-1 text-[#CBD5E1] capitalize">{provider}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#64748B]">Expiração da sessão atual</dt>
            <dd className="mt-1 font-mono text-xs tabular-nums text-[#CBD5E1]">
              {sessionExpiresAt}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-[#64748B]">ID do usuário (Auth)</dt>
            <dd className="mt-1 font-mono text-xs text-[#94A3B8] break-all">
              {user?.id ?? '—'}
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-xl border border-[#242B35] bg-[#12161B] p-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <UserCheck className="h-[18px] w-[18px] text-blue-400" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-[#F1F5F9]">
              Verificação na tabela profiles e eventos de Auth
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void refreshProfileCheck()}
            disabled={profileCheck.loading || !isConfigured}
            className="inline-flex items-center gap-2 self-start rounded-lg border border-[#2E3744] bg-[#171C23] px-3.5 py-2 text-xs font-medium text-[#F1F5F9] hover:bg-[#1E252F] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${profileCheck.loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Reverificar perfil</span>
          </button>
        </div>

        <div className="border-t border-[#242B35] pt-4 space-y-4">
          {profileCheck.loading ? (
            <p className="text-xs text-[#94A3B8]">Consultando tabela profiles respeitando RLS...</p>
          ) : profileCheck.error ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
              <div>
                <p className="font-medium">Erro ao consultar profiles</p>
                <p className="mt-0.5 text-red-200/80">{profileCheck.error}</p>
              </div>
            </div>
          ) : profileCheck.checked && profileCheck.exists && profileCheck.data ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Registro encontrado automaticamente em profiles (verificado às{' '}
                  {profileCheck.checkedAt})
                </span>
              </div>
              <dl className="divide-y divide-[#1E252E] rounded-lg border border-[#242B35] bg-[#0B0E11] px-4 text-xs">
                {Object.entries(profileCheck.data).map(([col, val]) => (
                  <div
                    key={col}
                    className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <dt className="font-mono text-[#94A3B8]">{col}</dt>
                    <dd className="font-mono text-[#E2E8F0] break-all">
                      {val === null || val === undefined
                        ? '—'
                        : typeof val === 'object'
                        ? JSON.stringify(val)
                        : String(val)}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : profileCheck.checked ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-medium">Nenhum registro encontrado em profiles para esta conta</p>
                <p className="text-amber-100/80 leading-relaxed">
                  Verifique no painel do Supabase se existe um trigger automático na tabela{' '}
                  <span className="font-mono">auth.users</span> para inserir em{' '}
                  <span className="font-mono">public.profiles</span> após o cadastro e se a política
                  RLS de leitura permite acesso ao próprio usuário.
                </p>
              </div>
            </div>
          ) : null}

          <div className="space-y-2 pt-2">
            <p className="text-xs font-medium text-[#CBD5E1]">
              Eventos recentes de <span className="font-mono">onAuthStateChange()</span>
            </p>
            {authEvents.length === 0 ? (
              <p className="text-xs text-[#64748B]">Aguardando eventos da sessão.</p>
            ) : (
              <div className="divide-y divide-[#1E252E] rounded-lg border border-[#242B35] bg-[#0B0E11] px-4 text-xs">
                {authEvents.map((ev, idx) => (
                  <div
                    key={`${ev.event}-${ev.timestamp}-${idx}`}
                    className="flex items-center justify-between gap-4 py-2"
                  >
                    <span className="font-mono text-[#E2E8F0]">{ev.event}</span>
                    <span className="font-mono tabular-nums text-[#64748B]">
                      {ev.hasSession ? 'sessão ativa' : 'sem sessão'} · {ev.timestamp}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-[#242B35] bg-[#12161B] p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <KeyRound className="h-[18px] w-[18px] text-blue-400" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-[#F1F5F9]">
            Alterar senha
          </h2>
        </div>

        {passwordError && (
          <div
            role="alert"
            className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            {passwordError}
          </div>
        )}

        {passwordSuccess && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span>{passwordSuccess}</span>
          </div>
        )}

        <form onSubmit={handleChangePassword} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="settings-new-password" className="block text-sm text-[#CBD5E1]">
              Nova senha
            </label>
            <input
              id="settings-new-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Mínimo de 6 caracteres"
              className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none transition-colors"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="settings-confirm-password" className="block text-sm text-[#CBD5E1]">
              Confirmar nova senha
            </label>
            <input
              id="settings-confirm-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repita a nova senha"
              className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none transition-colors"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={savingPassword || !isConfigured}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
            >
              {savingPassword && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>Atualizar senha</span>
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-[#242B35] bg-[#12161B] p-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F1F5F9]">
              Projeto Supabase
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Nenhuma chave secreta ou <span className="font-mono">service_role</span> é exposta no
              cliente.
            </p>
          </div>
          <button
            type="button"
            onClick={onRunDiagnostics}
            disabled={diagnosticsLoading}
            className="inline-flex items-center gap-2 self-start rounded-lg border border-[#2E3744] bg-[#171C23] px-3.5 py-2 text-xs font-medium text-[#F1F5F9] hover:bg-[#1E252F] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${diagnosticsLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Testar conexão</span>
          </button>
        </div>

        <dl className="divide-y divide-[#1E252E] border-t border-[#242B35] text-sm">
          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-[#94A3B8]">Project ID</dt>
            <dd className="font-mono text-xs text-[#F1F5F9]">{SUPABASE_PROJECT_ID}</dd>
          </div>
          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-[#94A3B8]">VITE_SUPABASE_URL</dt>
            <dd className="font-mono text-xs text-[#F1F5F9]">{SUPABASE_URL}</dd>
          </div>
          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-[#94A3B8]">VITE_SUPABASE_ANON_KEY</dt>
            <dd className={`text-xs font-medium ${keyStatus.className}`}>
              {keyStatus.text}
            </dd>
          </div>
          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-[#94A3B8]">Fuso horário padrão</dt>
            <dd className="font-mono text-xs text-[#CBD5E1]">America/Sao_Paulo</dd>
          </div>
        </dl>

        <div className="border-t border-[#242B35] pt-4 space-y-2">
          <p className="text-xs font-medium text-[#CBD5E1]">
            Variáveis reservadas para Edge Functions (Etapa 4 — nunca no frontend)
          </p>
          <p className="font-mono text-xs leading-relaxed text-[#64748B]">
            {BACKEND_SECRETS.join(' · ')}
          </p>
        </div>
      </section>
    </div>
  );
}
