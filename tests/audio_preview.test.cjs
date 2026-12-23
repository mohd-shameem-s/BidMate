const vm = require('node:vm');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const events = [], storage = new Map([['bidmate_audio', '{"theme":"classic","volume":75}']]);
const param = () => ({value:0, setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){}});
function node(extra={}) { return {connect(){},disconnect(){},...extra}; }
const audio = {
  state:'running', currentTime:1, destination:{}, resume:async()=>{},
  createOscillator:()=>node({frequency:param(),start(){events.push(this.type)},stop(){}}),
  createGain:()=>node({gain:param()}),
  createBiquadFilter:()=>node({frequency:param(),Q:param()}),
  createStereoPanner:()=>node({pan:param()})
};
const ctx=vm.createContext({audio,sound:false,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},tunes:{},
 navigator:{vibrate:()=>true},unlockAudio:()=>{},MutationObserver:class{observe(){}},$:()=>({}),roomCode:'R',playerId:'a',lastSound:null,state:null,connected:true});
vm.runInContext(fs.readFileSync('static/audio.js','utf8'),ctx);
const run = code => vm.runInContext(code,ctx);
(async () => {
  assert.equal(run('audioPrefs.theme'),'royal');
  assert.equal(run('Object.keys(soundThemes).length'),5);
  assert.equal(run('playSound("bid")'),false); // master mute respected
  assert.match(await run('previewCategory("auction")'), /Playing/);
  assert.ok(events.length>1);
  assert.equal(ctx.sound,false); // preview did not enable game sounds
  run('audioPrefs.auction = false; sound = true;');
  assert.equal(run('playSound("bid")'),false);
  assert.match(await run('previewCategory("auction")'), /Playing/);
  assert.equal(run('audioPrefs.auction'),false);
  for (const theme of ['neon','cyber','royal','rush','zen']) {
    run('audioPrefs.theme='+JSON.stringify(theme));
    const before=events.length;
    assert.match(await run('previewCategory("victory")'), /Playing/);
    assert.ok(events.length>before);
  }
  assert.match(await run('previewCategory("vibration")'), /requested/);
  run('audioPrefs.volume=0');
  assert.match(await run('previewCategory("chat")'), /Increase/);
  assert.equal(run('playSound("chat",true)'),false);
  console.log('Audio preview, five sound profiles, mute, volume and migration assertions passed');
})().catch(e=>{console.error(e);process.exitCode=1});
