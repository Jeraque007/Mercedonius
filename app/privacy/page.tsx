/**
 * MERCEDONIUS — Privacy Policy, readable at /privacy.
 *
 * Every statement here describes what the code does. When you change what is
 * collected, stored, sent to another company or deleted, change this page too.
 */

import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy — Mercedonius',
  description: 'What information Mercedonius uses, why, who receives it, and how to have it deleted.',
};

const UPDATED = '28 December 2026';
/** The person responsible for the information, and where they are based. */
const OPERATOR = 'Sylvana Ellis, Fourways, Sandton, South Africa';

const heading = { color: '#fbbf24', margin: '1.75rem 0 0.5rem', fontSize: '1.15rem' } as const;
const list = { paddingLeft: '1.25rem', margin: '0.5rem 0' } as const;
const para = { margin: '0.75rem 0' } as const;
const item = { marginBottom: '0.5rem' } as const;
const link = { color: '#fbbf24' } as const;

const Mail = () => <a href="mailto:privacy@sae963.com" style={link}>privacy@sae963.com</a>;

export default function PrivacyPage() {
  return (
    <div
      className="page-container"
      style={{ padding: '1.5rem', maxWidth: 760, margin: '0 auto', minHeight: '100vh', lineHeight: 1.65, color: '#e2e8f0' }}
    >
      <Link
        href="/"
        style={{
          display: 'inline-block',
          padding: '0.5rem 1rem',
          background: '#1e293b',
          color: '#e2e8f0',
          border: '1px solid #475569',
          borderRadius: '6px',
          textDecoration: 'none',
        }}
      >
        ← Back
      </Link>

      <h1 style={{ color: '#fbbf24', margin: '1.5rem 0 0.25rem', fontSize: '1.6rem' }}>Privacy Policy</h1>
      <p style={{ margin: 0, color: '#a8b3c4' }}>Last updated: {UPDATED}</p>

      <p style={para}>
        This policy covers the Mercedonius website and Android app, which use the same service.
        Mercedonius is run by {OPERATOR}, who is responsible for your information. Write to <Mail /> with
        any question or request.
      </p>

      <h2 style={heading}>In short</h2>
      <ul style={list}>
        <li style={item}>You can look around without an account.</li>
        <li style={item}>We do not show adverts, use advertising or analytics trackers, or sell your information.</li>
        <li style={item}>Your device location stays on your device.</li>
        <li style={item}>Birth details are optional and private to your account.</li>
        <li style={item}>You can ask us to delete your account.</li>
      </ul>

      <h2 style={heading}>What we use, and why</h2>
      <ul style={list}>
        <li style={item}>
          <strong>Email address.</strong> To sign you in with a code, run your account and trial, and tell
          PayFast who is paying. You need one to sign in, but not to browse.
        </li>
        <li style={item}>
          <strong>Birth date, time, place, time zone and coordinates.</strong> Only if you enter them in My Sky.
          We use them to work out your birth sky, save them so you need not type them again, and send one birthday
          email a year. You can switch that email off in My Sky or with the link in it. We also save your current
          time zone, so it arrives on the right day.
        </li>
        <li style={item}>
          <strong>Device location.</strong> Only if you allow it. The app uses it on your device to work out
          sunrise, moonrise and your local sky. It is not sent to us, and is forgotten when you close or
          reload the app.
        </li>
        <li style={item}>
          <strong>Places you search for.</strong> We pass the words you type to OpenStreetMap to find the
          place. We do not send your name, email or internet address with them.
        </li>
        <li style={item}>
          <strong>Daily reminders.</strong> If you turn them on, we store the delivery address your browser
          gives us, its keys and your time zone, so the reminder arrives on the right day.
        </li>
        <li style={item}>
          <strong>Payments.</strong> PayFast handles your card or bank details; we never see them. We keep
          your plan, the amount, payment references and status, and a PayFast token that lets a monthly
          subscription renew or be cancelled.
        </li>
        <li style={item}>
          <strong>Free trial check.</strong> To give each person one trial, we keep scrambled codes made from
          your email address, a random marker on your device and your internet (IP) address. They cannot be
          read as the originals.
        </li>
        <li style={item}>
          <strong>Technical records.</strong> The companies that host the service record details such as IP
          address, browser type and time of each request, to run it securely and fix faults.
        </li>
      </ul>
      <p style={para}>
        We use this information to provide the service you ask for, with your permission where you choose to
        share something (location, birth details, reminders), to prevent repeat trials, and to meet legal duties.
      </p>

      <h2 style={heading}>Who receives it</h2>
      <p style={para}>These companies process information so that Mercedonius can work:</p>
      <ul style={list}>
        <li style={item}><strong>Supabase:</strong> accounts and database.</li>
        <li style={item}><strong>Vercel:</strong> website hosting.</li>
        <li style={item}><strong>Our email provider:</strong> delivers sign-in codes, birthday emails, and a note to us with your email address when you join or subscribe.</li>
        <li style={item}><strong>PayFast:</strong> payments, if you subscribe.</li>
        <li style={item}><strong>Your browser’s notification service</strong> (Google’s, in Chrome): reminders, if you turn them on.</li>
        <li style={item}><strong>OpenStreetMap:</strong> the place names you search for.</li>
        <li style={item}><strong>Google Fonts:</strong> supplies a typeface, so Google receives your IP address and browser type.</li>
      </ul>
      <p style={para}>
        Some of them may handle information outside South Africa and outside your own country. We
        may also share information when the law requires it. We do not sell it.
      </p>

      <h2 style={heading}>What is kept on your device</h2>
      <ul style={list}>
        <li style={item}>Your sign-in, so you stay signed in until you sign out.</li>
        <li style={item}>A note that you accepted the terms, and your email address while you wait for a code.</li>
        <li style={item}>A cookie with a random marker for the free trial check, kept for up to 400 days after your last visit.</li>
      </ul>
      <p style={para}>You can clear these in your browser or phone settings. Doing so signs you out.</p>

      <h2 style={heading}>How long we keep it</h2>
      <ul style={list}>
        <li style={item}><strong>Account, birth details and reminders:</strong> until you ask us to delete them. Turning reminders off removes that device.</li>
        <li style={item}>
          <strong>Free trial codes:</strong> the IP code is not used after 24 hours and is cleared when the next
          new account is checked after 2 days. The email and device codes are due for removal 12 months after
          they were last seen, even if your account is deleted sooner.
        </li>
        <li style={item}><strong>Payment records:</strong> as long as tax and accounting law requires.</li>
      </ul>

      <h2 style={heading}>Your choices and rights</h2>
      <p style={para}>
        You can ask for a copy of your information, have it corrected or deleted, object to how we use it, or
        withdraw permission. To delete your account, write to <Mail /> from the address you signed in with. We
        will delete it within 30 days, except for records described above that must be kept.
      </p>
      <p style={para}>
        If you have a monthly subscription, cancel it first in Settings → Account. You can turn off
        location and notifications in your phone settings at any time.
      </p>
      <p style={para}>
        If we have not put something right, you can complain to South Africa’s Information Regulator
        at <a href="mailto:POPIAComplaints@inforegulator.org.za" style={link}>POPIAComplaints@inforegulator.org.za</a> or
        to the privacy authority where you live.
      </p>

      <h2 style={heading}>Security</h2>
      <p style={para}>
        Information travels over encrypted connections, and database rules let each account read only its own
        profile. No service is perfectly secure. If a breach affects your information, we will tell you
        and the Information Regulator as the law requires.
      </p>

      <h2 style={heading}>Children</h2>
      <p style={para}>
        Mercedonius accounts are for people aged 18 and over. If you believe a child has given us information,
        write to us and we will delete it.
      </p>

      <h2 style={heading}>Your calendar link</h2>
      <p style={para}>
        The phone calendar link in Settings is personal to your account. Anyone who has it can read
        that calendar feed, so do not share it.
      </p>

      <h2 style={heading}>Changes</h2>
      <p style={para}>
        We will update this page and its date when something changes, and tell account holders by email if the
        change is important.
      </p>
    </div>
  );
}
