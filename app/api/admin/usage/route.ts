import { requireAdmin } from '@/lib/auth/guard';
import { getDb } from '@/lib/db/connection';
import { usageSummary } from '@/lib/db/usage';
import { feedbackTotals } from '@/lib/db/feedback';

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** The last 7 days: requests per person, recent errors and thumbs up/down totals. */
export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;
  const since = Date.now() - WEEK;
  const db = await getDb();
  return Response.json({ ...(await usageSummary(db, since)), feedback: await feedbackTotals(db, since) });
}
