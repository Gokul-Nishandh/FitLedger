import { createClient } from 'npm:@supabase/supabase-js@2';
import { openAiProvider, ServiceError } from './provider.ts';

const cors = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'authorization,x-client-info,apikey,content-type',
  'access-control-allow-methods':'POST, OPTIONS', 'content-type':'application/json', 'cache-control':'no-store' };
const reply = (status:number, data:unknown) => new Response(JSON.stringify(data),{status,headers:cors});
const maxBody = 8_000_000;
const base64 = /^[A-Za-z0-9+/]+={0,2}$/;
function binary(value:unknown, max:number) {
  if (typeof value !== 'string' || value.length > max || value.length % 4 !== 0 || !base64.test(value)) {
    throw new ServiceError(400,'The uploaded media is invalid or too large.');
  }
  return value;
}
async function body(request:Request) {
  const reader = request.body?.getReader();
  if (!reader || Number(request.headers.get('content-length')) > maxBody) throw new ServiceError(413,'The request is too large.');
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const next = await reader.read(); if (next.done) break;
    size += next.value.length;
    if (size > maxBody) { await reader.cancel(); throw new ServiceError(413,'The request is too large.'); }
    chunks.push(next.value);
  }
  try { return JSON.parse(await new Blob(chunks).text()); } catch { throw new ServiceError(400,'Invalid request data.'); }
}
Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null,{status:204,headers:cors});
  if (request.method !== 'POST') return reply(405,{error:'Use POST.'});
  const bearer = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!bearer) return reply(401,{error:'Sign in to use online nutrition tools.'});
  const url = Deno.env.get('SUPABASE_URL'), service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !service) return reply(503,{error:'The nutrition service is not configured.'});
  const db = createClient(url,service,{auth:{autoRefreshToken:false,persistSession:false}});
  const auth = await db.auth.getUser(bearer);
  if (auth.error || !auth.data.user) return reply(401,{error:'Your session expired. Sign in again.'});
  const owner = auth.data.user.id;
  let reservation: { id:string; model:string } | undefined;
  try {
    const input = await body(request);
    if (!input || typeof input !== 'object') throw new ServiceError(400,'Invalid nutrition request.');
    const mode = input.action;
    const key = Deno.env.get('OPENAI_API_KEY');
    if (mode === 'status') return reply(200,{ enabled:!!key });
    if (mode !== 'photo' && mode !== 'voice') throw new ServiceError(400,'This operation is not supported.');
    if (!key) throw new ServiceError(503,'AI is not enabled on the server. Log foods manually or use typed meals.');
    const vision = Deno.env.get('OPENAI_VISION_MODEL') || 'gpt-4.1-mini';
    const voice = Deno.env.get('OPENAI_TRANSCRIBE_MODEL') || 'gpt-4o-mini-transcribe';
    if (typeof input.requestId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.requestId)) throw new ServiceError(400,'A valid request ID is required.');
    let media: string[] = [];
    let mime: string | undefined;
    if (mode === 'photo') {
      if (!Array.isArray(input.images) || input.images.length < 1 || input.images.length > 2) throw new ServiceError(400,'Select one or two meal photographs.');
      media = input.images.map((image:unknown) => binary(image,2_000_000));
      if (!media.every((image) => image.startsWith('/9j/'))) throw new ServiceError(400,'Only JPEG meal photographs are accepted.');
    } else {
      media = [binary(input.audio,3_000_000)];
      if (!['audio/mp4','audio/webm','audio/ogg'].includes(input.mime)) throw new ServiceError(400,'The recording format is unsupported.');
      mime = input.mime;
    }
    const requestId = input.requestId;
    const limit = Math.min(100, Math.max(1, Number(Deno.env.get('NUTRITION_AI_DAILY_LIMIT')) || 12));
    const retention = Math.min(90, Math.max(1, Number(Deno.env.get('NUTRITION_AI_METADATA_RETENTION_DAYS')) || 7));
    const { data: existing,error } = await db.rpc('fitledger_scan_begin',{owner,request:requestId,scan_mode:mode,daily_limit:Math.floor(limit),retention_days:Math.floor(retention)});
    if (error) throw new ServiceError(503,'AI usage could not be checked.');
    if (existing.status === 'complete') return reply(200,existing.result);
    if (existing.status === 'limit') throw new ServiceError(429,'You reached your daily AI limit. Manual logging is available.');
    if (existing.status !== 'reserved') throw new ServiceError(409,'This scan is already in progress or ended. Start a new request to retry.');
    reservation = { id:requestId,model:mode === 'photo' ? vision : voice };
    const provider = openAiProvider({key,vision,voice});
    const plateCm = typeof input.plateCm === 'number' && input.plateCm >= 8 && input.plateCm <= 60 ? input.plateCm : null;
    const portion = ['Small','Medium','Large'].includes(input.portion) ? input.portion : 'Unknown';
    const result = mode === 'photo'
      ? { scan:await provider.scan(media,{plateCm,portion},request.signal) }
      : { text:await provider.transcribe(Uint8Array.from(atob(media[0]), (character) => character.charCodeAt(0)),mime!,input.language === 'ta' ? 'ta' : 'en',request.signal) };
    const completion = await db.rpc('fitledger_scan_finish',{owner,request:requestId,response:result,provider_model:reservation.model});
    if (completion.error) throw new ServiceError(503,'The scan could not be finalized. Try again.');
    return reply(200,result);
  } catch (error) {
    if (reservation) await db.rpc('fitledger_scan_finish',{owner,request:reservation.id,response:null,provider_model:reservation.model});
    return error instanceof ServiceError ? reply(error.status,{error:error.message}) : reply(503,{error:'The nutrition service is temporarily unavailable.'});
  }
});
