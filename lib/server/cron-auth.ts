import 'server-only';

/** True only for Vercel's scheduler, which sends CRON_SECRET with each run. */
export function hasCronAuthorization(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const expected = `Bearer ${secret}`;
  const supplied = req.headers.get('authorization') ?? '';
  if (expected.length !== supplied.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= expected.charCodeAt(index) ^ supplied.charCodeAt(index);
  }
  return difference === 0;
}
