import type { ExerciseClip } from './exercise-clips-local';

let pending: Promise<IDBDatabase> | undefined;
function database() {
  pending ??= new Promise<IDBDatabase>((resolve,reject) => {
    const request = indexedDB.open('fitledger-exercise-evidence',1);
    request.onupgradeneeded = () => request.result.createObjectStore('clips',{keyPath:'id'}).createIndex('owner','owner');
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); pending = undefined; };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Close other FitLedger tabs and try again.'));
  }).catch((error) => { pending = undefined; throw error; });
  return pending;
}
async function store<T>(mode: IDBTransactionMode, run: (clips: IDBObjectStore) => IDBRequest<T>) {
  const db = await database();
  return new Promise<T>((resolve,reject) => {
    const transaction = db.transaction('clips',mode);
    const request = run(transaction.objectStore('clips'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error ?? new Error('The recording could not be stored.'));
    transaction.onerror = () => reject(transaction.error ?? request.error);
  });
}
export async function listClips(owner: string): Promise<ExerciseClip[]> {
  const clips = await store('readonly',(items) => items.index('owner').getAll(owner)) as ExerciseClip[];
  return clips.sort((a,b) => b.recordedAt-a.recordedAt);
}
export async function keepClip(clip: ExerciseClip) {
  await store('readwrite',(items) => items.put(clip));
}
export async function removeClip(id: string) {
  await store('readwrite',(items) => items.delete(id));
}
