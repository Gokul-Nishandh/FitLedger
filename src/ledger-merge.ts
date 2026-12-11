import type { Ledger } from './model';

type MergeResult = { document: Ledger; conflicts: string[] };
const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const isEntity = (value: unknown): value is { id: string } => isObject(value) && typeof value.id === 'string';
const stable = (value: unknown): string => {
  if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
  if (isObject(value)) return '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + stable(value[key])).join(',') + '}';
  return JSON.stringify(value) ?? 'undefined';
};
export function mergeLedger(base: Ledger, local: Ledger, cloud: Ledger): MergeResult {
  const conflicts: string[] = [];
  function merge(before: unknown, mine: unknown, theirs: unknown, path: string): unknown {
    if (stable(mine) === stable(before)) return theirs;
    if (stable(theirs) === stable(before) || stable(mine) === stable(theirs)) return mine;
    if (isObject(mine) && isObject(theirs) && (isObject(before) || before === undefined)) {
      const original = isObject(before) ? before : {};
      return Object.fromEntries([...new Set([...Object.keys(mine), ...Object.keys(theirs), ...Object.keys(original)])]
        .map((key) => [key, merge(original[key],mine[key],theirs[key],path + '.' + key)])
        .filter(([,value]) => value !== undefined));
    }
    if (Array.isArray(mine) && Array.isArray(theirs) && Array.isArray(before) &&
        [mine,theirs,before].every((batch) => batch.every(isEntity))) {
      const maps = [before,mine,theirs].map((batch) => new Map((batch as {id:string}[]).map((entry) => [entry.id,entry])));
      return [...new Set([...mine,...theirs].map((entry) => entry.id))].map((id) =>
        merge(maps[0].get(id),maps[1].get(id),maps[2].get(id),path + '.' + id)).filter((entry) => entry !== undefined);
    }
    conflicts.push(path);
    return mine;
  }
  return {document:merge(base,local,cloud,'ledger') as Ledger,conflicts};
}
