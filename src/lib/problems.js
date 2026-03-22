import { supabase } from './supabase.js';

export async function getProblems(filters = {}) {
  let query = supabase
    .from('problems')
    .select(`
      *,
      reporter:profiles!reporter_id(name, role)
    `)
    .order('created_at', { ascending: false });

  if (filters.category && filters.category !== 'all') {
    query = query.eq('category', filters.category);
  }

  if (filters.status) {
    query = query.eq('status', filters.status);
  }

  if (filters.search) {
    query = query.or(`title.ilike.%${filters.search}%,description.ilike.%${filters.search}%`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function getProblemById(id) {
  const { data, error } = await supabase
    .from('problems')
    .select(`
      *,
      reporter:profiles!reporter_id(name, role),
      comments(
        *,
        user:profiles!user_id(name, role)
      )
    `)
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function createProblem(problemData) {
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) throw new Error('User not authenticated');

  const { data, error } = await supabase
    .from('problems')
    .insert({
      ...problemData,
      reporter_id: user.id
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateProblem(id, updates) {
  const { data, error } = await supabase
    .from('problems')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteProblem(id) {
  const { error } = await supabase
    .from('problems')
    .delete()
    .eq('id', id);

  if (error) throw error;
}

export async function addComment(problemId, content) {
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) throw new Error('User not authenticated');

  const { data, error } = await supabase
    .from('comments')
    .insert({
      problem_id: problemId,
      user_id: user.id,
      content
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export function subscribeToProblemChanges(callback) {
  return supabase
    .channel('problems-changes')
    .on('postgres_changes',
      { event: '*', schema: 'public', table: 'problems' },
      callback
    )
    .subscribe();
}
