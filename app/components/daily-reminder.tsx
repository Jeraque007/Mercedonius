'use client';

import { useEffect, useRef, useState } from 'react';
import { useAccess } from './access-context';

type AuthFetch = (input: string, init?: RequestInit) => Promise<Response>;

function decodeVapidKey(value: string): ArrayBuffer {
  const padding = '='.repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
  const binary = window.atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return buffer;
}

async function saveSubscription(
  authFetch: AuthFetch,
  subscription: PushSubscription
): Promise<void> {
  const serialized = subscription.toJSON();
  if (!serialized.endpoint || !serialized.keys?.p256dh || !serialized.keys.auth) {
    throw new Error('The browser returned an incomplete push subscription.');
  }

  const response = await authFetch('/api/push-subscriptions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-mercedonius-mobile': 'true',
    },
    body: JSON.stringify({
      subscription: serialized,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      deviceType: 'mobile',
    }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error ?? 'Could not save your reminder subscription.');
  }
}

export function DailyReminder() {
  // Phone reminders are a paid feature (trial or subscription).
  const { authFetch, guard, hasAccess, loading: accessLoading } = useAccess();
  const savedEndpoint = useRef<string | null>(null);
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [mobile, setMobile] = useState(false);
  const [supported, setSupported] = useState(false);
  const [ios, setIos] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const userAgent = navigator.userAgent;
    const isTouchMac = /Macintosh|Mac OS X/i.test(userAgent) && navigator.maxTouchPoints > 1;
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent) || isTouchMac;
    const isIosDevice = /iPhone|iPad|iPod/i.test(userAgent) || isTouchMac;
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const canPush = 'serviceWorker' in navigator
      && 'PushManager' in window
      && 'Notification' in window;
    setMobile(isMobile);
    setIos(isIosDevice);
    setStandalone(isStandalone);
    setSupported(canPush && isMobile);

    if (canPush && isMobile) {
      void navigator.serviceWorker.getRegistration('/').then(async (registration) => {
        const existing = await registration?.pushManager.getSubscription();
        if (existing) setSubscription(existing);
      }).catch((registrationError: unknown) => {
        setError(registrationError instanceof Error
          ? registrationError.message
          : 'Could not check the existing reminder subscription.');
      });
    }
  }, []);

  // Re-link an existing device to the signed-in account once access is known.
  useEffect(() => {
    if (!subscription || accessLoading || !hasAccess) return;
    if (savedEndpoint.current === subscription.endpoint) return;
    savedEndpoint.current = subscription.endpoint;
    void saveSubscription(authFetch, subscription).catch((saveError: unknown) => {
      setError(saveError instanceof Error ? saveError.message : 'Could not save your reminder subscription.');
    });
  }, [subscription, accessLoading, hasAccess, authFetch]);

  async function enableReminder() {
    setBusy(true);
    setError(null);
    let createdSubscription: PushSubscription | null = null;
    try {
      const publicKey = process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY;
      if (!publicKey) {
        throw new Error('Daily reminders are not configured on this deployment yet.');
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        throw new Error('Allow notifications in your browser or device settings to enable reminders.');
      }

      const registration = await navigator.serviceWorker.register('/sw.js');
      const readyRegistration = await navigator.serviceWorker.ready;
      const activeRegistration = readyRegistration.scope === registration.scope
        ? readyRegistration
        : registration;
      let existing = await activeRegistration.pushManager.getSubscription();
      if (!existing) {
        existing = await activeRegistration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidKey(publicKey),
        });
        createdSubscription = existing;
      }

      await saveSubscription(authFetch, existing);
      savedEndpoint.current = existing.endpoint;
      setSubscription(existing);
    } catch (subscriptionError) {
      if (createdSubscription) await createdSubscription.unsubscribe().catch(() => false);
      setError(subscriptionError instanceof Error
        ? subscriptionError.message
        : 'Could not enable daily reminders.');
    } finally {
      setBusy(false);
    }
  }

  async function disableReminder() {
    if (!subscription) return;
    setBusy(true);
    setError(null);
    try {
      const response = await authFetch('/api/push-subscriptions', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error ?? 'Could not remove your reminder subscription.');
      }
      await subscription.unsubscribe();
      setSubscription(null);
    } catch (subscriptionError) {
      setError(subscriptionError instanceof Error
        ? subscriptionError.message
        : 'Could not turn off daily reminders.');
    } finally {
      setBusy(false);
    }
  }

  if (!mobile) return null;

  return (
    <section
      aria-labelledby="daily-reminder-heading"
      style={{
        margin: '1rem auto 1.5rem',
        width: '100%',
        maxWidth: 640,
        padding: '1rem',
        border: '1px solid #334155',
        borderRadius: 10,
        background: 'rgba(15, 23, 42, 0.72)',
      }}
    >
      <h2 id="daily-reminder-heading" style={{ margin: '0 0 0.35rem', color: '#fbbf24', fontSize: '1.05rem' }}>
        Daily phone reminder
      </h2>
      <p style={{ margin: '0 0 0.75rem', color: '#cbd5e1', fontSize: '0.875rem' }}>
        Receive a notification for each new Mercedonius day, even when the app is closed.
        Delivery requires notification permission, an internet connection, and a supported browser.
      </p>
      {!supported ? (
        <div>
          <p role="status" style={{ margin: '0 0 0.75rem', color: '#fcd34d', fontSize: '0.875rem' }}>
            {ios && !standalone
              ? 'On iPhone or iPad, push reminders work from the Home Screen app, not a regular browser tab.'
              : 'This browser context has not made push notifications available yet.'}
          </p>
          <button type="button" className="nav-btn" onClick={() => setHelpOpen(true)}>
            View setup steps
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          {subscription ? (
            <button type="button" className="nav-btn" disabled={busy} onClick={() => void disableReminder()}>
              {busy ? 'Saving…' : 'Turn off reminders'}
            </button>
          ) : (
            <button
              type="button"
              className="nav-btn"
              disabled={busy || accessLoading}
              onClick={guard(() => void enableReminder())}
            >
              {busy ? 'Enabling…' : hasAccess ? 'Enable daily reminders' : '🔒 Enable daily reminders'}
            </button>
          )}
          {subscription && <span role="status" style={{ color: '#86efac', fontSize: '0.85rem' }}>Reminders enabled</span>}
        </div>
      )}
      {error && <p role="alert" style={{ margin: '0.7rem 0 0', color: '#fca5a5', fontSize: '0.875rem' }}>{error}</p>}
      <p style={{ margin: '0.7rem 0 0', color: '#94a3b8', fontSize: '0.75rem' }}>
        The scheduler sends once daily; the delivery hour varies by time zone. The notification
        contains only the date for that day, not the full calendar page. You can turn reminders
        off here or revoke notification permission in your device settings.
      </p>
      {helpOpen && (
        <div
          role="presentation"
          onClick={() => setHelpOpen(false)}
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
            aria-labelledby="daily-reminder-setup-title"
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
              <h2 id="daily-reminder-setup-title" style={{ color: '#fbbf24', fontSize: '1.15rem' }}>
                Set up daily reminders
              </h2>
              <button
                type="button"
                className="nav-btn"
                onClick={() => setHelpOpen(false)}
                aria-label="Close reminder setup steps"
              >
                ✕
              </button>
            </div>
            {ios && !standalone ? (
              <ol style={{ margin: '1rem 0 0', paddingLeft: '1.3rem', color: '#cbd5e1' }}>
                <li style={{ marginBottom: '0.6rem' }}>In Safari, tap Share.</li>
                <li style={{ marginBottom: '0.6rem' }}>Choose “Add to Home Screen”, then tap “Add”.</li>
                <li>Open Mercedonius from the new Home Screen icon, return here, and tap “Enable daily reminders”.</li>
              </ol>
            ) : (
              <ol style={{ margin: '1rem 0 0', paddingLeft: '1.3rem', color: '#cbd5e1' }}>
                <li style={{ marginBottom: '0.6rem' }}>Use a browser that supports notifications and web push, and allow notifications for this site.</li>
                <li style={{ marginBottom: '0.6rem' }}>If your browser offers “Install app” or “Add to Home screen”, install Mercedonius and reopen it from its icon.</li>
                <li>Return to this page. The “Enable daily reminders” button appears when push is available.</li>
              </ol>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
