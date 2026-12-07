import { useEffect, useRef, useState } from 'react';
import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import { emptyForm, formExercises, formFrame, jointAngle, type FormExercise, type FormState } from './pose-model';
import { Button, Choices, Copy, Heading, Notice, Panel, Row, Spread, Title, useColors } from './ui';

const cues: Record<FormExercise,string> = {
  Squat:'Place the camera at hip height to your side. Keep your hip, knee and ankle in the frame. Start upright.',
  'Push-up':'Place the camera low to your side, with the whole body in frame. Start at the top with arms extended.',
  'Bicep curl':'Place the camera to the side of your working arm. Keep shoulder, elbow and wrist in view. Start with the arm lowered.',
};
export default function FormAnalysis() {
  const color = useColors();
  const video = useRef<HTMLVideoElement>(null);
  const stop = useRef<(() => void) | null>(null);
  const [exercise,setExercise] = useState<FormExercise>('Squat');
  const [mode,setMode] = useState<'idle'|'starting'|'active'>('idle');
  const [reading,setReading] = useState<FormState>(emptyForm);
  const [error,setError] = useState('');
  useEffect(() => () => stop.current?.(),[]);
  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) {setError('Use a secure web connection or localhost with a camera.'); return;}
    setError('');setReading(emptyForm);setMode('starting');
    let closed = false, stream: MediaStream | undefined, pose:PoseLandmarker | undefined, frame = 0;
    let state = emptyForm, processed = 0, rendered = 0;
    const release = () => {
      closed = true;cancelAnimationFrame(frame);stream?.getTracks().forEach((track) => track.stop());pose?.close();
      if (video.current) video.current.srcObject = null;
    };
    stop.current = release;
    try {
      const {FilesetResolver,PoseLandmarker} = await import('@mediapipe/tasks-vision');
      const files = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/wasm');
      if (closed) return;
      const model = await PoseLandmarker.createFromOptions(files,{
        baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',delegate:'CPU'},
        runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:0.6,minPosePresenceConfidence:0.6,minTrackingConfidence:0.6,
      });
      if (closed) { model.close(); return; }
      pose = model;
      const camera = await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},facingMode:'user'},audio:false});
      if (closed || !video.current) {camera.getTracks().forEach((track) => track.stop());release();return;}
      stream = camera;video.current.srcObject = camera;await video.current.play();
      if (closed) return;
      setMode('active');
      const loop = (time:number) => {
        if (closed || !video.current || !pose) return;
        if (time-processed >= 84 && video.current.readyState >= 2) {
          processed = time;
          try {
            pose.detectForVideo(video.current,time,(result) => {
              const element = video.current!;
              const angle = jointAngle(result.landmarks[0] ?? [],exercise,element.videoWidth/Math.max(1,element.videoHeight));
              state = formFrame(state,angle,time,exercise);
            });
            if (time-rendered >= 160) {rendered = time;setReading(state);}
          } catch {release();setError('Pose tracking stopped. Restart the camera to try again.');setMode('idle');return;}
        }
        frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
    } catch (error) {
      if (!closed) {
        release();setMode('idle');setError(error instanceof Error && error.name === 'NotAllowedError' ?
          'Camera access was denied. Allow it in your browser settings.' : 'The camera or pose model could not start. Check your camera and connection.');
      }
    }
  }
  const completed = reading.reps.at(-1);
  return <>
    <Title>Form camera</Title>
    <Copy>Experimental feedback estimates joint movement from a side view. Video stays on your device. The browser downloads the pose model when you start.</Copy>
    {mode === 'idle' && <Choices items={formExercises} value={exercise} onChange={(value) => {setReading(emptyForm);setExercise(value);}} />}
    <Panel><Heading>{exercise}</Heading><Copy>{cues[exercise]}</Copy>
      {mode !== 'idle' && <video ref={video} muted playsInline aria-label="Your live exercise camera preview" style={{width:'100%',height:'auto',aspectRatio:'4/3',maxHeight:380,background:color.raised,borderRadius:12}} />}
      <Row>{mode === 'idle' ? <Button label="Start form camera" icon="videocam-outline" onPress={() => void start()} /> :
        <Button label={mode === 'starting' ? 'Cancel camera setup' : 'Stop camera'} kind="secondary" onPress={() => {stop.current?.();setMode('idle');}} />}</Row>
      {mode === 'starting' && <Copy>Loading the on-device pose model…</Copy>}
      {mode === 'active' && <Copy>{reading.angle === null ? 'Move back until the working joint is clear.' : reading.phase === 'calibrate' ? 'Return to your starting position.' : 'Tracking your movement.'}</Copy>}
      <Spread><Copy strong>{reading.reps.length} reps</Copy><Copy>{reading.angle === null ? 'Angle unavailable' : 'Approx. '+Math.round(reading.angle)+'°'}</Copy></Spread>
      {completed && <Copy>Last rep: {completed.seconds.toFixed(1)} s · {Math.round(completed.range)}° range. {reading.reps.length >= 3 ?
        'Range spread over 3 reps: '+Math.round(Math.max(...reading.reps.slice(-3).map((item) => item.range))-Math.min(...reading.reps.slice(-3).map((item) => item.range)))+'°.' : ''}</Copy>}
      <Notice text={error} />
    </Panel>
  </>;
}
