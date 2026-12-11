import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEvent } from 'expo';
import { SvgXml } from 'react-native-svg';
import type { Exercise } from './model';
import { exerciseClips } from './exercise-clips.generated';
import { guideFor, recommendations } from './exercise-guides';
import { frameSvg } from './exercise-motion';
import { Button, Copy, Heading, Label, Panel, Row, Spread, useColors } from './ui';

function Clip({ exercise, source }: { exercise: Exercise; source: number }) {
  const colors = useColors();
  const guide = guideFor(exercise)!;
  const [started, setStarted] = useState(false);
  const [slow, setSlow] = useState(false);
  const player = useVideoPlayer(source, (video) => { video.loop = true; video.muted = true; });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  return <>
    <View accessible accessibilityRole="image" accessibilityLabel={'Illustrated ' + exercise.name + ' movement preview'} style={{ width:'100%', maxWidth:608, alignSelf:'center', aspectRatio:1.6, backgroundColor:'#171b0d', borderTopRightRadius:24, borderBottomLeftRadius:24, overflow:'hidden' }}>
      <VideoView style={[StyleSheet.absoluteFillObject, { width: '100%', height: '100%' }]} player={player} contentFit="contain" nativeControls={false} />
      {(!started || status === 'error') && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor:'#171b0d' }]}>
        <SvgXml xml={frameSvg(guide.movement, exercise.name, exercise.muscle, 0, guide.variant, exercise.equipment)} width="100%" height="100%" />
      </View>}
    </View>
    <Row>
      <Button label={isPlaying ? 'Pause demonstration' : 'Play demonstration'} icon={isPlaying ? 'pause' : 'play'} onPress={() => {
        if (isPlaying) player.pause();
        else { setStarted(true); player.play(); }
      }} disabled={status === 'error'} />
      <Button label={slow ? '0.5× speed' : '1× speed'} kind="secondary" onPress={() => { player.playbackRate = slow ? 1 : 0.5; setSlow(!slow); }} />
      <Button label="Restart" kind="secondary" onPress={() => { player.currentTime = 0; }} />
    </Row>
    {status === 'error' && <Copy>Video could not load. The starting pose and form cue remain available.</Copy>}
    <View style={{ flexDirection:'row', alignItems:'center', gap:8 }}>
      <View style={{ width:10,height:10,borderRadius:3,backgroundColor:'#eaff35',borderWidth:1,borderColor:colors.line }} /><Copy>Electric yellow highlights the main region trained.</Copy>
    </View>
  </>;
}

export function ExerciseDetails({ exercise, library, onSelect, onPick }: {
  exercise: Exercise;
  library: Exercise[];
  onSelect: (exercise: Exercise) => void;
  onPick?: (id: string) => void;
}) {
  const guide = guideFor(exercise);
  const source = exerciseClips[exercise.id];
  const alternatives = recommendations(exercise, library);
  return <>
    <Copy>{exercise.equipment} · {exercise.type} · {exercise.measure}</Copy>
    {source !== undefined && guide ? <Clip key={exercise.id} exercise={exercise} source={source} /> : <Copy>This custom exercise has no movement video.</Copy>}
    <Panel>
      <Heading>Muscles worked</Heading>
      <Label>Primary</Label><Copy strong>{guide ? guide.primary.join(' · ') : exercise.muscle}</Copy>
      <Label>Assisting and stabilizing</Label><Copy>{guide ? guide.secondary.join(' · ') || 'No separate assisting muscles listed.' : exercise.secondary || 'None listed'}</Copy>
      <Heading>Form cue</Heading><Copy>{guide?.form ?? exercise.instructions}</Copy>
    </Panel>
    {onPick && <Button label="Add this exercise" icon="add" onPress={() => onPick(exercise.id)} />}
    {!!alternatives.length && <Panel><Heading>Recommended alternatives</Heading>
      {alternatives.map((item) => <Spread key={item.exercise.id}><View style={{ flex:1, minWidth:0 }}><Copy strong>{item.exercise.name}</Copy><Copy>{item.reason} · {item.exercise.equipment}</Copy></View>
        <Button label={'View ' + item.exercise.name} kind="secondary" onPress={() => onSelect(item.exercise)} /></Spread>)}
    </Panel>}
  </>;
}
