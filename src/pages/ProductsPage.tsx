import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  ImageOff,
  Loader2,
  Package,
  Pencil,
  Plus,
  Power,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createProduct,
  deleteProduct,
  listProducts,
  updateProduct,
} from '../services/productsService';
import type { ProductInput, ProductRow, ProductSource } from '../types/database';
import {
  formatCurrencyBRL,
  getSourceLabel,
  isValidHttpUrl,
  normalizeSourceValue,
} from '../utils/formatters';

interface ProductsPageProps {
  onDataChanged?: () => void;
}

const SOURCE_OPTIONS: { value: ProductSource; label: string }[] = [
  { value: 'shein', label: 'SHEIN' },
  { value: 'mercado_livre', label: 'Mercado Livre' },
  { value: 'other', label: 'Outros' },
];

const EMPTY_FORM = {
  source: 'shein' as ProductSource,
  title: '',
  description: '',
  price: '',
  original_price: '',
  image_url: '',
  affiliate_url: '',
  active: true,
};

function ProductThumb({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-[#242B35] bg-[#0B0E11] text-[#64748B]">
        <ImageOff className="h-4 w-4" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-12 w-12 shrink-0 rounded-lg border border-[#242B35] bg-[#0B0E11] object-cover"
    />
  );
}

export function ProductsPage({ onDataChanged }: ProductsPageProps) {
  const { user } = useAuth();
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | ProductSource>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await listProducts(user.id);
      setProducts(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Falha ao listar produtos.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((item) => {
      if (sourceFilter !== 'all' && normalizeSourceValue(item.source) !== sourceFilter) {
        return false;
      }
      if (statusFilter === 'active' && !item.active) return false;
      if (statusFilter === 'inactive' && item.active) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.description ?? '').toLowerCase().includes(q) ||
        item.affiliate_url.toLowerCase().includes(q) ||
        getSourceLabel(item.source).toLowerCase().includes(q)
      );
    });
  }, [products, search, sourceFilter, statusFilter]);

  const openCreateForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFeedbackSuccess(null);
    setFormOpen(true);
  };

  const openEditForm = (product: ProductRow) => {
    setEditingId(product.id);
    setForm({
      source: normalizeSourceValue(product.source),
      title: product.title,
      description: product.description ?? '',
      price: product.price !== null && product.price !== undefined ? String(product.price) : '',
      original_price:
        product.original_price !== null && product.original_price !== undefined
          ? String(product.original_price)
          : '',
      image_url: product.image_url ?? '',
      affiliate_url: product.affiliate_url,
      active: product.active,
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
      setFormError('Informe o título do produto.');
      return;
    }

    const parsedPrice = Number(form.price.replace(',', '.'));
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setFormError('Informe um preço válido.');
      return;
    }

    let parsedOriginalPrice: number | null = null;
    if (form.original_price.trim() !== '') {
      const val = Number(form.original_price.replace(',', '.'));
      if (Number.isNaN(val) || val < 0) {
        setFormError('Informe um preço original válido ou deixe em branco.');
        return;
      }
      parsedOriginalPrice = val;
    }

    if (!isValidHttpUrl(form.affiliate_url)) {
      setFormError('Informe um link de afiliado válido iniciando com https:// ou http://.');
      return;
    }

    if (form.image_url.trim() !== '' && !isValidHttpUrl(form.image_url)) {
      setFormError('Informe uma URL de imagem válida iniciando com https:// ou http://.');
      return;
    }

    const payload: ProductInput = {
      source: form.source,
      title: form.title,
      description: form.description.trim() || null,
      price: parsedPrice,
      original_price: parsedOriginalPrice,
      image_url: form.image_url.trim() || null,
      affiliate_url: form.affiliate_url,
      active: form.active,
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateProduct(user.id, editingId, payload);
        setFeedbackSuccess('Produto atualizado com sucesso no Supabase.');
      } else {
        await createProduct(user.id, payload);
        setFeedbackSuccess('Produto cadastrado com sucesso no Supabase.');
      }
      setFormOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      await fetchProducts();
      onDataChanged?.();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar produto.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (product: ProductRow) => {
    if (!user) return;
    setActionBusyId(product.id);
    setFeedbackSuccess(null);
    setLoadError(null);
    try {
      await updateProduct(user.id, product.id, { active: !product.active });
      setFeedbackSuccess(
        !product.active ? 'Produto ativado com sucesso.' : 'Produto desativado com sucesso.'
      );
      await fetchProducts();
      onDataChanged?.();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Erro ao alterar status do produto.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDelete = async (productId: string) => {
    if (!user) return;
    setActionBusyId(productId);
    setFeedbackSuccess(null);
    setLoadError(null);
    try {
      await deleteProduct(user.id, productId);
      setConfirmDeleteId(null);
      setFeedbackSuccess('Produto excluído com sucesso.');
      await fetchProducts();
      onDataChanged?.();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Erro ao excluir produto.');
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F1F5F9]">
            Produtos
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Gerencie seu catálogo real de ofertas de afiliados na tabela{' '}
            <span className="font-mono text-xs text-[#CBD5E1]">products</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center justify-center gap-2 self-start sm:self-auto rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Cadastrar produto</span>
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
          aria-labelledby="product-form-title"
          className="rounded-xl border border-[#242B35] bg-[#12161B] p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-4 border-b border-[#242B35] pb-4">
            <h2
              id="product-form-title"
              className="font-display text-base font-semibold text-[#F1F5F9]"
            >
              {editingId ? 'Editar produto' : 'Novo produto'}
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
            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="product-title" className="block text-sm text-[#CBD5E1]">
                Título do produto
              </label>
              <input
                id="product-title"
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Ex.: Vestido midi canelado"
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="product-source" className="block text-sm text-[#CBD5E1]">
                Origem
              </label>
              <select
                id="product-source"
                value={form.source}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, source: e.target.value as ProductSource }))
                }
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-[#F1F5F9] focus:border-blue-500 focus:outline-none"
              >
                {SOURCE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="product-status" className="block text-sm text-[#CBD5E1]">
                Status
              </label>
              <select
                id="product-status"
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

            <div className="space-y-1.5">
              <label htmlFor="product-price" className="block text-sm text-[#CBD5E1]">
                Preço atual (R$)
              </label>
              <input
                id="product-price"
                type="number"
                step="0.01"
                min="0"
                required
                value={form.price}
                onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
                placeholder="79.90"
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 font-mono text-sm tabular-nums text-[#F1F5F9] placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="product-original-price" className="block text-sm text-[#CBD5E1]">
                Preço original (R$, opcional)
              </label>
              <input
                id="product-original-price"
                type="number"
                step="0.01"
                min="0"
                value={form.original_price}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, original_price: e.target.value }))
                }
                placeholder="129.90"
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 font-mono text-sm tabular-nums text-[#F1F5F9] placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="product-affiliate-url" className="block text-sm text-[#CBD5E1]">
                Link de afiliado
              </label>
              <input
                id="product-affiliate-url"
                type="url"
                required
                value={form.affiliate_url}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, affiliate_url: e.target.value }))
                }
                placeholder="https://..."
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="product-image-url" className="block text-sm text-[#CBD5E1]">
                URL da imagem (opcional)
              </label>
              <input
                id="product-image-url"
                type="url"
                value={form.image_url}
                onChange={(e) => setForm((prev) => ({ ...prev, image_url: e.target.value }))}
                placeholder="https://..."
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="product-description" className="block text-sm text-[#CBD5E1]">
                Descrição (opcional)
              </label>
              <textarea
                id="product-description"
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="Detalhes, tamanhos, cupom ou condições da oferta..."
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none resize-y"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 md:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>{editingId ? 'Salvar alterações' : 'Salvar produto'}</span>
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
        <div className="flex flex-col gap-3 border-b border-[#242B35] p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar por título, descrição ou link..."
              className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] py-2 pl-9 pr-3 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-[#242B35] bg-[#0B0E11] p-1">
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'shein', label: 'SHEIN' },
                  { id: 'mercado_livre', label: 'Mercado Livre' },
                  { id: 'other', label: 'Outros' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSourceFilter(tab.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    sourceFilter === tab.id
                      ? 'bg-[#1D242E] text-[#F1F5F9]'
                      : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Filtrar por status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')
              }
              className="rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-1.5 text-xs text-[#E2E8F0] focus:border-blue-500 focus:outline-none"
            >
              <option value="all">Todos os status</option>
              <option value="active">Somente ativos</option>
              <option value="inactive">Somente inativos</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#242B35] text-xs text-[#64748B]">
                <th className="px-5 py-3 font-medium">Produto</th>
                <th className="px-4 py-3 font-medium">Origem</th>
                <th className="px-4 py-3 font-medium text-right">Preço</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E252E]">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="h-16">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 rounded-lg bg-[#1E252E] animate-pulse" />
                        <div className="space-y-2">
                          <div className="h-3.5 w-48 rounded bg-[#1E252E] animate-pulse" />
                          <div className="h-3 w-32 rounded bg-[#1E252E] animate-pulse" />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-3.5 w-20 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="ml-auto h-3.5 w-16 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-3.5 w-14 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="ml-auto h-3.5 w-24 rounded bg-[#1E252E] animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center">
                    <Package
                      className="mx-auto mb-3 h-8 w-8 text-[#475569]"
                      aria-hidden="true"
                    />
                    <p className="text-sm font-medium text-[#CBD5E1]">
                      {products.length === 0
                        ? 'Nenhum produto cadastrado ainda'
                        : 'Nenhum produto corresponde aos filtros'}
                    </p>
                    <p className="mt-1 text-xs text-[#64748B]">
                      {products.length === 0
                        ? 'Cadastre sua primeira oferta para usá-la nas campanhas.'
                        : 'Ajuste a pesquisa ou os filtros selecionados.'}
                    </p>
                    {products.length === 0 && (
                      <button
                        type="button"
                        onClick={openCreateForm}
                        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-500 transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cadastrar primeiro produto</span>
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                  const isBusy = actionBusyId === product.id;
                  const confirming = confirmDeleteId === product.id;
                  return (
                    <tr
                      key={product.id}
                      className="transition-colors hover:bg-[#161B22]"
                    >
                      <td className="px-5 py-3.5 align-top">
                        <div className="flex items-start gap-3 min-w-0">
                          <ProductThumb src={product.image_url} alt={product.title} />
                          <div className="min-w-0 space-y-1">
                            <p className="font-medium text-[#F1F5F9] truncate max-w-xs">
                              {product.title}
                            </p>
                            {product.description && (
                              <p className="text-xs text-[#94A3B8] line-clamp-1 max-w-sm">
                                {product.description}
                              </p>
                            )}
                            {isValidHttpUrl(product.affiliate_url) && (
                              <a
                                href={product.affiliate_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
                              >
                                <span>Abrir link de afiliado</span>
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs text-[#CBD5E1] whitespace-nowrap">
                        {getSourceLabel(product.source)}
                      </td>
                      <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                        <p className="font-mono text-sm font-medium tabular-nums text-[#F1F5F9]">
                          {formatCurrencyBRL(product.price)}
                        </p>
                        {product.original_price !== null &&
                          product.original_price !== undefined &&
                          Number(product.original_price) > Number(product.price ?? 0) && (
                            <p className="font-mono text-[11px] tabular-nums text-[#64748B] line-through">
                              {formatCurrencyBRL(product.original_price)}
                            </p>
                          )}
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            product.active ? 'text-emerald-400' : 'text-[#64748B]'
                          }`}
                        >
                          {product.active ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 align-top text-right whitespace-nowrap">
                        {confirming ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDelete(product.id)}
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
                              onClick={() => void handleToggleActive(product)}
                              title={product.active ? 'Desativar produto' : 'Ativar produto'}
                              aria-label={product.active ? 'Desativar produto' : 'Ativar produto'}
                              className="rounded-md p-2 text-[#94A3B8] hover:bg-[#1E252F] hover:text-[#F1F5F9] disabled:opacity-50"
                            >
                              <Power className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openEditForm(product)}
                              title="Editar produto"
                              aria-label="Editar produto"
                              className="rounded-md p-2 text-[#94A3B8] hover:bg-[#1E252F] hover:text-blue-400 disabled:opacity-50"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(product.id)}
                              title="Excluir produto"
                              aria-label="Excluir produto"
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
