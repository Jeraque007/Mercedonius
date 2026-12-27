'use client';

/**
 * Official Email Address (under My Sky)
 * ======================================
 * A real, authentic email address used to sign in, save birth details and
 * send the yearly birthday email. Generic or fictitious addresses are rejected.
 */

import React, { useEffect, useState } from 'react';
import { getSupabaseClient } from '@lib/supabase';
import { saveUserProfile } from '@lib/user-profile';
import { emailDomain, writePendingEmail } from '@lib/sign-in-code';
import { SignInCodeForm } from './sign-in-code';

const GENERIC_OR_FICTITIOUS_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'example.edu',
  'example.co',
  'test.com',
  'test.org',
  'mailinator.com',
  'guerrillamail.com',
  '10minutemail.com',
  'yopmail.com',
  'tempmail.com',
  'temp-mail.org',
  'fakeinbox.com',
  'dispostable.com',
  'maildrop.cc',
  'trashmail.com',
  'getnada.com',
]);

const EMAIL_FORMAT = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function looksGenericOrFictitious(email: string): boolean {
  if (!EMAIL_FORMAT.test(email.trim())) return true;
  const domain = emailDomain(email);
  if (GENERIC_OR_FICTITIOUS_DOMAINS.has(domain)) return true;
  if (domain.endsWith('.test') || domain.endsWith('.invalid') || domain.endsWith('.localhost'))
    return true;
  return domain.includes('example');
}

/** Switches the yearly birthday email on or off for the signed-in account. */
function BirthdayEmailChoice() {
  const [on, setOn] = useState<boolean | null>(null);
  const [problem, setProblem] = useState(false);

  useEffect(() => {
    void (async () => {
      const supabase = getSupabaseClient();
      const id = (await supabase?.auth.getSession())?.data.session?.user.id;
      if (!supabase || !id) return;
      const { data, error } = await supabase.from('users').select('birthday_email').eq('id', id).maybeSingle();
      // No row yet means the default, which is on.
      if (!error) setOn(data?.birthday_email ?? true);
    })();
  }, []);

  const change = async (next: boolean) => {
    setOn(next);
    setProblem(false);
    const supabase = getSupabaseClient();
    const id = (await supabase?.auth.getSession())?.data.session?.user.id;
    const { data, error } = supabase && id
      ? await supabase.from('users').update({ birthday_email: next }).eq('id', id).select('id').maybeSingle()
      : { data: null, error: true };
    if (error || !data) {
      setOn(!next);
      setProblem(true);
    }
  };

  if (on === null) return null;
  return (
    <div style={{ margin: '0.75rem 0' }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minHeight: 44, color: '#e2e8f0', cursor: 'pointer' }}>
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => void change(e.target.checked)}
          style={{ width: 20, height: 20, accentColor: '#fbbf24' }}
        />
        Email me on my birthday
      </label>
      {problem && <p role="alert" style={{ color: '#f87171', fontSize: '0.875rem', margin: 0 }}>That was not saved. Please try again.</p>}
    </div>
  );
}

export function OfficialEmailSection() {
  const [email, setEmail] = useState('');
  const [confirm, setConfirm] = useState('');
  const [emailOnFile, setEmailOnFile] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'saving' | 'awaiting_confirmation' | 'saved' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const loadEmail = async (userId: string, userEmail: string) => {
      setSignedInEmail(userEmail);
      setEmail(userEmail);
      const saveError = await saveUserProfile(supabase, userId, userEmail, {});
      if (saveError) {
        setStatus('error');
        setError(`Could not save your email to your profile: ${saveError.message}`);
        return;
      }
      setEmailOnFile(userEmail);
      setEmail(userEmail);
      setStatus('saved');
      setNotice(null);
    };

    void supabase.auth.getSession().then(({ data, error: authError }) => {
      if (authError) {
        setError(`Could not check sign-in status: ${authError.message}`);
        return;
      }
      const user = data.session?.user;
      if (user?.email) void loadEmail(user.id, user.email);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user.email) {
        window.setTimeout(() => void loadEmail(session.user.id, session.user.email!), 0);
      } else {
        setSignedInEmail(null);
        setEmailOnFile(null);
        setStatus('idle');
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!email.trim()) {
      setError('An email address is required.');
      return;
    }
    if (!EMAIL_FORMAT.exec(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (looksGenericOrFictitious(email.trim())) {
      setError(
        'Please enter a real, authentic email address — generic or fictitious addresses are not accepted.',
      );
      return;
    }
    if (confirm.trim() !== email.trim()) {
      setError('The confirmation does not match the email address.');
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setStatus('error');
      setError('Supabase is not configured for this deployment. Your email has not been saved.');
      return;
    }

    setStatus('saving');
    setError(null);
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: email.trim(),
    });
    if (authError) {
      setStatus('error');
      setError(`Could not send the sign-in code: ${authError.message}`);
      return;
    }

    setStatus('awaiting_confirmation');
    setConfirm('');
    writePendingEmail(email.trim());
  };

  return (
    <div style={{ marginBottom: '1rem' }}>
      <h2
        style={{
          color: '#fbbf24',
          margin: '0 0 0.75rem',
          fontSize: '1.1rem',
        }}
      >
        Official Email Address
      </h2>
      <p style={{ color: '#94a3b8', fontSize: '0.875rem', marginBottom: '0.75rem' }}>
        Sign in with your email to save your birth details. Once a year, on
        your birthday, we email you your date in both calendars.
      </p>
      {emailOnFile && (
        <p style={{ color: '#cbd5e1', fontSize: '0.9rem', marginBottom: '0.75rem' }}>
          On file:{' '}
          <strong style={{ color: '#f0d060' }}>{emailOnFile}</strong>
        </p>
      )}
      {signedInEmail && (
        <p style={{ color: '#94a3b8', fontSize: '0.85rem' }}>
          Signed in as {signedInEmail}
        </p>
      )}
      {signedInEmail && <BirthdayEmailChoice />}
      {status === 'awaiting_confirmation' ? (
        <SignInCodeForm email={email.trim()} onRestart={() => setStatus('idle')} />
      ) : (
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', maxWidth: 360 }}>
        <input
          type="email"
          placeholder="you@yourdomain.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setStatus('idle');
            setError(null);
            setNotice(null);
          }}
          required
          style={{
            width: '100%',
            padding: '0.5rem 0.75rem',
            background: '#0f172a',
            border: '1px solid #475569',
            borderRadius: '6px',
            color: '#e2e8f0',
            fontSize: '0.9rem',
          }}
        />
        <input
          type="email"
          placeholder="Confirm email address"
          value={confirm}
          onChange={(e) => {
            setConfirm(e.target.value);
            setStatus('idle');
            setError(null);
            setNotice(null);
          }}
          required
          style={{
            width: '100%',
            padding: '0.5rem 0.75rem',
            background: '#0f172a',
            border: '1px solid #475569',
            borderRadius: '6px',
            color: '#e2e8f0',
            fontSize: '0.9rem',
          }}
        />
        {error && (
          <p style={{ color: '#f87171', fontSize: '0.8rem', margin: 0 }}>{error}</p>
        )}
        {notice && (
          <p role="status" style={{ color: '#fbbf24', fontSize: '0.8rem', margin: 0 }}>{notice}</p>
        )}
        <button
          type="submit"
          disabled={status === 'saving'}
          style={{
            padding: '0.6rem 1rem',
            background: status === 'saved' ? '#334155' : '#fbbf24',
            color: status === 'saved' ? '#e2e8f0' : '#0f172a',
            border: 'none',
            borderRadius: '6px',
            fontWeight: 700,
            cursor: status === 'saving' ? 'default' : 'pointer',
            fontSize: '0.9rem',
          }}
        >
          {status === 'saving' ? 'Sending code…' : status === 'saved' ? 'Verified and saved' : 'Verify and save email'}
        </button>
        {status === 'saved' && (
          <p style={{ color: '#4ade80', fontSize: '0.85rem', margin: 0 }}>
            Verified and saved to your Supabase profile.
          </p>
        )}
      </form>
      )}
    </div>
  );
}
