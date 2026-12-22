import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {Readable} from 'node:stream';
import {aiService,adapter} from '../server/ai.mjs';

test('private provider formats support image crops and text results',()=>{
  const answers={
    openai:{status:'completed',output:[{content:[{type:'output_text',text:'Hi'}]}]},
    gemini:{candidates:[{finishReason:'STOP',content:{parts:[{text:'Hi'}]}}]},
    claude:{stop_reason:'end_turn',content:[{type:'text',text:'Hi'}]}
  };
  for (const [provider,data] of Object.entries(answers)) {
    const api=adapter(provider,'test','dummy-secret','Hello','/9j/AAAA');
    assert.equal(api.read(data),'Hi');
    assert.ok(JSON.stringify(api.body).includes('/9j/AAAA'));
    assert.ok(!JSON.stringify(api.body).includes('dummy-secret'));
    assert.ok(!api.url.includes('dummy-secret'));
  }
});
test('private translation rejects anonymous, cross-origin and oversized requests, reserves quota across restarts',async()=>{
  const db=new DatabaseSync(':memory:');
  const origin='http://127.0.0.1:8765';
  const env={BW_PASSWORD:'x'.repeat(30),BW_DAILY_LIMIT:1,BW_KEY:'stub',BW_MODEL:'test',BW_PROVIDER:'claude'};
  let calls=0;
  const service=()=>aiService(env,origin,db,async()=>{
    calls++;
    return Response.json({stop_reason:'end_turn',content:[{type:'text',text:'Hi'}],usage:{input_tokens:10,output_tokens:1}});
  });
  const auth='Basic '+Buffer.from('reader:'+env.BW_PASSWORD).toString('base64');
  async function send(headers={},text='Hallo') {
    const req=Readable.from([Buffer.from(JSON.stringify({text,source:'de',target:'en'}))]);
    req.headers={'content-type':'application/json',authorization:auth,origin,...headers};
    req.method='POST';
    return service().handle(req,{writeHead:status=>({end:json=>({status,...JSON.parse(json)})})});
  }
  assert.equal((await send({authorization:''})).status,403);
  assert.equal((await send({origin:'https://example.org'})).status,403);
  assert.equal((await send({},'x'.repeat(600001))).status,413);
  assert.equal(calls,0);
  assert.equal((await send()).tokens,11);
  assert.equal((await send()).status,429);
  assert.equal(calls,1);
  db.close();
});
