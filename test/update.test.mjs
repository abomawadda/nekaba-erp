import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';

test('Check on launch and resume, defer edits and avoid reload loops', async () => {
  let published = '1', reloads = 0;
  const events = {}, store = new Map();
  const addEventListener = (name, handler) => { events[name] = handler; };
  const document = { addEventListener, querySelector: () => null, getElementById: () => null };
  const ctx = {
    window: { ERP_CONFIG: { APP_VERSION: '1' }, addEventListener },
    addEventListener, document, navigator: { onLine: true },
    location: { reload: () => reloads++ },
    sessionStorage: { getItem: k => store.get(k) ?? null, setItem: (k,v) => store.set(k,v) },
    fetch: async () => ({ ok: true, text: async () => "APP_VERSION: '" + published + "'" })
  };
  const start = () => vm.runInNewContext(readFileSync(new URL('../web/js/sw-reg.js', import.meta.url), 'utf8'), ctx);
  start();
  events.load();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(reloads, 0);
  published = '2';
  const target = { matches: () => true, isConnected: true };
  events.input({ target });
  await events.visibilitychange();
  assert.equal(reloads, 0);
  target.isConnected = false;
  await events.online();
  assert.equal(reloads, 1);
  start();
  await events.visibilitychange();
  assert.equal(reloads, 1);
});
