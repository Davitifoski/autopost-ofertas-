import { supabase } from '../lib/supabase';
import type { CampaignInput, CampaignRow } from '../types/database';

function requireClient() {
  if (!supabase) {
    throw new Error('Cliente Supabase não configurado. Verifique VITE_SUPABASE_ANON_KEY.');
  }
  return supabase;
}

const CAMPAIGN_SELECT =
  'id, user_id, product_id, title, message_text, status, scheduled_at, timezone, created_at, updated_at, products(id, title, price, original_price, image_url, affiliate_url, source), campaign_destinations(id, destination_id, messaging_destinations(id, title, platform, destination_type, external_chat_id, active))';

export async function listCampaigns(userId: string): Promise<CampaignRow[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('campaigns')
    .select(CAMPAIGN_SELECT)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Erro ao carregar campanhas: ${error.message}`);
  }
  return (data ?? []) as unknown as CampaignRow[];
}

export async function createCampaign(
  userId: string,
  input: CampaignInput
): Promise<CampaignRow> {
  const client = requireClient();
  const uniqueDestinations = Array.from(new Set(input.destination_ids));

  const { data: created, error: insertError } = await client
    .from('campaigns')
    .insert({
      user_id: userId,
      product_id: input.product_id,
      title: input.title.trim(),
      message_text: input.message_text.trim(),
      status: input.status,
      scheduled_at: input.scheduled_at,
      timezone: input.timezone,
    })
    .select('id')
    .single();

  if (insertError || !created) {
    throw new Error(`Erro ao salvar campanha: ${insertError?.message ?? 'resposta vazia.'}`);
  }

  if (uniqueDestinations.length > 0) {
    const linkRows = uniqueDestinations.map((destinationId) => ({
      user_id: userId,
      campaign_id: created.id,
      destination_id: destinationId,
    }));

    const { error: linkError } = await client
      .from('campaign_destinations')
      .insert(linkRows);

    if (linkError) {
      // Remove a campanha recém-criada para evitar registro órfão sem destinos selecionados.
      await client.from('campaigns').delete().eq('id', created.id).eq('user_id', userId);
      throw new Error(`Erro ao vincular destinos à campanha: ${linkError.message}`);
    }
  }

  const { data: full, error: fetchError } = await client
    .from('campaigns')
    .select(CAMPAIGN_SELECT)
    .eq('id', created.id)
    .eq('user_id', userId)
    .single();

  if (fetchError || !full) {
    throw new Error(
      `Campanha salva, mas houve erro ao recarregar detalhes: ${fetchError?.message ?? ''}`
    );
  }

  return full as unknown as CampaignRow;
}

export async function cancelCampaign(userId: string, campaignId: string): Promise<CampaignRow> {
  const client = requireClient();
  const { data, error } = await client
    .from('campaigns')
    .update({ status: 'cancelled' })
    .eq('id', campaignId)
    .eq('user_id', userId)
    .select(CAMPAIGN_SELECT)
    .single();

  if (error) {
    throw new Error(`Erro ao cancelar campanha: ${error.message}`);
  }
  return data as unknown as CampaignRow;
}

export async function deleteCampaign(userId: string, campaignId: string): Promise<void> {
  const client = requireClient();
  // Remove os vínculos explicitamente caso não haja ON DELETE CASCADE.
  await client
    .from('campaign_destinations')
    .delete()
    .eq('campaign_id', campaignId)
    .eq('user_id', userId);

  const { error } = await client
    .from('campaigns')
    .delete()
    .eq('id', campaignId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Erro ao excluir campanha: ${error.message}`);
  }
}
