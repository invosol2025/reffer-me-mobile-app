import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export async function saveDownload(bytes: Uint8Array, mime: string, name: string) {
  if (!await Sharing.isAvailableAsync()) throw new Error('File sharing is unavailable on this device.');
  const file = new File(Paths.cache, `${Date.now()}-${name.replace(/[^a-zA-Z0-9._-]/g, '_')}`);
  try {
    file.create();
    await file.write(bytes);
    await Sharing.shareAsync(file.uri, { mimeType: mime, dialogTitle: name });
  } finally { if (file.exists) file.delete(); }
}
