import { File } from 'expo-file-system';

export function discardMedia(uri: string) {
  if (!uri.startsWith('file://')) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Expo's cache can already have evicted the temporary file.
  }
}
