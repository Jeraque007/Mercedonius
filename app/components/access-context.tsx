'use client';

/**
 * Access — who may use the interactive features, on the client.
 *
 * The server decides (GET /api/access, checked again on every paid API
 * route); this provider only mirrors the answer so screens can lock their
 * buttons and open the subscribe window. Nothing here can grant access.
 *
 *  - Signed out, or trial over and not subscribed → view only.
 *  - First sign-in starts the 15-day free trial (no card), one per person.
 *  - Monthly ($2.99, renews monthly) or annual ($29.99 once-off) via PayFast.
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient } from '@lib/supabase';
import { readPendingEmail, writePendingEmail } from '@lib/sign-in-code';
import { noAccessMessage, type TrialDenied } from '@lib/trial-guard';
import { SignInCodeForm } from './sign-in-code';
import { PLAN_PRICES_USD, TRIAL_DAYS, type AccessReason, type PlanId, type SubscriptionStatus } from '@lib/access-rules';

export interface AccessInfo {
  signedIn: boolean;
  email: string | null;
  hasAccess: boolean;
  reason: AccessReason;
  trialEndsAt: string | null;
  paidThrough: string | null;
  plan: PlanId | null;
  subscriptionStatus: SubscriptionStatus | null;
  feedUrl: string | null;
  /** Why this account got no free trial, if it got none. */
  trialDenied: TrialDenied | null;
}

interface AccessContextValue extends AccessInfo {
  /** True until the first answer from the server. Locked actions do nothing meanwhile. */
  loading: boolean;
  /** False when this deployment has no Supabase settings (accounts unavailable). */
  configured: boolean;
  refresh: () => Promise<void>;
  /** fetch() with the signed-in user's token attached. */
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  openPaywall: () => void;
  /** Run `action` if the user has access; otherwise open the subscribe window. */
  guard: <A extends unknown[]>(action: (...args: A) => void) => (...args: A) => void;
  startCheckout: (plan: PlanId) => Promise<void>;
  signOut: () => Promise<void>;
}

const SIGNED_OUT: AccessInfo = {
  signedIn: false,
  email: null,
  hasAccess: false,
  reason: 'none',
  trialEndsAt: null,
  paidThrough: null,
  plan: null,
  subscriptionStatus: null,
  feedUrl: null,
  trialDenied: null,
};

const AccessContext = createContext<AccessContextValue | null>(null);

export function useAccess(): AccessContextValue {
  const ctx = useContext(AccessContext);
  if (!ctx) throw new Error('useAccess() must be used inside <AccessProvider>.');
  return ctx;
}

export function AccessProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => getSupabaseClient(), []);
  const [session, setSession] = useState<Session | null>(null);
  const [info, setInfo] = useState<AccessInfo>(SIGNED_OUT);
  const [loading, setLoading] = useState(true);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const sessionRef = useRef<Session | null>(null);
  sessionRef.current = session;

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (!data.session) setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => subscription.unsubscribe();
  }, [supabase]);

  const authFetch = useCallback(async (input: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    const token = sessionRef.current?.access_token;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return fetch(input, { ...init, headers });
  }, []);

  const refresh = useCallback(async () => {
    if (!sessionRef.current) {
      setInfo(SIGNED_OUT);
      setLoading(false);
      return;
    }
    try {
      const res = await authFetch('/api/access', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setInfo({ ...SIGNED_OUT, ...data });
      } else {
        setInfo({ ...SIGNED_OUT, signedIn: true, email: sessionRef.current.user.email ?? null });
      }
    } catch {
      setInfo({ ...SIGNED_OUT, signedIn: true, email: sessionRef.current.user.email ?? null });
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  const accessToken = session?.access_token ?? null;
  useEffect(() => {
    void refresh();
  }, [accessToken, refresh]);

  const openPaywall = useCallback(() => setPaywallOpen(true), []);

  const hasAccess = info.hasAccess;
  const guard = useCallback(
    <A extends unknown[]>(action: (...args: A) => void) =>
      (...args: A) => {
        if (loading) return;
        if (hasAccess) action(...args);
        else setPaywallOpen(true);
      },
    [hasAccess, loading],
  );

  const startCheckout = useCallback(async (plan: PlanId) => {
    if (!sessionRef.current) {
      setPaywallOpen(true);
      return;
    }
    const res = await authFetch('/api/payfast/initiate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: plan }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.fields || !data?.action) {
      throw new Error(data?.error ?? 'Payment could not be started. Please try again.');
    }
    submitPayFastForm(data.fields, data.action);
  }, [authFetch]);

  const signOut = useCallback(async () => {
    await supabase?.auth.signOut();
    setInfo(SIGNED_OUT);
  }, [supabase]);

  const value: AccessContextValue = {
    ...info,
    loading,
    configured: Boolean(supabase),
    refresh,
    authFetch,
    openPaywall,
    guard,
    startCheckout,
    signOut,
  };

  return (
    <AccessContext.Provider value={value}>
      {children}
      {paywallOpen && <Paywall onClose={() => setPaywallOpen(false)} />}
    </AccessContext.Provider>
  );
}

function submitPayFastForm(fields: Record<string, string>, action: string) {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = action;
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}

export function formatAccessDate(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

export function daysLeft(iso: string | null, now = new Date()): number {
  if (!iso) return 0;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now.getTime()) / 86_400_000));
}

// ── Subscribe / sign-in window ───────────────────────────────

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 10000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '1rem',
  background: 'rgba(4, 7, 18, 0.85)',
  backdropFilter: 'blur(4px)',
};

const panelStyle: React.CSSProperties = {
  width: 'min(100%, 26rem)',
  padding: '1.5rem',
  border: '1.5px solid #D4AF37',
  borderRadius: 12,
  background: '#0a0c1a',
  color: '#e2e8f0',
  boxShadow: '0 20px 60px rgba(0,0,0,0.7)',
};

const goldButton: React.CSSProperties = {
  width: '100%',
  padding: '0.75rem 1rem',
  background: '#D4AF37',
  color: '#05070e',
  border: 'none',
  borderRadius: 6,
  fontWeight: 700,
  cursor: 'pointer',
  fontSize: '0.95rem',
};

const outlineButton: React.CSSProperties = {
  ...goldButton,
  background: 'transparent',
  color: '#f0d060',
  border: '1.5px solid #D4AF37',
};

function Paywall({ onClose }: { onClose: () => void }) {
  const access = useAccess();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div style={overlayStyle} role="presentation" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="paywall-title"
        style={panelStyle}
        onClick={(event) => event.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: '1rem' }}>
          <h2 id="paywall-title" style={{ margin: 0, color: '#D4AF37', fontSize: '1.15rem' }}>
            {access.signedIn ? 'Unlock Mercedonius' : `Start your ${TRIAL_DAYS}-day free trial`}
          </h2>
          <button ref={closeRef} type="button" className="nav-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {!access.configured ? (
          <p style={{ color: '#fca5a5', fontSize: '0.9rem' }}>
            Accounts are not available on this deployment yet.
          </p>
        ) : access.signedIn ? (
          <PlanChoice />
        ) : (
          <SignInForm />
        )}
      </section>
    </div>
  );
}

function SignInForm() {
  const [email, setEmail] = useState('');
  // The address a code was sent to. Survives the phone closing the app meanwhile.
  const [sentTo, setSentTo] = useState<string | null>(() => readPendingEmail());
  const [status, setStatus] = useState<'idle' | 'sending'>('idle');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setStatus('sending');
    setError(null);
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: email.trim(),
    });
    setStatus('idle');
    if (authError) {
      setError(`Could not send the sign-in code: ${authError.message}`);
      return;
    }
    writePendingEmail(email.trim());
    setSentTo(email.trim());
  };

  if (sentTo) return <SignInCodeForm email={sentTo} onRestart={() => setSentTo(null)} />;

  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.75rem' }}>
      <p style={{ margin: 0, color: '#cbd5e1', fontSize: '0.9rem', lineHeight: 1.5 }}>
        You can look around freely. To click into days, use the sundial, get daily phone reminders
        and more, sign in with your email. You get {TRIAL_DAYS} days of full access, with no card needed.
        One free trial per person. To check this, we keep a scrambled record of your email, device
        and internet connection. <a href="/terms#free-trial" style={{ color: '#D4AF37' }}>Details</a>
      </p>
      <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
        Email address
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          style={{
            display: 'block',
            width: '100%',
            marginTop: '0.3rem',
            padding: '0.55rem 0.75rem',
            background: '#0f172a',
            border: '1px solid #475569',
            borderRadius: 6,
            color: '#e2e8f0',
            fontSize: '0.95rem',
          }}
        />
      </label>
      {error && <p role="alert" style={{ margin: 0, color: '#fca5a5', fontSize: '0.85rem' }}>{error}</p>}
      <button type="submit" style={goldButton} disabled={status === 'sending'}>
        {status === 'sending' ? 'Sending code…' : 'Email me a sign-in code'}
      </button>
    </form>
  );
}

function PlanChoice() {
  const access = useAccess();
  const [busy, setBusy] = useState<PlanId | null>(null);
  const [error, setError] = useState<string | null>(null);

  const choose = async (plan: PlanId) => {
    setBusy(plan);
    setError(null);
    try {
      await access.startCheckout(plan);
    } catch (checkoutError) {
      setError(checkoutError instanceof Error ? checkoutError.message : 'Payment could not be started.');
      setBusy(null);
    }
  };

  const monthlyActive = access.plan === 'monthly' && access.subscriptionStatus === 'active';
  let statusLine: string;
  if (access.reason === 'trial') {
    statusLine = `Your free trial runs until ${formatAccessDate(access.trialEndsAt)}. Subscribe any time to keep access afterwards.`;
  } else if (access.reason === 'subscription') {
    statusLine = monthlyActive
      ? 'Your monthly subscription is active.'
      : `You have access until ${formatAccessDate(access.paidThrough)}.`;
  } else {
    statusLine = `${noAccessMessage(access.trialDenied)} Choose a plan to unlock everything.`;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.75rem' }}>
      <p style={{ margin: 0, color: '#cbd5e1', fontSize: '0.9rem', lineHeight: 1.5 }}>{statusLine}</p>
      {!monthlyActive && (
        <>
          <button type="button" style={outlineButton} disabled={busy !== null} onClick={() => void choose('monthly')}>
            {busy === 'monthly' ? 'Opening PayFast…' : `Monthly — $${PLAN_PRICES_USD.monthly} a month`}
            <span style={{ display: 'block', fontWeight: 400, fontSize: '0.75rem', marginTop: '0.2rem' }}>
              Renews every month until you cancel
            </span>
          </button>
          <button type="button" style={goldButton} disabled={busy !== null} onClick={() => void choose('annual')}>
            {busy === 'annual' ? 'Opening PayFast…' : `Annual — $${PLAN_PRICES_USD.annual} once-off`}
            <span style={{ display: 'block', fontWeight: 400, fontSize: '0.75rem', marginTop: '0.2rem' }}>
              12 months of access, no renewal
            </span>
          </button>
          <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.75rem' }}>
            Prices in US dollars, charged in rand by PayFast at the day’s exchange rate.
          </p>
        </>
      )}
      {monthlyActive && <CancelSubscription />}
      {error && <p role="alert" style={{ margin: 0, color: '#fca5a5', fontSize: '0.85rem' }}>{error}</p>}
      <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.8rem' }}>
        Signed in as {access.email}.{' '}
        <button
          type="button"
          onClick={() => void access.signOut()}
          style={{ background: 'none', border: 'none', color: '#D4AF37', textDecoration: 'underline', cursor: 'pointer', padding: 0, fontSize: '0.8rem' }}
        >
          Sign out
        </button>
      </p>
    </div>
  );
}

/** One-line status bar: trial days left, view-only notice, or nothing for subscribers. */
export function AccessBanner() {
  const access = useAccess();
  if (access.loading || access.reason === 'subscription') return null;

  const text = access.reason === 'trial'
    ? `Free trial: ${daysLeft(access.trialEndsAt)} day${daysLeft(access.trialEndsAt) === 1 ? '' : 's'} left`
    : access.signedIn
      ? `View only. ${noAccessMessage(access.trialDenied)}`
      : `View only — sign in for a ${TRIAL_DAYS}-day free trial`;
  const action = access.reason === 'trial' ? 'See plans' : access.signedIn ? 'Subscribe' : 'Start free trial';

  return (
    <div
      role="status"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
        flexWrap: 'wrap',
        width: '100%',
        maxWidth: 640,
        margin: '0 auto 1rem',
        padding: '0.6rem 0.9rem',
        border: '1px solid rgba(212,175,55,0.45)',
        borderRadius: 8,
        background: 'rgba(212,175,55,0.08)',
        color: '#f0d060',
        fontSize: '0.875rem',
      }}
    >
      <span>{text}</span>
      <button type="button" className="nav-btn" onClick={access.openPaywall}>
        {action}
      </button>
    </div>
  );
}

/**
 * Show `children` to users with access; everyone else sees a short locked
 * notice with a button that opens the subscribe window.
 */
export function LockedFeature({ title, children }: { title: string; children: React.ReactNode }) {
  const access = useAccess();
  if (access.loading) return null;
  if (access.hasAccess) return <>{children}</>;
  return (
    <div
      style={{
        padding: '1rem',
        border: '1px dashed rgba(212,175,55,0.5)',
        borderRadius: 10,
        background: 'rgba(15, 23, 42, 0.6)',
        color: '#cbd5e1',
        fontSize: '0.9rem',
      }}
    >
      <p style={{ margin: '0 0 0.6rem' }}>
        🔒 {title} is part of full access.{' '}
        {access.signedIn ? 'Subscribe to unlock it.' : `Sign in for a ${TRIAL_DAYS}-day free trial.`}
      </p>
      <button type="button" className="nav-btn" onClick={access.openPaywall}>
        {access.signedIn ? 'See plans' : 'Start free trial'}
      </button>
    </div>
  );
}

/** Two-step cancel for an active monthly subscription. */
function CancelSubscription() {
  const access = useAccess();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cancel = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await access.authFetch('/api/subscription/cancel', { method: 'POST' });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? 'Could not cancel the subscription.');
      await access.refresh();
      setConfirming(false);
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : 'Could not cancel the subscription.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ fontSize: '0.85rem', color: '#cbd5e1' }}>
      {!confirming ? (
        <button type="button" className="nav-btn" onClick={() => setConfirming(true)}>
          Cancel monthly subscription
        </button>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <p style={{ margin: 0 }}>
            PayFast will stop charging you. You keep full access until{' '}
            {formatAccessDate(access.paidThrough)}.
          </p>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button type="button" className="nav-btn" disabled={busy} onClick={() => void cancel()}>
              {busy ? 'Cancelling…' : 'Yes, cancel'}
            </button>
            <button type="button" className="nav-btn" disabled={busy} onClick={() => setConfirming(false)}>
              Keep subscription
            </button>
          </div>
        </div>
      )}
      {error && <p role="alert" style={{ margin: '0.5rem 0 0', color: '#fca5a5' }}>{error}</p>}
    </div>
  );
}

/** Settings → Account: plan status, cancel, personal phone-calendar link. */
export function AccountSection() {
  const access = useAccess();
  const [copied, setCopied] = useState(false);
  if (access.loading) return null;

  if (!access.signedIn) {
    return (
      <div style={{ color: '#cbd5e1', fontSize: '0.9rem' }}>
        <p style={{ margin: '0 0 0.75rem' }}>
          You are browsing in view-only mode. Sign in for a {TRIAL_DAYS}-day free trial with full access.
        </p>
        <button type="button" className="nav-btn" onClick={access.openPaywall}>Start free trial</button>
      </div>
    );
  }

  const monthlyActive = access.plan === 'monthly' && access.subscriptionStatus === 'active';
  let status: string;
  if (access.reason === 'trial') {
    status = `Free trial until ${formatAccessDate(access.trialEndsAt)}.`;
  } else if (access.reason === 'subscription') {
    status = monthlyActive
      ? `Monthly subscription, renews monthly. Paid through ${formatAccessDate(access.paidThrough)}.`
      : access.plan === 'monthly'
        ? `Monthly subscription cancelled. Access until ${formatAccessDate(access.paidThrough)}.`
        : `Annual access until ${formatAccessDate(access.paidThrough)}.`;
  } else {
    status = access.paidThrough
      ? 'View only. Your subscription has ended.'
      : `View only. ${noAccessMessage(access.trialDenied)}`;
  }

  const webcalUrl = access.feedUrl ? access.feedUrl.replace(/^https?:/, 'webcal:') : null;
  const copyFeed = async () => {
    if (!access.feedUrl) return;
    try {
      await navigator.clipboard.writeText(access.feedUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — the link is shown for manual copying */
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', color: '#cbd5e1', fontSize: '0.9rem' }}>
      <p style={{ margin: 0 }}>Signed in as <strong style={{ color: '#f0d060' }}>{access.email}</strong>.</p>
      <p role="status" style={{ margin: 0 }}>{status}</p>
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {!monthlyActive && (
          <button type="button" className="nav-btn" onClick={access.openPaywall}>
            {access.reason === 'none' ? 'Subscribe' : 'See plans'}
          </button>
        )}
        <button type="button" className="nav-btn" onClick={() => void access.signOut()}>Sign out</button>
      </div>
      {monthlyActive && <CancelSubscription />}
      {access.feedUrl && webcalUrl && (
        <div>
          <h3 style={{ margin: '0.5rem 0 0.35rem', color: '#fbbf24', fontSize: '1rem' }}>Phone calendar</h3>
          <p style={{ margin: '0 0 0.5rem' }}>
            Add Mercedonius dates to your phone’s calendar. This link is personal: keep it to yourself.
            It stops updating if your access ends.
          </p>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <a className="nav-btn" href={webcalUrl}>Add to calendar</a>
            <button type="button" className="nav-btn" onClick={() => void copyFeed()}>
              {copied ? 'Link copied' : 'Copy link'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
