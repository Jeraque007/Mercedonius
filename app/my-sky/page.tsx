'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { nextPage, previousPage } from '@lib/page-order';
import { MySkySection } from '../components/birth-sky';
import { useSettings } from '../components/settings-context';
import { OfficialEmailSection } from '../components/official-email-section';
import { LockedFeature } from '../components/access-context';
import { formatDateForDisplay } from '@lib/date-utils';
import {
  getSunConstellation,
  getMoonPhase,
  getMoonName,
  getMoonIcon,
} from '@lib/calendar-service';
import PageIntro from '../components/page-intro';

export default function MyskyPage(): React.JSX.Element {
  const router = useRouter();
  const [now, setNow] = useState<Date>(() => new Date());
  // Observation location + calendar view mode come from the app-wide
  // settings (Settings page) — session-scoped, reset on reload.
  const { location } = useSettings();

  const todayView = useCallback(
    (date: Date) => {
      const sunConst = getSunConstellation(date);
      const moonPhase = getMoonPhase(date);
      const moonName = getMoonName(date);
      const moonIcon = getMoonIcon(date);
      return {
        sun: `${sunConst.constellation.icon} ${sunConst.constellation.name}`,
        moon: `${moonIcon} ${moonName}`,
        date: formatDateForDisplay(date),
      };
    },
    []
  );

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const goBack = () => router.push(previousPage('/my-sky'));
  const goHome = () => router.push(nextPage('/my-sky'));
  const goSettings = () => router.push('/settings');

  return (
    <div className="mysky-page page-container" style={{ padding: '1.5rem', maxWidth: 900, margin: '0 auto', minHeight: '100vh' }}>
      <nav className="page-nav" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', paddingBottom: '1rem', borderBottom: '1px solid #334155' }}>
        <button
          type="button"
          onClick={goBack}
          className="nav-btn"
          style={{ padding: '0.5rem 1rem', background: '#1e293b', color: '#e2e8f0', border: '1px solid #475569', borderRadius: '6px', cursor: 'pointer' }}
        >
          ← Back
        </button>
        <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#fbbf24' }}>My Sky</div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            type="button"
            onClick={goSettings}
            className="nav-btn"
            style={{ padding: '0.5rem 1rem', background: '#1e293b', color: '#e2e8f0', border: '1px solid #475569', borderRadius: '6px', cursor: 'pointer' }}
          >
            ⚙ Settings
          </button>
          <button
            type="button"
            onClick={goHome}
            className="nav-btn"
            style={{ padding: '0.5rem 1rem', background: '#1e293b', color: '#e2e8f0', border: '1px solid #475569', borderRadius: '6px', cursor: 'pointer' }}
          >
            Home
          </button>
        </div>
      </nav>

      <header style={{ marginBottom: '1.5rem' }}>
        <h1
          style={{
            margin: 0,
            fontSize: '1.75rem',
            color: 'transparent',
            WebkitTextFillColor: 'transparent',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            // Not the `background` shorthand: it would reset the text clip above.
            backgroundImage: 'linear-gradient(to bottom, #FFF8DC 0%, #F6DC9A 45%, #E3AC55 75%, #C68A2E 100%)',
            textShadow:
              '0 0 calc(1.75rem * 0.38) rgba(255, 196, 96, 0.65), 0 0 calc(1.75rem * 0.38) rgba(255, 196, 96, 0.35)',
            letterSpacing: '0.06em',
            textAlign: 'center',
            fontFamily: "'Playfair Display', Georgia, 'Times New Roman', serif",
            fontWeight: 900,
          }}
        >
          My Sky
        </h1>
        <PageIntro
          what="A look at the sky at the moment you were born: where the Sun and Moon were, and which sign was rising over the horizon."
          how="Sign in with your email, then enter your birth date, time and place. The app works out your birth sky and shows it next to today’s sky, so you can compare them. The exact birth time matters most for your rising sign, because it changes about every two hours."
        />
        <p style={{ margin: '0.25rem 0 0', color: '#94a3b8' }}>
          {formatDateForDisplay(now)} · {location.name}
        </p>
      </header>

      <section
        style={{
          marginTop: '2rem',
          borderTop: '1px solid #334155',
          paddingTop: '1.5rem',
        }}
      >
        <OfficialEmailSection />
      </section>

      <LockedFeature title="Your birth sky">
        <MySkySection now={now} todayView={todayView} />
      </LockedFeature>
    </div>
  );
}

