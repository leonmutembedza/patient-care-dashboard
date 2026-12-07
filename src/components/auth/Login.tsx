import { useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Activity, ArrowRight, Eye, EyeOff, LockKeyhole, LoaderCircle } from 'lucide-react';
import { LovableMark } from '@lovable.dev/cloud-auth-js/react';
import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/monitoring/ThemeToggle';

export function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false); const [busy, setBusy] = useState(false);
  const [reset, setReset] = useState(false); const [message, setMessage] = useState('');
  useEffect(() => { void supabase.auth.getUser().then(({ data }) => { if (data.user) void navigate({ to: '/monitoring', replace: true }); }); }, [navigate]);
  const oauth = async (provider: 'google' | 'lovable') => {
    setBusy(true); setMessage('');
    try { const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: `${window.location.origin}/auth` });
      if (result.error) setMessage('Sign-in could not be completed. Please try again.');
      else if (!result.redirected) await navigate({ to: '/monitoring', replace: true });
    } catch { setMessage('Sign-in could not be completed. Please try again.'); } finally { setBusy(false); }
  };
  return <div className="flex min-h-screen flex-col bg-background text-foreground">
    <header className="flex h-20 items-center justify-between border-b border-border px-6 sm:px-10"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground"><Activity /></span><span className="text-xl font-semibold">PMS <span className="ml-2 hidden text-sm font-normal text-muted-foreground sm:inline">Patient Monitor</span></span></div><ThemeToggle /></header>
    <main className="flex flex-1 items-center justify-center px-6 py-12"><div className="w-full max-w-sm">
      <span className="mb-6 flex h-12 w-12 items-center justify-center rounded-md border border-border bg-card text-primary"><LockKeyhole /></span>
      <p className="mb-2 text-xs font-medium uppercase text-muted-foreground">Clinical workspace</p>
      <h1 className="text-3xl font-semibold">{reset ? 'Reset your password' : 'Staff sign-in'}</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">{reset ? 'Enter your work email to receive a secure reset link.' : 'Sign in to your patient monitoring workspace.'}</p>
      <form className="mt-8 space-y-5" onSubmit={async event => {
        event.preventDefault(); setBusy(true); setMessage('');
        try {
          if (reset) { const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` }); setMessage(error ? 'Unable to send a reset link. Please try again.' : 'If this account exists, a reset link will arrive by email.'); }
          else { const { error } = await supabase.auth.signInWithPassword({ email, password }); if (error) setMessage('Email or password is incorrect.'); else await navigate({ to: '/monitoring', replace: true }); }
        } catch { setMessage('Unable to connect. Please try again.'); } finally { setBusy(false); }
      }}>
        <label className="block text-sm font-medium">Work email<input type="email" required maxLength={254} autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} className="mt-2 h-12 w-full rounded-md border border-input bg-card px-3 text-sm" placeholder="you@hospital.org" /></label>
        {!reset && <label className="block text-sm font-medium">Password<div className="relative mt-2"><input type={visible ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} className="h-12 w-full rounded-md border border-input bg-card pl-3 pr-12 text-sm" /><Button variant="ghost" size="icon" type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(v => !v)} className="absolute right-1 top-1.5">{visible ? <EyeOff /> : <Eye />}</Button></div></label>}
        {message && <p role="status" className="text-sm text-foreground">{message}</p>}
        <Button type="submit" disabled={busy} className="h-12 w-full">{busy ? <LoaderCircle className="animate-spin" /> : null}{reset ? 'Send reset link' : 'Sign in'}{!busy && <ArrowRight />}</Button>
      </form>
      <Button variant="link" type="button" className="mt-2 px-0" onClick={() => { setReset(v => !v); setMessage(''); }}>{reset ? 'Back to sign-in' : 'Forgot password?'}</Button>
      {!reset && <><div className="my-6 flex items-center gap-4 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or continue with<span className="h-px flex-1 bg-border" /></div><div className="space-y-3"><Button variant="outline" className="h-12 w-full" disabled={busy} onClick={() => void oauth('google')}><svg aria-hidden="true" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>Continue with Google</Button><Button variant="outline" className="h-12 w-full" disabled={busy} onClick={() => void oauth('lovable')}><LovableMark />Continue with Lovable</Button></div></>}
      <p className="mt-8 border-t border-border pt-5 text-xs leading-5 text-muted-foreground">Staff access is managed by your administrator.</p>
    </div></main><footer className="px-6 pb-6 text-center text-xs text-muted-foreground">PMS · Clinical Patient Monitoring</footer>
  </div>;
}
