import test from 'node:test';
import assert from 'node:assert/strict';
import {createSpeaker,selectVoice} from '../app/speech.mjs';

test('speech starts synchronously without a voice list and uses updated local voices on next tap',()=>{
  let voices=[], current;
  const calls=[];
  const player=createSpeaker({SpeechSynthesisUtterance:class {constructor(text){this.text=text;}},
    speechSynthesis:{getVoices:()=>voices,speak:u=>current=u,cancel:()=>current.onerror({error:'canceled'})}});
  player.play(' Hello ','en-comic',s=>calls.push(s));
  assert.equal(current.text,'Hello');
  assert.equal(current.lang,'en-US');
  assert.equal(current.voice,undefined);
  voices=[{lang:'ja-JP',localService:true}];
  player.play('学校','ja-vertical',s=>calls.push(s));
  assert.equal(current.voice,voices[0]);
  current.onend();
  assert.deepEqual(calls,['در حال پخش…','','در حال پخش…','']);
});
test('prefer a matching installed voice and handle missing speech support',()=>{
  const de={lang:'de_AT',localService:true};
  assert.equal(selectVoice([{lang:'de-DE',localService:false},de],'de'),de);
  createSpeaker({}).play('a','en',message=>assert.match(message,/در دسترس نیست/));
});
