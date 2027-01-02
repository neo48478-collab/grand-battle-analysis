import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import { visibleGroup, worldOptions, byClass, platform, readLatest } from './view.mjs'
import { updateGroup } from './live.mjs'
import './styles.css'

const native=Capacitor.isNativePlatform()
const home='https://neo48478-collab.github.io/grand-battle-analysis/'
const local=import.meta.env.BASE_URL
const storageKey='grand-battle:last-world-id:v1'
const classes=['グランドマスター','エキスパート','エリート']
const format=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
const date=t=>t?format.format(new Date(t)):'未取得'
const power=n=>n>=1e8?(n/1e8).toFixed(1)+'億':Math.round(n/1e4).toLocaleString('ja-JP')+'万'
function saved(){try{return localStorage.getItem(storageKey)}catch{return ''}}

function Install(){
  const [prompt,setPrompt]=useState(null)
  const [help,setHelp]=useState(false)
  const [installed,setInstalled]=useState(native||matchMedia('(display-mode: standalone)').matches||navigator.standalone)
  const device=platform(navigator.userAgent,installed)
  useEffect(()=>{
    if(device!=='android')return
    function ready(e){e.preventDefault();setPrompt(e)}
    function done(){setInstalled(true)}
    window.addEventListener('beforeinstallprompt',ready)
    window.addEventListener('appinstalled',done)
    return ()=>{
      window.removeEventListener('beforeinstallprompt',ready)
      window.removeEventListener('appinstalled',done)
    }
  },[device])
  if(device==='installed')return null
  async function install(){
    if(!prompt){setHelp(!help);return}
    setPrompt(null)
    try{
      await prompt.prompt()
      if((await prompt.userChoice).outcome==='accepted')setInstalled(true)
      else setHelp(true)
    }catch{setHelp(true)}
  }
  return <div className="install">
    {device==='android' && <button onClick={install}><svg viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>Androidにインストール</button>}
    <p>アプリのインストールはAndroid限定です。<br/>iPhoneの方はWeb版をご利用ください。</p>
    {help&&<p className="help">AndroidのChromeで開き、右上の「︙」→「ホーム画面に追加」→「インストール」を選んでください。</p>}
  </div>
}

async function load(url){
  const response=await fetch(url,{cache:'no-store'})
  if(!response.ok)throw Error('Network error')
  return response.json()
}
const key=d=>d && [d.updatedAt,d.rankingDate,d.collectedAt].join('|')

function useSnapshot(){
  const [data,setData]=useState(null)
  const [live,setLive]=useState({})
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  const latest=useRef(null)
  const lock=useRef(false)
  const last=useRef(new Map())
  async function refresh(selected){
    if(lock.current)return
    lock.current=true
    setBusy(true)
    try{
      const old=latest.current
      let next
      try{
        next=readLatest(await load((native?home:local)+'data/latest.json'+(selected?'?t='+Date.now():'')),old)
      }catch{
        if(!old && native){
          next=readLatest(await load(local+'data/latest.json'))
          latest.current=next
          setData(next)
        }
        setNotice(latest.current?'通信できないため保存済みのデータを表示しています。':'データを取得できません。通信を確認し、再度お試しください。')
        return
      }
      if(key(next)!==key(old)){
        latest.current=next
        setData(next)
        setLive({})
      }
      setNotice('')
      if(!selected)return
      const group=visibleGroup(next.groups,selected)
      const previous=last.current.get(group.id)
      if(previous && Date.now()-previous<60000){
        setNotice(group.label+' は確認済みです。再確認は1分後にできます。')
        return
      }
      last.current.set(group.id,Date.now())
      try{
        const result=await updateGroup(group,key(next),next.colors)
        setLive(state=>({...state,[result.id]:result}))
        setNotice(group.label+' の戦力とレジェンド編成を確認しました。')
      }catch{
        setNotice(group.label+' の直接更新ができませんでした。前回の取得結果を表示します。')
      }
    }catch{setNotice('取得できませんでした。通信を確認し、再度お試しください。')}
    finally{lock.current=false;setBusy(false)}
  }
  useEffect(()=>{
    refresh()
    const visible=()=>{if(!document.hidden)refresh()}
    const timer=setInterval(visible,30*60*1000)
    document.addEventListener('visibilitychange',visible)
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',visible)}
  },[])
  return {data,live,notice,busy,refresh}
}

function Members({guild,group,world,rankingDate}){
  const [query,setQuery]=useState('')
  const rows=guild.members.filter(m=>(m.name||'名前未設定').toLowerCase().includes(query.trim().toLowerCase()))
  return <>
    <div className="summary"><div><small>{world.label}　グループ内 {guild.rank}位</small><h2>{guild.name}</h2></div>
      <div className="count"><i/>1万位以内<b>{guild.members.length}人</b></div>
    </div>
    <div className="search"><h2>メンバー</h2><label><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
      <input type="search" placeholder="メンバー検索" aria-label="メンバー検索" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
    <div className="member hd"><span>プレイヤー</span><span>戦力</span><span>レベル・編成</span></div>
    {rows.map(m=><div key={m.rank} className="member">
      <div><b>{m.name||'名前未設定'}</b><small>{m.league==='legend'?'レジェンド':m.league==='battle'?'バトル':''}</small></div>
      <strong title={m.power.toLocaleString('ja-JP')}>{power(m.power)}{m.fromRanking&&<small>順位表時点</small>}</strong>
      {m.party?.length===5 ? <div className="party">
        {m.party[0].level && <b>LV.{m.party[0].level}</b>}
        {m.party.map((ch,i)=><i key={i} className={ch.attribute||'unknown'}>{ch.attribute||'?'}</i>)}
      </div> : <span>編成未取得</span>}
    </div>)}
    {!rows.length&&<p className="empty">{guild.members.length?'該当するメンバーはいません。':'1万位以内の該当者はありません。'}</p>}
    <div className="info"><strong>編成更新</strong>レジェンド {date(group.legendAt)}<br/>バトル {rankingDate}（順位表時点）<br/>各リーグの参考編成です。グラバトの確定編成ではありません。</div>
  </>
}

function App(){
  const {data,live,busy,refresh,notice}=useSnapshot()
  const [selected,setSelected]=useState(saved)
  const [classId,setClass]=useState(0)
  const [guildId,setGuild]=useState('')
  const roster=useRef()
  const groups=data?.groups??[]
  const options=worldOptions(groups)
  const id=options.some(w=>w.id===selected)?selected:options[0]?.id
  const group=visibleGroup(groups,id,live,key(data))
  const world=group?.worlds.find(w=>w.id===id)
  const list=byClass(world,classId)
  const guild=list.find(g=>g.id===guildId)??list[0]
  function select(value){
    setSelected(value)
    try{localStorage.setItem(storageKey,value)}catch{}
    setClass(0)
    setGuild('')
  }
  function pick(g){
    setGuild(g.id)
    if(matchMedia('(max-width:860px)').matches)requestAnimationFrame(()=>roster.current?.scrollIntoView({block:'start'}))
  }
  return <>
    <header><div className="wrap"><div className="title"><svg className="crest" viewBox="0 0 32 36"><path d="M16 2Q22 7 29 7V17Q29 27 16 34Q3 27 3 17V7Q10 7 16 2Z"/><path fill="currentColor" stroke="none" d="M16 8l2.6 7 6.4 2-6.4 2.3L16 27l-2.6-7.7L7 17l6.4-2Z"/><circle cx="16" cy="17" r="2.6" fill="#F2776F" stroke="none"/></svg><h1>グランドバトル用戦力分析</h1></div>
      <div className="stamp">戦力更新（日本時間）<strong>{date(group?.powerAt)}</strong></div>
    </div></header>
    <main>
      <Install/>
      <div className="tools"><h2>ギルド戦力</h2><button className="refresh" onClick={()=>refresh(id||'retry')} disabled={busy}>
        <svg viewBox="0 0 24 24"><path d="M20 4v6h-6M4 20v-6h6M4 9a8 8 0 0 1 15-2l1 3m0 5a8 8 0 0 1-15 2l-1-3"/></svg>
        {busy?'更新確認中':'最新データを確認'}</button></div>
      <div role="status">{notice&&<p className="info">{notice}</p>}
        {Date.now()-Date.parse(group?.powerAt)>12*3600000&&<p className="info">戦力データは12時間以上前のものです。</p>}
      </div>
      {world&&<>
        <div className="dropdown"><select value={id} onChange={e=>select(e.target.value)} aria-label="ワールド選択">
          {options.map(w=><option value={w.id} key={w.id}>{w.label}　{w.group}</option>)}
        </select><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></div>
        <div className="worlds">{group.worlds.map(w=><button key={w.id} aria-pressed={w.id===id} onClick={()=>select(w.id)}>{w.label}</button>)}</div>
        <div className="grid"><section>
          <div className="row"><h2>ギルド一覧</h2><small>{world.label} ／ {group.label}</small></div>
          <div className="tabs">{classes.map((c,i)=><button key={c} aria-pressed={classId===i}
            onClick={()=>{setClass(i);setGuild('')}}>{c}<span>{i*16+1}〜{i*16+16}位</span></button>)}</div>
          <div className="guild col"><span>順位</span><span>ギルド名</span><span>総戦力</span><span>1万位以内</span></div>
          {list.map(g=><button key={g.id} className="guild" onClick={()=>pick(g)} aria-pressed={g.id===guild?.id}>
            <span>{g.rank}</span><span>{g.name}</span><span title={g.power.toLocaleString('ja-JP')}>{power(g.power)}</span><b>{g.members.length}<em>人</em></b>
          </button>)}
          {!list.length&&<p className="empty">このワールドに該当するギルドはありません。</p>}
          <div className="info"><strong>全サーバー戦力1万位以内</strong>の日本のプレイヤーを集計<br/>ランキング基準日　{data.rankingDate}</div>
        </section>
        {guild&&<section ref={roster}><Members key={guild.id} {...{guild,world,group}} rankingDate={data.rankingDate}/></section>}
        </div>
      </>}
      <footer>
        <details><summary>？ ヘルプ</summary>
        <p>ワールド → クラス → ギルドの順に選択します。前回のワールドは端末に記憶します。順位はグループ内、一覧は選択したワールドのみです。</p>
        <p>人数は全地域の戦力1万位表で確認できた日本の対象者です。所属と戦力はワールド・名前で一意に照合できた最新情報を優先し、できなければ順位表時点の情報を使用します。改名・同名・移籍で差が生じます。</p>
        <p>レジェンドはプレイヤーIDで照合し、なければ順位表のバトル編成を表示。？は未知の属性です。時刻は日本時間、順位表の日付は提供元表記です。</p>
        <p>自動収集は毎日0・6・12・18時の各15分に予定。遅れる場合があります。「最新データを確認」は選択グループの戦力とレジェンドを再確認します。失敗時は通信を確認し、時間を置いて再試行してください。</p>
        <p>出典：<a href="https://mentemori.icu/">Maintenance Mori</a> ／ <a href="https://yassy0413.github.io/mm-tools/">MM Tools</a>　非公式ツール</p>
        </details>
        JP ／ グランドバトル用戦力分析 v2.0.0
      </footer>
    </main>
  </>
}
createRoot(document.getElementById('root')).render(<App/>)
if(!native && 'serviceWorker' in navigator && import.meta.env.PROD){
  navigator.serviceWorker.register(local+'sw.js',{scope:local}).catch(()=>{})
}
