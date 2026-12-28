import { supabase } from '../lib/supabase';
import type { DestinationInput, DestinationRow } from '../types/database';

function requireClient() {
  if (!supabase) {
    throw new Error('Cliente Supabase não configurado. Verifique VITE_SUPABASE_ANON_KEY.');
  }
  return supabase;
}

export async function listDestinations(userId: string): Promise<DestinationRow[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('messaging_destinations')
    .select(
      'id, user_id, platform, destination_type, title, external_chat_id, active, created_at, updated_at'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Erro ao carregar destinos: ${error.message}`);
  }
  return (data ?? []) as DestinationRow[];
}

export async function createDestination(
  userId: string,
  input: DestinationInput
): Promise<DestinationRow> {
  const client = requireClient();
  const { data, error } = await client
    .from('messaging_destinations')
    .insert({
      user_id: userId,
      platform: input.platform,
      destination_type: input.destination_type,
      title: input.title.trim(),
      external_chat_id: input.external_chat_id.trim(),
      active: input.active,
    })
    .select(
      'id, user_id, platform, destination_type, title, external_chat_id, active, created_at, updated_at'
    )
    .single();

  if (error) {
    throw new Error(`Erro ao cadastrar destino: ${error.message}`);
  }
  return data as DestinationRow;
}

export async function updateDestination(
  userId: string,
  destinationId: string,
  input: Partial<DestinationInput>
): Promise<DestinationRow> {
  const client = requireClient();
  const payload: Record<string, unknown> = {};
  if (input.platform !== undefined) payload.platform = input.platform;
  if (input.destination_type !== undefined) payload.destination_type = input.destination_type;
  if (input.title !== undefined) payload.title = input.title.trim();
  if (input.external_chat_id !== undefined) {
    payload.external_chat_id = input.external_chat_id.trim();
  }
  if (input.active !== undefined) payload.active = input.active;

  const { data, error } = await client
    .from('messaging_destinations')
    .update(payload)
    .eq('id', destinationId)
    .eq('user_id', userId)
    .select(
      'id, user_id, platform, destination_type, title, external_chat_id, active, created_at, updated_at'
    )
    .single();

  if (error) {
    throw new Error(`Erro ao atualizar destino: ${error.message}`);
  }
  return data as DestinationRow;
}

export async function deleteDestination(
  userId: string,
  destinationId: string
): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('messaging_destinations')
    .delete()
    .eq('id', destinationId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Erro ao excluir destino: ${error.message}`);
  }
}
