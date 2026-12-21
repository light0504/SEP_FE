import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readAdminPayload} from '../src/services/apiResponse.ts';
test('a route without configured geometry and a pending trip path are valid empty results',()=>{
 for(const path of ['/admin/tracking/routes/1','/admin/tracking/trips/2/path','/admin/tracking/routes/1?x=1']) assert.equal(readAdminPayload(path,'GET',{data:null}),null);
});
test('required lists, missing data and unrelated errors cannot unlock an empty editor',()=>{
 for(const path of ['/admin/routes','/admin/users','/admin/tracking/routes/bad']) assert.throws(()=>readAdminPayload(path,'GET',{data:null}));
 assert.throws(()=>readAdminPayload('/admin/tracking/routes/1','GET',{}));
 assert.deepEqual(readAdminPayload('/admin/routes','GET',{data:[]}),[]);
});
test('successful mutations may return null or omit a result',()=>{
 assert.equal(readAdminPayload('/admin/tracking/routes/1','PUT',{data:null}),null);
 assert.equal(readAdminPayload('/admin/tracking/routes/1','PUT',{}),undefined);
});
