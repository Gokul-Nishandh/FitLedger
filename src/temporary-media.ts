export function discardMedia(uri: string) {
  if (uri.startsWith('blob:')) URL.revokeObjectURL(uri);
}
