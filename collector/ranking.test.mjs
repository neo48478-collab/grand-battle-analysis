import test from 'node:test'
import assert from 'node:assert/strict'
import { parseRanking, makeGroup, checkSnapshot } from './ranking.mjs'

const row = (rank, world, name) => [rank,world,name,'"11,000"',1,2,3,4,5,6,7,'猫',...Array(5).fill('"猫\n黄 Lv945 LR+5"')].join(',')
const csv = 'LastUpdated: 2026-12-30 3:05:47,,,,\n順位,ワールド,ユーザー名,戦闘力,,,,,,,,ギルド,バトリ編成１\n' +
 [row(1,'jp1','甲'),row(2,'jp1','乙'),row(3,'as1','丙')].join('\n')
const ranking=parseRanking(csv,3)
const w={world_id:1001,rankings:{bp:[{id:9,bp:98765,name:'猫'}]}}
const member={id:1001,name:'甲',bp:12345,guild_id:9}
const extra={...member,id:2001,name:'丙'}
const legend={timestamp:123,data:[{PlayerId:1001,UserCharacterInfoList:Array(5).fill({CharacterId:10,Level:920})}]}
function group(info=[member,extra],data=legend){
 return makeGroup({group_id:1,worlds:[1001]},ranking,new Map([[1001,w]]),new Map([[1001,{player_info:info}]]),data,{10:'藍'},'2027-01-01T10:00:00Z')
}
const members=g=>g.worlds[0].guilds[0].members
test('worldwide ranking first, then JP; CSV names, quoted power and multiline party',()=>{
 assert.equal(ranking.rows.length,2)
 assert.equal(ranking.rows[0].power,11000)
 assert.equal(ranking.rows[0].party[0].level,945)
 assert.equal(ranking.date,'2026-12-30')
 assert.throws(()=>parseRanking(csv))
 assert.throws(()=>parseRanking(csv.replace('2,jp1','1,jp1'),3))
})
test('only ranked members; legend by ID precedes arena; roster count unchanged',()=>{
 const g=group(), rows=members(g)
 assert.equal(rows.length,2)
 assert.equal(rows[0].power,12345)
 assert.equal(rows[0].party[0].attribute,'藍')
 assert.equal(rows[0].league,'legend')
 assert.equal(rows[1].league,'battle')
 assert.equal(g.legendAt,new Date(123000).toISOString())
})
test('ambiguous matches never assign legend or another player’s power',()=>{
 const a=members(group([member,{...member,id:2001}]))[0]
 assert.equal(a.power,11000)
 assert.notEqual(a.league,'legend')
})
test('partial snapshot must not overwrite valid data',()=>{
 assert.throws(()=>checkSnapshot({groups:[]}))
})
test('blank names never inherit data from unrelated blank profiles',()=>{
 const empty={...ranking,rows:[{...ranking.rows[0],name:''}]}
 const g=makeGroup({group_id:1,worlds:[1001]},empty,new Map([[1001,w]]),new Map([[1001,{player_info:[{...member,name:''}]}]]),legend,{10:'藍'},'2027-01-01')
 assert.equal(members(g)[0].league,'battle')
 assert.equal(members(g)[0].power,11000)
})
