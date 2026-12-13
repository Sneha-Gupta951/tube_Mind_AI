import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const cloud = url && key ? createClient(url, key, {
  auth: { flowType: 'pkce' }
}) : null

export async function saveLesson(user, lesson) {
  const payload = { ...lesson, saved: Date.now() }
  if (!user) {
    localStorage.setItem('tube:' + lesson.key, JSON.stringify(payload))
    return
  }
  const { error } = await cloud.from('lessons').upsert({
    owner_id: user.id, id: lesson.key, payload,
    saved_at: new Date(payload.saved).toISOString()
  }, { onConflict: 'owner_id,id' })
  if (error) throw error
}

export async function loadLessons(user) {
  if (!user) {
    return Object.keys(localStorage).filter(k => k.startsWith('tube:'))
      .map(k => JSON.parse(localStorage.getItem(k))).sort((a,b) => b.saved - a.saved)
  }
  const { data, error } = await cloud.from('lessons').select('id,payload')
    .eq('owner_id', user.id).order('saved_at', { ascending: false })
  if (error) throw error
  return data.map(row => ({ ...row.payload, key: row.id }))
}

export async function removeLesson(user, id) {
  if (!user) return localStorage.removeItem('tube:' + id)
  const { error } = await cloud.from('lessons').delete().eq('owner_id', user.id).eq('id', id)
  if (error) throw error
}
