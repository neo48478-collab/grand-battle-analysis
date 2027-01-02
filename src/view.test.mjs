import test from 'node:test'
import assert from 'node:assert/strict'
import { visibleGroup, worldOptions, byClass, platform, readLatest } from './view.mjs'
const world=n=>({id:'world-'+(1000+n), label:'W'+n,guilds:[1,16,17,32,33,48].map(rank=>({rank}))})
const groups=[{id:'A',worlds:[1,4,18,22,30].map(world),powerAt:'old'},{id:'B',worlds:[2,6,7,8].map(world),powerAt:'other'}]
test('numeric world order, saved world, missing world and class boundaries',()=>{
  assert.deepEqual(worldOptions(groups).map(w=>w.label),['W1','W2','W4','W6','W7','W8','W18','W22','W30'])
  assert.equal(visibleGroup(groups,'world-1002').id,'B')
  assert.equal(visibleGroup(groups,'lost').id,'A')
  assert.deepEqual([0,1,2].map(i=>byClass(world(1),i).map(g=>g.rank)),[[1,16],[17,32],[33,48]])
})
test('refresh A never timestamps B or replaces a newer scheduled collection',()=>{
 const live={A:{...groups[0],powerAt:'updated',base:'one'}}
 assert.equal(visibleGroup(groups,'world-1001',live,'one').powerAt,'updated')
 assert.equal(visibleGroup(groups,'world-1002',live,'one').powerAt,'other')
 assert.equal(visibleGroup(groups,'world-1001',live,'two').powerAt,'old')
})
test('Android install only, never iPhone or installed app',()=>{
 assert.equal(platform('Android',false),'android')
 assert.equal(platform('iPhone',false),'web')
 assert.equal(platform('Android',true),'installed')
})
test('retain previous on stale or incomplete snapshots',()=>{
 const d={schemaVersion:2,groups,updatedAt:'2027-01-02',rankingDate:'2026-12-30'}
 assert.throws(()=>readLatest({...d,groups:[]},d))
 assert.throws(()=>readLatest({...d,updatedAt:'2027-01-01'},d))
 assert.equal(readLatest(d,null),d)
})
