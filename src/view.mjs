export const platform=(ua,installed)=>installed?'installed':/Android/i.test(ua)?'android':'web'

export function worldOptions(groups) {
  return groups.flatMap(g=>g.worlds.map(w=>({id:w.id,label:w.label,group:g.label})))
    .sort((a,b)=>Number(a.label.slice(1))-Number(b.label.slice(1)))
}

export function visibleGroup(groups,id,live={},base) {
  const g=groups.find(g=>g.worlds.some(w=>w.id===id))??groups[0]
  const local=live[g?.id]
  return local && local.base===base ? local : g
}

export function byClass(world,i) {
  return (world?.guilds??[]).filter(g=>g.rank>i*16 && g.rank<=(i+1)*16)
}

export function readLatest(d,old) {
  if(d?.schemaVersion!==2 || !d.groups?.length || !Date.parse(d.updatedAt) || !d.rankingDate ||
    !d.groups.every(g=>g.worlds?.length && g.worlds.every(w=>Array.isArray(w.guilds))) ||
    old?.updatedAt>d.updatedAt || old?.rankingDate>d.rankingDate) throw Error('Invalid snapshot')
  return d
}
