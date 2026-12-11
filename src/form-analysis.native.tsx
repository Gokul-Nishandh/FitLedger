import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, BackHandler, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCameraPermissions } from 'expo-camera';
import { Directory, File, Paths, type FileHandle } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import WebView, { type WebViewMessageEvent } from 'react-native-webview';
import { evidenceMime, exportChunkBytes, maxClipBytes, type ClipMime } from './exercise-clips-local';
import { useLedger } from './store';
import { uuid } from './uuid';
import type { FormExercise } from './pose-model';
import { Button, Busy, Copy, Heading, IconButton, Notice, Row, Spread, useColors } from './ui';

const bundled = Platform.OS === 'android' && !__DEV__;
const cameraPage = 'https://fitledger-ebon.vercel.app/form-camera' + (bundled ? '-local' : '');
const trusted = (url: string) => url === cameraPage || url === cameraPage+'/';
type Transfer = { file:File; handle:FileHandle; expected:number; written:number; index:number; mime:ClipMime };

export default function FormAnalysis({onClose,initialExercise,onUseReps}: {
  standalone?:boolean;onClose?:()=>void;initialExercise?:FormExercise;onUseReps?:(reps:number)=>void;
}) {
  const colors = useColors();
  const owner = useLedger((state) => state.scope);
  const [permission,requestPermission] = useCameraPermissions();
  const [open,setOpen] = useState(false);
  const [ready,setReady] = useState(false);
  const [error,setError] = useState('');
  const web = useRef<WebView>(null);
  const unsaved = useRef(false);
  const transfer = useRef<Transfer | null>(null);
  const [token] = useState(uuid);
  useEffect(() => {
    if (!open || ready || error) return;
    const timeout = setTimeout(() => setError('The form camera is taking too long to start. Reload and try again.'),20000);
    return () => clearTimeout(timeout);
  },[open,ready,error]);

  function cancelTransfer() {
    const current = transfer.current;
    transfer.current = null;
    if (!current) return;
    try { current.handle.close(); } catch {}
    try { if (current.file.exists) current.file.delete(); } catch {}
  }

  function goBack() {
    if (!onClose) return false;
    if (unsaved.current) Alert.alert('Leave the form camera?','The current recording has not been saved.',[
      {text:'Keep recording',style:'cancel'},{text:'Leave camera',style:'destructive',onPress:onClose},
    ]);
    else onClose();
    return true;
  }
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress',goBack);
    const app = AppState.addEventListener('change',(state) => {
      if (state === 'background') web.current?.injectJavaScript("window.dispatchEvent(new Event('fitledger-camera-pause'));true;");
    });
    return () => {back.remove();app.remove();cancelTransfer();};
  // The session handlers use stable refs and the current navigation callback.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[onClose]);

  const acknowledge = (index:number,message?:string) => web.current?.injectJavaScript(
    'window.dispatchEvent(new CustomEvent("fitledger-camera-ack",{detail:'+JSON.stringify({index,message})+'}));true;',
  );
  async function receive(event: WebViewMessageEvent) {
    if (!trusted(event.nativeEvent.url) || event.nativeEvent.data.length > 72000) return;
    try {
      const body = JSON.parse(event.nativeEvent.data);
      if (body?.token !== token) return;
      if (body.type === 'ready') {setReady(true);setError('');return;}
      if (body.type === 'unsaved') {unsaved.current = body.value === true;return;}
      if (body.type === 'apply-reps' && !unsaved.current && body.exercise === initialExercise &&
          Number.isInteger(body.reps) && body.reps > 0 && body.reps <= 1000) { onUseReps?.(body.reps); return; }
      if (body.type === 'export-cancel') {cancelTransfer();return;}
      if (!Number.isInteger(body.index)) return;
      try {
        if (body.type === 'export-start') {
          if (body.index !== -1 || typeof body.name !== 'string' || !/^FitLedger-[A-Za-z0-9-]{1,100}\.(webm|mp4)$/.test(body.name) ||
              !Number.isInteger(body.bytes) || body.bytes < 1 || body.bytes > maxClipBytes ||
              !evidenceMime.some((mime) => body.mime === mime) ||
              !body.name.endsWith(body.mime === 'video/mp4' ? '.mp4' : '.webm')) throw new Error('Invalid video.');
          cancelTransfer();
          const directory = new Directory(Paths.cache,'FitLedger-exercise-exports');
          directory.create({idempotent:true,intermediates:true});
          for (const previous of directory.list()) {
            if (!(previous instanceof Directory) || !/^[0-9a-f-]{36}$/i.test(previous.name)) continue;
            try {
              for (const stale of previous.list()) {
                if (stale instanceof File && stale.modificationTime && stale.modificationTime < Date.now()-86400000) stale.delete();
              }
              if (previous.list().length === 0) previous.delete();
            } catch {}
          }
          const folder = new Directory(directory,uuid());
          folder.create();
          const file = new File(folder,body.name);
          file.create();
          transfer.current = {file,handle:file.open(),expected:body.bytes,written:0,index:0,mime:body.mime};
        } else {
          const current = transfer.current;
          if (!current || current.index !== body.index) throw new Error('Export was interrupted.');
          if (body.type === 'export-chunk') {
            if (typeof body.encoded !== 'string' || body.encoded.length > 4*Math.ceil(exportChunkBytes/3) ||
                !/^[A-Za-z0-9+/]+={0,2}$/.test(body.encoded)) throw new Error('Invalid video data.');
            const bytes = Uint8Array.from(atob(body.encoded),(letter) => letter.charCodeAt(0));
            if (!bytes.length || bytes.length > exportChunkBytes || current.written+bytes.length > current.expected) throw new Error('Invalid file size.');
            current.handle.writeBytes(bytes);
            current.written += bytes.length;
            current.index++;
          } else if (body.type === 'export-finish') {
            if (current.written !== current.expected) throw new Error('The file is incomplete.');
            current.handle.close();
            transfer.current = null;
            if (!await Sharing.isAvailableAsync()) throw new Error('File sharing is unavailable on this device.');
            await Sharing.shareAsync(current.file.uri,{mimeType:current.mime,dialogTitle:'Share exercise video'});
          } else return;
        }
        acknowledge(body.index);
      } catch (reason) {
        cancelTransfer();
        acknowledge(body.index,reason instanceof Error ? reason.message : 'The recording could not be exported.');
      }
    } catch {}
  }

  async function enable() {
    setError('');
    try {
      const entered = permission?.granted ? permission : await requestPermission();
      if (entered.granted) setOpen(true);
      else setError(entered.canAskAgain ? 'Allow camera access to capture your exercise.' : 'Enable FitLedger camera access in your device settings.');
    } catch {setError('Camera permission could not be requested.');}
  }
  const host = 'window.FitLedgerCamera='+JSON.stringify({token,owner,theme:colors.isDark ? 'dark' : 'light',
    localAssets:bundled,exercise:initialExercise,canApplyReps:!!onUseReps})+
    ';window.dispatchEvent(new Event("fitledger-camera-host"));true;';
  return <SafeAreaView style={{flex:1,backgroundColor:colors.bg}}>
    <View style={{paddingHorizontal:16,paddingVertical:8,borderBottomWidth:1,borderColor:colors.line}}>
      <Spread><Row>{onClose && <IconButton label="Go back" icon="arrow-back" onPress={goBack} />}<Heading>Form camera</Heading></Row></Spread>
    </View>
    {open && owner ? <>
      {!ready && !error && <View style={{padding:16}}><Busy /></View>}
      {!!error && <View style={{padding:16,gap:8}}><Notice text={error} /><Row><Button label="Reload camera" onPress={() => {
        setReady(false);setError('');web.current?.reload();
      }} /></Row></View>}
      <WebView ref={web} source={{uri:cameraPage}} style={{backgroundColor:colors.bg,flex:1}} originWhitelist={['https://fitledger-ebon.vercel.app']}
        onShouldStartLoadWithRequest={(request) => trusted(request.url)} injectedJavaScriptBeforeContentLoaded={host}
        injectedJavaScript={host} onLoadEnd={(event) => { if (trusted(event.nativeEvent.url)) web.current?.injectJavaScript(host); }} onMessage={(event) => void receive(event)} javaScriptEnabled domStorageEnabled
        allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} mediaCapturePermissionGrantType={Platform.OS === 'ios' ? 'grantIfSameHostElseDeny' : undefined}
        allowFileAccess={false} allowFileAccessFromFileURLs={false} allowUniversalAccessFromFileURLs={false} setSupportMultipleWindows={false}
        mixedContentMode="never" onError={() => setError('The form camera could not load. Reload and try again.')}
        onHttpError={(event) => { if (trusted(event.nativeEvent.url)) setError('The form camera could not load. Reload and try again.'); }} />
    </> : <View style={{padding:20,gap:14}}>
      <Copy>Use the camera to count reps and record a silent exercise video. Saved clips stay on this device.</Copy>
      <Row><Button label="Open form camera" icon="videocam-outline" disabled={!owner} onPress={() => void enable()} /></Row>
      <Notice text={error} />
    </View>}
  </SafeAreaView>;
}
