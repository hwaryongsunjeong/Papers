import { gunzipSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { NextRequest } from 'next/server';
import { employeeAccess, headers } from '../employeeAccess';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const denied = await employeeAccess(request, 'learning');
  if (denied) return denied;
  const bytes = await readFile(
    join(process.cwd(), 'data', 'learning-days.json.gz'),
  );
  return new Response(gunzipSync(bytes).toString('utf8'), {
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}
