import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
export async function shareReport(name: string, data: unknown) {
  if (!await Sharing.isAvailableAsync()) throw new Error('File sharing is unavailable on this device.');
  const file = new File(Paths.cache,name);
  file.create({overwrite:true});
  try { file.write(JSON.stringify(data,null,2)); await Sharing.shareAsync(file.uri,{mimeType:'application/json'}); }
  finally { if (file.exists) file.delete(); }
}
