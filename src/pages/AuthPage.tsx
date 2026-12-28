import { useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SUPABASE_PROJECT_ID } from '../lib/supabase';
import { runDatabaseDiagnostics } from '../services/databaseCheck';
import type { AuthScreenMode, ConnectionSummary } from '../types/app';
import { BrandMark } from '../components/BrandMark';
import { DatabaseDiagnosticsPanel } from '../components/DatabaseDiagnosticsPanel';
import { SupabaseConfigNotice } from '../components/SupabaseConfigNotice';

const AUTH_VISUAL_SRC = '/src/assets/images/auth_graphite_visual_1798293990631.jpg';

export function AuthPage() {
  const {
    isConfigured,
    isPasswordRecovery,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    sendPasswordReset,
    updatePassword,
    clearPasswordRecovery,
  } = useAuth();

  const [mode, setMode] = useState<AuthScreenMode>(isPasswordRecovery ? 'recovery' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);
  const [googleOauthUrl, setGoogleOauthUrl] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [checkingConnection, setCheckingConnection] = useState(false);
  const [connectionResult, setConnectionResult] = useState<ConnectionSummary | null>(null);

  const effectiveMode: AuthScreenMode = isPasswordRecovery ? 'recovery' : mode;

  const switchMode = (next: AuthScreenMode) => {
    setMode(next);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    if (next !== 'recovery' && isPasswordRecovery) {
      clearPasswordRecovery();
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);
    setFeedbackSuccess(null);

    if (effectiveMode === 'signup') {
      if (name.trim().length < 2) {
        setFeedbackError('Informe seu nome completo para criar a conta.');
        return;
      }
      if (password.length < 6) {
        setFeedbackError('A senha precisa ter pelo menos 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setFeedbackError('As senhas digitadas não conferem.');
        return;
      }
    }

    if (effectiveMode === 'recovery') {
      if (password.length < 6) {
        setFeedbackError('A nova senha precisa ter pelo menos 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setFeedbackError('As senhas digitadas não conferem.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (effectiveMode === 'login') {
        const res = await signInWithEmail(email, password);
        if (res.error) setFeedbackError(res.error);
      } else if (effectiveMode === 'signup') {
        const res = await signUpWithEmail(name, email, password);
        if (res.error) {
          setFeedbackError(res.error);
        } else if (res.message) {
          setFeedbackSuccess(res.message);
        }
      } else if (effectiveMode === 'forgot') {
        const res = await sendPasswordReset(email);
        if (res.error) {
          setFeedbackError(res.error);
        } else if (res.message) {
          setFeedbackSuccess(res.message);
        }
      } else if (effectiveMode === 'recovery') {
        const res = await updatePassword(password);
        if (res.error) {
          setFeedbackError(res.error);
        } else {
          setFeedbackSuccess(res.message ?? 'Senha atualizada com sucesso.');
          setPassword('');
          setConfirmPassword('');
          setMode('login');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setFeedbackError(null);
    setFeedbackSuccess(null);
    setGoogleOauthUrl(null);
    setGoogleSubmitting(true);
    try {
      const res = await signInWithGoogle();
      if (res.error) {
        setFeedbackError(res.error);
      } else if (res.oauthUrl) {
        setGoogleOauthUrl(res.oauthUrl);
        if (res.message) setFeedbackSuccess(res.message);
      }
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleQuickConnectionTest = async () => {
    setCheckingConnection(true);
    try {
      const summary = await runDatabaseDiagnostics();
      setConnectionResult(summary);
    } finally {
      setCheckingConnection(false);
    }
  };

  useEffect(() => {
    let active = true;
    setCheckingConnection(true);
    runDatabaseDiagnostics()
      .then((summary) => {
        if (active) setConnectionResult(summary);
      })
      .finally(() => {
        if (active) setCheckingConnection(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const headings: Record<AuthScreenMode, { title: string; subtitle: string }> = {
    login: {
      title: 'Acessar painel',
      subtitle: 'Entre com sua conta Supabase para gerenciar ofertas, destinos e agendamentos.',
    },
    signup: {
      title: 'Criar conta',
      subtitle: 'Cadastre-se com nome, e-mail e senha para iniciar no AutoPost Multiofertas.',
    },
    forgot: {
      title: 'Recuperar senha',
      subtitle: 'Informe o e-mail da sua conta para receber o link de redefinição.',
    },
    recovery: {
      title: 'Definir nova senha',
      subtitle: 'Escolha uma nova senha segura para concluir a recuperação do acesso.',
    },
  };

  return (
    <div className="min-h-screen bg-[#0B0E11] text-[#F1F5F9] lg:grid lg:grid-cols-12 lg:items-stretch">
      <section className="relative hidden lg:col-span-5 lg:flex lg:flex-col lg:justify-between overflow-hidden border-r border-[#242B35] bg-[#12161B]">
        {!imageError ? (
          <img
            src={AUTH_VISUAL_SRC}
            alt="Planos geométricos em grafite escovado com reflexos sutis em verde e azul"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(16,185,129,0.16),transparent_48%),radial-gradient(circle_at_80%_75%,rgba(59,130,246,0.18),transparent_48%)] bg-[#12161B]"
          />
        )}

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0B0E11]/95 via-[#0B0E11]/55 to-[#0B0E11]/75"
        />

        <div className="relative z-10 p-10">
          <BrandMark />
        </div>

        <div className="relative z-10 p-10 space-y-6">
          <div className="space-y-3 max-w-md">
            <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-[#F8FAFC]">
              Automação real para divulgar ofertas de afiliados
            </h1>
            <p className="text-[15px] leading-relaxed text-[#CBD5E1]">
              Centralize produtos, organize grupos de WhatsApp e canais do Telegram e acompanhe cada
              envio com segurança via Supabase.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
            <span>SHEIN</span>
            <span aria-hidden="true">·</span>
            <span>Mercado Livre</span>
            <span aria-hidden="true">·</span>
            <span>Outras lojas</span>
            <span aria-hidden="true">·</span>
            <span>America/Sao_Paulo</span>
          </div>

          <div className="border-t border-white/10 pt-5 text-xs text-[#94A3B8] space-y-1">
            <p>Projeto Supabase conectado</p>
            <p className="font-mono text-[#E2E8F0]">{SUPABASE_PROJECT_ID}</p>
          </div>
        </div>
      </section>

      <main className="flex min-h-screen flex-col justify-center px-6 py-10 sm:px-10 lg:col-span-7 lg:px-16">
        <div className="mx-auto w-full max-w-md space-y-7">
          <div className="lg:hidden">
            <BrandMark />
          </div>

          <header className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#F1F5F9]">
              {headings[effectiveMode].title}
            </h2>
            <p className="text-sm leading-relaxed text-[#94A3B8]">
              {headings[effectiveMode].subtitle}
            </p>
          </header>

          {!isConfigured && <SupabaseConfigNotice compact />}

          {effectiveMode !== 'recovery' && (
            <div
              role="tablist"
              aria-label="Opções de acesso"
              className="grid grid-cols-2 gap-1 rounded-lg border border-[#242B35] bg-[#12161B] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={effectiveMode === 'login'}
                onClick={() => switchMode('login')}
                className={`rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  effectiveMode === 'login'
                    ? 'bg-[#1D242E] text-[#F1F5F9]'
                    : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={effectiveMode === 'signup'}
                onClick={() => switchMode('signup')}
                className={`rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  effectiveMode === 'signup'
                    ? 'bg-[#1D242E] text-[#F1F5F9]'
                    : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                }`}
              >
                Criar conta
              </button>
            </div>
          )}

          {feedbackError && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
            >
              {feedbackError}
            </div>
          )}

          {feedbackSuccess && (
            <div
              role="status"
              className="flex flex-col gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>{feedbackSuccess}</span>
              </div>
              {googleOauthUrl && (
                <a
                  href={googleOauthUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 self-start rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
                >
                  <span>Abrir login com Google em nova aba</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {effectiveMode === 'signup' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="block text-sm font-medium text-[#CBD5E1]">
                  Nome completo
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Seu nome"
                  className="w-full rounded-lg border border-[#242B35] bg-[#12161B] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none transition-colors"
                />
              </div>
            )}

            {effectiveMode !== 'recovery' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="block text-sm font-medium text-[#CBD5E1]">
                  E-mail
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@empresa.com.br"
                  className="w-full rounded-lg border border-[#242B35] bg-[#12161B] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none transition-colors"
                />
              </div>
            )}

            {(effectiveMode === 'login' ||
              effectiveMode === 'signup' ||
              effectiveMode === 'recovery') && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-medium text-[#CBD5E1]"
                  >
                    {effectiveMode === 'recovery' ? 'Nova senha' : 'Senha'}
                  </label>
                  {effectiveMode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap"
                    >
                      Esqueci minha senha
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={
                      effectiveMode === 'login' ? 'current-password' : 'new-password'
                    }
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo de 6 caracteres"
                    className="w-full rounded-lg border border-[#242B35] bg-[#12161B] px-3.5 py-2.5 pr-11 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[#64748B] hover:text-[#CBD5E1]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            {(effectiveMode === 'signup' || effectiveMode === 'recovery') && (
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-sm font-medium text-[#CBD5E1]"
                >
                  Confirmar senha
                </label>
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a senha"
                  className="w-full rounded-lg border border-[#242B35] bg-[#12161B] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none transition-colors"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !isConfigured}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Processando...</span>
                </>
              ) : (
                <>
                  <span>
                    {effectiveMode === 'login'
                      ? 'Entrar no painel'
                      : effectiveMode === 'signup'
                      ? 'Criar conta'
                      : effectiveMode === 'forgot'
                      ? 'Enviar link de recuperação'
                      : 'Salvar nova senha'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          {(effectiveMode === 'login' || effectiveMode === 'signup') && (
            <>
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-[#242B35]" />
                <span className="text-xs text-[#64748B]">ou</span>
                <div className="h-px flex-1 bg-[#242B35]" />
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={googleSubmitting || !isConfigured}
                className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-[#242B35] bg-[#12161B] px-4 py-2.5 text-sm font-medium text-[#F1F5F9] hover:bg-[#171C23] disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
              >
                {googleSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.5c-.2 1.2-1.4 3.6-5.5 3.6-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 2.8 14.7 1.8 12 1.8 6.4 1.8 1.8 6.4 1.8 12S6.4 22.2 12 22.2c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
                    />
                  </svg>
                )}
                <span>Continuar com Google</span>
              </button>
            </>
          )}

          {effectiveMode === 'forgot' && (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="w-full text-center text-sm font-medium text-[#94A3B8] hover:text-[#F1F5F9] transition-colors"
            >
              Voltar para o login
            </button>
          )}

          <div className="border-t border-[#242B35] pt-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-[#64748B]">
                Projeto <span className="font-mono text-[#94A3B8]">{SUPABASE_PROJECT_ID}</span>
              </span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowDiagnostics((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] transition-colors whitespace-nowrap"
                >
                  <span>{showDiagnostics ? 'Ocultar tabelas' : 'Ver tabelas'}</span>
                  {showDiagnostics ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleQuickConnectionTest}
                  disabled={checkingConnection}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:text-blue-300 disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  {checkingConnection ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Testar</span>
                </button>
              </div>
            </div>

            {connectionResult && (
              <div className="rounded-lg border border-[#242B35] bg-[#12161B] px-4 py-3 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Conexão</span>
                  <span
                    className={`font-medium ${
                      connectionResult.endpointHttpStatus === 200 &&
                      connectionResult.env.keyLoaded
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                    }`}
                  >
                    {connectionResult.endpointHttpStatus === 200 &&
                    connectionResult.env.keyLoaded
                      ? 'Conexão estabelecida'
                      : 'Pendente / verificar chave'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Autenticação</span>
                  <span
                    className={`font-medium ${
                      connectionResult.auth.available && !connectionResult.session.error
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                    }`}
                  >
                    {connectionResult.auth.available && !connectionResult.session.error
                      ? `Disponível${
                          connectionResult.auth.googleEnabled ? ' (E-mail e Google)' : ''
                        }`
                      : 'Indisponível'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Tabelas esperadas</span>
                  <span className="font-mono tabular-nums text-[#E2E8F0]">
                    {
                      connectionResult.tables.filter((t) => t.status === 'accessible')
                        .length
                    }
                    /{connectionResult.tables.length} acessíveis
                  </span>
                </div>
              </div>
            )}

            {showDiagnostics && (
              <DatabaseDiagnosticsPanel
                summary={connectionResult}
                loading={checkingConnection}
                onRunCheck={handleQuickConnectionTest}
                compact
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
