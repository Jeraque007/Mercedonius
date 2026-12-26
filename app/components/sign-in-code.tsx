'use client';

import React, { useState } from 'react';
import { getSupabaseClient } from '@lib/supabase';
import { cleanCode, isCompleteCode, writePendingEmail } from '@lib/sign-in-code';

/**
 * Type the emailed code here. Unlike a link, which signs in whichever browser
 * the mail app happens to open, a code signs in this app on this device.
 */
export function SignInCodeForm({ email, onRestart }: { email: string; onRestart: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'checking' | 'sending' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const verify = async (event: React.FormEvent) => {
    event.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !isCompleteCode(code)) return;
    setBusy('checking');
    setError(null);
    setNotice(null);
    const { error: verifyError } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
    setBusy(null);
    if (verifyError) {
      setError(
        verifyError.code === 'otp_expired'
          ? 'That code is wrong or has expired. Check the newest email, or send a new code.'
          : `Could not sign you in: ${verifyError.message}`,
      );
      return;
    }
    writePendingEmail(null);
    // The access provider hears about the new session and updates the screen.
  };

  const resend = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setBusy('sending');
    setError(null);
    setNotice(null);
    const { error: sendError } = await supabase.auth.signInWithOtp({ email });
    setBusy(null);
    if (sendError) {
      setError(`Could not send a new code: ${sendError.message}`);
      return;
    }
    writePendingEmail(email);
    setCode('');
    setNotice('New code sent. Use the newest email.');
  };

  const textButton: React.CSSProperties = {
    background: 'none', border: 'none', color: '#D4AF37', textDecoration: 'underline',
    cursor: 'pointer', padding: '0.5rem 0', fontSize: '0.875rem',
  };

  return (
    <form onSubmit={verify} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.75rem', maxWidth: 360 }}>
      <p role="status" style={{ margin: 0, color: '#cbd5e1', fontSize: '0.9rem', lineHeight: 1.5 }}>
        We sent a sign-in code to <strong style={{ color: '#f0d060', overflowWrap: 'anywhere' }}>{email}</strong>.
        Type it here. If you can’t see the email, check your junk folder.
      </p>
      <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
        Code from the email
        <input
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          value={code}
          onChange={(event) => {
            setCode(cleanCode(event.target.value));
            setError(null);
          }}
          style={{
            display: 'block', width: '100%', marginTop: '0.3rem', padding: '0.6rem 0.75rem',
            background: '#0f172a', border: '1px solid #475569', borderRadius: 6, color: '#e2e8f0',
            fontSize: '1.4rem', letterSpacing: '0.2em', textAlign: 'center',
          }}
        />
      </label>
      {error && <p role="alert" style={{ margin: 0, color: '#fca5a5', fontSize: '0.85rem' }}>{error}</p>}
      {notice && <p role="status" style={{ margin: 0, color: '#fcd34d', fontSize: '0.85rem' }}>{notice}</p>}
      <button
        type="submit"
        disabled={busy !== null || !isCompleteCode(code)}
        style={{
          width: '100%', padding: '0.75rem 1rem', background: '#D4AF37', color: '#05070e', border: 'none',
          borderRadius: 6, fontWeight: 700, fontSize: '0.95rem', cursor: 'pointer',
          opacity: busy !== null || !isCompleteCode(code) ? 0.55 : 1,
        }}
      >
        {busy === 'checking' ? 'Signing in…' : 'Sign in'}
      </button>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <button type="button" style={textButton} disabled={busy !== null} onClick={() => void resend()}>
          {busy === 'sending' ? 'Sending…' : 'Send a new code'}
        </button>
        <button
          type="button"
          style={textButton}
          disabled={busy !== null}
          onClick={() => {
            writePendingEmail(null);
            onRestart();
          }}
        >
          Use another email
        </button>
      </div>
    </form>
  );
}
