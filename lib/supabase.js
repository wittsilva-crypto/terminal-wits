import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
)

// ─── Runs ────────────────────────────────────────────────────────────────────

export async function createRun({ project, brief }) {
  const { data, error } = await supabase
    .from('runs')
    .insert({ project, brief_path: brief, status: 'running' })
    .select()
    .single()

  if (error) throw new Error(`Supabase createRun: ${error.message}`)
  return data
}

export async function updateRun(id, patch) {
  const { error } = await supabase
    .from('runs')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)

  if (error) throw new Error(`Supabase updateRun: ${error.message}`)
}

// ─── Storage ─────────────────────────────────────────────────────────────────

/**
 * Faz upload de um arquivo (buffer/base64) para o Supabase Storage.
 * Retorna a URL pública.
 */
export async function uploadAsset({ bucket = 'assets', path, buffer, contentType = 'image/png' }) {
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, buffer, { contentType, upsert: true })

  if (error) throw new Error(`Supabase upload: ${error.message}`)

  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  return data.publicUrl
}

export { supabase }