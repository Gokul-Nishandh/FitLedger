import { backend } from './backend';
import type { Food } from './nutrition-model';
import { scanResultSchema } from './nutrition-model';

type Lookup = { action: 'barcode'; code: string } | { action: 'search'; query: string };
type Vision = { action: 'photo'; requestId: string; images: string[]; plateCm: number | null; portion: string };
type Voice = { action: 'voice'; requestId: string; audio: string; mime: string; language: 'en' | 'ta' };
async function invoke(body: Lookup | Vision | Voice | { action: 'status' }, signal?: AbortSignal) {
  if (!backend) throw new Error('Sign in to use online food lookup or AI. You can log foods manually in the meantime.');
  const endpoint = body.action === 'barcode' || body.action === 'search' ? 'food-lookup' : 'nutrition-tools';
  const { data, error } = await backend.functions.invoke(endpoint, { body, signal });
  if (error) {
    const context = 'context' in error ? error.context : null;
    if (context instanceof Response) {
      const result = await context.json().catch(() => null);
      if (typeof result?.error === 'string') throw new Error(result.error);
      if (context.status === 404) throw new Error('Online nutrition services are not deployed yet.');
    }
    throw new Error('The nutrition service could not be reached. Check your connection and try again.');
  }
  return data;
}
export async function aiAvailable() {
  const response = await invoke({action:'status'});
  return response?.enabled === true;
}
export async function findOnline(options: Lookup) {
  const result = await invoke(options);
  if (!Array.isArray(result?.foods)) throw new Error('The food database returned an invalid result.');
  return result.foods as Food[];
}
export async function recognizePhoto(options: Vision, signal?: AbortSignal) {
  const reply = await invoke(options, signal);
  const parsed = scanResultSchema.safeParse(reply?.scan);
  if (!parsed.success) throw new Error('The scan response was invalid. Try another photo or enter the meal manually.');
  return parsed.data;
}
export async function transcribeVoice(options: Voice) {
  const reply = await invoke(options);
  if (typeof reply?.text !== 'string' || reply.text.length > 500) throw new Error('The recording did not produce a valid description.');
  return reply.text;
}
