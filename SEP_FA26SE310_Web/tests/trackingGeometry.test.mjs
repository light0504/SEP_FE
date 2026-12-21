import {test} from 'node:test';import assert from 'node:assert/strict';
import {readGeometry,validateStops,placeStop,readRoutePath} from '../src/services/trackingGeometry.ts';
test('reads lat/lon lines and GeoJSON lon/lat without swapping route direction',()=>{assert.deepEqual(readGeometry('10,106\n11,107'),[[10,106],[11,107]]);assert.deepEqual(readGeometry(JSON.stringify({type:'LineString',coordinates:[[106,10],[107,11]]})),[[10,106],[11,107]]);});
test('invalid coordinates and malformed features show a useful validation error',()=>{for(const v of ['bad','91,106\n11,107',JSON.stringify({type:'Feature',geometry:null}),'10,\n11,107'])assert.throws(()=>readGeometry(v));});
test('stops must follow road order and remain at endpoints',()=>{assert.equal(validateStops(3,[{pointIndex:0,dwellSeconds:0},{pointIndex:2,dwellSeconds:60}],25),null);assert.ok(validateStops(3,[{pointIndex:1,dwellSeconds:0},{pointIndex:2,dwellSeconds:0}],25));assert.ok(validateStops(3,[{pointIndex:0,dwellSeconds:0},{pointIndex:2,dwellSeconds:0}],0));});
test('placing a stop on a long segment inserts a snapped point',()=>{const chosen=placeStop([[10,106],[10,106.02]],[10.0001,106.01]);assert.ok(chosen);assert.equal(chosen.index,1);assert.equal(chosen.inserted,true);assert.ok(Math.abs(chosen.points[1][0]-10)<.000001);assert.equal(chosen.points.length,3);});
test('existing endpoints are reused and far-away clicks rejected',()=>{assert.equal(placeStop([[10,106],[10,106.02]],[10,106])?.inserted,false);assert.equal(placeStop([[10,106],[10,106.02]],[11,107]),null);});

test('new route can start empty, while legacy dwell data is ignored when loading a configured route',()=>{
 assert.deepEqual(readRoutePath(null),{points:[],stops:[],defaultSpeedKph:25});
 const route=readRoutePath({points:[[10,106],[10,106.01]],stops:[{stopId:1,pointIndex:0,dwellSeconds:600},{stopId:2,pointIndex:1,dwellSeconds:600}],defaultSpeedKph:25});
 assert.deepEqual(route.stops,[{stopId:1,pointIndex:0},{stopId:2,pointIndex:1}]);
 assert.throws(()=>readRoutePath({points:null}));
});
