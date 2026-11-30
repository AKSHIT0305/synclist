import { useState, type FormEvent } from 'react';

import { Button } from '@/ui/Button';
import { CenteredPage } from '@/ui/CenteredPage';
import { TextField } from '@/ui/TextField';

import { useAuthStore } from './authStore';
import { startGoogleSignIn } from './googleSignIn';
import { isValidOtp, parsePhoneNumber, sendPhoneOtp, verifyPhoneOtp } from './phoneOtp';

export function SignInPage({ enablePhoneOtp }: { enablePhoneOtp: boolean }) {
  const signInError = useAuthStore((s) => s.signInError);
  const setSignInError = useAuthStore((s) => s.setSignInError);
  const [pending, setPending] = useState(false);
  const [waitingForBrowser, setWaitingForBrowser] = useState(false);

  async function onGoogle() {
    setPending(true);
    setSignInError(null);
    const error = await startGoogleSignIn();
    setPending(false);
    if (error) setSignInError(error);
    else setWaitingForBrowser(true); // desktop: finish in the browser; web navigates away
  }

  return (
    <CenteredPage title="SyncList" subtitle="Shared to-do lists that stay on your desktop.">
      <Button onClick={onGoogle} loading={pending} data-testid="google-sign-in">
        Continue with Google
      </Button>
      {waitingForBrowser && !signInError && (
        <p className="text-sm text-neutral-600 dark:text-neutral-400" role="status">
          Finish signing in in your browser, then come back here.
        </p>
      )}
      {signInError && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {signInError}
        </p>
      )}
      {enablePhoneOtp && <PhoneSignIn />}
    </CenteredPage>
  );
}

function PhoneSignIn() {
  const [phone, setPhone] = useState('');
  const [e164, setE164] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!e164) {
      const parsed = parsePhoneNumber(phone);
      if (!parsed.ok) return setError(parsed.error);
      setPending(true);
      const sendError = await sendPhoneOtp(parsed.e164);
      setPending(false);
      if (sendError) return setError(sendError);
      setE164(parsed.e164);
      return;
    }
    if (!isValidOtp(code)) return setError('Enter the 6-digit code');
    setPending(true);
    const verifyError = await verifyPhoneOtp(e164, code);
    setPending(false);
    if (verifyError) setError(verifyError);
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-3 border-t border-neutral-200 pt-4 dark:border-neutral-800"
    >
      {e164 ? (
        <TextField
          label="6-digit code"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          error={error}
        />
      ) : (
        <TextField
          label="Phone number"
          type="tel"
          placeholder="+91 98765 43210"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          error={error}
        />
      )}
      <Button type="submit" variant="secondary" loading={pending}>
        {e164 ? 'Verify code' : 'Text me a code'}
      </Button>
    </form>
  );
}
