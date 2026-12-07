import { useRef } from 'react';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Button, Copy, Sheet } from './ui';

export default function CameraBarcode({ onCode, onClose }: { onCode:(code:string)=>void; onClose:()=>void }) {
  const [permission,request] = useCameraPermissions();
  const finished = useRef(false);
  return <Sheet title="Scan a barcode" onClose={onClose}>
    {!permission?.granted ? <><Copy>Use your camera to read a barcode or enter the digits manually.</Copy>
      <Button label="Allow camera" onPress={() => void request()} /></> : <>
      <CameraView facing="back" style={{ width:'100%',height:285 }} barcodeScannerSettings={{ barcodeTypes:['ean13','ean8','upc_a','upc_e','itf14'] }}
        onBarcodeScanned={({ data }) => { if (!finished.current && /^\d{8,14}$/.test(data)) { finished.current = true; onCode(data); } }} />
      <Copy>Hold the barcode steady in the frame, or close this view to type the code.</Copy>
    </>}
  </Sheet>;
}
