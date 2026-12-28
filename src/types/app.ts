export type NavSection =
  | 'dashboard'
  | 'products'
  | 'destinations'
  | 'new-post'
  | 'schedules'
  | 'history'
  | 'settings';

export const EXPECTED_TABLES = [
  {
    name: 'profiles',
    label: 'Perfis de usuário',
    purpose: 'Dados básicos e vínculo com Supabase Auth',
  },
  {
    name: 'messaging_destinations',
    label: 'Destinos de publicação',
    purpose: 'Grupos de WhatsApp e canais/grupos do Telegram',
  },
  {
    name: 'products',
    label: 'Produtos e ofertas',
    purpose: 'Catálogo de afiliados (SHEIN, Mercado Livre e outras lojas)',
  },
  {
    name: 'campaigns',
    label: 'Campanhas e publicações',
    purpose: 'Mensagens promocionais, rascunhos e agendamentos',
  },
  {
    name: 'campaign_destinations',
    label: 'Relacionamento campanha-destino',
    purpose: 'Destinos selecionados por publicação',
  },
  {
    name: 'message_queue',
    label: 'Fila de envio',
    purpose: 'Processamento automático em nuvem e tentativas',
  },
  {
    name: 'message_logs',
    label: 'Logs de envio',
    purpose: 'Confirmações dos provedores, falhas e auditoria',
  },
] as const;

export type ExpectedTableName = (typeof EXPECTED_TABLES)[number]['name'];

export type TableCheckStatus =
  | 'accessible'
  | 'restricted'
  | 'missing'
  | 'error'
  | 'unconfigured';

export interface TableDiagnosticResult {
  table: ExpectedTableName;
  label: string;
  purpose: string;
  status: TableCheckStatus;
  rowCount: number | null;
  latencyMs: number | null;
  httpStatus: number | null;
  message: string;
}

export type SupabaseKeyKind =
  | 'publishable'
  | 'jwt'
  | 'secret-warning'
  | 'unknown'
  | 'missing';

export interface AuthAvailabilityCheck {
  available: boolean;
  emailEnabled: boolean | null;
  googleEnabled: boolean | null;
  signupEnabled: boolean | null;
  authVersion: string | null;
  message: string;
}

export interface SessionCheckResult {
  checked: boolean;
  hasSession: boolean;
  userEmail: string | null;
  error: string | null;
  message: string;
}

export interface EnvCheckResult {
  urlLoaded: boolean;
  urlMatchesProject: boolean;
  keyLoaded: boolean;
  keyKind: SupabaseKeyKind;
}

export interface ConnectionSummary {
  checkedAt: string | null;
  env: EnvCheckResult;
  endpointReachable: boolean | null;
  endpointHttpStatus: number | null;
  endpointLatencyMs: number | null;
  endpointMessage: string;
  auth: AuthAvailabilityCheck;
  session: SessionCheckResult;
  tables: TableDiagnosticResult[];
}

export interface DashboardMetrics {
  productsTotal: number | null;
  destinationsActive: number | null;
  campaignsScheduled: number | null;
  messagesSent: number | null;
  messagesPending: number | null;
  messagesFailed: number | null;
  whatsappDestinations: number | null;
  telegramDestinations: number | null;
  errorMessage: string | null;
}

export type AuthScreenMode = 'login' | 'signup' | 'forgot' | 'recovery';
