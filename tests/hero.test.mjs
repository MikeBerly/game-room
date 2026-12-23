// My character: which one a player gets, and how it follows them to another iPad.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert';

const box = new Map(), device = { get: (k) => structuredClone(box.get(k)), set: (k, v) => box.set(k, structuredClone(v)) };
const { useDevice, heroOf, heardHeroes, shareHero, heroSVG } = await import('../hero.js');
const { joinAll } = await import('../progress.js');
useDevice(device);
const look = { skin: 1, hair: 'pigtails', hairColor: 'golden', top: 'princess', topColor: 'pink', acc: [], bg: 'park' };

beforeEach(() => (box.clear(), heardHeroes({})));

test('a new player is their player picture; after Dress up, themselves', () => {
  assert.equal(heroOf('a').kind, 'emoji');
  device.set('dressup.a', { me: look, meAt: 5, wardrobe: [] });
  assert.deepEqual([heroOf('a').kind, heroOf('a').look], ['person', look]);
});
test('the one picked in Wobble Bridge before is kept', () => {
  device.set('wobble.a', { hero: { kind: 'monster', look: { body: 1 } } });
  assert.equal(heroOf('a').kind, 'monster');
});
test('"Me" follows a new outfit', () => {
  device.set('hero.a', { kind: 'me', at: 9 });
  device.set('dressup.a', { me: { ...look, top: 'astronaut' }, meAt: 20, wardrobe: [] });
  assert.equal(heroOf('a').look.top, 'astronaut');
  assert.equal(heroOf('a').at, 20);
});
test('the newest pick wins, wherever it was made', () => {
  device.set('hero.a', { kind: 'emoji', at: 5 });
  heardHeroes({ a: JSON.stringify({ kind: 'monster', look: { body: 2 }, at: 9 }) });
  assert.equal(heroOf('a').kind, 'monster');
  heardHeroes({ a: JSON.stringify({ kind: 'monster', look: { body: 2 }, at: 3 }) });
  assert.equal(heroOf('a').kind, 'emoji');
  assert.equal(joinAll({ hero: { kind: 'emoji', at: 5 } }, { hero: { kind: 'me', at: 7 } }).hero.kind, 'me');
});
test('it is shared once, and only when there is something new', () => {
  const sent = [], live = { update: async (n, v) => void sent.push([n, v]) };
  shareHero('a', live);
  assert.equal(sent.length, 0);
  device.set('hero.a', { kind: 'monster', look: { body: 2 }, at: 5 });
  shareHero('a', live);
  shareHero('a', live);
  assert.equal(sent.length, 1);
});
test('a broken shared record does no harm', () => {
  heardHeroes({ a: '{oops' });
  assert.equal(heroOf('a').kind, 'emoji');
});
test('every kind draws', () => {
  assert.match(heroSVG({ kind: 'person', look }), /viewBox="55 10 190 372"/);
  assert.match(heroSVG({ kind: 'monster', look: { body: 1, color: 1, eyes: 1, mouth: 1 } }), /viewBox="-10 -20 220 236"/);
  assert.match(heroSVG({ kind: 'emoji' }, '🦄'), /🦄/);
});
