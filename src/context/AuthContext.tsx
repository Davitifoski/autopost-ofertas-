import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AuthChangeEvent, AuthError, Session, User } from '@supabase/supabase-js';
import { getAuthRedirectUrl, isSupabaseConfigured, supabase } from '../lib/supabase';

interface AuthResult {
  error: string | null;
  message?: string;
  oauthUrl?: string;
}

export interface AuthEventRecord {
  event: AuthChangeEvent;
  timestamp: string;
  hasSession: boolean;
}

export interface ProfileCheckState {
  loading: boolean;
  checked: boolean;
  exists: boolean;
  data: Record<string, unknown> | null;
  error: string | null;
  checkedAt: string | null;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isConfigured: boolean;
  isPasswordRecovery: boolean;
  authEvents: AuthEventRecord[];
  profileCheck: ProfileCheckState;
  refreshProfileCheck: () => Promise<void>;
  clearPasswordRecovery: () => void;
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<AuthResult>;
  signInWithGoogle: () => Promise<AuthResult>;
  sendPasswordReset: (email: string) => Promise<AuthResult>;
  updatePassword: (newPassword: string) => Promise<AuthResult>;
  signOut: () => Promise<AuthResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const INITIAL_PROFILE_CHECK: ProfileCheckState = {
  loading: false,
  checked: false,
  exists: false,
  data: null,
  error: null,
  checkedAt: null,
};

function formatNowBr(): string {
  return new Date().toLocaleTimeString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function translateAuthError(error: AuthError | Error): string {
  const msg = error.message.toLowerCase();
  if (msg.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos. Verifique seus dados e tente novamente.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada.';
  }
  if (msg.includes('user already registered')) {
    return 'Este e-mail já está cadastrado. Tente entrar ou recuperar sua senha.';
  }
  if (msg.includes('password should be at least')) {
    return 'A senha precisa ter pelo menos 6 caracteres.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Muitas tentativas em sequência. Aguarde alguns minutos e tente novamente.';
  }
  if (msg.includes('provider is not enabled') || msg.includes('unsupported provider')) {
    return 'O login com Google ainda não está habilitado neste projeto Supabase.';
  }
  if (msg.includes('same_password') || msg.includes('different from the old password')) {
    return 'A nova senha precisa ser diferente da senha atual.';
  }
  return error.message;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [authEvents, setAuthEvents] = useState<AuthEventRecord[]>([]);
  const [profileCheck, setProfileCheck] = useState<ProfileCheckState>(INITIAL_PROFILE_CHECK);

  const checkUserProfile = useCallback(async (targetUser: User | null) => {
    if (!supabase || !targetUser) {
      setProfileCheck(INITIAL_PROFILE_CHECK);
      return;
    }

    setProfileCheck((prev) => ({ ...prev, loading: true, error: null }));

    try {
      // Primeira tentativa filtrando por id do usuário autenticado (padrão Supabase Auth).
      let { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', targetUser.id)
        .maybeSingle();

      // Caso a tabela utilize outra coluna de chave primária (erro 42703), consulta via RLS sem assumir nome de coluna.
      if (error && error.code === '42703') {
        const fallback = await supabase.from('profiles').select('*').limit(1);
        error = fallback.error;
        data = fallback.data && fallback.data.length > 0 ? fallback.data[0] : null;
      }

      if (error) {
        setProfileCheck({
          loading: false,
          checked: true,
          exists: false,
          data: null,
          error: error.message,
          checkedAt: formatNowBr(),
        });
        return;
      }

      setProfileCheck({
        loading: false,
        checked: true,
        exists: Boolean(data),
        data: (data as Record<string, unknown> | null) ?? null,
        error: null,
        checkedAt: formatNowBr(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro inesperado ao consultar profiles.';
      setProfileCheck({
        loading: false,
        checked: true,
        exists: false,
        data: null,
        error: msg,
        checkedAt: formatNowBr(),
      });
    }
  }, []);

  const refreshProfileCheck = useCallback(async () => {
    await checkUserProfile(user);
  }, [checkUserProfile, user]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (!error) {
          setSession(data.session);
          setUser(data.session?.user ?? null);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
      });

    const { data: subscriptionData } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setLoading(false);
      setAuthEvents((prev) =>
        [
          {
            event,
            timestamp: formatNowBr(),
            hasSession: Boolean(nextSession),
          },
          ...prev,
        ].slice(0, 10)
      );

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }
      if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
        setProfileCheck(INITIAL_PROFILE_CHECK);
      }
    });

    return () => {
      active = false;
      subscriptionData.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (user) {
      void checkUserProfile(user);
    } else {
      setProfileCheck(INITIAL_PROFILE_CHECK);
    }
  }, [user, checkUserProfile]);

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!supabase) {
      return { error: 'Configure VITE_SUPABASE_ANON_KEY para autenticar no Supabase.' };
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      return { error: translateAuthError(error) };
    }
    return { error: null };
  }, []);

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<AuthResult> => {
      if (!supabase) {
        return { error: 'Configure VITE_SUPABASE_ANON_KEY para criar contas no Supabase.' };
      }
      const trimmedName = name.trim();
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: getAuthRedirectUrl(),
          data: {
            full_name: trimmedName,
            name: trimmedName,
          },
        },
      });
      if (error) {
        return { error: translateAuthError(error) };
      }
      if (!data.session) {
        return {
          error: null,
          message:
            'Cadastro realizado. Enviamos um link de confirmação para o seu e-mail antes do primeiro acesso.',
        };
      }
      return { error: null, message: 'Conta criada e sessão iniciada.' };
    },
    []
  );

  const signInWithGoogle = useCallback(async (): Promise<AuthResult> => {
    if (!supabase) {
      return { error: 'Configure VITE_SUPABASE_ANON_KEY para usar o login com Google.' };
    }

    const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

    if (isInIframe) {
      // O Google bloqueia renderização de login dentro de iframes (X-Frame-Options).
      // Geramos a URL real de autorização para o usuário abrir diretamente em nova aba.
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: getAuthRedirectUrl(),
          skipBrowserRedirect: true,
        },
      });
      if (error) {
        return { error: translateAuthError(error) };
      }
      if (data?.url) {
        try {
          const parsed = new URL(data.url);
          if (parsed.protocol !== 'https:') {
            return { error: 'URL de autenticação inválida retornada pelo provedor.' };
          }
        } catch {
          return { error: 'URL de autenticação inválida retornada pelo provedor.' };
        }
        return {
          error: null,
          oauthUrl: data.url,
          message:
            'Como o aplicativo está sendo exibido em uma visualização incorporada, abra o link abaixo em uma nova aba para concluir o login com Google.',
        };
      }
      return { error: 'Não foi possível gerar a URL de autenticação do Google.' };
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: getAuthRedirectUrl(),
      },
    });
    if (error) {
      return { error: translateAuthError(error) };
    }
    return { error: null };
  }, []);

  const sendPasswordReset = useCallback(async (email: string): Promise<AuthResult> => {
    if (!supabase) {
      return { error: 'Configure VITE_SUPABASE_ANON_KEY para recuperar a senha.' };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: getAuthRedirectUrl(),
    });
    if (error) {
      return { error: translateAuthError(error) };
    }
    return {
      error: null,
      message: 'Enviamos as instruções de redefinição para o e-mail informado.',
    };
  }, []);

  const updatePassword = useCallback(async (newPassword: string): Promise<AuthResult> => {
    if (!supabase) {
      return { error: 'Configure VITE_SUPABASE_ANON_KEY para alterar a senha.' };
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { error: translateAuthError(error) };
    }
    setIsPasswordRecovery(false);
    return { error: null, message: 'Senha atualizada com sucesso.' };
  }, []);

  const signOut = useCallback(async (): Promise<AuthResult> => {
    if (!supabase) {
      return { error: null };
    }
    const { error } = await supabase.auth.signOut();
    if (error) {
      return { error: translateAuthError(error) };
    }
    return { error: null };
  }, []);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      loading,
      isConfigured: isSupabaseConfigured,
      isPasswordRecovery,
      authEvents,
      profileCheck,
      refreshProfileCheck,
      clearPasswordRecovery,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      sendPasswordReset,
      updatePassword,
      signOut,
    }),
    [
      user,
      session,
      loading,
      isPasswordRecovery,
      authEvents,
      profileCheck,
      refreshProfileCheck,
      clearPasswordRecovery,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      sendPasswordReset,
      updatePassword,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider.');
  }
  return ctx;
}
