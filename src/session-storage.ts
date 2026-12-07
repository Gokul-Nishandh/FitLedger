import * as SecureStore from 'expo-secure-store';

type Manifest = { slot: 'a' | 'b'; count: number };
const manifestKey = (key: string) => key + '.manifest';
const partKey = (key: string, slot: Manifest['slot'], index: number) => key + '.' + slot + '.' + index;
async function readManifest(key: string): Promise<Manifest | null> {
  const value = await SecureStore.getItemAsync(manifestKey(key));
  return value ? JSON.parse(value) : null;
}
async function removeParts(key: string, manifest: Manifest | null) {
  if (!manifest) return;
  await Promise.all(Array.from({ length: manifest.count }, (_, index) =>
    SecureStore.deleteItemAsync(partKey(key, manifest.slot, index))));
}

export const secureSession = {
  async getItem(key: string) {
    const manifest = await readManifest(key);
    if (!manifest) return null;
    const parts = await Promise.all(Array.from({ length: manifest.count }, (_, index) =>
      SecureStore.getItemAsync(partKey(key, manifest.slot, index))));
    return parts.every((part) => part !== null) ? parts.join('') : null;
  },
  async setItem(key: string, value: string) {
    const previous = await readManifest(key);
    const slot = previous?.slot === 'a' ? 'b' : 'a';
    const characters = Array.from(value);
    const count = Math.ceil(characters.length / 400);
    await Promise.all(Array.from({ length: count }, (_, index) =>
      SecureStore.setItemAsync(partKey(key, slot, index), characters.slice(index * 400, index * 400 + 400).join(''))));
    await SecureStore.setItemAsync(manifestKey(key), JSON.stringify({ slot, count }));
    await removeParts(key, previous);
  },
  async removeItem(key: string) {
    const manifest = await readManifest(key);
    await SecureStore.deleteItemAsync(manifestKey(key));
    await removeParts(key, manifest);
  },
};
