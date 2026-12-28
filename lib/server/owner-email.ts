import 'server-only';

import type { OwnerMessage } from '../owner-email';
import { createMailer } from './birthday-email';

/**
 * Email the owner. Goes to OWNER_EMAIL, or to the app's own mailbox
 * (EMAIL_FROM) when that is not set. Never throws: a mail problem must not
 * break someone's sign-in or payment.
 */
export async function emailOwner(build: () => Promise<OwnerMessage>): Promise<void> {
  try {
    const { mailer, from } = createMailer();
    try {
      await mailer.sendMail({ from, to: process.env.OWNER_EMAIL?.trim() || from, ...(await build()) });
    } finally {
      mailer.close();
    }
  } catch (error) {
    console.error('[owner email] not sent:', error instanceof Error ? error.message : error);
  }
}
