import { useEffect, useRef, useState } from 'react';
import { evidenceMime, maxClipBytes, maxClipSeconds, type ExerciseClip } from './exercise-clips-local';
import type { FormExercise } from './pose-model';
import { uuid } from './uuid';

type Capture = {
  recorder: MediaRecorder;
  release: () => void;
  stopAt: number | null;
  reps: number;
  frames: Blob[];
  bytes: number;
  expired: ReturnType<typeof setTimeout>;
};

function overlayStream(video: HTMLVideoElement, text: () => string) {
  const canvas = document.createElement('canvas');
  const scale = Math.min(1,720/Math.max(video.videoWidth,video.videoHeight));
  canvas.width = Math.max(2,Math.round(video.videoWidth*scale));
  canvas.height = Math.max(2,Math.round(video.videoHeight*scale));
  const context = canvas.getContext('2d');
  if (!context || !canvas.captureStream) return null;
  let frame = 0;
  const draw = () => {
    context.drawImage(video,0,0,canvas.width,canvas.height);
    const size = Math.max(15,Math.round(canvas.width/30));
    context.font = 'bold '+size+'px sans-serif';
    const label = text();
    context.fillStyle = 'rgba(0,0,0,.76)';
    context.fillRect(12,12,context.measureText(label).width+22,size+20);
    context.fillStyle = '#fff';
    context.fillText(label,23,26+size/2);
  };
  draw();
  const media = canvas.captureStream(24);
  if (!media.getVideoTracks().length) return null;
  const loop = () => {
    if (video.readyState >= 2) draw();
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);
  return { media, release:() => { cancelAnimationFrame(frame); media.getTracks().forEach((track) => track.stop()); } };
}

export function useEvidenceRecorder(onError: (error:string)=>void) {
  const active = useRef<Capture | null>(null);
  const alive = useRef(false);
  const count = useRef<() => number>(() => 0);
  const [mode,setMode] = useState<'ready'|'recording'|'processing'>('ready');
  const [draft,setDraft] = useState<ExerciseClip | null>(null);
  const [time,setTime] = useState(0);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      const current = active.current;
      active.current = null;
      if (current) {
        clearTimeout(current.expired);
        if (current.recorder.state !== 'inactive') current.recorder.stop();
        current.release();
      }
    };
  },[]);
  const stop = () => {
    const current = active.current;
    if (!current || current.stopAt !== null) return;
    current.stopAt = performance.now();
    current.reps = count.current();
    setMode('processing');
    if (current.recorder.state !== 'inactive') current.recorder.stop();
  };
  function start(video: HTMLVideoElement, owner: string, exercise: FormExercise, read: () => number) {
    if (active.current || draft) return;
    if (!window.MediaRecorder || !video.videoWidth || !(video.srcObject instanceof MediaStream)) {
      onError('Video recording is unavailable here. Try an updated browser or Android System WebView.');
      return;
    }
    count.current = read;
    setTime(0);
    const startedAt = performance.now();
    const recordedAt = Date.now();
    let composited: ReturnType<typeof overlayStream> = null;
    try {
      try { composited = overlayStream(video,() => exercise+'  |  '+read()+' reps'); } catch {}
      const mimeType = ['video/webm;codecs=vp8','video/mp4','video/webm'].find((type) => MediaRecorder.isTypeSupported(type));
      const options = { videoBitsPerSecond:1500000, ...(mimeType && {mimeType}) };
      let recorder: MediaRecorder;
      try { recorder = new MediaRecorder(composited?.media ?? video.srcObject, options); }
      catch {
        composited?.release();
        composited = null;
        recorder = new MediaRecorder(video.srcObject, options);
      }
      const capture: Capture = {recorder,release:() => composited?.release(),frames:[],bytes:0,reps:0,stopAt:null,
        expired:setTimeout(stop,maxClipSeconds*1000)};
      active.current = capture;
      const finish = () => {
        clearTimeout(capture.expired);
        capture.release();
        if (active.current !== capture || !alive.current) return false;
        active.current = null;
        setMode('ready');
        return true;
      };
      recorder.ondataavailable = ({data}) => {
        if (!data.size || !alive.current) return;
        capture.bytes += data.size;
        if (capture.bytes > maxClipBytes) { stop(); return; }
        capture.frames.push(data);
        setTime(Math.min(maxClipSeconds,Math.floor((performance.now()-startedAt)/1000)));
      };
      recorder.onerror = () => { if (finish()) onError('The camera could not finish recording. Try a shorter clip.'); };
      recorder.onstop = () => {
        if (!finish()) return;
        const mime = (recorder.mimeType || capture.frames[0]?.type || '').split(';')[0];
        if (!evidenceMime.some((value) => value === mime) || !capture.frames.length || capture.bytes > maxClipBytes) {
          onError('The clip could not be saved. Try recording again for a few seconds.');
          return;
        }
        const clipMime = mime === 'video/mp4' ? 'video/mp4' : 'video/webm';
        setDraft({id:uuid(),owner,exercise,reps:capture.stopAt === null ? read() : capture.reps,
          seconds:Math.min(maxClipSeconds,Math.max(1,Math.round(((capture.stopAt ?? performance.now())-startedAt)/1000))),
          recordedAt,media:new Blob(capture.frames,{type:clipMime}),mime:clipMime,overlay:!!composited});
      };
      recorder.start(500);
      setMode('recording');
    } catch {
      if (active.current) clearTimeout(active.current.expired);
      active.current = null;
      composited?.release();
      onError('Video recording could not start. Try an updated browser or Android System WebView.');
    }
  }
  return {start, stop, mode, draft, time, clear:() => setDraft(null)};
}
