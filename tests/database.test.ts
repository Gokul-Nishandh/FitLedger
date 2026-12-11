import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { defaults, emptyLedger } from '../src/model';
import { catalog } from '../src/food-catalog';

test('migration round trips nested records, rejects stale writes and isolates users and files', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create schema storage;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
      create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects (bucket_id text, name text, primary key (bucket_id, name));
      alter table storage.objects enable row level security;
      create function storage.foldername(name text) returns text[] language sql immutable as
        'select (string_to_array(name, ''/''))[1:array_length(string_to_array(name, ''/''),1)-1]';
      grant usage on schema auth, storage to authenticated;
      grant select, insert, update, delete on storage.objects to authenticated;
      insert into auth.users values ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002');
    `);
    await db.exec(await readFile('supabase/migrations/20261207000100_fitledger_phase_one.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261207121537_fitledger_nutrition.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261207130312_fitledger_coaching.sql', 'utf8'));
    const alice = '00000000-0000-0000-0000-000000000001';
    const bob = '00000000-0000-0000-0000-000000000002';
    await db.exec('set role anon');
    await assert.rejects(db.query('select public.fitledger_read()'), /permission denied/i);
    await assert.rejects(db.query('select public.fitledger_read_v2()'), /permission denied/i);
    await assert.rejects(db.query('select public.fitledger_read_v3()'), /permission denied/i);
    await db.exec('set role authenticated');
    const identity = (user: string) => db.query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
    await identity(alice);
    const { nutrition, coaching, ...base } = emptyLedger;
    const document = {
      ...base,
      profile: { ...defaults, name: 'Alice', age: 30, height: 170, weight: 72, targetWeight: 70 },
      templates: [{ id: 't1', name: 'Push', split: 'Custom', days: [1, 5], exercises: ['bench-press'] }],
      workouts: [{ id: 's1', day: '2026-12-07', finishedAt: 2, exercises: [{ id: 'e1', exerciseId: 'bench-press', sets: [{ id: 'set1', done: true, reps: '5' }] }] }],
      favourites: ['bench-press'],
      steps: { '2026-12-07': 9000 },
    };
    const write = (expected: number) => db.query<{ revision: number }>('select public.fitledger_write($1::jsonb, $2) as revision', [JSON.stringify(document), expected]);
    assert.equal((await write(0)).rows[0].revision, 1);
    const read = () => db.query<{ state: { revision: number; document: typeof document } }>('select public.fitledger_read() as state');
    assert.deepEqual((await read()).rows[0].state.document, document);
    await assert.rejects(write(0), /changed on another device/);
    assert.equal((await read()).rows[0].state.revision, 1);
    await db.query("insert into storage.objects values ('fitledger-progress', $1)", [alice + '/photo.jpg']);
    await assert.rejects(db.query("insert into storage.objects values ('fitledger-progress', $1)", [bob + '/photo.jpg']), /row-level security/);
    await identity(bob);
    assert.equal((await read()).rows[0].state.revision, 0);
    assert.deepEqual((await db.query('select * from public.fitledger_workout_sessions')).rows, []);
    assert.deepEqual((await db.query('select * from storage.objects')).rows, []);
    await assert.rejects(db.query("insert into public.fitledger_profiles (user_id, entry_id, payload) values ($1,'profile','{}')", [alice]), /row-level security/);
    await identity(alice);
    assert.equal((await db.query('select * from storage.objects')).rows.length, 1);
    const food = catalog.find((item) => item.id === 'idli')!;
    const entry = { id:'meal-item', food, grams:120, day:'2026-12-07', meal:'Breakfast' };
    const recipe = { id:'recipe', name:'My idli', cookedGrams:120, servings:2, favourite:false, ingredients:[{id:'ingredient',food,grams:120}] };
    const v2 = { ...document, nutrition:{ ...nutrition, entries:[entry],recipes:[recipe],fibreTarget:30 } };
    const writeV2 = (payload: typeof v2, revision: number) => db.query<{ revision: number }>('select public.fitledger_write_v2($1::jsonb,$2) as revision',[JSON.stringify(payload),revision]);
    const readV2 = () => db.query<{ state:{revision:number;document:typeof v2} }>('select public.fitledger_read_v2() as state');
    assert.equal((await writeV2(v2,1)).rows[0].revision,2);
    assert.deepEqual((await readV2()).rows[0].state.document,v2);
    await assert.rejects(writeV2(v2,1), /changed on another device/);
    assert.equal((await write(2)).rows[0].revision,3);
    assert.deepEqual((await readV2()).rows[0].state.document.nutrition,v2.nutrition);
    await identity(bob);
    assert.deepEqual((await readV2()).rows[0].state.document.nutrition.entries,[]);
    assert.deepEqual((await db.query('select * from public.fitledger_recipe_ingredients')).rows,[]);
    await assert.rejects(db.query('insert into public.fitledger_meals values ($1,$2,$3)',[alice,'2026-12-07','Lunch']),/row-level security/);
    await assert.rejects(db.query('select public.fitledger_scan_begin($1,$2,$3,1,7)',[alice,bob,'photo']),/permission denied/);
    await identity(alice);
    assert.equal((await writeV2({ ...v2,nutrition: { ...v2.nutrition,entries:[],recipes:[] } },3)).rows[0].revision,4);
    assert.deepEqual((await readV2()).rows[0].state.document.nutrition.entries,[]);
    const requestId = '00000000-0000-4000-8000-000000000003';
    const phase3 = {...v2,coaching:{...coaching,aiConsent:true,recovery:[{id:'2026-12-07',day:'2026-12-07',sleep:7,quality:4,restingHeart:null,soreness:1,energy:3}]}};
    const writeV3 = () => db.query<{ revision:number }>('select public.fitledger_write_v3($1::jsonb,4,$2) as revision',[JSON.stringify(phase3),requestId]);
    assert.equal((await writeV3()).rows[0].revision,5);
    assert.equal((await writeV3()).rows[0].revision,5);
    const readV3 = () => db.query<{state:{revision:number;document:typeof phase3}}>('select public.fitledger_read_v3() as state');
    assert.deepEqual((await readV3()).rows[0].state.document.coaching,phase3.coaching);
    assert.equal((await writeV2(v2,5)).rows[0].revision,6);
    assert.deepEqual((await readV3()).rows[0].state.document.coaching,phase3.coaching);
    await identity(bob);
    assert.deepEqual((await readV3()).rows[0].state.document.coaching,{});
    assert.deepEqual((await db.query('select * from public.fitledger_sync_receipts')).rows,[]);
    await assert.rejects(db.query('select public.fitledger_coach_reserve($1)',[bob]),/permission denied/);
    await db.exec('set role service_role');
    for (let i=0;i<13;i++) {
      const result = await db.query<{ allowed:boolean }>('select public.fitledger_coach_reserve($1) as allowed',[alice]);
      assert.equal(result.rows[0].allowed,i<12);
    }
    const reserve = (id: string) => db.query<{ value:{status:string;result?:unknown} }>('select public.fitledger_scan_begin($1,$2,$3,1,7) as value',[alice,id,'photo']);
    assert.equal((await reserve(bob)).rows[0].value.status,'reserved');
    assert.equal((await reserve(bob)).rows[0].value.status,'processing');
    assert.equal((await reserve(alice)).rows[0].value.status,'limit');
    await db.query('select public.fitledger_scan_finish($1,$2,$3::jsonb,$4)',[alice,bob,'{"scan":"fixture"}','test-model']);
    assert.deepEqual((await reserve(bob)).rows[0].value,{status:'complete',result:{scan:'fixture'}});
  } finally {
    await db.close();
  }
});
