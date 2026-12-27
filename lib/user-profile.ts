'use client';

import type { SupabaseClient } from '@supabase/supabase-js';

export async function saveUserProfile(
  supabase: SupabaseClient,
  userId: string,
  email: string,
  fields: Record<string, unknown>,
) {
  const { data, error: lookupError } = await supabase
    .from('users')
    .select('id')
    .eq('id', userId)
    .maybeSingle();
  if (lookupError) return lookupError;

  const values = {
    ...fields,
    email,
    // So the birthday email arrives on the right local day.
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    updated_at: new Date().toISOString(),
  };
  if (data) {
    const { data: updated, error } = await supabase
      .from('users')
      .update(values)
      .eq('id', userId)
      .select('id')
      .maybeSingle();
    return error ?? (updated ? null : new Error('The authenticated profile could not be updated.'));
  }

  const { error: insertError } = await supabase.from('users').insert({ id: userId, ...values });
  if (insertError?.code !== '23505') return insertError;

  const { data: updated, error: retryError } = await supabase
    .from('users')
    .update(values)
    .eq('id', userId)
    .select('id')
    .maybeSingle();
  return retryError ?? (updated ? null : insertError);
}
