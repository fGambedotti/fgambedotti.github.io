import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const source = await readFile('planets.js', 'utf8');
const {bindPlanetControls} = vm.runInNewContext(source + '\n({bindPlanetControls})');

function gesture(pointerType) {
  const handlers = {};
  const canvas = {
    clientWidth:100,
    getBoundingClientRect: () => ({left:0, top:0, width:100, height:100}),
    addEventListener: (type, handler) => { handlers[type] = handler; },
    setPointerCapture: id => assert.equal(id, 1)
  };
  const state = {rotation:[0,0,0,1], vx:0, vy:0, aimX:0, aimY:0};
  bindPlanetControls(canvas, state);
  let time = 0;
  function send(type, clientX=50, clientY=50, detail=1) {
    let prevented = false;
    handlers[type]({type, clientX, clientY, pointerType, pointerId:1, button:0, isPrimary:true,
      timeStamp:time+=20, detail, preventDefault:()=>{ prevented=true; }, stopPropagation(){}});
    return prevented;
  }
  return {state, send};
}

test('mouse hover follows the cursor and leaves cleanly', () => {
  const {state, send} = gesture('mouse');
  send('pointerenter', 65, 10);
  assert.ok(state.aimX > 0 && state.aimY < 0);
  send('pointerleave');
  assert.equal(state.aimX, 0);
  assert.equal(state.aimY, 0);
});

for (const input of ['mouse', 'touch']) {
  test(input + ' drag rotates, coasts and suppresses just the drag click', () => {
    const {state, send} = gesture(input);
    send('pointerdown');
    send('pointermove', 85, 57);
    send('pointerup', 85, 57);
    assert.ok(state.rotation[1] > 0 && state.vx > 0);
    assert.ok(Math.abs(Math.hypot(...state.rotation)-1) < 1e-8);
    assert.equal(send('click'), true);
    send('pointerdown');
    send('pointermove', 52, 50);
    send('pointerup', 52, 50);
    assert.equal(send('click'), false);
  });
}

test('touch scroll cancellation releases the model and preserves keyboard navigation', () => {
  const {state, send} = gesture('touch');
  send('pointerdown');
  send('pointermove', 55, 85);
  send('pointercancel');
  assert.equal(state.held, false);
  assert.equal(state.vy, 0);
  assert.equal(send('click', 50, 50, 0), false);
});

test('each section planet links home on both the map and its standalone page', async () => {
  const home = await readFile('index.html', 'utf8');
  for (const id of ['research', 'building', 'podcast', 'writing']) {
    const page = await readFile(id + '.html', 'utf8');
    const chapter = home.split('class="chapter page-' + id + '"')[1].split('</figure>')[0];
    for (const [html, href] of [[chapter, '#map'], [page, 'index.html#map']]) {
      const link = html.match(/<a class="planet-return" href="([^"]+)" aria-label="([^"]+)"[^>]*><img src="([^"]+)"/);
      assert.ok(link, id + ' is missing its return link');
      assert.equal(link[1], href);
      assert.match(link[2], /Back to the map/);
      assert.equal(link[3], 'assets/planets/' + id + '.webp');
    }
  }
});
