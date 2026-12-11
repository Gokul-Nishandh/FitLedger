import { createElement, useEffect, useRef, useState } from 'react';
import { Button, Copy, Notice, Sheet } from './ui';

type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorType = { new(options: { formats: string[] }): Detector; getSupportedFormats: () => Promise<string[]> };
const productFormats = ['ean_13','ean_8','upc_a','upc_e','itf'];

export default function CameraBarcode({ onCode,onClose }: { onCode:(code:string)=>void; onClose:()=>void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [started,setStarted] = useState(false);
  const [error,setError] = useState('');
  const DetectorClass = (globalThis as typeof globalThis & { BarcodeDetector?:DetectorType }).BarcodeDetector;
  const available = Boolean(DetectorClass && globalThis.navigator?.mediaDevices?.getUserMedia);
  useEffect(() => {
    if (!started || !DetectorClass) return;
    let active = true, stream: MediaStream | undefined, timer: ReturnType<typeof setTimeout>;
    async function start() {
      try {
        const supported = await DetectorClass!.getSupportedFormats();
        const formats = productFormats.filter((format) => supported.includes(format));
        if (!formats.length) throw new Error('This browser cannot scan package barcodes. Enter the printed digits instead.');
        stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
        const frame = video.current;
        if (!active || !frame) { stream.getTracks().forEach((track) => track.stop());return; }
        frame.srcObject = stream;
        await frame.play();
        const detector = new DetectorClass!({formats});
        async function check() {
          if (!active || !frame) return;
          try {
            const codes = await detector.detect(frame);
            const code = codes.find((item) => /^\d{8,14}$/.test(item.rawValue));
            if (code && active) { active=false;onCode(code.rawValue);return; }
          } catch { /* A frame can be unavailable while the camera settles. */ }
          if (active) timer = setTimeout(() => void check(),280);
        }
        await check();
      } catch (reason) { if (active) setError(reason instanceof Error ? reason.message : 'Camera access was unavailable. Type the barcode instead.'); }
    }
    void start();
    return () => { active=false;clearTimeout(timer);stream?.getTracks().forEach((track) => track.stop()); };
  }, [started,DetectorClass,onCode]);
  return <Sheet title="Scan a barcode" onClose={onClose}>
    {available ? <>{started ? createElement('video',{ref:video,muted:true,playsInline:true,style:{width:'100%',maxHeight:285,borderRadius:12}}) : <Button label="Allow camera" onPress={() => setStarted(true)} />}
      <Copy>Close to enter a barcode manually.</Copy><Notice text={error} /></>
      : <Copy>Camera barcode scanning is unavailable in this browser. Close this view to enter the digits manually, or use the FitLedger phone app.</Copy>}
  </Sheet>;
}
