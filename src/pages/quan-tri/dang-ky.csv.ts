import type { APIRoute } from 'astro';
import { getDb } from '@/lib/db';
import { DomainError } from '@/lib/services/errors';
import { exportCsv } from '@/lib/services/submissions';
import { todayInVietnam } from '@/lib/time';

export const GET: APIRoute = ({ locals, url }) => {
  const wanted = url.searchParams.get('loai');
  const kind = wanted === 'contact' || wanted === 'registration' ? wanted : undefined;
  try {
    return new Response(exportCsv(getDb(), locals.actor, kind), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="dang-ky-${todayInVietnam()}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    if (!(error instanceof DomainError)) throw error;
    return new Response(error.message, { status: error.status });
  }
};
