import { exportChunkBytes, fileName, type ExerciseClip } from './exercise-clips-local';

type AndroidBridge = {
  token: string;
  owner: string;
  theme: 'dark'|'light';
  localAssets?: boolean;
  exercise?: string;
  canApplyReps?: boolean;
};
declare global {
  interface Window {
    FitLedgerCamera?: AndroidBridge;
    ReactNativeWebView?: { postMessage: (payload:string)=>void };
  }
}
export function nativeMessage(type: string, data: object = {}) {
  if (window.FitLedgerCamera && window.ReactNativeWebView) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ ...data, type, token:window.FitLedgerCamera.token }));
  }
}
function send(type: string, data: object, sequence: number) {
  return new Promise<void>((resolve,reject) => {
    const timeout = window.setTimeout(() => {
      window.removeEventListener('fitledger-camera-ack',ack);
      reject(new Error('The export timed out. Try again.'));
    },type === 'export-finish' ? 90000 : 5000);
    function ack(event: Event) {
      const { index,message } = (event as CustomEvent<{ index:number; message?:string }>).detail;
      if (index !== sequence) return;
      window.clearTimeout(timeout);
      window.removeEventListener('fitledger-camera-ack',ack);
      if (message) reject(new Error(message));
      else resolve();
    }
    window.addEventListener('fitledger-camera-ack',ack);
    nativeMessage(type,{ ...data,index:sequence });
  });
}
export async function exportClip(clip: ExerciseClip) {
  if (window.FitLedgerCamera && window.ReactNativeWebView) {
    try {
      await send('export-start',{ name:fileName(clip),bytes:clip.media.size,mime:clip.mime },-1);
      let index = 0;
      for (let offset = 0; offset < clip.media.size; offset += exportChunkBytes) {
        const bytes = new Uint8Array(await clip.media.slice(offset,offset+exportChunkBytes).arrayBuffer());
        let text = '';
        for (const byte of bytes) text += String.fromCharCode(byte);
        await send('export-chunk',{ encoded:btoa(text) },index++);
      }
      await send('export-finish',{},index);
    } catch (error) {
      nativeMessage('export-cancel');
      throw error;
    }
    return;
  }
  const url = URL.createObjectURL(clip.media);
  const link = document.createElement('a');
  link.href = url; link.download = fileName(clip); document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url),60000);
}
