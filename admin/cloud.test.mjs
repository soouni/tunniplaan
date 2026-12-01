import test from 'node:test';
import assert from 'node:assert/strict';
import {createCloud,publishedForDate} from './cloud.mjs';

function mock(...responses){
 const calls=[];
 const fetcher=async(url,options)=>{
  calls.push({url,...options});
  assert.ok(responses.length,'Unexpected request');
  const [status,data]=responses.shift();
  return {ok:status>=200&&status<300,status,json:async()=>data};
 };
 return {calls,fetcher};
}
test('non-admin login clears bearer token',async()=>{
 const m=mock([200,{access_token:'test-token'}],[200,[]],[403,{}]);
 const cloud=createCloud(m.fetcher);
 await assert.rejects(cloud.login('test@example.invalid','test'),/õigused puuduvad/);
 await assert.rejects(cloud.load(),/403/);
 assert.equal(m.calls[1].headers.Authorization,'Bearer test-token');
 assert.equal(m.calls[2].headers.Authorization,undefined);
});
test('optimistic revision conflict is not reported as saved',async()=>{
 const m=mock([200,[]]);
 await assert.rejects(createCloud(m.fetcher).save({},[],3),/vahepeal muutunud/);
 assert.match(m.calls[0].url,/revision=eq\.3/);
 assert.equal(JSON.parse(m.calls[0].body).revision,4);
 assert.equal(m.calls[0].method,'PATCH');
});
test('public request reads only publications without bearer token',async()=>{
 const m=mock([200,[]]);
 assert.equal(await publishedForDate('2026-12-01',m.fetcher),null);
 assert.match(m.calls[0].url,/schedule_publications\?select=\*&effective_from=lte\.2026-12-01/);
 assert.match(m.calls[0].url,/limit=1/);
 assert.equal(m.calls[0].headers.Authorization,undefined);
});
test('logout clears bearer even when server rejects request',async()=>{
 const m=mock([200,{access_token:'test-token'}],[200,[{user_id:'test'}]],[500,{}],[403,{}]);
 const cloud=createCloud(m.fetcher);
 await cloud.login('test@example.invalid','test');
 await assert.rejects(cloud.logout(),/500/);
 await assert.rejects(cloud.load(),/403/);
 assert.equal(m.calls[3].headers.Authorization,undefined);
});

test('admin session loads, saves with a revision, creates a version and publishes it',async()=>{
 const data={classes:[1],teachers:[],lessons:[]};
 const m=mock([200,{access_token:'session'}],[200,[{user_id:'admin'}]],
   [200,[{data,revision:7,events:[]}]],[200,[{data,revision:8}]],
   [201,[{id:'v1'}]],[201,[{version_id:'v1'}]]);
 const cloud=createCloud(m.fetcher);
 await cloud.login('admin@example.invalid','test');
 const draft=await cloud.load();
 assert.equal((await cloud.save(draft.data,[],draft.revision)).revision,8);
 const version={name:'Nädal',effectiveFrom:'2026-12-07',data};
 const {id}=await cloud.createVersion(version);
 await cloud.publish({...version,id});
 assert.match(m.calls[3].url,/revision=eq.7/);
 assert.equal(JSON.parse(m.calls[4].body).effective_from,'2026-12-07');
 assert.equal(JSON.parse(m.calls[5].body).version_id,'v1');
 assert.ok(m.calls.slice(1).every(call=>call.headers.Authorization==='Bearer session'));
});
