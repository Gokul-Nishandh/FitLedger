import { create } from 'zustand';
import { backend } from './backend';
import { local } from './local';
import { emptyLedger, type Ledger } from './model';
import { emptyCoaching } from './coaching-data';
import { mergeLedger } from './ledger-merge';
import { uuid } from './uuid';

type Theme = 'Dark' | 'Light' | 'System';
type Batch = { requestId: string; revision: number; document: Ledger };
type State = {
  data: Ledger; base: Ledger | null; outbox: Batch | null; scope: string | null; ready: boolean; revision: number;
  dirty: boolean; error: string; storageError: string; theme: Theme; conflict: boolean; syncing: boolean;
  load: (scope: string | null) => Promise<void>;
  change: (update: (data: Ledger) => Ledger) => void;
  sync: () => Promise<void>;
  restoreCloud: () => Promise<void>;
  keepLocal: () => Promise<void>;
  clearCache: (scope: string) => Promise<void>;
  setTheme: (theme: Theme) => void;
};
const hydrate = (document?: Partial<Ledger>): Ledger => ({
  ...emptyLedger, ...document, coaching: { ...emptyCoaching, ...document?.coaching },
});
let writes = Promise.resolve();
let loadToken = 0;
let retry: ReturnType<typeof setTimeout> | undefined;
let attempts = 0;
const missingRpc = (error: { code?: string } | null) => error?.code === 'PGRST202';
function resetRetry() {
  clearTimeout(retry);
  retry = undefined;
  attempts = 0;
}

async function readCloud() {
  const v3 = await backend!.rpc('fitledger_read_v3');
  if (missingRpc(v3.error)) return backend!.rpc('fitledger_read_v2');
  return v3;
}
async function writeCloud(batch: Batch) {
  const v3 = await backend!.rpc('fitledger_write_v3', {
    document: batch.document, expected: batch.revision, request_id: batch.requestId,
  });
  if (missingRpc(v3.error) && JSON.stringify(batch.document.coaching) === JSON.stringify(emptyCoaching)) {
    const { coaching, ...legacy } = batch.document;
    void coaching;
    return backend!.rpc('fitledger_write_v2', { document: legacy, expected: batch.revision });
  }
  return v3;
}

export const useLedger = create<State>((set, get) => ({
  data: emptyLedger, base: null, outbox: null, scope: null, ready: false, revision: 0, dirty: false,
  error: '', storageError: '', theme: 'Light', conflict: false, syncing: false,
  async load(scope) {
    const token = ++loadToken;
    resetRetry();
    set({ scope, data: emptyLedger, base: null, outbox: null, revision: 0, dirty: false, ready: false, error: '', storageError: '', conflict: false });
    try {
      await writes;
      const theme = await local.get('theme') as Theme | null;
      const saved = scope ? await local.get('ledger-' + scope) : null;
      if (token !== loadToken) return;
      const parsed = saved ? JSON.parse(saved) : {};
      set({ theme: theme ?? get().theme, data: hydrate(parsed.data), base: parsed.base ? hydrate(parsed.base) : null,
        outbox: parsed.outbox ?? null, revision: parsed.revision ?? 0, dirty: parsed.dirty ?? false, ready: !!saved || !scope || scope === "guest" });
      if (saved) void get().sync();
      else { await get().sync(); if (token === loadToken) set({ready:true}); }
    } catch (error) {
      if (token === loadToken) set({ ready: true, storageError: message(error) });
    }
  },
  change(update) {
    const state = get();
    if (!state.scope || !state.ready) return;
    set({ data: update(state.data), dirty: state.scope !== 'guest' });
    void persist(get());
    void get().sync();
  },
  async sync() {
    const initial = get();
    if (initial.syncing || initial.conflict || !backend || !initial.scope || initial.scope === 'guest') return;
    clearTimeout(retry); retry = undefined;
    const token = loadToken;
    const same = () => token === loadToken;
    set({ syncing: true });
    try {
      await writes;
      if (!same() || get().storageError) return;
      if (!get().dirty) {
        const { data, error } = await readCloud();
        if (error) throw error;
        if (same() && !get().dirty && data) {
          const document = hydrate(data.document);
          set({ data: document, base: document, revision: data.revision, error: '', conflict: false });
          await persist(get());
        }
      }
      while (same() && get().dirty && !get().storageError) {
        const current = get();
        const batch = current.outbox ?? { requestId: uuid(), revision: current.revision, document: current.data };
        if (!current.outbox) {
          set({ outbox: batch });
          await persist(get());
          if (!same() || get().storageError) break;
        }
        const { data, error } = await writeCloud(batch);
        if (!same()) break;
        if (error?.code === '40001') {
          const latest = await readCloud();
          if (latest.error) throw latest.error;
          if (!same()) break;
          const cloud = hydrate(latest.data.document);
          const previous = get().base;
          const merged = previous ? mergeLedger(previous,get().data,cloud) : null;
          if (!merged || merged.conflicts.length) {
            set({ conflict: true, error: 'The same records changed on two devices. Choose a version in Settings.' });
            break;
          }
          set({ data: merged.document, base: cloud, revision: latest.data.revision, outbox: null });
          await persist(get());
          continue;
        }
        if (error) throw error;
        const latest = get();
        set({ revision: data, base: batch.document, outbox: null, dirty: latest.data !== batch.document &&
          JSON.stringify(latest.data) !== JSON.stringify(batch.document), error: '', conflict: false });
        await persist(get());
      }
      resetRetry();
    } catch (error) {
      if (same()) {
        const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
        const transient = !code || code.startsWith('08') || code === 'PGRST000' || /^5\d\d$/.test(code);
        set({ error: transient ? 'Can’t reach cloud sync. Entries saved on this device will sync when the connection returns.' : message(error) });
        if (transient && get().dirty) {
          retry = setTimeout(() => { if (same()) void get().sync(); }, Math.min(60000, 1500 * 2 ** Math.min(attempts++,6)));
        }
      }
    } finally {
      set({ syncing: false });
      if (!same() && get().ready) void get().sync();
    }
  },
  async restoreCloud() {
    if (!get().conflict || get().syncing) return;
    const token = loadToken;
    try {
      const { data, error } = await readCloud();
      if (error) throw error;
      if (token === loadToken && data) {
        const cloud = hydrate(data.document);
        set({ data: cloud, base: cloud, revision: data.revision, outbox: null, dirty: false, conflict: false, error: '' });
        await persist(get());
      }
    } catch (error) { if (token === loadToken) set({ error: message(error) }); }
  },
  async keepLocal() {
    if (!get().conflict || get().syncing) return;
    const token = loadToken;
    try {
      const { data, error } = await readCloud();
      if (error) throw error;
      if (token === loadToken && data) {
        const cloud = hydrate(data.document), current = get();
        const document = current.base ? mergeLedger(current.base,current.data,cloud).document : current.data;
        set({ data: document, base: cloud, revision: data.revision, outbox: null, conflict: false, error: '' });
        await persist(get());
        void get().sync();
      }
    } catch (error) { if (token === loadToken) set({ error: message(error) }); }
  },
  async clearCache(scope) {
    await writes;
    await local.remove('ledger-' + scope);
  },
  setTheme(theme) {
    set({ theme });
    void local.set('theme', theme).catch((error) => set({ storageError: message(error) }));
  },
}));
function persist({ scope, data, base, revision, dirty, outbox }: State) {
  if (!scope) return Promise.resolve();
  const payload = JSON.stringify({ data, base, revision, dirty, outbox });
  writes = writes.then(() => local.set('ledger-' + scope, payload)).then(() => {
    if (useLedger.getState().scope === scope) useLedger.setState({ storageError: '' });
  }).catch((error) => {
    if (useLedger.getState().scope === scope) useLedger.setState({ storageError: 'Could not save to this device: ' + message(error) });
  });
  return writes;
}
export function message(error: unknown) {
  if (typeof error === 'object' && error && 'message' in error) return String(error.message);
  return String(error);
}
