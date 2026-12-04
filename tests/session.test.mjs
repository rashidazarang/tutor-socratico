import assert from 'node:assert/strict';
import test from 'node:test';
import { parseReply, contextFor } from '../public/session.js';
test('actions become distinct controls, with readable fallback on malformed provider output', () => {
  assert.deepEqual(parseReply('Pregunta\nSUGERENCIAS: ["Un ejemplo","Un ejemplo","Otra pista"]'),{text:'Pregunta', suggestions:['Un ejemplo','Otra pista']});
  const fallback=parseReply('Pregunta\nSUGERENCIAS: no-json');assert.equal(fallback.text,'Pregunta');assert(fallback.suggestions.length);
});
test('long sessions keep the initial objective, photo IDs, sources and last turn',()=>{
  const turns=Array.from({length:220},(_,i)=>({role:i%2?'user':'assistant',text:String(i)}));
  turns[0].role='user';turns[5].photos=[{id:1,data:'fixture',width:1024}];turns[13].excerpt='material';
  const sent=contextFor(turns);
  assert.equal(sent[0].text,'0');assert.equal(sent.at(-1).text,'219');assert(sent.length<200);
  assert.deepEqual(sent.find(x=>x.photos).photos,[{id:1,data:'fixture',transcript:undefined}]);assert(sent.some(x=>x.excerpt==='material'));
});
