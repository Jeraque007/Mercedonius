'use client';

import { useEffect, useState } from 'react';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function getInstallInstructions(): { heading: string; steps: string[] } {
  const userAgent = navigator.userAgent;
  const isTouchMac = /Macintosh|Mac OS X/i.test(userAgent) && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/i.test(userAgent) || isTouchMac) {
    return {
      heading: 'Add Mercedonius to your iPhone or iPad',
      steps: [
        'Open this page in Safari.',
        'Tap the Share button.',
        'Choose “Add to Home Screen”, then tap “Add”.',
      ],
    };
  }
  if (/Android/i.test(userAgent)) {
    return {
      heading: 'Install Mercedonius on Android',
      steps: [
        'Open this page in Chrome or your browser’s app-capable browser.',
        'Open the browser menu.',
        'Tap “Install app” or “Add to Home screen”.',
      ],
    };
  }
  if (/Macintosh|Mac OS X/i.test(userAgent)) {
    return {
      heading: 'Install Mercedonius on Mac',
      steps: [
        'In Safari, choose File → Add to Dock.',
        'In Chrome or Edge, use the install icon in the address bar or the browser menu.',
        'If your browser has no install option, open this page in Safari, Chrome, or Edge.',
      ],
    };
  }
  return {
    heading: 'Install Mercedonius on this computer',
    steps: [
      'In Chrome or Edge, select the install icon in the address bar or choose “Install this site as an app” from the browser menu.',
      'Confirm the install prompt to add Mercedonius to your apps.',
      'Firefox and some other browsers do not support installing websites as standalone apps; open this page in Chrome or Edge to install it.',
    ],
  };
}

export function PwaInstallGuide() {
  const [open, setOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [instructions, setInstructions] = useState<{ heading: string; steps: string[] }>({
    heading: 'Install Mercedonius',
    steps: [],
  });
  const [installError, setInstallError] = useState<string | null>(null);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);
    setInstructions(getInstallInstructions());

    const capturePrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', capturePrompt);
    return () => window.removeEventListener('beforeinstallprompt', capturePrompt);
  }, []);

  async function installApp() {
    if (!installPrompt) return;
    setInstallError(null);
    try {
      await installPrompt.prompt();
      await installPrompt.userChoice;
      setInstallPrompt(null);
      setOpen(false);
    } catch (error) {
      setInstallError(error instanceof Error ? error.message : 'The browser could not start installation.');
    }
  }

  return (
    <>
      <button
        type="button"
        className="nav-btn"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        {isStandalone ? 'Home screen app' : 'Install app'}
      </button>
      {open && (
        <div
          role="presentation"
          onClick={() => setOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            background: 'rgba(4, 7, 18, 0.85)',
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-title"
            onClick={(event) => event.stopPropagation()}
            style={{
              width: 'min(100%, 30rem)',
              padding: '1.5rem',
              border: '1px solid #d4af37',
              borderRadius: '12px',
              background: '#12121f',
              color: '#e2e8f0',
              boxShadow: '0 20px 60px rgba(0,0,0,0.7)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
              <h2 id="pwa-install-title" style={{ color: '#fbbf24', fontSize: '1.15rem' }}>
                {isStandalone ? 'Mercedonius is installed' : instructions.heading}
              </h2>
              <button type="button" className="nav-btn" onClick={() => setOpen(false)} aria-label="Close install instructions">
                ✕
              </button>
            </div>
            {isStandalone ? (
              <p style={{ marginTop: '0.75rem', color: '#cbd5e1' }}>
                You are using the standalone Mercedonius calendar app.
              </p>
            ) : (
              <ol style={{ margin: '1rem 0 0', paddingLeft: '1.3rem', color: '#cbd5e1' }}>
                {instructions.steps.map((step) => <li key={step} style={{ marginBottom: '0.6rem' }}>{step}</li>)}
              </ol>
            )}
            {installPrompt && !isStandalone && (
              <button
                type="button"
                className="search-btn"
                style={{ marginTop: '1rem' }}
                onClick={() => void installApp()}
              >
                Install Mercedonius
              </button>
            )}
            {installError && <p role="alert" style={{ marginTop: '0.75rem', color: '#fca5a5' }}>{installError}</p>}
          </section>
        </div>
      )}
    </>
  );
}
