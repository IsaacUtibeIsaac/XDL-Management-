
import { supabase } from './supabase.js'

// Who is signed in, as XDL knows them. me = null means they are not on the staff list.
export async function fetchXdlMe() {
  if (!supabase) return { me: null }
  const { data, error } = await supabase.rpc('xdl_me')
  if (error) {
    return {
      me: null,
      error: /does not exist|schema cache/i.test(error.message)
        ? 'Run supabase/006_xdl_staff_hierarchy.sql in Supabase (SQL Editor) first.'
        : error.message
    }
  }
  return { me: data || null }
}

export async function xdl(fn, args) {
  const { data, error } = await supabase.rpc(fn, args || {})
  if (error) {
    throw new Error(
      /does not exist|schema cache/i.test(error.message)
        ? 'Run the XDL files in supabase/ (004, 005, 006) in Supabase (SQL Editor) first.'
        : error.message
    )
  }
  return data
}
