export const local = {
  async get(key: string) { return typeof window === 'undefined' ? null : window.localStorage.getItem(key); },
  async set(key: string, value: string) { if (typeof window !== 'undefined') window.localStorage.setItem(key, value); },
};
