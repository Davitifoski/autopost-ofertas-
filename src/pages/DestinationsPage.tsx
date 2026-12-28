import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  Power,
  Search,
  Send,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createDestination,
  deleteDestination,
  listDestinations,
  updateDestination,
} from '../services/destinationsService';
import type {
  DestinationInput,
  DestinationPlatform,
  DestinationRow,
  DestinationType,
} from '../types/database';
import { getDestinationTypeLabel, getPlatformLabel } from '../utils/formatters';

interface DestinationsPageProps {
  onDataChanged?: () => void;
}

const EMPTY_FORM = {
  platform: 'whatsapp' as DestinationPlatform,
  destination_type: 'group' as DestinationType,
  title: '',
  external_chat_id: '',
  active: true,
};

export function DestinationsPage({ onDataChanged }: DestinationsPageProps) {
  const { user } = useAuth();
  const [destinations, setDestinations] = useState<DestinationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'all' | DestinationPlatform>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fetchDestinations = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await listDestinations(user.id);
      setDestinations(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Falha ao listar destinos.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void fetchDestinations();
  }, [fetchDestinations]);

  const filteredDestinations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return destinations.filter((item) => {
      if (
        platformFilter !== 'all' &&
        item.platform.toLowerCase() !== platformFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.external_chat_id.toLowerCase().includes(q) ||
        getDestinationTypeLabel(item.destination_type).toLowerCase().includes(q)
      );
    });
  }, [destinations, search, platformFilter]);

  const openCreateForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFeedbackSuccess(null);
    setFormOpen(true);
  };

  const openEditForm = (dest: DestinationRow) => {
    const platformNormalized: DestinationPlatform =
      dest.platform.toLowerCase() === 'telegram' ? 'telegram' : 'whatsapp';
    const rawType = dest.destination_type.toLowerCase();
    const typeNormalized: DestinationType =
      rawType === 'channel' || rawType === 'canal'
        ? 'channel'
        : rawType === 'private' || rawType === 'privado'
        ? 'private'
        : 'group';

    setEditingId(dest.id);
    setForm({
      platform: platformNormalized,
      destination_type: typeNormalized,
      title: dest.title,
      external_chat_id: dest.external_chat_id,
      active: dest.active,
    });
    setFormError(null);
    setFeedbackSuccess(null);
    setFormOpen(true);
  };

  const handleCloseForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setFormError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError(null);
    setFeedbackSuccess(null);

    if (form.title.trim().length < 2) {
      setFormError('Informe o nome do destino.');
      return;
    }

    if (form.external_chat_id.trim().length < 3) {
      setFormError('Informe o ID externo real do grupo, canal ou conversa.');
      return;
    }

    const payload: DestinationInput = {
      platform: form.platform,
      destination_type: form.destination_type,
      title: form.title,
      external_chat_id: form.external_chat_id,
      active: form.active,
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateDestination(user.id, editingId, payload);
        setFeedbackSuccess('Destino atualizado com sucesso no Supabase.');
      } else {
        await createDestination(user.id, payload);
        setFeedbackSuccess('Destino cadastrado com sucesso no Supabase.');
      }
      setFormOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      await fetchDestinations();
      onDataChanged?.();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar destino.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (dest: DestinationRow) => {
    if (!user) return;
    setActionBusyId(dest.id);
    setFeedbackSuccess(null);
    setLoadError(null);
    try {
      await updateDestination(user.id, dest.id, { active: !dest.active });
      setFeedbackSuccess(
        !dest.active ? 'Destino ativado com sucesso.' : 'Destino desativado com sucesso.'
      );
      await fetchDestinations();
      onDataChanged?.();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Erro ao alterar status do destino.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDelete = async (destinationId: string) => {
    if (!user) return;
    setActionBusyId(destinationId);
    setFeedbackSuccess(null);
    setLoadError(null);
    try {
      await deleteDestination(user.id, destinationId);
      setConfirmDeleteId(null);
      setFeedbackSuccess('Destino excluído com sucesso.');
      await fetchDestinations();
      onDataChanged?.();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Erro ao excluir destino.');
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F1F5F9]">
            Destinos
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Cadastre grupos, canais e conversas reais na tabela{' '}
            <span className="font-mono text-xs text-[#CBD5E1]">messaging_destinations</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center justify-center gap-2 self-start sm:self-auto rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Cadastrar destino</span>
        </button>
      </header>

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

      {formOpen && (
        <section
          aria-labelledby="destination-form-title"
          className="rounded-xl border border-[#242B35] bg-[#12161B] p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-4 border-b border-[#242B35] pb-4">
            <h2
              id="destination-form-title"
              className="font-display text-base font-semibold text-[#F1F5F9]"
            >
              {editingId ? 'Editar destino' : 'Novo destino'}
            </h2>
            <button
              type="button"
              onClick={handleCloseForm}
              aria-label="Fechar formulário"
              className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#171C23] hover:text-[#F1F5F9]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="dest-title" className="block text-sm text-[#CBD5E1]">
                Nome do destino
              </label>
              <input
                id="dest-title"
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Ex.: Grupo VIP Ofertas"
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="dest-platform" className="block text-sm text-[#CBD5E1]">
                Plataforma
              </label>
              <select
                id="dest-platform"
                value={form.platform}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    platform: e.target.value as DestinationPlatform,
                  }))
                }
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-[#F1F5F9] focus:border-blue-500 focus:outline-none"
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="telegram">Telegram</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="dest-type" className="block text-sm text-[#CBD5E1]">
                Tipo
              </label>
              <select
                id="dest-type"
                value={form.destination_type}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    destination_type: e.target.value as DestinationType,
                  }))
                }
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-[#F1F5F9] focus:border-blue-500 focus:outline-none"
              >
                <option value="group">Grupo</option>
                <option value="channel">Canal</option>
                <option value="private">Privado</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="dest-status" className="block text-sm text-[#CBD5E1]">
                Status
              </label>
              <select
                id="dest-status"
                value={form.active ? 'active' : 'inactive'}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, active: e.target.value === 'active' }))
                }
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-[#F1F5F9] focus:border-blue-500 focus:outline-none"
              >
                <option value="active">Ativo</option>
                <option value="inactive">Inativo</option>
              </select>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="dest-external-id" className="block text-sm text-[#CBD5E1]">
                ID externo (<span className="font-mono text-xs">external_chat_id</span>)
              </label>
              <input
                id="dest-external-id"
                type="text"
                required
                value={form.external_chat_id}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, external_chat_id: e.target.value }))
                }
                placeholder="Informe o identificador real fornecido pelo WhatsApp ou Telegram"
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 font-mono text-sm text-[#F1F5F9] placeholder:font-sans placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none"
              />
              <p className="text-xs text-[#64748B]">
                O cadastro registra apenas o destino no banco. O envio automático será configurado
                na próxima etapa com Green API e Telegram Bot API.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 md:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>{editingId ? 'Salvar alterações' : 'Salvar destino'}</span>
              </button>
              <button
                type="button"
                onClick={handleCloseForm}
                className="rounded-lg border border-[#2E3744] bg-[#171C23] px-4 py-2.5 text-sm font-medium text-[#CBD5E1] hover:bg-[#1E252F] transition-colors"
              >
                Cancelar
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-xl border border-[#242B35] bg-[#12161B] overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#242B35] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar por nome ou ID externo..."
              className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] py-2 pl-9 pr-3 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-[#242B35] bg-[#0B0E11] p-1 self-start sm:self-auto">
            {(
              [
                { id: 'all', label: 'Todas' },
                { id: 'whatsapp', label: 'WhatsApp' },
                { id: 'telegram', label: 'Telegram' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPlatformFilter(tab.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  platformFilter === tab.id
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
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#242B35] text-xs text-[#64748B]">
                <th className="px-5 py-3 font-medium">Nome</th>
                <th className="px-4 py-3 font-medium">Plataforma</th>
                <th className="px-4 py-3 font-medium">Tipo</th>
                <th className="px-4 py-3 font-medium">ID externo</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E252E]">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="h-14">
                    <td className="px-5 py-3">
                      <div className="h-3.5 w-36 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-3.5 w-20 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-3.5 w-16 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-3.5 w-40 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-3.5 w-12 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="ml-auto h-3.5 w-20 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : filteredDestinations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center">
                    <Share2
                      className="mx-auto mb-3 h-8 w-8 text-[#475569]"
                      aria-hidden="true"
                    />
                    <p className="text-sm font-medium text-[#CBD5E1]">
                      {destinations.length === 0
                        ? 'Nenhum destino cadastrado ainda'
                        : 'Nenhum destino corresponde aos filtros'}
                    </p>
                    <p className="mt-1 text-xs text-[#64748B]">
                      {destinations.length === 0
                        ? 'Adicione seus grupos de WhatsApp ou canais do Telegram reais.'
                        : 'Ajuste a pesquisa ou troque a plataforma selecionada.'}
                    </p>
                    {destinations.length === 0 && (
                      <button
                        type="button"
                        onClick={openCreateForm}
                        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-500 transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cadastrar primeiro destino</span>
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredDestinations.map((dest) => {
                  const isBusy = actionBusyId === dest.id;
                  const confirming = confirmDeleteId === dest.id;
                  const isWhatsapp = dest.platform.toLowerCase() === 'whatsapp';
                  return (
                    <tr key={dest.id} className="transition-colors hover:bg-[#161B22]">
                      <td className="px-5 py-3.5 font-medium text-[#F1F5F9]">
                        {dest.title}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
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
                          <span>{getPlatformLabel(dest.platform)}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#CBD5E1] whitespace-nowrap">
                        {getDestinationTypeLabel(dest.destination_type)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-[#94A3B8]">
                        {dest.external_chat_id}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            dest.active ? 'text-emerald-400' : 'text-[#64748B]'
                          }`}
                        >
                          {dest.active ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {confirming ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDelete(dest.id)}
                              className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-50"
                            >
                              {isBusy ? 'Excluindo...' : 'Confirmar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-md border border-[#2E3744] px-2.5 py-1 text-xs text-[#CBD5E1] hover:bg-[#1E252F]"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleActive(dest)}
                              title={dest.active ? 'Desativar destino' : 'Ativar destino'}
                              aria-label={dest.active ? 'Desativar destino' : 'Ativar destino'}
                              className="rounded-md p-2 text-[#94A3B8] hover:bg-[#1E252F] hover:text-[#F1F5F9] disabled:opacity-50"
                            >
                              <Power className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openEditForm(dest)}
                              title="Editar destino"
                              aria-label="Editar destino"
                              className="rounded-md p-2 text-[#94A3B8] hover:bg-[#1E252F] hover:text-blue-400 disabled:opacity-50"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(dest.id)}
                              title="Excluir destino"
                              aria-label="Excluir destino"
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
