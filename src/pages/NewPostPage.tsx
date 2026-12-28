import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  ImageOff,
  Info,
  Loader2,
  MessageCircle,
  Send,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { listProducts } from '../services/productsService';
import { listDestinations } from '../services/destinationsService';
import {
  cancelCampaign,
  createCampaign,
  deleteCampaign,
  listCampaigns,
} from '../services/campaignsService';
import type { CampaignRow, DestinationRow, ProductRow } from '../types/database';
import {
  buildDefaultOfferMessage,
  DEFAULT_TIMEZONE,
  formatCurrencyBRL,
  formatDateTimeSaoPaulo,
  getCampaignStatusMeta,
  getDestinationTypeLabel,
  getPlatformLabel,
  getSourceLabel,
  saoPauloLocalToIso,
} from '../utils/formatters';

interface NewPostPageProps {
  onDataChanged?: () => void;
  onNavigate?: (section: 'products' | 'destinations') => void;
}

function PreviewImage({ src, alt }: { src: string | null | undefined; alt: string }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-lg border border-[#242B35] bg-[#0B0E11] text-xs text-[#64748B]">
        <div className="flex flex-col items-center gap-1.5">
          <ImageOff className="h-5 w-5" aria-hidden="true" />
          <span>Sem imagem para prévia</span>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="aspect-video w-full rounded-lg border border-[#242B35] bg-[#0B0E11] object-cover"
    />
  );
}

export function NewPostPage({ onDataChanged, onNavigate }: NewPostPageProps) {
  const { user } = useAuth();
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [destinations, setDestinations] = useState<DestinationRow[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedProductId, setSelectedProductId] = useState('');
  const [campaignTitle, setCampaignTitle] = useState('');
  const [messageText, setMessageText] = useState('');
  const [selectedDestIds, setSelectedDestIds] = useState<string[]>([]);
  const [publishMode, setPublishMode] = useState<'draft' | 'scheduled'>('draft');
  const [scheduledLocal, setScheduledLocal] = useState('');

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);

  const [busyCampaignId, setBusyCampaignId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'scheduled' | 'cancelled'>(
    'all'
  );

  const fetchAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setLoadError(null);
    try {
      const [prodData, destData, campData] = await Promise.all([
        listProducts(user.id),
        listDestinations(user.id),
        listCampaigns(user.id),
      ]);
      setProducts(prodData);
      setDestinations(destData);
      setCampaigns(campData);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Erro ao carregar dados.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);
  const activeDestinations = useMemo(
    () => destinations.filter((d) => d.active),
    [destinations]
  );

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );

  const filteredCampaigns = useMemo(() => {
    if (statusFilter === 'all') return campaigns;
    return campaigns.filter((c) => {
      const s = c.status.toLowerCase();
      if (statusFilter === 'cancelled') return s === 'cancelled' || s === 'canceled';
      return s === statusFilter;
    });
  }, [campaigns, statusFilter]);

  const handleProductChange = (productId: string) => {
    setSelectedProductId(productId);
    const product = products.find((p) => p.id === productId);
    if (product) {
      setCampaignTitle(product.title);
      setMessageText(buildDefaultOfferMessage(product));
    }
  };

  const toggleDestination = (destId: string) => {
    setSelectedDestIds((prev) =>
      prev.includes(destId) ? prev.filter((id) => id !== destId) : [...prev, destId]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError(null);
    setFeedbackSuccess(null);

    if (!selectedProductId) {
      setFormError('Selecione um produto cadastrado para criar a campanha.');
      return;
    }

    if (campaignTitle.trim().length < 2) {
      setFormError('Informe um título para identificar a campanha.');
      return;
    }

    if (messageText.trim().length < 5) {
      setFormError('Escreva o texto da mensagem promocional.');
      return;
    }

    if (selectedDestIds.length === 0) {
      setFormError('Selecione pelo menos um destino de publicação.');
      return;
    }

    let scheduledIso: string | null = null;
    if (publishMode === 'scheduled') {
      if (!scheduledLocal) {
        setFormError('Informe a data e o horário no fuso America/Sao_Paulo.');
        return;
      }
      scheduledIso = saoPauloLocalToIso(scheduledLocal);
      if (!scheduledIso) {
        setFormError('Data ou horário inválido.');
        return;
      }
      if (new Date(scheduledIso).getTime() <= Date.now()) {
        setFormError('Escolha uma data e horário futuros para o agendamento.');
        return;
      }
    }

    setSaving(true);
    try {
      await createCampaign(user.id, {
        product_id: selectedProductId,
        title: campaignTitle,
        message_text: messageText,
        status: publishMode,
        scheduled_at: scheduledIso,
        timezone: DEFAULT_TIMEZONE,
        destination_ids: selectedDestIds,
      });

      setFeedbackSuccess(
        publishMode === 'scheduled'
          ? 'Campanha agendada e salva no Supabase (America/Sao_Paulo). O disparo automático será habilitado na próxima etapa.'
          : 'Campanha salva como rascunho no Supabase.'
      );
      setSelectedProductId('');
      setCampaignTitle('');
      setMessageText('');
      setSelectedDestIds([]);
      setScheduledLocal('');
      await fetchAll();
      onDataChanged?.();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar campanha.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelCampaign = async (campaignId: string) => {
    if (!user) return;
    setBusyCampaignId(campaignId);
    setLoadError(null);
    setFeedbackSuccess(null);
    try {
      await cancelCampaign(user.id, campaignId);
      setFeedbackSuccess('Campanha cancelada com sucesso.');
      await fetchAll();
      onDataChanged?.();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Erro ao cancelar campanha.');
    } finally {
      setBusyCampaignId(null);
    }
  };

  const handleDeleteCampaign = async (campaignId: string) => {
    if (!user) return;
    setBusyCampaignId(campaignId);
    setLoadError(null);
    setFeedbackSuccess(null);
    try {
      await deleteCampaign(user.id, campaignId);
      setConfirmDeleteId(null);
      setFeedbackSuccess('Campanha excluída com sucesso.');
      await fetchAll();
      onDataChanged?.();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Erro ao excluir campanha.');
    } finally {
      setBusyCampaignId(null);
    }
  };

  return (
    <div className="space-y-8">
      <header className="space-y-1.5">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F1F5F9]">
          Nova publicação
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Monte campanhas com seus produtos e destinos reais nas tabelas{' '}
          <span className="font-mono text-xs text-[#CBD5E1]">campaigns</span> e{' '}
          <span className="font-mono text-xs text-[#CBD5E1]">campaign_destinations</span>.
        </p>
      </header>

      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-blue-500/25 bg-blue-500/[0.06] px-4 py-3.5 text-xs leading-relaxed text-[#CBD5E1]"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />
        <p>
          Nesta etapa, as campanhas são salvas e agendadas no banco Supabase (fuso{' '}
          <span className="font-mono text-[#E2E8F0]">America/Sao_Paulo</span>). O envio automático
          para WhatsApp e Telegram será conectado na próxima etapa via infraestrutura em nuvem.
        </p>
      </div>

      {feedbackSuccess && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>{feedbackSuccess}</span>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          {loadError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-7 rounded-xl border border-[#242B35] bg-[#12161B] p-6 space-y-5"
        >
          <h2 className="font-display text-base font-semibold text-[#F1F5F9]">
            Configurar campanha
          </h2>

          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
            >
              {formError}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="camp-product" className="block text-sm text-[#CBD5E1]">
                Produto
              </label>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('products')}
                  className="text-xs text-blue-400 hover:text-blue-300"
                >
                  Gerenciar produtos
                </button>
              )}
            </div>
            <select
              id="camp-product"
              required
              disabled={loading}
              value={selectedProductId}
              onChange={(e) => handleProductChange(e.target.value)}
              className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-[#F1F5F9] focus:border-blue-500 focus:outline-none"
            >
              <option value="">
                {loading
                  ? 'Carregando produtos...'
                  : activeProducts.length === 0
                  ? 'Nenhum produto ativo cadastrado'
                  : 'Selecione um produto'}
              </option>
              {activeProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({getSourceLabel(p.source)} · {formatCurrencyBRL(p.price)})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="camp-title" className="block text-sm text-[#CBD5E1]">
              Título interno da campanha
            </label>
            <input
              id="camp-title"
              type="text"
              required
              value={campaignTitle}
              onChange={(e) => setCampaignTitle(e.target.value)}
              placeholder="Ex.: Oferta relâmpago — Vestido midi"
              className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="camp-message" className="block text-sm text-[#CBD5E1]">
              Texto da mensagem
            </label>
            <textarea
              id="camp-message"
              rows={7}
              required
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Selecione um produto para preencher automaticamente ou escreva sua copy..."
              className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 text-sm leading-relaxed text-[#F1F5F9] placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none resize-y"
            />
          </div>

          <fieldset className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <legend className="text-sm text-[#CBD5E1]">
                Destinos ({selectedDestIds.length} selecionado
                {selectedDestIds.length === 1 ? '' : 's'})
              </legend>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('destinations')}
                  className="text-xs text-blue-400 hover:text-blue-300"
                >
                  Gerenciar destinos
                </button>
              )}
            </div>

            {loading ? (
              <p className="text-xs text-[#64748B]">Carregando destinos...</p>
            ) : activeDestinations.length === 0 ? (
              <p className="rounded-lg border border-[#242B35] bg-[#0B0E11] px-4 py-3 text-xs text-[#94A3B8]">
                Nenhum destino ativo encontrado. Cadastre um grupo ou canal na aba Destinos.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {activeDestinations.map((dest) => {
                  const checked = selectedDestIds.includes(dest.id);
                  const isWhatsapp = dest.platform.toLowerCase() === 'whatsapp';
                  return (
                    <label
                      key={dest.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                        checked
                          ? 'border-emerald-500/50 bg-emerald-500/10'
                          : 'border-[#242B35] bg-[#0B0E11] hover:border-[#334155]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDestination(dest.id)}
                        className="mt-1 h-4 w-4 rounded accent-emerald-500"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate text-sm font-medium text-[#F1F5F9]">
                          {dest.title}
                        </p>
                        <p className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
                          {isWhatsapp ? (
                            <MessageCircle className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                          ) : (
                            <Send className="h-3 w-3 text-blue-400" aria-hidden="true" />
                          )}
                          <span>
                            {getPlatformLabel(dest.platform)} ·{' '}
                            {getDestinationTypeLabel(dest.destination_type)}
                          </span>
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-1">
            <div className="space-y-1.5">
              <span className="block text-sm text-[#CBD5E1]">Modo de salvamento</span>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-[#242B35] bg-[#0B0E11] p-1">
                <button
                  type="button"
                  onClick={() => setPublishMode('draft')}
                  className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    publishMode === 'draft'
                      ? 'bg-[#1D242E] text-[#F1F5F9]'
                      : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                  }`}
                >
                  Salvar rascunho
                </button>
                <button
                  type="button"
                  onClick={() => setPublishMode('scheduled')}
                  className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    publishMode === 'scheduled'
                      ? 'bg-[#1D242E] text-[#F1F5F9]'
                      : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                  }`}
                >
                  Agendar
                </button>
              </div>
            </div>

            {publishMode === 'scheduled' && (
              <div className="space-y-1.5">
                <label htmlFor="camp-schedule" className="block text-sm text-[#CBD5E1]">
                  Data e hora (America/Sao_Paulo)
                </label>
                <input
                  id="camp-schedule"
                  type="datetime-local"
                  required
                  value={scheduledLocal}
                  onChange={(e) => setScheduledLocal(e.target.value)}
                  className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 text-sm text-[#F1F5F9] focus:border-blue-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving || loading}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : publishMode === 'scheduled' ? (
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {saving
                ? 'Salvando...'
                : publishMode === 'scheduled'
                ? 'Salvar agendamento'
                : 'Salvar rascunho'}
            </span>
          </button>
        </form>

        <aside className="xl:col-span-5 rounded-xl border border-[#242B35] bg-[#12161B] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#F1F5F9]">
              Prévia da mensagem
            </h2>
            <span className="text-xs text-[#64748B]">WhatsApp / Telegram</span>
          </div>

          <div className="rounded-xl border border-[#242B35] bg-[#0B0E11] p-4 space-y-3">
            <PreviewImage
              src={selectedProduct?.image_url}
              alt={selectedProduct?.title ?? 'Prévia da imagem'}
            />

            {selectedProduct && (
              <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
                <span>{getSourceLabel(selectedProduct.source)}</span>
                <span className="font-mono tabular-nums text-[#E2E8F0]">
                  {formatCurrencyBRL(selectedProduct.price)}
                </span>
              </div>
            )}

            <div className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#E2E8F0]">
              {messageText.trim() ||
                'Selecione um produto ao lado para visualizar o texto da oferta.'}
            </div>
          </div>

          {selectedDestIds.length > 0 && (
            <div className="border-t border-[#242B35] pt-4 space-y-2">
              <p className="text-xs font-medium text-[#94A3B8]">
                Destinos vinculados ({selectedDestIds.length})
              </p>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#CBD5E1]">
                {selectedDestIds.map((id) => {
                  const d = destinations.find((item) => item.id === id);
                  if (!d) return null;
                  return (
                    <span key={id}>
                      {d.title} ({getPlatformLabel(d.platform)})
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>

      <section className="rounded-xl border border-[#242B35] bg-[#12161B] overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#242B35] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F1F5F9]">
              Campanhas cadastradas
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Registros salvos na tabela <span className="font-mono">campaigns</span> com seus
              destinos vinculados.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-[#242B35] bg-[#0B0E11] p-1 self-start sm:self-auto">
            {(
              [
                { id: 'all', label: 'Todas' },
                { id: 'draft', label: 'Rascunhos' },
                { id: 'scheduled', label: 'Agendadas' },
                { id: 'cancelled', label: 'Canceladas' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-[#1D242E] text-[#F1F5F9]'
                    : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#242B35] text-xs text-[#64748B]">
                <th className="px-5 py-3 font-medium">Campanha</th>
                <th className="px-4 py-3 font-medium">Destinos</th>
                <th className="px-4 py-3 font-medium">Agendamento</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E252E]">
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <tr key={i} className="h-14">
                    <td className="px-5 py-3">
                      <div className="h-3.5 w-44 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-3.5 w-32 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-3.5 w-28 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-3.5 w-16 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="ml-auto h-3.5 w-20 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : filteredCampaigns.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-[#94A3B8]">
                    {campaigns.length === 0
                      ? 'Nenhuma campanha salva ainda. Use o formulário acima para criar a primeira.'
                      : 'Nenhuma campanha encontrada para o filtro selecionado.'}
                  </td>
                </tr>
              ) : (
                filteredCampaigns.map((camp) => {
                  const meta = getCampaignStatusMeta(camp.status);
                  const destList = camp.campaign_destinations ?? [];
                  const isBusy = busyCampaignId === camp.id;
                  const confirming = confirmDeleteId === camp.id;

                  return (
                    <tr key={camp.id} className="transition-colors hover:bg-[#161B22]">
                      <td className="px-5 py-3.5 align-top">
                        <p className="font-medium text-[#F1F5F9]">{camp.title}</p>
                        {camp.products?.title && (
                          <p className="mt-0.5 text-xs text-[#94A3B8]">
                            {camp.products.title} · {formatCurrencyBRL(camp.products.price)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs text-[#CBD5E1]">
                        {destList.length === 0 ? (
                          <span className="text-[#64748B]">—</span>
                        ) : (
                          <span>
                            {destList
                              .map((l) =>
                                l.messaging_destinations
                                  ? `${l.messaging_destinations.title} (${getPlatformLabel(
                                      l.messaging_destinations.platform
                                    )})`
                                  : l.destination_id.slice(0, 8)
                              )
                              .join(', ')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top font-mono text-xs tabular-nums text-[#CBD5E1] whitespace-nowrap">
                        {camp.scheduled_at
                          ? `${formatDateTimeSaoPaulo(camp.scheduled_at)}`
                          : 'Rascunho'}
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <span className={`text-xs font-medium ${meta.textClass}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 align-top text-right whitespace-nowrap">
                        {confirming ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteCampaign(camp.id)}
                              className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-50"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-md border border-[#2E3744] px-2.5 py-1 text-xs text-[#CBD5E1] hover:bg-[#1E252F]"
                            >
                              Voltar
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            {meta.cancellable &&
                              camp.status.toLowerCase() !== 'cancelled' &&
                              camp.status.toLowerCase() !== 'canceled' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleCancelCampaign(camp.id)}
                                  title="Cancelar campanha"
                                  aria-label="Cancelar campanha"
                                  className="rounded-md p-2 text-[#94A3B8] hover:bg-amber-500/10 hover:text-amber-300 disabled:opacity-50"
                                >
                                  <Ban className="h-4 w-4" />
                                </button>
                              )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(camp.id)}
                              title="Excluir campanha"
                              aria-label="Excluir campanha"
                              className="rounded-md p-2 text-[#94A3B8] hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
