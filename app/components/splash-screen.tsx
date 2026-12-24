'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAccess } from './access-context';
import { PLAN_PRICES_USD, TRIAL_DAYS } from '@lib/access-rules';

const FONT_700_URL = '/scratch/cinzel-700.woff2';
const FONT_900_URL = '/scratch/cinzel-900.woff2';
const FONT_FAMILY = 'Cinzel';
const FALLBACK = "Georgia, 'Times New Roman', serif";

export function SplashScreen() {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [fontsReady, setFontsReady] = useState(false);

  useEffect(() => {
    const loadFonts = async () => {
      try {
        const f700 = new FontFace(FONT_FAMILY, `url(${FONT_700_URL})`, { weight: '700', style: 'normal' });
        const f900 = new FontFace(FONT_FAMILY, `url(${FONT_900_URL})`, { weight: '900', style: 'normal' });
        await Promise.all([f700.load(), f900.load()]);
        document.fonts.add(f700);
        document.fonts.add(f900);
      } catch { /* Fonts unavailable � CSS fallback handles it */ } finally {
        setFontsReady(true);
      }
    };
    loadFonts();
  }, []);

  useEffect(() => {
    if (!canvasRef.current || !fontsReady) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let rafId: number;

    const draw = () => {
      const W = canvas.width;
      const H = canvas.height;
      const S = Math.min(W, H);
      ctx.clearRect(0, 0, W, H);

      // Gradient block at top
      const tg = ctx.createLinearGradient(0, 0, 0, 0.24 * H);
      tg.addColorStop(0, 'rgba(4, 7, 18, 0.65)');
      tg.addColorStop(1, 'rgba(4, 7, 18, 0)');
      ctx.fillStyle = tg;
      ctx.fillRect(0, 0, W, 0.24 * H);

      // Bottom gradient
      const b1 = ctx.createLinearGradient(0, 0.68 * H, 0, H);
      b1.addColorStop(0, 'transparent');
      b1.addColorStop(1, 'rgba(4, 7, 18, 0.60)');
      ctx.fillStyle = b1;
      ctx.fillRect(0, 0.68 * H, W, H * 0.32);

      // Second bottom gradient
      const b2 = ctx.createLinearGradient(0, 0.70 * H, 0, H);
      b2.addColorStop(0, 'transparent');
      b2.addColorStop(1, 'rgba(4, 7, 18, 0.30)');
      ctx.fillStyle = b2;
      ctx.fillRect(0, 0.70 * H, W, H * 0.30);

      // Cinematic shimmer
      const t = Date.now() / 5000;
      const glow = 0.08 + 0.03 * Math.sin(t * 1.3);
      const shimmer = ctx.createLinearGradient(0, 0, W, H);
      shimmer.addColorStop(0, 'rgba(255,255,255,0)');
      shimmer.addColorStop(0.4, 'rgba(255,255,255,0)');
      shimmer.addColorStop(1, 'rgba(255,255,255,' + glow + ')');
      ctx.fillStyle = shimmer;
      ctx.fillRect(0, 0, W, H);

      // Ambient light sweep
      const sweep = ctx.createLinearGradient(W, 0, 0, H);
      sweep.addColorStop(0, 'rgba(255,255,255,' + (glow * 0.5) + ')');
      sweep.addColorStop(0.5, 'rgba(255,255,255,0)');
      sweep.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sweep;
      ctx.fillRect(0, 0, W, H);

      rafId = requestAnimationFrame(draw);
    };

    const resize = () => {
      const parent = canvasRef.current?.parentElement;
      if (!parent) return;
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
      draw();
    };

    resize();
    window.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [fontsReady]);

  const goWelcome = () => router.push('/calendar');

  const access = useAccess();
  // ── Payment state ──
  const [payError, setPayError] = useState<string | null>(null);
  const [paySubmitting, setPaySubmitting] = useState(false);

  // Sign-in is required before paying (first sign-in also starts the free
  // trial), so signed-out visitors get the sign-in window first.
  const initiatePayment = async (planId: 'monthly' | 'annual') => {
    setPayError(null);
    if (!access.signedIn) {
      access.openPaywall();
      return;
    }
    setPaySubmitting(true);
    try {
      await access.startCheckout(planId);
    } catch (e) {
      setPayError(e instanceof Error ? e.message : 'Payment setup failed');
      setPaySubmitting(false);
    }
  };




  return (
    <>
      <div
      className="splash-screen"
      style={{
        position: 'relative',
        minHeight: '100vh',
        width: '100%',
        background: 'radial-gradient(1200px 800px at 50% 20%, rgba(4,7,18,0.4), transparent 60%), radial-gradient(1000px 600px at 80% 80%, rgba(120,80,30,0.25), transparent 60%)',
      }}
    >
      {/* Visible astrolabe background image */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 0,
          backgroundImage: "url('/background.png')",
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'center 45%',
          backgroundSize: 'cover',
          opacity: 0.6,
          filter: 'blur(5px) saturate(1.05)',
        }}
      />
      {/* Vignette scrim — keeps text readable over the astrolabe */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse at 50% 45%, rgba(4,7,18,0.68) 0%, rgba(4,7,18,0.55) 40%, rgba(4,7,18,0.85) 75%, rgba(10,10,18,0.97) 100%)',
        }}
      />
      {/* Subtle atmospheric gradient overlay */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 2,
          background:
            'radial-gradient(circle at 12% 18%, rgba(255,240,200,0.03), transparent 35%), radial-gradient(circle at 88% 82%, rgba(180,140,80,0.08), transparent 50%)',
        }}
      />
      {/* Base canvas */}
      <canvas
        ref={canvasRef}
        className="splash-canvas"
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 3,
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      />
      {/* Content — flows naturally, browser scroll handles it */}
      <div
        className="splash-content"
        style={{
          position: 'relative',
          zIndex: 10,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          textAlign: 'center',
          padding: '2rem 1rem 6rem 1rem',
          paddingTop: '3rem',
          boxSizing: 'border-box',
          width: '100%',
          maxWidth: '700px',
          margin: '0 auto',
        }}
      >
        <h1
          className="heading-gold text-cinzel-900"
          data-text="MERCEDONIUS"
          style={{
            margin: 0,
            marginBottom: '1.75rem',
            // Scales with the screen so all eleven letters fit on phones;
            // unchanged (2.5rem, 0.2em spacing) on wider screens.
            fontSize: 'clamp(1.5rem, 8.5vw, 2.5rem)',
            letterSpacing: 'clamp(0.08em, 1.2vw, 0.2em)',
            maxWidth: '100%',
            // The outline stroke (::before) is sized from this variable.
            ['--heading-size' as string]: 'clamp(1.5rem, 8.5vw, 2.5rem)',
          } as React.CSSProperties}
        >
          MERCEDONIUS
        </h1>
        <h2
          className="splash-title"
          style={{ fontSize: '1.75rem', marginBottom: '1.5rem' }}
        >
          This is by far no ordinary <span className="splash-emphasis">&quot;Calendar&quot;</span>
        </h2>
        <p className="splash-body">
          You have been waiting for this evolution for more than 2000 years. This
          technology spans lifetimes and dates back to pre-antlantean.
        </p>
        <p className="splash-body">
          There are several versions available, but none as complete and
          intentionally designed that you could actually merge with your daily
          life to offer the structure, guidance, and support to bring your
          integral essence into alignment with what and who you are eternally,
          spiritually, and cosmically.
        </p>
        <p className="splash-invite">
          You are invited to journey further into this biosphere —{' '}
          <span className="splash-welcome">&quot;welcome&quot;</span>.
        </p>
        <button
          type="button"
          className="splash-welcome-btn"
          onClick={goWelcome}
          aria-label="Enter the Mercedonius calendar"
          style={{ textTransform: 'none', marginTop: '0.5rem' }}
        >
          Welcome
        </button>

        <p className="splash-body" style={{ marginTop: '1.5rem', marginBottom: 0 }}>
          New here? Sign in for a {TRIAL_DAYS}-day free trial with full access. No card needed.
        </p>
        {!access.signedIn && (
          <button
            type="button"
            className="splash-welcome-btn"
            onClick={access.openPaywall}
            style={{ textTransform: 'none', marginTop: '0.75rem' }}
          >
            Start free trial
          </button>
        )}

        {/* Two gold price buttons — Monthly / Annual */}
        <div
          className="splash-price-section"
          style={{
            marginTop: '2.5rem',
            display: 'flex',
            gap: '1rem',
            flexWrap: 'wrap',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <button
            type="button"
            className="splash-price-btn splash-price-monthly"
            disabled={paySubmitting}
            onClick={() => initiatePayment('monthly')}
            aria-label={`Monthly subscription — $${PLAN_PRICES_USD.monthly} a month, renews monthly`}
            style={{
              background: 'linear-gradient(135deg, rgba(212,175,55,0.15), rgba(212,175,55,0.05))',
              border: '1.5px solid #D4AF37',
              color: '#f0d060',
              padding: '0.85rem 2rem',
              fontSize: '1rem',
              fontFamily: "'Cinzel', Georgia, 'Times New Roman', serif",
              fontWeight: 700,
              letterSpacing: '0.15em',
              textTransform: 'uppercase',
              borderRadius: '6px',
              cursor: 'pointer',
              transition: 'all 0.3s ease',
              textDecoration: 'none',
            }}
            onMouseEnter={(e) => {
              const t = e.target as HTMLButtonElement;
              t.style.background = 'linear-gradient(135deg, rgba(212,175,55,0.25), rgba(212,175,55,0.1))';
              t.style.color = '#fff';
              t.style.boxShadow = '0 0 25px rgba(212,175,55,0.4)';
            }}
            onMouseLeave={(e) => {
              const t = e.target as HTMLButtonElement;
              t.style.background = 'linear-gradient(135deg, rgba(212,175,55,0.15), rgba(212,175,55,0.05))';
              t.style.color = '#f0d060';
              t.style.boxShadow = 'none';
            }}
          >
            Monthly — ${PLAN_PRICES_USD.monthly}
          </button>
          <button
            type="button"
            className="splash-price-btn splash-price-annual"
            disabled={paySubmitting}
            onClick={() => initiatePayment('annual')}
            aria-label={`Annual access — $${PLAN_PRICES_USD.annual} once-off for 12 months`}
            style={{
              background: 'linear-gradient(135deg, rgba(212,175,55,0.25), rgba(212,175,55,0.1))',
              border: '1.5px solid #f0d060',
              color: '#fff',
              padding: '0.85rem 2rem',
              fontSize: '1rem',
              fontFamily: "'Cinzel', Georgia, 'Times New Roman', serif",
              fontWeight: 700,
              letterSpacing: '0.15em',
              textTransform: 'uppercase',
              borderRadius: '6px',
              cursor: 'pointer',
              transition: 'all 0.3s ease',
              textDecoration: 'none',
              boxShadow: '0 0 25px rgba(212,175,55,0.4)',
            }}
            onMouseEnter={(e) => {
              const t = e.target as HTMLButtonElement;
              t.style.background = 'linear-gradient(135deg, rgba(212,175,55,0.35), rgba(212,175,55,0.15))';
              t.style.boxShadow = '0 0 35px rgba(212,175,55,0.6)';
            }}
            onMouseLeave={(e) => {
              const t = e.target as HTMLButtonElement;
              t.style.background = 'linear-gradient(135deg, rgba(212,175,55,0.25), rgba(212,175,55,0.1))';
              t.style.boxShadow = '0 0 25px rgba(212,175,55,0.4)';
            }}
          >
            Annual — ${PLAN_PRICES_USD.annual}
          </button>
        </div>

        {/* Payment security information; the plan buttons above start checkout. */}
        <div
          className="splash-secure-pay-btn"
          aria-label="Payment security information"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '1.5rem 1rem',
            border: '1px solid rgba(212,175,55,0.25)',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, rgba(212,175,55,0.1), rgba(212,175,55,0.03))',
            color: '#fff',
            cursor: 'default',
            width: '100%',
            maxWidth: '320px',
            textAlign: 'center',
          }}
        >
          <div className="flex items-center justify-center gap-2 mb-1">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#D4AF37"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span
              className="font-cinzel"
              style={{
                fontSize: '11px',
                letterSpacing: '0.15em',
                color: '#D4AF37',
                fontWeight: 700,
                textTransform: 'uppercase',
              }}
            >
              Secure Payment
            </span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#D4AF37"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <polyline points="9 12 11 14 15 10" />
            </svg>
          </div>
          <p
            style={{
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              fontSize: '0.85rem',
              color: 'rgba(255,255,255,0.7)',
              fontStyle: 'italic',
              margin: 0,
            }}
          >
            Protected by PayFast
          </p>
          <p
            style={{
              fontFamily: "'Cinzel', Georgia, 'Times New Roman', serif",
              fontSize: '9px',
              letterSpacing: '0.2em',
              color: 'rgba(255,255,255,0.4)',
              marginTop: '0.25rem',
              textTransform: 'uppercase',
              fontWeight: 400,
            }}
          >
            PCI-DSS Compliant • 256-bit SSL Encryption
          </p>
        </div>
        {payError && (
          <p style={{
            color: '#f87171',
            marginTop: '1rem',
            fontSize: '0.85rem',
            fontWeight: 500,
            textAlign: 'center',
          }}>
            {payError}
          </p>
        )}
      </div>
    </div>
    </>
  );
}
