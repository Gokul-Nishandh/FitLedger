import { create } from 'zustand';
import { backend } from './backend';
import { local } from './local';
import { emptyLedger, type Ledger } from './model';

type Theme = 'Dark' | 'Light' | 'System';
type State = {
  data: Ledger; scope: string | null; ready: boolean; revision: number; dirty: boolean; error: string; theme: Theme; conflict: boolean;
  load: (scope: string | null) => Promise<void>;
  change: (update: (data: Ledger) => Ledger) => void;
  sync: () => Promise<void>;
  restoreCloud: () => Promise<void>;
  setTheme: (theme: Theme) => void;
};
let writes = Promise.resolve();
let syncing = false;
let loadToken = 0;
const missingRpc = (error: { code?: string } | null) => error?.code === 'PGRST202';

export const useLedger = create<State>((set, get) => ({
  data: emptyLedger, scope: null, ready: false, revision: 0, dirty: false, error: '', theme: 'Light', conflict: false,
  async load(scope) {
    const token = ++loadToken;
    set({ scope, data: emptyLedger, revision: 0, dirty: false, ready: false, error: '', conflict: false });
    try {
      await writes;
      const theme = await local.get('theme') as Theme | null;
      const saved = scope ? await local.get('ledger-' + scope) : null;
      if (token !== loadToken) return;
      const parsed = saved ? JSON.parse(saved) : {};
      set({ theme: theme ?? get().theme, data: { ...emptyLedger, ...parsed.data }, revision: parsed.revision ?? 0, dirty: parsed.dirty ?? false });
      await get().sync();
      if (token === loadToken) set({ ready: true });
    } catch (error) {
      if (token === loadToken) set({ ready: true, error: message(error) });
    }
  },
  change(update) {
    const state = get();
    if (!state.scope || !state.ready) return;
    set({ data: update(state.data), dirty: state.scope !== 'guest' });
    persist(get());
    void get().sync();
  },
  async sync() {
    const initial = get();
    if (syncing || !backend || !initial.scope || initial.scope === 'guest') return;
    syncing = true;
    try {
      if (!initial.dirty) {
        const v2 = await backend.rpc('fitledger_read_v2');
        const { data, error } = missingRpc(v2.error) ? await backend.rpc('fitledger_read') : v2;
        if (error) throw error;
        if (get().scope === initial.scope && !get().dirty && data) {
          set({ data: { ...emptyLedger, nutrition: get().data.nutrition, ...data.document }, revision: data.revision, error: '', conflict: false });
          persist(get());
        }
      }
      while (get().scope === initial.scope && get().dirty) {
        const current = get();
        const args = { document: current.data, expected: current.revision };
        const v2 = await backend.rpc('fitledger_write_v2', args);
        const hasNutrition = Object.values(current.data.nutrition).some((value) => Array.isArray(value) ? value.length > 0 : value != null);
        if (missingRpc(v2.error) && hasNutrition) throw new Error('Nutrition is saved on this device. Cloud sync is waiting for the nutrition migration.');
        const { data, error } = missingRpc(v2.error) ? await backend.rpc('fitledger_write', args) : v2;
        if (error) throw error;
        if (get().scope !== initial.scope) break;
        set({ revision: data, dirty: get().data !== current.data, error: '', conflict: false });
        persist(get());
      }
    } catch (error) {
      if (get().scope === initial.scope) {
        set({ error: message(error), conflict: !!error && typeof error === 'object' && 'code' in error && error.code === '40001' });
      }
    } finally {
      syncing = false;
      if (get().scope !== initial.scope && get().ready) void get().sync();
    }
  },
  async restoreCloud() {
    const original = get();
    if (syncing || !original.conflict || !backend) return;
    syncing = true;
    try {
      const { data, error } = await backend.rpc('fitledger_read_v2');
      if (error) throw error;
      if (get().scope === original.scope && get().data === original.data && data) {
        set({ data: { ...emptyLedger, ...data.document }, revision: data.revision, dirty: false, conflict: false, error: '' });
        persist(get());
      }
    } catch (error) {
      if (get().scope === original.scope) set({ error: message(error) });
    } finally {
      syncing = false;
      if (get().scope !== original.scope && get().ready) void get().sync();
    }
  },
  setTheme(theme) {
    set({ theme });
    void local.set('theme', theme).catch((error) => set({ error: message(error) }));
  },
}));
function persist({ scope, data, revision, dirty }: State) {
  if (!scope) return;
  const payload = JSON.stringify({ data, revision, dirty });
  writes = writes.then(() => local.set('ledger-' + scope, payload)).catch((error) => {
    if (useLedger.getState().scope === scope) useLedger.setState({ error: message(error) });
  });
}
export function message(error: unknown) {
  if (typeof error === 'object' && error && 'message' in error) return String(error.message);
  return String(error);
}
