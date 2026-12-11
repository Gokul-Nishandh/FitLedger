import { useEffect, useRef, useState } from 'react';
import { Image, Platform, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { backend } from './backend';
import { dayKey, validDay } from './model';
import { exactFood, meals, newId, parseMeal, positiveNumber, snapshot, tally, total, type Entry, type Food, type ScanResult } from './nutrition-model';
import { catalog } from './food-catalog';
import { allFoods, FoodPicker } from './nutrition-picker';
import { aiAvailable, findOnline, recognizePhoto, transcribeVoice } from './nutrition-service';
import { useNutrition } from './nutrition-screen';
import { message } from './store';
import { discardMedia } from './temporary-media';
import CameraBarcode from './camera-barcode';
import { Button, Choices, Copy, Dropdown, Field, Heading, Icon, Label, Notice, Panel, Row, Sheet, Spread, Title, Value, useColors, useScrollToStart } from './ui';

type Draft = {
  id: string; label: string; food?: Food; grams: string; estimate?: number;
  low?: number; high?: number; method?: string; uncertainty?: string; hidden?: string[];
};
type Photo = { uri: string; encoded: string };
const options = ['Meal photo','Barcode','Type or speak'] as const;

const fixture: ScanResult = {
  meal_description:'Demo South Indian breakfast',
  items:[
    { name:'Idli',estimated_grams:120,minimum_grams:100,maximum_grams:140,cooking_method:'Steamed',portion_uncertainty:'medium',possible_hidden_ingredients:[] },
    { name:'Sambar',estimated_grams:90,minimum_grams:60,maximum_grams:130,cooking_method:'Simmered',portion_uncertainty:'high',possible_hidden_ingredients:['Oil'] },
  ], requires_user_confirmation:true,
};
function scanDraft(result: ScanResult, foods: Food[], history: Entry[]): Draft[] {
  return result.items.map((item) => {
    const food = exactFood(foods,item.name);
    const previous = history.findLast((entry) => entry.food.id === food?.id)?.grams;
    const estimate = previous && previous >= item.minimum_grams && previous <= item.maximum_grams ? previous : item.estimated_grams;
    return { id:newId(),label:item.name,food,grams:String(Math.round(estimate*10)/10),estimate:item.estimated_grams,low:item.minimum_grams,
      high:item.maximum_grams,method:item.cooking_method,uncertainty:item.portion_uncertainty,hidden:item.possible_hidden_ingredients };
  });
}
function bytes64(bytes: Uint8Array) {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 8192) binary += String.fromCharCode(...bytes.subarray(index,index+8192));
  return btoa(binary);
}
function requestId() {
  return globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,(key) => {
    const number = Math.floor(Math.random()*16); return (key === 'x' ? number : number & 3 | 8).toString(16);
  });
}
export function VoiceInput({ onText, target = "meal description" }: { onText: (text:string) => void; target?: string }) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder,400);
  const [busy,setBusy] = useState(false);
  const [language,setLanguage] = useState<'English'|'Tamil'>('English');
  const [error,setError] = useState('');
  const [sentUri,setSentUri] = useState('');
  useEffect(() => { if (state.isRecording && state.durationMillis >= 25000) void recorder.stop().catch(() => {}); }, [recorder,state.durationMillis,state.isRecording]);
  async function toggle() {
    setBusy(true); setError('');
    try {
      if (state.isRecording || recorder.uri && recorder.uri !== sentUri) {
        if (state.isRecording) await recorder.stop();
        const uri = recorder.uri;
        if (!uri) throw new Error('No recording was captured.');
        const recording = await (await fetch(uri)).blob();
        const audio = new Uint8Array(await recording.arrayBuffer());
        if (!audio.length || audio.length > 2_100_000) throw new Error('Record a shorter ' + target + '.');
        const mime = Platform.OS === 'web' ? recording.type.split(';')[0] || 'audio/webm' : 'audio/mp4';
        const text = await transcribeVoice({ action:'voice',requestId:requestId(),audio:bytes64(audio),mime,language:language === 'Tamil' ? 'ta' : 'en' });
        setSentUri(uri);discardMedia(uri);onText(text);
        return;
      }
      if (!backend) throw new Error('Sign in to transcribe a recording, or type your ' + target + '.');
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) throw new Error('Allow microphone access or type your ' + target + '.');
      await setAudioModeAsync({ allowsRecording:true,playsInSilentMode:true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (reason) { setError(message(reason)); }
    finally { setBusy(false); }
  }
  return <View style={{ gap:7 }}>
    <Choices items={['English','Tamil'] as const} value={language} onChange={setLanguage} />
    <Button label={busy ? 'Working…' : state.isRecording ? 'Stop and transcribe' : recorder.uri && recorder.uri !== sentUri ? 'Transcribe recording' : 'Record ' + target}
      kind="secondary" icon="mic-outline" disabled={busy} onPress={() => void toggle()} />
    {state.isRecording && <Copy>Recording… {Math.floor(state.durationMillis/1000)} / 25 s</Copy>}
    <Notice text={error} />
  </View>;
}
export function MealScanner({ onDiary }: { onDiary: (day?: string, meal?: string) => void }) {
  const { nutrition,update,createFood,favourite } = useNutrition();
  const colors = useColors();
  const [mode,setMode] = useState<typeof options[number]>('Meal photo');
  const [photos,setPhotos] = useState<Photo[]>([]);
  const [rows,setRows] = useState<Draft[] | null>(null);
  const [description,setDescription] = useState('');
  const [demo,setDemo] = useState(false);
  const [sourceId,setSourceId] = useState<string | undefined>();
  const [text,setText] = useState('');
  const [barcode,setBarcode] = useState('');
  const [camera,setCamera] = useState(false);
  const [plate,setPlate] = useState('');
  const [portion,setPortion] = useState('Medium');
  const [oil,setOil] = useState('');
  const [day,setDay] = useState(dayKey());
  const [meal,setMeal] = useState('Lunch');
  const [replace,setReplace] = useState<string | null>(null);
  const [busy,setBusy] = useState('');
  const [ai,setAi] = useState<boolean | null>(backend ? null : false);
  const [error,setError] = useState('');
  const request = useRef<AbortController | null>(null);
  const photoFiles = useRef(new Set<string>());
  const saving = useRef(false);
  const scrollToStart = useScrollToStart();
  const reviewing = rows !== null;
  useEffect(() => { scrollToStart(); }, [reviewing,mode,scrollToStart]);
  useEffect(() => {
    const files = photoFiles.current;
    return () => { request.current?.abort();files.forEach(discardMedia);files.clear(); };
  }, []);
  useEffect(() => {
    if (!backend) return;
    let active = true;
    void aiAvailable().then((enabled) => { if (active) setAi(enabled); }).catch(() => {});
    return () => { active = false; };
  }, []);
  const foods = allFoods(nutrition);
  const categories = [...new Set([...meals,...nutrition.categories])];
  const activeReplacement = rows?.find((row) => row.id === replace);
  const selectedOil = oil.trim() ? positiveNumber(oil,0.1,100) : null;
  const oilFood = catalog.find((food) => food.id === 'oil')!;
  const parts = (rows ?? []).flatMap((row) => {
    const grams = positiveNumber(row.grams);
    return row.food && grams ? [snapshot(row.food,grams,row.id)] : [];
  });
  const totalParts = selectedOil ? [...parts,snapshot(oilFood,selectedOil,'oil')] : parts;
  const complete = !!rows?.length && parts.length === rows.length && (!oil.trim() || selectedOil !== null) && validDay(day) && day <= dayKey();
  const numbers = total(totalParts);
  const estimatedRows = rows?.filter((row) => row.low && row.high) ?? [];
  const ranged = estimatedRows.length > 0 && estimatedRows.every((row) => row.food?.per100.kcal != null);
  const range = ranged ? estimatedRows.reduce(([min,max],row) => [min + row.low! * row.food!.per100.kcal! / 100,max + row.high! * row.food!.per100.kcal! / 100],[0,0]) : null;
  const patch = (id:string, change:Partial<Draft>) => setRows((old) => old?.map((row) => row.id === id ? { ...row,...change } : row) ?? null);
  function resetReview() {
    setRows(null);setDescription('');setSourceId(undefined);setOil('');setDemo(false);setError('');
  }
  async function pickPhoto(useCamera: boolean) {
    setError('');
    try {
      if (useCamera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) throw new Error('Camera access was denied. Choose a photo instead.');
      const result = await (useCamera ? ImagePicker.launchCameraAsync({mediaTypes:['images'],quality:0.85}) : ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:0.85}));
      if (result.canceled) return;
      const source = result.assets[0];
      if (source.fileSize && source.fileSize > 25_000_000 || source.mimeType && !source.mimeType.startsWith('image/') || !source.width || !source.height) throw new Error('Choose an image smaller than 25 MB.');
      setBusy('Preparing photo…');
      const context = ImageManipulator.manipulate(source.uri);
      if (Math.max(source.width,source.height) > 1200) context.resize(source.width >= source.height ? { width:1200 } : { height:1200 });
      const photo = await (await context.renderAsync()).saveAsync({format:SaveFormat.JPEG,compress:0.72,base64:true});
      if (!photo.base64 || photo.base64.length > 2_000_000) throw new Error('The compressed photo is too large. Choose a smaller image.');
      photoFiles.current.add(photo.uri);
      setPhotos((old) => [...old.slice(0,1),{uri:photo.uri,encoded:photo.base64!}]);
    } catch (reason) { setError(message(reason)); }
    finally { setBusy(''); }
  }
  async function scan() {
    if (request.current || photos.length === 0) return;
    const plateCm = plate.trim() ? positiveNumber(plate,8,60) : null;
    if (plate.trim() && plateCm == null) { setError('Enter a plate diameter between 8 and 60 cm.'); return; }
    const controller = new AbortController(); request.current = controller;
    const id = requestId();
    setBusy('Analyzing photo…');setError('');
    try {
      const result = await recognizePhoto({action:'photo',requestId:id,images:photos.map((photo) => photo.encoded),plateCm,portion},controller.signal);
      if (controller.signal.aborted) return;
      setRows(scanDraft(result,foods,nutrition.entries));setDescription(result.meal_description);setSourceId(id);setDemo(false);
    } catch (reason) { if (!controller.signal.aborted) setError(message(reason)); }
    finally { if (request.current === controller) { request.current = null;setBusy(''); } }
  }
  async function lookup(code = barcode) {
    if (!/^\d{8,14}$/.test(code.trim())) { setError('Enter the 8–14 digits printed below the barcode.'); return; }
    setError('');setBusy('Looking up product…');
    try {
      const [food] = await findOnline({action:'barcode',code:code.trim()});
      if (!food) { setRows([{id:newId(),label:'Unknown barcode '+code,grams:'100'}]);setDescription('Enter the package label');return; }
      setRows([{id:newId(),label:food.name,food,grams:String(food.servings[0]?.grams ?? 100)}]);setDescription('Review the package label');
    } catch (reason) { setError(message(reason)); }
    finally { setBusy(''); }
  }
  function confirm() {
    if (saving.current || !complete || !rows) return;
    saving.current = true;
    const confirmed: Entry[] = totalParts.map((part) => ({
      ...part,id:newId(),day,meal,scanId:sourceId,estimatedGrams:rows.find((row) => row.id === part.id)?.estimate,
    }));
    update((old) => ({ ...old,entries:[...old.entries,...confirmed] }));
    setPhotos([]);onDiary(day, meal);
  }
  return <>
    <Spread><Title>{rows ? 'Review meal' : 'Scan'}</Title><Button label="Open diary" kind="secondary" onPress={() => onDiary()} /></Spread>
    {rows === null ? <>
      <Choices items={options} value={mode} onChange={(value) => { if (!busy) { setMode(value);setError(''); } }} />
      {mode === 'Meal photo' && <Panel tone="solid"><Heading>Start with a meal photo</Heading>
        {!photos.length && <View style={{ borderWidth:1,borderColor:colors.line,borderStyle:'dashed',borderRadius:20,minHeight:140,alignItems:'center',justifyContent:'center',gap:9,padding:12 }}><Icon name="camera-outline" color={colors.accent} size={36} /><Copy>Photograph the full plate in good light.</Copy></View>}
        {photos.map((photo,index) => <Spread key={photo.uri}><Image source={{uri:photo.uri}} accessibilityLabel={'Selected meal photo '+(index+1)} style={{width:132,height:94,borderRadius:8}} />
          <Button label={'Remove photo '+(index+1)} kind="secondary" disabled={!!busy} onPress={() => {
            discardMedia(photo.uri);photoFiles.current.delete(photo.uri);setPhotos((old) => old.filter((_,i) => i !== index));
          }} /></Spread>)}
        <Row><Button label="Take photo" icon="camera-outline" kind="secondary" disabled={!!busy || photos.length >= 2} onPress={() => void pickPhoto(true)} />
          <Button label="Choose photo" icon="image-outline" kind="secondary" disabled={!!busy || photos.length >= 2} onPress={() => void pickPhoto(false)} /></Row>
        <Row><Field label="Plate diameter (cm, optional)" value={plate} onChangeText={setPlate} keyboardType="decimal-pad" maxLength={6} /></Row>
        <Choices items={['Small','Medium','Large']} value={portion} onChange={setPortion} />
        <Copy>Analyze photo sends only the selected images and portion clues to the AI provider. FitLedger does not keep the images on its server. Photos cannot reveal precise weight or hidden oil.</Copy>
        {ai === false && <Copy>{backend ? 'AI analysis is unavailable until a provider key is configured. You can use typed meals.' : 'Sign in for online photo analysis, or try typed meals.'}</Copy>}
        <Button label={busy || 'Analyze photo'} disabled={!!busy || !photos.length || ai === false} onPress={() => void scan()} />
        {request.current && <Button label="Cancel analysis" kind="secondary" onPress={() => { request.current?.abort();request.current=null;setBusy(''); }} />}
        {__DEV__ && !backend && <Button label="Try sample scan" kind="secondary" onPress={() => { setDemo(true);setRows(scanDraft(fixture,foods,[]));setDescription('Sample result · no AI request'); }} />}
      </Panel>}
      {mode === 'Barcode' && <Panel><Heading>Packaged food</Heading>
        <Button label="Scan barcode with camera" icon="barcode-outline" kind="secondary" onPress={() => setCamera(true)} />
        <Row><Field label="Barcode digits" value={barcode} onChangeText={setBarcode} maxLength={14} keyboardType="number-pad" /></Row>
        <Button label={busy || 'Look up barcode'} disabled={!!busy} onPress={() => void lookup()} />
        <Copy>Data from Open Food Facts under ODbL. Check values against the package label.</Copy>
      </Panel>}
      {mode === 'Type or speak' && <Panel><Heading>Describe what you ate</Heading>
        <Row><Field label="Meal description" value={text} onChangeText={setText} multiline maxLength={500} placeholder="Two idlis with sambar and one boiled egg" /></Row>
        <Button label="Review typed meal" disabled={!text.trim()} onPress={() => {
          setDescription('Review typed meal');setRows(parseMeal(text,foods).map((part) => ({ id:newId(),label:part.name,food:part.food,grams:part.grams == null ? '' : String(Math.round(part.grams*10)/10) })));
        }} />
        <Copy>Voice sends a recording to your server’s speech provider. Review the transcription before saving.</Copy>
        {ai !== false ? <VoiceInput onText={setText} /> : <Copy>{backend ? 'Voice transcription needs the server AI key.' : 'Sign in to use voice transcription.'}</Copy>}
      </Panel>}
      <Notice text={error} />
    </> : <>
      <Copy strong>{description}</Copy>
      {demo && <Copy>This is synthetic demo data. Confirm it only to try the review flow.</Copy>}
      {photos[0] && <Image source={{uri:photos[0].uri}} accessibilityLabel="Meal photo under review" style={{width:'100%',height:160,borderRadius:14}} resizeMode="contain" />}
      <Panel tone="solid"><Spread><Label>Known calories</Label><Value>{tally('kcal',numbers.values.kcal)} kcal</Value></Spread>
        <Copy>Protein {tally('protein',numbers.values.protein)} g · Carbs {tally('carbs',numbers.values.carbs)} g · Fat {tally('fat',numbers.values.fat)} g</Copy>
        {range && <Copy>Photo range: {Math.round(range[0])}–{Math.round(range[1])} kcal using the original weight estimates for matched foods, before extra oil.</Copy>}
        {Object.keys(numbers.missing).length > 0 && <Copy>Missing nutrition values are excluded from these subtotals.</Copy>}
      </Panel>
      {!rows.length && <Copy>No foods were identified. Add one manually or scan another photo.</Copy>}
      {rows.map((row) => <Panel key={row.id}>
        <Heading>{row.food?.name ?? row.label}</Heading>
        <Copy>{row.food ? row.food.source : 'No exact match. Select a food or enter its label.'}</Copy>
        {!!row.low && <Copy>Estimated range {row.low}–{row.high} g · {row.uncertainty} uncertainty{row.method ? ' · '+row.method : ''}</Copy>}
        {!!row.hidden?.length && <Copy>Possible hidden ingredients: {row.hidden.join(', ')}</Copy>}
        <Row><Field label={'Grams for '+(row.food?.name ?? row.label)} keyboardType="decimal-pad" value={row.grams} maxLength={10} onChangeText={(value) => patch(row.id,{grams:value})} />
          <Copy>{row.food?.per100.kcal != null && positiveNumber(row.grams) ? tally('kcal',row.food.per100.kcal*Number(row.grams.replace(',','.'))/100) : '—'} kcal</Copy></Row>
        {!!row.food && <Copy>Protein {tally('protein',row.food.per100.protein == null ? undefined : row.food.per100.protein*(positiveNumber(row.grams) ?? 0)/100)} g · Carbs {tally('carbs',row.food.per100.carbs == null ? undefined : row.food.per100.carbs*(positiveNumber(row.grams) ?? 0)/100)} g · Fat {tally('fat',row.food.per100.fat == null ? undefined : row.food.per100.fat*(positiveNumber(row.grams) ?? 0)/100)} g</Copy>}
        <Row><Button label={'Replace '+(row.food?.name ?? row.label)} kind="secondary" onPress={() => setReplace(row.id)} />
          <Button label={'Remove '+(row.food?.name ?? row.label)} kind="danger" onPress={() => setRows((old) => old?.filter((item) => item.id !== row.id) ?? [])} /></Row>
      </Panel>)}
      <Button label="Add missing food" icon="add" kind="secondary" onPress={() => setReplace('new')} />
      <Row><Field label="Extra cooking oil (g, optional)" value={oil} onChangeText={setOil} keyboardType="decimal-pad" maxLength={6} />
        <Field label="Meal date (YYYY-MM-DD)" value={day} onChangeText={setDay} maxLength={10} /></Row>
      <Copy>Add oil here only when it is missing from the selected food or recipe.</Copy>
      <Dropdown label="Meal" items={categories} value={meal} onChange={setMeal} />
      <Row><Button label="Confirm meal" icon="checkmark" disabled={!complete} onPress={confirm} />
        <Button label="Start another scan" kind="secondary" onPress={() => { resetReview();photoFiles.current.forEach(discardMedia);photoFiles.current.clear();setPhotos([]); }} /></Row>
    </>}
    {camera && <CameraBarcode onClose={() => setCamera(false)} onCode={(code) => { setBarcode(code);setCamera(false);void lookup(code); }} />}
    {replace && <Sheet title={replace === 'new' ? 'Add missing food' : 'Choose food'} onClose={() => setReplace(null)}>
      <FoodPicker nutrition={nutrition} queryHint={activeReplacement?.label} initialFood={activeReplacement?.food} initialGrams={positiveNumber(activeReplacement?.grams ?? '') ?? undefined}
        onCreate={createFood} onFavourite={favourite} onPick={(food,grams) => {
          if (replace === 'new') setRows((old) => [...(old ?? []),{id:newId(),label:food.name,food,grams:String(grams)}]);
          else patch(replace,{food,grams:String(grams)});
          setReplace(null);
        }} />
    </Sheet>}
  </>;
}
