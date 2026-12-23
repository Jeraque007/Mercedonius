'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAccess } from '../../components/access-context';

type Phase = 'verifying' | 'verified' | 'pending' | 'failed' | 'signed_out';

/**
 * PaymentSuccessPage — where PayFast sends the buyer back after paying.
 *
 * Returning here does NOT unlock anything. Access is granted only by the
 * verified PayFast notification (/api/payfast/notify). This page polls
 * /api/payment/verify for the signed-in user's payment and reports what
 * the server has recorded. PayFast's notification can lag behind the
 * redirect, so after about a minute it says "still confirming" instead of
 * claiming failure.
 */
export default function PaymentSuccessPage() {
  const router = useRouter();
  const access = useAccess();
  const [phase, setPhase] = useState<Phase>('verifying');
  const { authFetch, refresh, loading: accessLoading, signedIn } = access;

  useEffect(() => {
    if (accessLoading) return;
    if (!signedIn) {
      setPhase('signed_out');
      return;
    }
    const paymentId = new URLSearchParams(window.location.search).get('paymentId');
    if (!paymentId) {
      setPhase('failed');
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    const MAX_ATTEMPTS = 30; // ~60 seconds

    const poll = async () => {
      attempts += 1;
      try {
        const res = await authFetch(`/api/payment/verify?paymentId=${encodeURIComponent(paymentId)}`, {
          cache: 'no-store',
        });
        const data = res.ok ? await res.json() : null;
        if (cancelled) return;
        if (data?.verified) {
          setPhase('verified');
          await refresh();
          timer = setTimeout(() => router.replace('/calendar'), 1500);
          return;
        }
        if (data?.status === 'failed' || data?.status === 'cancelled') {
          setPhase('failed');
          return;
        }
      } catch {
        /* network blip — keep retrying */
      }
      if (cancelled) return;
      if (attempts < MAX_ATTEMPTS) timer = setTimeout(poll, 2000);
      else setPhase('pending');
    };

    void poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [accessLoading, signedIn, authFetch, refresh, router]);

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(1200px 800px at 50% 20%, rgba(4,7,18,0.4), transparent 60%)',
        color: '#f0f0f5',
        fontFamily: "'Cinzel', Georgia, 'Times New Roman', serif",
        textAlign: 'center',
        padding: '2rem',
      }}
    >
      <div
        style={{
          fontSize: '3rem',
          marginBottom: '1rem',
          color: phase === 'verified' ? '#4ade80' : phase === 'failed' ? '#f87171' : '#D4AF37',
          letterSpacing: '0.1em',
        }}
      >
        {phase === 'verified' ? '✓' : phase === 'failed' ? '✕' : '⧗'}
      </div>
      <h1
        style={{
          margin: 0,
          marginBottom: '1rem',
          fontSize: '2rem',
          color: '#D4AF37',
          letterSpacing: '0.2em',
          textTransform: 'uppercase',
        }}
      >
        {phase === 'verified'
          ? 'Payment Successful'
          : phase === 'failed'
            ? 'Payment not completed'
            : phase === 'signed_out'
              ? 'Please sign in'
              : 'Confirming your payment…'}
      </h1>
      <p
        style={{
          margin: 0,
          marginBottom: '2rem',
          fontSize: '1.1rem',
          color: 'rgba(240,240,245,0.8)',
        }}
      >
        {phase === 'verifying'
          ? 'Waiting for PayFast to confirm your payment…'
          : phase === 'verified'
            ? 'Your Mercedonius access is active. Taking you to the calendar…'
            : phase === 'pending'
              ? 'PayFast has not confirmed the payment yet. This can take a few minutes. Your access unlocks automatically once it does; you can keep using the calendar meanwhile.'
              : phase === 'signed_out'
                ? 'Sign in with the same email you paid with to see your access.'
                : 'PayFast reported that this payment did not go through. You have not been charged for it.'}
      </p>

      {phase === 'failed' && (
        <Link
          href="/"
          style={{
            display: 'inline-block',
            background: 'linear-gradient(135deg, rgba(212,175,55,0.25), rgba(212,175,55,0.1))',
            border: '1.5px solid #f0d060',
            color: '#fff',
            padding: '0.85rem 2rem',
            fontSize: '1rem',
            fontWeight: 700,
            letterSpacing: '0.15em',
            textTransform: 'uppercase',
            borderRadius: '6px',
            textDecoration: 'none',
            transition: 'all 0.3s ease',
            marginBottom: '1rem',
          }}
        >
          Try Again
        </Link>
      )}

      <Link
        href="/calendar"
        style={{
          display: 'inline-block',
          background: 'linear-gradient(135deg, rgba(212,175,55,0.25), rgba(212,175,55,0.1))',
          border: '1.5px solid #f0d060',
          color: '#fff',
          padding: '0.85rem 2rem',
          fontSize: '1rem',
          fontWeight: 700,
          letterSpacing: '0.15em',
          textTransform: 'uppercase',
          borderRadius: '6px',
          textDecoration: 'none',
          transition: 'all 0.3s ease',
        }}
      >
        Enter the Calendar
      </Link>
    </div>
  );
}