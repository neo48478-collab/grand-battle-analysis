function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  const pushField = () => { row.push(field); field = '' }
  const pushRow = () => { pushField(); rows.push(row); row = [] }

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    const next = text[index + 1]
    if (character === '"') {
      if (quoted && next === '"') { field += '"'; index += 1 } else quoted = !quoted
    } else if (character === ',' && !quoted) {
      pushField()
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && next === '\n') index += 1
      pushRow()
    } else {
      field += character
    }
  }
  if (field !== '' || row.length > 0) pushRow()
  return rows
}

function parsePartyCell(value) {
  const text = value.replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim()
  if (!text) return null
  const level = text.match(/\bLv\.?\s*(\d+)/iu)?.[1]
  const withoutLevel = text.replace(/\s+Lv\.?\s*\d+.*$/iu, '').trim()
  const attributeMatch = withoutLevel.match(/\s+(藍|紅|翠|黄|天|冥)$/u)
  return {
    name: (attributeMatch ? withoutLevel.slice(0, attributeMatch.index) : withoutLevel).trim(),
    attribute: attributeMatch?.[1] ?? null,
    level: level ? Number(level) : null,
  }
}

export function parseRanking(text, limit=10000) {
  const [meta,header,...records] = parseCsv(text)
  const date = meta[0].match(/(\d{4}-\d\d-\d\d)/)?.[1]
  if (!date || header?.[11] !== 'ギルド' || !header[12]?.includes('バトリ')) throw Error('Unexpected CSV format')
  const rows=[], ranks=new Set()
  for (const row of records) {
    const rank=Number(row[0])
    if (rank > limit || row.every(x=>!x.trim())) continue
    const power=Number(row[3].replaceAll(',',''))
    if (!Number.isInteger(rank) || rank<1 || ranks.has(rank) || !(power>0)) throw Error('Invalid rank or BP')
    ranks.add(rank)
    if (!/^jp\d+$/.test(row[1])) continue
    const party=row.slice(12,17).map(parsePartyCell).filter(Boolean)
    rows.push({rank,worldId:1000+Number(row[1].slice(2)),name:row[2].trim(),guild:row[11].trim(),power,
      party:party.length===5?party:null})
  }
  if (ranks.size!==limit || !rows.length) throw Error('Incomplete ranking')
  return {date,rows}
}

// Duplicate names must never resolve to an arbitrary player or guild.
function unique(items, key) {
  const result=new Map()
  for (const item of items) {
    const id=key(item)
    result.set(id,result.has(id)?null:item)
  }
  return result
}

export function makeGroup(group,ranking,guilds,players,legend,colors,powerAt) {
  const groupId=group.group_id
  const top=group.worlds.flatMap(id=>guilds.get(id).rankings.bp.map(g=>({...g,world:id})))
    .sort((a,b)=>b.bp-a.bp).slice(0,48)
  const parties=unique(legend.data, item=>String(item.PlayerId))
  const worlds=group.worlds.map(id=>{
    const roster=ranking.rows.filter(r=>r.worldId===id)
    const names=unique(roster,r=>r.name)
    const people=unique(Object.values(players.get(id).player_info),p=>p.name.trim())
    const guildNames=unique(guilds.get(id).rankings.bp,g=>g.name.trim())
    const byGuild=new Map()
    for (const row of roster) {
      const person=row.name && names.get(row.name) && people.get(row.name)
      const guildId=person ? person.guild_id : row.guild && guildNames.get(row.guild)?.id
      if (!guildId) continue
      const current=parties.get(String(person?.id))?.UserCharacterInfoList
      const known=current?.length===5 && current.every(ch=>ch.CharacterId && ch.Level)
      const party=known ? current.map(ch=>({attribute:colors[ch.CharacterId]??null,level:ch.Level}))
        : row.party?.map(({attribute,level})=>({attribute,level}))??null
      const key=String(guildId)
      if (!byGuild.has(key)) byGuild.set(key,[])
      byGuild.get(key).push({name:row.name,rankingGuild:row.guild,rankingPower:row.power,battle:known?row.party?.map(({attribute,level})=>({attribute,level})):undefined,power:person?.bp||row.power,fromRanking:!person?.bp,
        league:known?'legend':party?'battle':null,party,role:person?.guild_position===1?'ギルドマスター':'ギルド'})
    }
    const list=top.flatMap((guild,index)=>{
      if(guild.world!==id) return []
      const members=(byGuild.get(String(guild.id))??[]).sort((a,b)=>b.power-a.power)
        .map((m,i)=>({...m,rank:i+1}))
      return [{id:id+'-'+guild.id,name:guild.name,power:guild.bp,rank:index+1,members}]
    })
    return {id:'world-'+id,label:'W'+id%1000,guilds:list}
  })
  return {id:'group-'+groupId,label:'グループ '+groupId,worlds,powerAt,
    legendAt:legend.timestamp?new Date(legend.timestamp*1000).toISOString():null}
}

export function checkSnapshot(data,old) {
  if (!data?.groups?.length || data.groups.some(group=>group.worlds.flatMap(w=>w.guilds).length!==48))
    throw Error('Incomplete group standings')
  const count=d=>d.groups.flatMap(g=>g.worlds).length
  if (old?.groups && count(data)<count(old)*0.9) throw Error('Missing too many worlds')
  if (old?.rankingDate>data.rankingDate || old?.updatedAt>data.updatedAt) throw Error('Regressive data')
}
