import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { staffSchema, removeStaffSchema, canRemoveStaff } from './staff-schema';

export const getAccount = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data: verified, error } = await context.supabase.auth.getUser();
  if (error || !verified.user) throw new Error('Please sign in again.');
  const { data: roles, error: roleError } = await context.supabase.from('user_roles').select('role').eq('user_id', context.userId);
  if (roleError) throw new Error('Unable to check account access.');
  const { data: profile } = await context.supabase.from('profiles').select('display_name, job_title').eq('id', context.userId).single();
  return { id: context.userId, email: verified.user.email ?? '', name: profile?.display_name || verified.user.email || 'Staff', jobTitle: profile?.job_title || 'Clinical staff', isAdmin: roles?.some(r => r.role === 'admin') ?? false, hasAccess: Boolean(roles?.length) };
});

export const listStaff = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data: verified } = await context.supabase.auth.getUser();
  const { data: admin, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  if (!verified.user || error || !admin) throw new Error('Administrator access required.');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data, error: listError } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) throw new Error('Unable to load staff accounts.');
  const { data: profiles, error: profileError } = await supabaseAdmin.from('profiles').select('*');
  const { data: roles, error: roleError } = await supabaseAdmin.from('user_roles').select('user_id, role');
  if (profileError || roleError) throw new Error('Unable to load staff details.');
  return data.users.map(user => ({ id: user.id, email: user.email ?? '', name: profiles?.find(p => p.id === user.id)?.display_name || user.email || 'Staff', jobTitle: profiles?.find(p => p.id === user.id)?.job_title || '', role: roles?.some(r => r.user_id === user.id && r.role === 'admin') ? 'admin' : roles?.some(r => r.user_id === user.id) ? 'staff' : 'No access', status: user.last_sign_in_at ? 'Active' : 'Invited' }));
});

export const addStaff = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(input => staffSchema.parse(input)).handler(async ({ data, context }) => {
  const { data: verified } = await context.supabase.auth.getUser();
  const { data: admin, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  if (!verified.user || error || !admin) throw new Error('Administrator access required.');
  const { getRequest } = await import('@tanstack/react-start/server');
  const origin = new URL(getRequest().url).origin;
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: invited, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(data.email, { data: { display_name: data.displayName }, redirectTo: `${origin}/reset-password` });
  if (inviteError || !invited.user) throw new Error('Unable to invite this account. It may already exist.');
  const id = invited.user.id;
  const { error: profileError } = await supabaseAdmin.from('profiles').update({ display_name: data.displayName, job_title: data.jobTitle }).eq('id', id);
  const { error: roleError } = await supabaseAdmin.from('user_roles').insert({ user_id: id, role: data.role });
  if (profileError || roleError) {
    await supabaseAdmin.auth.admin.deleteUser(id);
    throw new Error('Account setup failed. Please retry the invitation.');
  }
  return { ok: true };
});

export const removeStaff = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(input => removeStaffSchema.parse(input)).handler(async ({ data, context }) => {
  const { data: verified } = await context.supabase.auth.getUser();
  const { data: admin, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  if (!verified.user || error || !admin) throw new Error('Administrator access required.');
  if (!canRemoveStaff(context.userId, data.userId)) throw new Error('You cannot remove your own account.');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
  if (deleteError) throw new Error('Unable to remove the account.');
  return { ok: true };
});
