import {test} from 'node:test';import assert from 'node:assert/strict';
import {readGeometry,validateStops,placeStop,readRoutePath,matchTrace,projectOntoRoute,formatCoordinates,matchTraceDetails,deviationSpans,directionDegrees} from '../src/services/trackingGeometry.ts';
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

test('nearby GPS traces follow route vertices both ways while off-route fixes remain raw',()=>{
 const route=[[10,106],[10,106.0005],[10.0005,106.0005]];
 const trace=[[10.00005,106.0001],[10.0004,106.00055],[10.00005,106.0001]];
 const displayed=matchTrace(route,trace);
 assert.equal(displayed.length,5);
 assert.deepEqual(displayed[1],route[1]);
 assert.deepEqual(displayed[3],route[1]);
 assert.deepEqual(displayed[0],displayed.at(-1));
 assert.equal(projectOntoRoute(route,[10.01,106],35),null);
 assert.deepEqual(matchTrace(route,[[10.01,106]]),[[10.01,106]]);
});

import {parseGoogleDirections} from '../routeImportPlugin.ts';
test('Google coordinates accept spaces and output uses a space after each comma',()=>{
 const path=new URL('https://www.google.com/maps/dir/10.8445959,%20106.782386/10.844923,+106.7882144');
 const data=parseGoogleDirections(path);
 assert.deepEqual(data.stops.map(stop=>stop.coordinate),[[10.8445959,106.782386],[10.844923,106.7882144]]);
 assert.equal(data.mode,'driving');
 assert.equal(formatCoordinates(data.stops.map(stop=>stop.coordinate)),'10.8445959, 106.782386\n10.844923, 106.7882144');
 assert.deepEqual(readGeometry(formatCoordinates(data.stops.map(stop=>stop.coordinate))),data.stops.map(stop=>stop.coordinate));
});
test('directions with recognized walking modes are refused before routing',()=>{
 for(const url of ['https://www.google.com/maps/dir/10,106/11,107/data=!4m3!4m2!1m0!1m0!3e2','https://www.google.com/maps/dir/?api=1&origin=10%2C+106&destination=11%2C+107&travelmode=walking'])assert.throws(()=>parseGoogleDirections(new URL(url)),/đi bộ/);
 assert.throws(()=>parseGoogleDirections(new URL('https://www.google.com/maps/dir/10,106/11,107/data=!3e1')),/ô tô/);
});
test('Google directions query uses coordinate waypoints in their original order',()=>{
 const url=new URL('https://www.google.com/maps/dir/?api=1&origin=10%2C+106&waypoints=10.5%2C+106.5&destination=11%2C+107');
 assert.deepEqual(parseGoogleDirections(url).stops.map(stop=>stop.coordinate),[[10,106],[10.5,106.5],[11,107]]);
});

test('isolated GPS drift stays on the route, sustained deviation separates and rejoins',()=>{
 const route=[[10,106],[10,106.01]];
 const trace=[[10,106.001],[10.0008,106.002],[10.0001,106.003],[10.0006,106.004],[10.0008,106.005],[10.0001,106.006],[10.0001,106.007]];
 const result=matchTraceDetails(route,trace);
 assert.deepEqual(result.samples.map(sample=>sample.matched),[true,true,true,false,false,true,true]);
 assert.deepEqual(result.samples[1].point,result.samples[0].point);
 assert.deepEqual(result.samples[3].point,trace[3]);
 assert.deepEqual(deviationSpans(result.samples),[{start:3,end:4}]);
 assert.equal(directionDegrees([10,106],[10,106.01]),90);
 assert.equal(directionDegrees([10,106.01],[10,106]),270);
});
