import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { defaults, emptyLedger } from '../src/model';

test('migration round trips nested records, rejects stale writes and isolates users and files', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated;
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
    const alice = '00000000-0000-0000-0000-000000000001';
    const bob = '00000000-0000-0000-0000-000000000002';
    await db.exec('set role anon');
    await assert.rejects(db.query('select public.fitledger_read()'), /permission denied/i);
    await db.exec('set role authenticated');
    const identity = (user: string) => db.query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
    await identity(alice);
    const document = {
      ...emptyLedger,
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
  } finally {
    await db.close();
  }
});
