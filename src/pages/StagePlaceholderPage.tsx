import { ArrowLeft, Database, Layers } from 'lucide-react';
import type { ConnectionSummary, ExpectedTableName, NavSection } from '../types/app';

interface StagePlaceholderPageProps {
  section: Exclude<NavSection, 'dashboard' | 'settings'>;
  diagnostics: ConnectionSummary | null;
  onBackToDashboard: () => void;
}

const SECTION_CONFIG: Record<
  Exclude<NavSection, 'dashboard' | 'settings'>,
  {
    title: string;
    stage: string;
    description: string;
    tables: ExpectedTableName[];
    plannedCapabilities: string[];
  }
> = {
  products: {
    title: 'Produtos',
    stage: 'Etapa 2',
    description:
      'O cadastro real de ofertas (SHEIN, Mercado Livre e outras lojas) será implementado após a validação da autenticação e a inspeção da estrutura real da tabela products.',
    tables: ['products'],
    plannedCapabilities: [
      'Cadastrar, editar, pesquisar e excluir produtos reais no Supabase',
      'Armazenar preço atual, preço original, imagem e link de afiliado',
      'Controlar origem da loja e status ativo/inativo',
    ],
  },
  destinations: {
    title: 'Destinos',
    stage: 'Etapa 2',
    description:
      'O gerenciamento de grupos e canais de WhatsApp e Telegram será conectado diretamente à tabela messaging_destinations na próxima etapa.',
    tables: ['messaging_destinations'],
    plannedCapabilities: [
      'Cadastrar grupos, canais e destinos privados com identificador externo',
      'Separar destinos por plataforma (WhatsApp e Telegram)',
      'Ativar ou pausar destinos respeitando RLS do usuário',
    ],
  },
  'new-post': {
    title: 'Nova publicação',
    stage: 'Etapa 2',
    description:
      'O editor promocional com seleção de produto, prévia da mensagem e envio simultâneo será implementado junto com as tabelas de campanhas e fila.',
    tables: ['products', 'campaigns', 'campaign_destinations', 'message_queue'],
    plannedCapabilities: [
      'Carregar automaticamente imagem, preços e link de afiliado do produto',
      'Selecionar múltiplos destinos de WhatsApp e Telegram',
      'Salvar rascunho, agendar ou enfileirar para envio real',
    ],
  },
  schedules: {
    title: 'Agendamentos',
    stage: 'Etapa 3',
    description:
      'A visualização e gestão das publicações programadas no fuso America/Sao_Paulo será implementada na terceira etapa.',
    tables: ['campaigns', 'campaign_destinations', 'message_queue'],
    plannedCapabilities: [
      'Listar data, horário (America/Sao_Paulo), destinos e status real',
      'Editar publicações ainda não processadas',
      'Cancelar agendamentos pendentes antes do disparo',
    ],
  },
  history: {
    title: 'Histórico',
    stage: 'Etapa 3',
    description:
      'A auditoria de mensagens enviadas, pendentes e com falha será conectada diretamente às tabelas message_queue e message_logs.',
    tables: ['message_queue', 'message_logs'],
    plannedCapabilities: [
      'Filtrar por plataforma, destino e status real do provedor',
      'Visualizar quantidade de tentativas e horário de processamento',
      'Inspecionar detalhes exatos de erro retornados pelo provedor',
    ],
  },
};

export function StagePlaceholderPage({
  section,
  diagnostics,
  onBackToDashboard,
}: StagePlaceholderPageProps) {
  const config = SECTION_CONFIG[section];

  return (
    <div className="max-w-3xl space-y-6">
      <header className="space-y-1.5">
        <p className="text-xs font-medium text-blue-400">Previsto para a {config.stage}</p>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F1F5F9]">
          {config.title}
        </h1>
        <p className="text-sm leading-relaxed text-[#94A3B8]">{config.description}</p>
      </header>

      <section className="rounded-xl border border-[#242B35] bg-[#12161B] p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <Layers className="h-[18px] w-[18px] text-[#94A3B8]" aria-hidden="true" />
          <h2 className="font-display text-sm font-semibold text-[#F1F5F9]">
            Escopo planejado para este módulo
          </h2>
        </div>

        <ul className="space-y-2.5 text-sm text-[#CBD5E1]">
          {config.plannedCapabilities.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500/70" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="border-t border-[#242B35] pt-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-medium text-[#94A3B8]">
            <Database className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
            <span>Status atual das tabelas vinculadas</span>
          </div>
          <div className="divide-y divide-[#1E252E]">
            {config.tables.map((tableName) => {
              const match = diagnostics?.tables.find((t) => t.table === tableName);
              const statusLabel =
                !match
                  ? 'Aguardando diagnóstico'
                  : match.status === 'accessible'
                  ? `Acessível (${match.rowCount ?? 0} registros)`
                  : match.status === 'restricted'
                  ? 'Restrita por RLS'
                  : match.status === 'missing'
                  ? 'Não encontrada'
                  : match.status === 'unconfigured'
                  ? 'Aguardando VITE_SUPABASE_ANON_KEY'
                  : 'Erro na consulta';

              return (
                <div
                  key={tableName}
                  className="flex items-center justify-between gap-4 py-2.5 text-xs"
                >
                  <span className="font-mono text-[#E2E8F0]">{tableName}</span>
                  <span className="text-[#94A3B8]">{statusLabel}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex items-center gap-2 rounded-lg border border-[#2E3744] bg-[#171C23] px-4 py-2 text-xs font-medium text-[#F1F5F9] hover:bg-[#1E252F] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Voltar ao Dashboard</span>
          </button>
        </div>
      </section>
    </div>
  );
}
