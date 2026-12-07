import { useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
export function SignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return <Button variant="ghost" title="Sign out" aria-label="Sign out" size="icon" onClick={async () => {
    await queryClient.cancelQueries(); queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) { toast.error('Unable to sign out. Please try again.'); return; }
    await navigate({ to: '/auth', replace: true });
  }}><LogOut /></Button>;
}
