import { useEffect, useRef, useState } from 'react';
import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import { View } from 'react-native';
import { emptyForm, formExercises, formFrame, formFeedback, jointAngle, pushupAlignment, type FormExercise, type FormState } from './pose-model';
import { maxClipSeconds, type ExerciseClip } from './exercise-clips-local';
import { keepClip, listClips, removeClip } from './exercise-clip-storage';
import { exportClip, nativeMessage } from './exercise-clip-export';
import { useEvidenceRecorder } from './use-evidence-recorder';
import { useLedger } from './store';
import { Button, Choices, Copy, Heading, Icon, Notice, Panel, Row, Sheet, Spread, Title, Value, useColors, useReducedMotion } from './ui';

const cues: Record<FormExercise,string> = {
  Squat:'Place the camera at hip height to your side. Keep your hip, knee and ankle in view. Start upright.',
  'Push-up':'Place the camera low to your side. Keep your whole body in view. Start at the top with your arms extended.',
  'Bicep curl':'Place the camera to the side of your working arm. Keep your shoulder, elbow and wrist in view. Start with the arm lowered.',
};
const format = (seconds: number) => Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');

function Playback({clip}: {clip:ExerciseClip}) {
  const [url,setUrl] = useState('');
  const color = useColors();
  useEffect(() => {
    const next = URL.createObjectURL(clip.media);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  },[clip]);
  return url ? <video src={url} controls playsInline aria-label={'Recorded '+clip.exercise+' exercise'} style={{
    width:'100%',height:'auto',maxHeight:390,background:color.ink,borderRadius:12,display:'block',
  }} /> : null;
}
function clipInfo(clip:ExerciseClip) {
  return clip.reps + (clip.reps === 1 ? ' estimated rep' : ' estimated reps')+' · '+format(clip.seconds);
}

export default function FormAnalysis({standalone = false,onUnsavedChange,initialExercise,onUseReps}: {
  standalone?:boolean;onClose?:()=>void;onUnsavedChange?:(value:boolean)=>void;initialExercise?:FormExercise;onUseReps?:(reps:number)=>void;
}) {
  const color = useColors();
  const reducedMotion = useReducedMotion();
  const ledgerScope = useLedger((state) => state.scope);
  const [embeddedScope,setEmbeddedScope] = useState<string | null>(null);
  const [embeddedExercise,setEmbeddedExercise] = useState<FormExercise>();
  const owner = standalone ? embeddedScope : ledgerScope;
  const video = useRef<HTMLVideoElement>(null);
  const releaseCamera = useRef<(() => void) | null>(null);
  const detector = useRef<FormState>(emptyForm);
  const [exercise,setExercise] = useState<FormExercise>(initialExercise ?? 'Squat');
  const [facing,setFacing] = useState<'Front camera'|'Rear camera'>('Front camera');
  const [mode,setMode] = useState<'idle'|'starting'|'active'>('idle');
  const [reading,setReading] = useState<FormState>(emptyForm);
  const [alignment,setAlignment] = useState<number|null>(null);
  const [modelState,setModelState] = useState<'loading'|'ready'|'unavailable'>('loading');
  const [error,setError] = useState('');
  const [libraryError,setLibraryError] = useState('');
  const [notice,setNotice] = useState('');
  const [saved,setSaved] = useState<ExerciseClip[]>([]);
  const [preview,setPreview] = useState<ExerciseClip | null>(null);
  const [confirm,setConfirm] = useState<ExerciseClip | null>(null);
  const [saving,setSaving] = useState(false);
  const [sharing,setSharing] = useState(false);
  const {start:record, stop:stopRecording, mode:recording, draft, time, clear} = useEvidenceRecorder(setError);
  useEffect(() => {
    if (draft) document.getElementById('fitledger-recording-review')?.scrollIntoView({behavior:reducedMotion === false ? 'smooth' : 'auto',block:'start'});
  },[draft,reducedMotion]);
  const busy = recording !== 'ready';
  const unsaved = busy || !!draft;
  useEffect(() => {
    if (!standalone) return;
    const readHost = () => {
      const host = window.FitLedgerCamera;
      if (!host || !window.ReactNativeWebView) return;
      setEmbeddedScope(host.owner);
      const requested = formExercises.find((item) => item === host.exercise);
      setEmbeddedExercise(requested);
      if (requested) setExercise(requested);
      useLedger.setState({theme:host.theme === 'dark' ? 'Dark' : 'Light'});
      nativeMessage('ready');
    };
    readHost();
    window.addEventListener('fitledger-camera-host',readHost);
    return () => window.removeEventListener('fitledger-camera-host',readHost);
  },[standalone]);
  useEffect(() => {
    let active = true;
    if (owner) void listClips(owner).then((clips) => { if (active) setSaved(clips); }).catch(() => {
      if (active) setLibraryError('Saved recordings could not be opened on this device.');
    });
    return () => { active = false; };
  },[owner]);
  useEffect(() => {
    nativeMessage('unsaved',{value:unsaved});
    onUnsavedChange?.(unsaved);
    if (!unsaved) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload',beforeUnload);
    return () => {window.removeEventListener('beforeunload',beforeUnload);onUnsavedChange?.(false);};
  },[unsaved,onUnsavedChange]);
  const cameraPause = useRef<() => void>(() => {});
  cameraPause.current = () => {
    stopRecording();
    releaseCamera.current?.();
    setMode('idle');
  };
  useEffect(() => {
    const hide = () => { if (document.hidden) cameraPause.current(); };
    const pause = () => cameraPause.current();
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('fitledger-camera-pause',pause);
    return () => {
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('fitledger-camera-pause',pause);
      releaseCamera.current?.();
    };
  },[]);
  function resetCount() {
    detector.current = emptyForm;
    setReading(emptyForm);
    setAlignment(null);
  }
  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera access needs a secure connection and a supported camera.');
      return;
    }
    setError(''); setNotice(''); resetCount(); setMode('starting'); setModelState('loading');
    let closed = false, stream: MediaStream | undefined, pose: PoseLandmarker | undefined, frame = 0;
    let processed = 0, rendered = 0;
    const release = () => {
      if (closed) return;
      closed = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
      pose?.close();
      if (video.current) video.current.srcObject = null;
    };
    releaseCamera.current = release;
    try {
      const camera = await navigator.mediaDevices.getUserMedia({video:{
        width:{ideal:640},height:{ideal:480},facingMode:{ideal:facing === 'Rear camera' ? 'environment' : 'user'},
      },audio:false});
      if (closed || !video.current) { camera.getTracks().forEach((track) => track.stop()); release(); return; }
      stream = camera;
      video.current.srcObject = camera;
      await video.current.play();
      if (closed) return;
      camera.getVideoTracks().forEach((track) => track.addEventListener('ended',() => {
        if (!closed) { cameraPause.current();setError('The camera disconnected. Reconnect it and try again.'); }
      },{once:true}));
      setMode('active');
    } catch (reason) {
      if (!closed) {
        release();
        setMode('idle');
        setError(reason instanceof Error && reason.name === 'NotAllowedError' ?
          'Camera access was denied. Allow it in device or browser settings.' : 'The camera could not start. Check whether another app is using it.');
      }
      return;
    }
    const local = standalone && window.FitLedgerCamera?.localAssets;
    try {
      const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
      const files = await FilesetResolver.forVisionTasks(local ? '/pose-assets' : 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/wasm');
      if (closed) return;
      const model = await PoseLandmarker.createFromOptions(files,{
        baseOptions:{modelAssetPath:local ? '/pose-assets/pose_landmarker_lite.task' :
          'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',delegate:'CPU'},
        runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:0.6,minPosePresenceConfidence:0.6,minTrackingConfidence:0.6,
      });
      if (closed) { model.close(); return; }
      pose = model;
      setModelState('ready');
      const loop = (timestamp:number) => {
        const element = video.current;
        if (closed || !element || !pose) return;
        if (timestamp-processed >= 80 && element.readyState >= 2) {
          processed = timestamp;
          try {
            const render = timestamp-rendered >= 170;
            pose.detectForVideo(element,timestamp,(result) => {
              const points = result.landmarks[0] ?? [];
              const ratio = element.videoWidth/Math.max(1,element.videoHeight);
              const angle = jointAngle(points,exercise,ratio);
              detector.current = formFrame(detector.current,angle,timestamp,exercise);
              if (render && exercise === 'Push-up') setAlignment(pushupAlignment(points,ratio));
            });
            if (render) { rendered = timestamp; setReading(detector.current); }
          } catch {
            pose.close();
            pose = undefined;
            setModelState('unavailable');
            return;
          }
        }
        frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
    } catch {
      if (!closed) setModelState('unavailable');
    }
  }
  async function save() {
    if (!draft || saving) return;
    setSaving(true); setError('');
    try {
      await keepClip(draft);
      setSaved((old) => [draft,...old.filter((item) => item.id !== draft.id)]);
      setLibraryError('');
      clear();
      setNotice('Recording saved on this device.');
    } catch { setError('The recording could not be saved. Check free space or download the clip.'); }
    finally { setSaving(false); }
  }
  async function share(clip: ExerciseClip) {
    setSharing(true); setError('');
    try { await exportClip(clip); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'The recording could not be exported.'); }
    finally {setSharing(false);}
  }
  const exportLabel = standalone ? 'Share video' : 'Download video';
  const last = reading.reps.at(-1);
  const apply = onUseReps ?? (embeddedExercise && window.FitLedgerCamera?.canApplyReps
    ? (reps:number) => nativeMessage('apply-reps',{reps,exercise}) : undefined);
  return <>
    {!standalone && <Title>Form camera</Title>}
    <Copy>Get live form cues, count reps, and record a silent video. Saved clips stay on this device.</Copy>
    <Panel>
      {mode === 'idle' ? <>{!initialExercise && !embeddedExercise && <Choices items={formExercises} value={exercise} onChange={(value) => {resetCount(); setExercise(value);}} />}
        <Choices items={['Front camera','Rear camera'] as const} value={facing} onChange={setFacing} /></> : null}
      <Spread><Heading>{exercise}</Heading>{recording === 'recording' && <Copy strong>Recording {format(time)} / {format(maxClipSeconds)}</Copy>}</Spread>
      <Copy>{cues[exercise]}</Copy>
      {mode !== 'idle' && <View style={{backgroundColor:color.ink,borderRadius:14,overflow:'hidden'}}>
        <video ref={video} muted playsInline aria-label="Live exercise camera preview" style={{
          display:'block',width:'100%',height:'auto',aspectRatio:'4/3',objectFit:'contain',maxHeight:420,
        }} />
      </View>}
      {mode === 'starting' && <Copy>Opening camera…</Copy>}
      {mode === 'active' && modelState === 'loading' && <Copy>Starting form guidance… You can record while it loads.</Copy>}
      {mode === 'active' && modelState === 'unavailable' && <Copy>Form guidance is unavailable. Video recording is available. Restart the camera to retry rep counting.</Copy>}
      {mode === 'active' && modelState === 'ready' && <Spread><View><Value>{reading.reps.length}</Value><Copy>Estimated reps</Copy></View>
        <View style={{flex:1,paddingLeft:16}}><Copy strong>{formFeedback(reading,exercise,alignment)}</Copy>
        {last && <Copy>Last rep {last.seconds.toFixed(1)} s · {Math.round(last.range)}° range</Copy>}</View>
      </Spread>}
      <Row>{mode === 'idle' ? <Button label="Start form camera" icon="videocam-outline" onPress={() => void start()} /> :
        <Button label={mode === 'starting' ? 'Cancel camera setup' : 'Stop camera'} kind="secondary" disabled={busy}
          onPress={() => { releaseCamera.current?.();setMode('idle'); }} />}
        {mode === 'active' && (busy ? <Button label={recording === 'processing' ? 'Preparing video…' : 'Stop recording'} icon="stop"
          disabled={recording === 'processing'} onPress={stopRecording} /> :
          <Button label="Record set" icon="radio-button-on" disabled={!owner || !!draft} onPress={() => {
            if (!owner || !video.current) return;
            setError('');setNotice('');resetCount();
            record(video.current,owner,exercise,() => detector.current.reps.length);
          }} />)}
      </Row>
      {!!apply && reading.reps.length > 0 && !unsaved && <Button label={'Use ' + reading.reps.length + (reading.reps.length === 1 ? ' rep for this set' : ' reps for this set')}
        icon="checkmark" onPress={() => apply(reading.reps.length)} />}
      {unsaved && <Copy>Save the clip before leaving this screen.</Copy>}
      {!!notice && <View accessibilityLiveRegion="polite"><Copy strong>{notice}</Copy></View>}
      <Notice text={error} />
    </Panel>
    {draft && <View nativeID="fitledger-recording-review"><Panel tone="solid"><Heading>Review recording</Heading><Copy>{clipInfo(draft)}{draft.overlay && ' · Rep counter in video'}</Copy>
      <Playback clip={draft} /><Row><Button label={saving ? 'Saving…' : 'Save recording'} disabled={saving || sharing} icon="save-outline" onPress={() => void save()} />
        <Button label={sharing ? 'Preparing video…' : exportLabel} kind="secondary" disabled={sharing || saving} onPress={() => void share(draft)} />
        <Button label="Discard recording" kind="danger" disabled={saving || sharing} onPress={clear} /></Row>
    </Panel></View>}
    <Panel><Spread><Heading>Saved recordings</Heading><Icon name="film-outline" color={color.muted} /></Spread>
      <Notice text={libraryError} />
      {!saved.length && !libraryError && <Copy>Saved videos and their rep counts will appear here.</Copy>}
      {saved.map((clip) => <Panel key={clip.id}><Spread><View style={{flex:1,minWidth:0}}><Copy strong>{clip.exercise}</Copy>
        <Copy>{clipInfo(clip)} · {new Date(clip.recordedAt).toLocaleDateString()}</Copy></View>
        <Button label={preview?.id === clip.id ? 'Close playback' : 'Play video'} kind="secondary" onPress={() => setPreview(preview?.id === clip.id ? null : clip)} /></Spread>
        {preview?.id === clip.id && <><Playback clip={clip} /><Row><Button label={sharing ? 'Preparing video…' : exportLabel} disabled={sharing}
          onPress={() => void share(clip)} /><Button label="Delete video" kind="danger" disabled={sharing} onPress={() => setConfirm(clip)} /></Row></>}
      </Panel>)}
    </Panel>
    {confirm && <Sheet title="Delete recording?" onClose={() => setConfirm(null)}><Copy>{confirm.exercise} · {clipInfo(confirm)}</Copy>
      <Button label="Delete saved recording" kind="danger" onPress={() => {
        const clip = confirm; setConfirm(null);
        void removeClip(clip.id).then(() => {setSaved((old) => old.filter((item) => item.id !== clip.id));setPreview(null);})
          .catch(() => setLibraryError('The recording could not be deleted. Try again.'));
      }} />
    </Sheet>}
  </>;
}
