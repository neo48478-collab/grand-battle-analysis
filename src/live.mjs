import { makeGroup } from '../collector/ranking.mjs'

async function get(path) {
  const url='https://api.mentemori.icu/'+path
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),18000)
  try{
    const response=await fetch(url,{cache:'no-store',signal:controller.signal})
    if(!response.ok) throw Error('Unavailable')
    const result=await response.json()
    if((!result.data || !result.timestamp)) throw Error('Incomplete')
    return result
  }finally{clearTimeout(timeout)}
}

export async function updateGroup(group,base,colors){
  const group_id=Number(group.id.slice(6))
  const worlds=group.worlds.map(w=>Number(w.id.slice(6)))
  const legend=group.legendAt ? await get('wg/'+group_id+'/legend/latest') : {data:[]}
  if(group.legendAt && !legend.data.some(p=>p.UserCharacterInfoList?.length===5)) throw Error('Missing parties')
  if(!colors) throw Error('No attributes')
  const players=new Map(),guilds=new Map(),times=[]
  for (const id of worlds) {
    const [p,g]=await Promise.all([get(id+'/player_ranking/latest'),get(id+'/guild_ranking/latest')])
    if(!g.data.rankings?.bp?.length||!p.data.rankings?.bp?.length||!p.data.player_info) throw Error('Partial world')
    players.set(id,p.data)
    guilds.set(id,g.data)
    times.push(p.timestamp,g.timestamp)
  }
  const rows=group.worlds.flatMap(w=>w.guilds.flatMap(g=>g.members.map(m=>({
    name:m.name,guild:m.rankingGuild,power:m.rankingPower,worldId:Number(w.id.slice(6)),
    party:m.league==='battle'?m.party:m.battle
  }))))
  const next=makeGroup({group_id,worlds},{rows},guilds,players,legend,colors,new Date(Math.min(...times)*1000).toISOString())
  const list=next.worlds.flatMap(w=>w.guilds)
  const before=group.worlds.flatMap(w=>w.guilds)
  if(next.powerAt<group.powerAt || next.legendAt<group.legendAt || list.length!==48 ||
    list.some(g=>!before.some(b=>b.id===g.id)) || list.flatMap(g=>g.members).length!==rows.length)
    throw Error('Refresh requires next collection')
  return {...next,base}
}
