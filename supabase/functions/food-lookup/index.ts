import { createClient } from 'npm:@supabase/supabase-js@2';
import { FoodLookupError, lookupFoods } from './foods.ts';

const cors = { 'access-control-allow-origin':'*','access-control-allow-headers':'authorization,x-client-info,apikey,content-type',
  'access-control-allow-methods':'POST, OPTIONS','content-type':'application/json','cache-control':'no-store' };
const reply = (status:number,data:unknown) => new Response(JSON.stringify(data),{status,headers:cors});
const recent = new Map<string,{times:number[]; touched:number}>();
function allowed(user: string) {
  const now = Date.now();
  for (const [id,entry] of recent) if (now-entry.touched >= 60_000) recent.delete(id);
  if (recent.size >= 5000 && !recent.has(user)) return false;
  const times = (recent.get(user)?.times ?? []).filter((time) => now-time < 60_000);
  if (times.length >= 8) return false;
  times.push(now);recent.set(user,{times,touched:now});return true;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null,{status:204,headers:cors});
  if (request.method !== 'POST') return reply(405,{error:'Use POST.'});
  const bearer = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  const project = Deno.env.get('SUPABASE_URL'), key = Deno.env.get('SUPABASE_ANON_KEY');
  if (!project || !key) return reply(503,{error:'Food lookup is not configured.'});
  if (!bearer) return reply(401,{error:'Sign in to use online food lookup.'});
  const db = createClient(project,key,{auth:{autoRefreshToken:false,persistSession:false}});
  const auth = await db.auth.getUser(bearer);
  if (auth.error || !auth.data.user) return reply(401,{error:'Your session expired. Sign in again.'});
  if (!allowed(auth.data.user.id)) return reply(429,{error:'Wait a minute before searching again.'});
  try {
    const reader = request.body?.getReader();
    if (!reader || Number(request.headers.get('content-length')) > 1200) return reply(413,{error:'The search is too large.'});
    const chunks = [];
    let size = 0;
    for (;;) {
      const next = await reader.read(); if (next.done) break;
      size += next.value.length;
      if (size > 1200) { await reader.cancel(); return reply(413,{error:'The search is too large.'}); }
      chunks.push(next.value);
    }
    let input;
    try { input = JSON.parse(await new Blob(chunks).text()); } catch { return reply(400,{error:'Invalid search request.'}); }
    if (!input || !['barcode','search'].includes(input.action) || Object.keys(input).some((key) => !['action','code','query'].includes(key))) return reply(400,{error:'Send only a product search or barcode.'});
    const code = typeof input.code === 'string' ? input.code : undefined;
    const query = typeof input.query === 'string' ? input.query : undefined;
    return reply(200,{foods:await lookupFoods({action:input.action,code,query},Deno.env.get('FDC_API_KEY'))});
  } catch (error) {
    return error instanceof FoodLookupError ? reply(error.status,{error:error.message}) : reply(503,{error:'Food lookup is temporarily unavailable.'});
  }
});
