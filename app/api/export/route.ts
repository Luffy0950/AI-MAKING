import { z } from 'zod';
import { ReportOutlineSchema, slugify } from '@/lib/report/outline';
import { renderDocx } from '@/lib/export/docx';
import { renderPdf } from '@/lib/export/pdf';
import { renderXlsx } from '@/lib/export/xlsx';
import { requireUser } from '@/lib/auth/guard';

export const maxDuration = 60;

const BodySchema = z.object({
  format: z.enum(['docx', 'pdf', 'xlsx']),
  outline: ReportOutlineSchema,
});

const TYPES = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
} as const;

const RENDER = { docx: renderDocx, pdf: renderPdf, xlsx: renderXlsx } as const;

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Request body must be JSON.' }, { status: 400 });
  }
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: 'Invalid report or format.' }, { status: 400 });
  }
  const { format, outline } = parsed.data;
  try {
    const buf = await RENDER[format](outline);
    return new Response(new Uint8Array(buf), {
      headers: {
        'Content-Type': TYPES[format],
        'Content-Disposition': `attachment; filename="${slugify(outline.title)}.${format}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (e) {
    console.error('[export]', e);
    return Response.json({ error: 'Could not create the file. Please try again.' }, { status: 500 });
  }
}
