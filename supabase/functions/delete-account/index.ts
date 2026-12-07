import { createClient } from 'npm:@supabase/supabase-js@2';

Deno.serve(async (request) => {
  const headers = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
    'access-control-allow-methods': 'POST, OPTIONS',
    'content-type': 'application/json',
  };
  const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return reply(405, { error: 'Method not supported' });
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return reply(401, { error: 'Sign in again before deleting the account.' });
  const confirmation = await request.json().catch(() => null);
  if (confirmation?.confirm !== 'DELETE') return reply(400, { error: 'Account deletion requires confirmation.' });

  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return reply(503, { error: 'Account deletion is temporarily unavailable.' });
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return reply(401, { error: 'Sign in again before deleting the account.' });

  const userId = data.user.id;
  const storage = admin.storage.from('fitledger-progress');
  for (;;) {
    const { data: files, error: listError } = await storage.list(userId, { limit: 100 });
    if (listError) return reply(500, { error: 'Photos could not be removed. Try again.' });
    if (!files?.length) break;
    const { error: deleteError } = await storage.remove(files.map((file) => userId + '/' + file.name));
    if (deleteError) return reply(500, { error: 'Photos could not be removed. Try again.' });
  }
  const { error: removal } = await admin.auth.admin.deleteUser(userId);
  if (removal) return reply(500, { error: 'Account deletion could not finish. Try again.' });
  return reply(200, { deleted: true });
});
