import { readFile, writeFile, rename } from 'node:fs/promises'
import { parseRanking, makeGroup, checkSnapshot } from './ranking.mjs'

const output='public/data/latest.json'
const old=JSON.parse(await readFile(output,'utf8'))
const base='https://api.mentemori.icu/'
const source='https://docs.google.com/spreadsheets/d/15bxBeoWfO4R1b1u5OlohpwCsZLmWEUOaXwrsT9h0eYg/export?format=csv&gid=0'
const colors={blue:'藍',red:'紅',green:'翠',yellow:'黄',light:'天',dark:'冥'}

async function get(url, csv=false) {
  const response=await fetch(url,{signal:AbortSignal.timeout(45000)})
  if(!response.ok) throw Error('Source returned '+response.status)
  return csv ? response.text() : response.json()
}
async function api(path) {
  const result=await get(base+path)
  if(result.status!==200 || !result.timestamp || !Array.isArray(result.data) || !result.data.length)
    throw Error('Invalid response: '+path)
  return result
}
const [wg, guildData, playerData, characterData, raw]=await Promise.all([
  api('wgroups'),api('1000/guild_ranking/latest'),api('1000/player_ranking/latest'),
  get('https://mentemori.icu/character.json'),get(source,true)
])
const ranking=parseRanking(raw)
const palette=Object.fromEntries(Object.entries(characterData).map(([key,ch])=>[key,colors[ch.color]]))
const powerAt=new Date(1000*Math.min(guildData.timestamp,playerData.timestamp)).toISOString()
const guilds=new Map(guildData.data.map(d=>[d.world_id,d]))
const players=new Map(playerData.data.map(d=>[d.world_id,d]))
const pending=wg.data.filter(g=>g.globalgvg && g.worlds.length && g.worlds.every(w=>w>1000&&w<2000))
const groups=[]
const ids=new Set()
for(const group of pending){
  group.worlds.sort((a,b)=>a-b)
  for(const w of group.worlds){
    if(ids.has(w)||!guilds.get(w)?.rankings?.bp?.length||!players.get(w)?.rankings?.bp?.length||
      !Object.keys(players.get(w)?.player_info??{}).length) throw Error('Incomplete or duplicate world: '+w)
    ids.add(w)
  }
}
async function collectGroup(){
  while(pending.length){
    const group=pending.shift()
    const legend=group.legendleague?await api('wg/'+group.group_id+'/legend/latest'):{data:[]}
    if(group.legendleague && !legend.data.some(p=>p.UserCharacterInfoList?.length===5)) throw Error('Missing legend roster')
    const next=makeGroup(group,ranking,guilds,players,legend,palette,powerAt)
    const last=old.groups.find(g=>g.id===next.id)
    if(last?.legendAt && next.legendAt && next.legendAt<last.legendAt) throw Error('Older league data')
    groups.push(next)
    await new Promise(resolve=>setTimeout(resolve,350))
  }
}
await Promise.all([collectGroup(),collectGroup()])
groups.sort((a,b)=>Number(a.worlds[0].label.slice(1))-Number(b.worlds[0].label.slice(1)))
const data={schemaVersion:2,collectedAt:new Date().toISOString(),source:'authorized-upstream-api',updatedAt:powerAt,rankingDate:ranking.date,colors:palette,groups}
checkSnapshot(data,old)
const members=groups.flatMap(g=>g.worlds).flatMap(w=>w.guilds).flatMap(g=>g.members)
if(members.length<ranking.rows.length/2) throw Error('Roster coverage dropped unexpectedly')
console.log({powerAt,date:ranking.date,jp:ranking.rows.length,groups:groups.length,worlds:ids.size,
  members:members.length,legend:members.filter(m=>m.league==='legend').length,
  arena:members.filter(m=>m.league==='battle').length,rankingOnly:members.filter(m=>m.fromRanking).length,
  unknown:members.flatMap(m=>m.party??[]).filter(ch=>!ch.attribute).length})
await writeFile(output+'.tmp',JSON.stringify(data)+'\n')
await rename(output+'.tmp',output)
