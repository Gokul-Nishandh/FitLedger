const hex = () => Math.floor(Math.random() * 16).toString(16);
export function uuid() {
  return globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (slot) =>
    slot === 'x' ? hex() : (8 + Math.floor(Math.random() * 4)).toString(16));
}
