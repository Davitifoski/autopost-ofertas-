import { supabase } from '../lib/supabase';
import type { ProductInput, ProductRow } from '../types/database';

function requireClient() {
  if (!supabase) {
    throw new Error('Cliente Supabase não configurado. Verifique VITE_SUPABASE_ANON_KEY.');
  }
  return supabase;
}

export async function listProducts(userId: string): Promise<ProductRow[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('products')
    .select(
      'id, user_id, source, title, description, price, original_price, image_url, affiliate_url, active, created_at, updated_at'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Erro ao carregar produtos: ${error.message}`);
  }
  return (data ?? []) as ProductRow[];
}

export async function createProduct(
  userId: string,
  input: ProductInput
): Promise<ProductRow> {
  const client = requireClient();
  const { data, error } = await client
    .from('products')
    .insert({
      user_id: userId,
      source: input.source,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      price: input.price,
      original_price: input.original_price,
      image_url: input.image_url?.trim() || null,
      affiliate_url: input.affiliate_url.trim(),
      active: input.active,
    })
    .select(
      'id, user_id, source, title, description, price, original_price, image_url, affiliate_url, active, created_at, updated_at'
    )
    .single();

  if (error) {
    throw new Error(`Erro ao cadastrar produto: ${error.message}`);
  }
  return data as ProductRow;
}

export async function updateProduct(
  userId: string,
  productId: string,
  input: Partial<ProductInput>
): Promise<ProductRow> {
  const client = requireClient();
  const payload: Record<string, unknown> = {};
  if (input.source !== undefined) payload.source = input.source;
  if (input.title !== undefined) payload.title = input.title.trim();
  if (input.description !== undefined) payload.description = input.description?.trim() || null;
  if (input.price !== undefined) payload.price = input.price;
  if (input.original_price !== undefined) payload.original_price = input.original_price;
  if (input.image_url !== undefined) payload.image_url = input.image_url?.trim() || null;
  if (input.affiliate_url !== undefined) payload.affiliate_url = input.affiliate_url.trim();
  if (input.active !== undefined) payload.active = input.active;

  const { data, error } = await client
    .from('products')
    .update(payload)
    .eq('id', productId)
    .eq('user_id', userId)
    .select(
      'id, user_id, source, title, description, price, original_price, image_url, affiliate_url, active, created_at, updated_at'
    )
    .single();

  if (error) {
    throw new Error(`Erro ao atualizar produto: ${error.message}`);
  }
  return data as ProductRow;
}

export async function deleteProduct(userId: string, productId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('products')
    .delete()
    .eq('id', productId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Erro ao excluir produto: ${error.message}`);
  }
}
