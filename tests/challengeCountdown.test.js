import test from 'node:test';
import assert from 'node:assert/strict';
import {startChallengeCountdown} from '../src/presentation/utils/challengeCountdown.js';
test('QR vence una sola vez, descontando tiempo real tras pestaña en segundo plano',()=>{
  let time=0,tick,expired=0,cleared=0;const values=[];
  startChallengeCountdown(20,{now:()=>time,interval:fn=>{tick=fn;return 1;},cancel:()=>cleared++,onTick:v=>values.push(v),onExpire:()=>expired++});
  time=19000;tick();assert.equal(values.at(-1),1);
  time=28000;tick();tick();assert.equal(expired,1);assert.equal(cleared,1);assert.equal(values.at(-1),0);
});
test('cerrar terminal cancela rotación y callbacks tardíos',()=>{
  let tick,expired=0;const values=[];
  const stop=startChallengeCountdown(1,{now:()=>5000,interval:fn=>{tick=fn;return 2;},cancel:()=>{},onTick:v=>values.push(v),onExpire:()=>expired++});
  stop();tick();assert.equal(expired,0);assert.deepEqual(values,[]);
});
