import { distributionReport } from "./distribution.mjs";
import { salesReport } from "./sales.mjs";

export function publicationLinks(creative={}){
 const links={}
 const story=String(creative.effective_object_story_id||creative.object_story_id||'').match(/^(\d+)_(\d+)$/)
 if(story)links.facebook='https://www.facebook.com/'+story[1]+'/posts/'+story[2]+'/'
 try{
  const u=new URL(creative.instagram_permalink_url)
  if(u.protocol==='https:'&&['www.instagram.com','instagram.com','m.instagram.com'].includes(u.hostname)&&/^\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/[\w-]+\/?$/.test(u.pathname))links.instagram='https://www.instagram.com'+u.pathname
 }catch{}
 return links
}
const headers={'Cache-Control':'private, no-store'}
const error=(status,message)=>Response.json({message},{status,headers})
const conversation=['onsite_conversion.messaging_conversation_started_7d','messaging_conversation_started_7d']
const types={
 profile:['profile_visit','instagram_profile_visit','onsite_conversion.instagram_profile_visit','ig_profile_visit'],
 engagement:['post_engagement','page_engagement'],landing:['landing_page_view','omni_landing_page_view'],
 purchase:['omni_purchase','offsite_conversion.fb_pixel_purchase','purchase'],
 video:['video_view'],thru:['video_thruplay_watched_actions'],install:['mobile_app_install','app_install'],
 likes:['like'],replies:['onsite_conversion.post_net_comment','comment'],
 cart:['omni_add_to_cart','offsite_conversion.fb_pixel_add_to_cart','add_to_cart'],
 whatsapp:conversation,message:conversation,
 contact:['contact_website','offsite_conversion.fb_pixel_contact','contact_total','contact'],
 form:['onsite_conversion.lead_grouped','onsite_conversion.lead','leadgen_grouped','leadgen.other'],
 web:['offsite_conversion.fb_pixel_complete_registration','offsite_conversion.fb_pixel_lead']
}
function count(d,kind){
 if(kind==='reach')return d.reach==null?null:Number(d.reach)
 if(kind==='impressions')return +d.impressions
 if(kind==='clicks')return Number(d.inline_link_clicks||0)
 if(kind==='thru'&&d.video_thruplay_watched_actions?.length)return +d.video_thruplay_watched_actions[0].value
 if(kind==='profile'&&d.instagram_profile_visits!=null)return +d.instagram_profile_visits
 const events=[...(d.conversions||[]),...(d.actions||[])]
 for(const key of types[kind]||[]){
  const item=events.find(x=>x.action_type===key)
  if(item)return Number(item.value)
 }
 const result=d.results?.find(x=>kind===resultType({results:[x]}))
 const vals=result?.values||[]
 const value=vals.find(v=>v.attribution_windows?.includes('default'))??(vals.length===1?vals[0]:undefined)
 if(value?.value!=null)return Number(value.value)
 return 0
}
function resultType(d){
 const indicators=(d.results||[]).map(x=>String(x.indicator||'').toLowerCase())
 if(indicators.some(x=>x.includes('messaging_conversation_started')))return 'message'
 if(indicators.some(x=>/contact_website|contact_total|fb_pixel_contact/.test(x)))return 'contact'
 if(indicators.some(x=>/fb_pixel_(lead|complete_registration)/.test(x)))return 'web'
 if(indicators.some(x=>/onsite_conversion.lead_grouped|leadgen_grouped/.test(x)))return 'form'
 for(const x of indicators){
  if(/^(reach|unique_reach)$/.test(x))return 'reach'
  if(x==='impressions')return 'impressions'
  if(/profile_visit/.test(x))return 'profile'
  if(/landing_page_view/.test(x))return 'landing'
  if(/link_click/.test(x))return 'clicks'
  if(/purchase/.test(x))return 'purchase'
  if(/add_to_cart/.test(x))return 'cart'
  if(/thruplay/.test(x))return 'thru'
  if(/video_view/.test(x))return 'video'
  if(/post_engagement|page_engagement/.test(x))return 'engagement'
  if(/app_install/.test(x))return 'install'
 }
 return null
}
function classify(set,d){
 const event=set?.promoted_object?.custom_event_type
 const dest=set?.destination_type||''
 const goal=d.optimization_goal||set?.optimization_goal
 const result=resultType(d)
 const messaging=dest==='WHATSAPP'?'whatsapp':'message'
 if(result)return result==='message'?messaging:result
 if(goal==='CONVERSATIONS'||d.objective==='MESSAGES'&&!goal)return messaging
 if(goal==='LEAD_GENERATION'&&(!dest||['ON_AD','UNDEFINED'].includes(dest)))return 'form'
 const goals={REACH:'reach',IMPRESSIONS:'impressions',LINK_CLICKS:'clicks',LANDING_PAGE_VIEWS:'landing',PROFILE_VISIT:'profile',PROFILE_VISITS:'profile',INSTAGRAM_PROFILE_VISITS:'profile',POST_ENGAGEMENT:'engagement',PAGE_LIKES:'likes',THRUPLAY:'thru',VIDEO_VIEWS:'video',APP_INSTALLS:'install'}
 if(goals[goal])return goals[goal]
 if(!goal&&goals[d.objective])return goals[d.objective]
 if(event==='PURCHASE')return 'purchase'
 if(event==='ADD_TO_CART')return 'cart'
 if(/WHATSAPP|MESSENGER|INSTAGRAM_DIRECT/.test(dest)&&!goal&&count(d,'message')>0)return messaging
 if(event==='CONTACT')return 'contact'
 if(dest==='ON_AD'&&(/LEAD/.test(goal)||d.objective==='OUTCOME_LEADS'))return 'form'
 if(['LEAD','COMPLETE_REGISTRATION'].includes(event))return 'web'
 if(event&&event!=='OTHER'||/MESSENGER|WHATSAPP|INSTAGRAM_DIRECT/.test(dest))return 'other'
 if(goal==='LEAD_GENERATION'&&(!dest||dest==='ON_AD'||dest==='UNDEFINED'))return 'form'
 if(!['OUTCOME_LEADS','LEAD_GENERATION','CONVERSIONS','OUTCOME_SALES'].includes(d.objective))return 'other'
 return 'unknown'
}
const problem=(status,message)=>Object.assign(new Error(message),{status})
function apiError(code){
 if([102,190].includes(code))return problem(401,'O token da Meta expirou ou é inválido. Renove a autorização de leitura.')
 if([10,200,294,403].includes(code))return problem(403,'Acesso negado. Confira ads_read e a permissão Ver desempenho nesta conta.')
 if([4,17,32,613,429,80000,80004].includes(code))return problem(429,'A Meta limitou as consultas. Aguarde alguns minutos e tente novamente.')
 return Object.assign(problem(502,'A Meta não retornou o relatório completo. Tente um intervalo menor. Código '+code+'.'),{graphCode:code})
}
const isDay=x=>/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().startsWith(x)
const iso=t=>new Date(t).toISOString().slice(0,10)
export async function reportInsights(env, request, q){
 const {META_ACCESS_TOKEN:token,META_AD_ACCOUNT_ID:id,GRAPH_VERSION:v='v21.0'}=env
 if(!token||!/^\d+$/.test(id)||!/^v\d+\.0$/.test(v))return error(503,'Aguardando a autorização de leitura da conta de anúncios.')
 const account='act_'+id
 async function pages(edge,params,version=v){
  const url=new URL('https://graph.facebook.com/'+version+'/'+edge)
  url.search=new URLSearchParams({...params,limit:'500'}).toString()
  const seen=new Set(),out=[]
  for(;;){
   const res=await request(url.href,{headers:{Authorization:'Bearer '+token},redirect:'manual'})
   if(res.status>=300&&res.status<400)throw apiError(res.status)
   const payload=await res.json()
   if(!res.ok||payload.error||!Array.isArray(payload.data))throw apiError(payload.error?.code||res.status)
   out.push(...payload.data)
   if(!payload.paging?.next)return out
   const cursor=payload.paging.cursors?.after
   if(!cursor||seen.has(cursor))throw apiError(502)
   seen.add(cursor);url.searchParams.set('after',cursor)
  }
 }
 try{
  if(q.get('account')!==account)throw apiError(403)
  const level=q.get('level')||'campaign',panel=q.get('panel')==='1',aud=q.get('adset'),ad=q.get('ad')
  const view=q.get('view')||'full'
  if(!['full','overview','publico','anuncios','regiao','posicionamento','resultados'].includes(view))return error(400,'Aba do relatório inválida.')
  const needs=name=>view==='full'||view===name
  const detailOrEmpty=e=>{
   if(view!=='full'&&e.status===429)throw e
   return []
  }
  if(!['campaign','adset'].includes(level)||[aud,ad].some(x=>x!==null&&!/^\d+$/.test(x)))return error(400,'Conta, nível, conjunto ou anúncio inválido.')
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
  const ago=n=>iso(Date.parse(today)-n*86400000)
  let since=q.get('since'),until=q.get('until')
  if(!since&&!until){
   const preset=q.get('date_preset')||'last_7d'
   const days={yesterday:1,last_7d:7,last_14d:14,last_28d:28,last_30d:30}[preset]
   if(!days)return error(400,'Período inválido.')
   since=ago(days);until=ago(1)
  }
  if(!isDay(since)||!isDay(until)||since>until||until>today)return error(400,'Confira as datas de início e fim do período.')
  const range={since,until}
  if(q.get("report")==="sales")return await salesReport({pages,account,view,range,publicationLinks})
  if(q.get("report")==="distribution")return await distributionReport({pages,account,view,range,graphVersion:v})
  const prev=iso(Date.parse(since.slice(0,8)+'01')-86400000)
  const combined=panel&&needs('resultados')?{since:prev.slice(0,8)+'01',until}:range
  const base={use_unified_attribution_setting:'true',action_report_time:'impression'}
  const filters=[]
  if(aud)filters.push({field:'adset.id',operator:'IN',value:[aud]})
  if(ad)filters.push({field:'ad.id',operator:'IN',value:[ad]})
  const filter=filters.length?{filtering:JSON.stringify(filters)}:{}
  const fields='date_start,campaign_id,campaign_name,objective,spend,impressions,inline_link_clicks,actions,conversions,video_thruplay_watched_actions'
  const get=(l,extra={},r=combined)=>pages(account+'/insights',{...base,level:l,time_increment:'1',time_range:JSON.stringify(r),fields:fields+(l==='campaign'?'':',adset_id,adset_name')+',reach,frequency',...extra})
  if(!panel)return Response.json({account,level,since,until,data:await get(level,filter)},{headers})
  const [info,sets,cs,adList,activeCampaigns]=await Promise.all([
   pages(account+'/adsets',{fields:'id,effective_status,promoted_object,destination_type,optimization_goal,attribution_spec'}),
   get(ad?'ad':'adset',{...(ad?filter:{}),fields:fields+',adset_id,adset_name,optimization_goal,results,reach'}),
   ad?[]:get('campaign',{fields:fields+',results,reach,frequency'}),
   view==='full'?get('ad',{fields:'ad_id,ad_name,adset_id,adset_name',time_increment:'all_days'},range).catch(()=>null):[],
   needs('overview')?pages(account+'/campaigns',{fields:'id,effective_status',effective_status:JSON.stringify(['ACTIVE'])}).catch(()=>null):null
  ])
  // Some historical rows are omitted by Meta when requesting results.
  const dayKey=d=>d.campaign_id+'|'+d.date_start
  const returned=new Set(sets.map(dayKey))
  const missing=cs.filter(d=>!returned.has(dayKey(d))&&Number(d.spend)>0)
  if(missing.length){
   const raw=await get('adset')
   for(const d of raw)if(!returned.has(dayKey(d)))sets.push(d)
  }
  const fallback=cs.filter(d=>!sets.some(s=>dayKey(d)===dayKey(s)))
  for(const d of fallback)sets.push({...d,adset_id:'campaign:'+d.campaign_id})
  const ads=new Map()
  async function lookupAds(){
   const ids=[...ads.keys()].filter(x=>/^\d+$/.test(x)&&(!ad||ad===x))
   const links={}
   let active=[]
   for(let start=0;start<ids.length;start+=50){
    const batch=ids.slice(start,start+50)
    const params={fields:'id,effective_status',filtering:JSON.stringify([{field:'ad.id',operator:'IN',value:batch}])}
    const items=await pages(account+'/ads',{...params,fields:params.fields+',creative{effective_object_story_id,object_story_id,instagram_permalink_url}'})
     .catch(e=>e.status===429?null:pages(account+'/ads',params).catch(()=>null))
    if(items===null){active=null;break}
    for(const item of items){
     if(!batch.includes(item.id))continue
     if(item.effective_status==='ACTIVE')active.push(item.id)
     if(item.creative)links[item.id]=publicationLinks(item.creative)
    }
   }
   return {links,active}
  }
  const config=new Map(info.map(d=>[d.id,d])),options=new Map(),signals=new Map()
  for(const d of adList||[]){
   if(!d.ad_id||!d.adset_id)continue
   options.set(d.adset_id,d.adset_name)
   if(!aud||d.adset_id===aud)ads.set(d.ad_id,d.ad_name)
  }
  for(const d of sets){
   if(d.date_start>=since&&!d.adset_id.startsWith("campaign:"))options.set(d.adset_id,d.adset_name)
   if(!signals.has(d.adset_id))signals.set(d.adset_id,new Set())
   for(const k of ["contact","form","web"])if(count(d,k)>0)signals.get(d.adset_id).add(k)
  }
  const adRequest=view==='full'?lookupAds():null
  function kind(d){
   const k=classify(config.get(d.adset_id),d)
   if(k!=='unknown')return k
   const matches=signals.get(d.adset_id)
   return matches?.size===1?[...matches][0]:'other'
  }
  const acquisition=['whatsapp','message','contact','form','web']
  const baseRows=sets.filter(d=>!aud||d.adset_id===aud)
  const inPeriod=baseRows.filter(d=>d.date_start>=since)
  const available=[...new Set(inPeriod.map(kind))].filter(k=>k!=='other')
  const groups=[...new Set(available.map(k=>acquisition.includes(k)?'all':k))]
  const primary=groups.includes('all')?'all':groups.sort((a,b)=>inPeriod.filter(d=>kind(d)===b).reduce((n,d)=>n+Number(d.spend),0)-inPeriod.filter(d=>kind(d)===a).reduce((n,d)=>n+Number(d.spend),0))[0]
  const selected=groups.includes(q.get('goal'))?q.get('goal'):primary||'all'
  const include=k=>selected==='all'?acquisition.includes(k):selected===k
  const chosen=baseRows.filter(d=>include(kind(d)))
  const eligible=chosen.filter(d=>d.date_start>=since)
  const kinds=new Map(),dayKinds=new Map(),periodKinds=new Map()
  for(const d of chosen){
   const key=dayKey(d)
   if(!kinds.has(key))kinds.set(key,new Set())
   kinds.get(key).add(kind(d))
   if(d.date_start<since)continue
   const k=kind(d)
   dayKinds.set(d.adset_id+'|'+d.date_start,k)
   if(!periodKinds.has(d.adset_id))periodKinds.set(d.adset_id,new Set())
   periodKinds.get(d.adset_id).add(k)
  }
  const skip=new Set(baseRows.filter(d=>!include(kind(d))).map(dayKey))
  const changes=[...periodKinds.values()].some(s=>s.size>1)
  const detailKind=d=>changes?dayKinds.get(d.adset_id+'|'+d.date_start)||'other':[...(periodKinds.get(d.adset_id)||[])][0]||'other'
  const absent=!aud&&fallback.some(d=>d.date_start>=since)
  const auds=[...periodKinds.keys()].filter(a=>!a.startsWith('campaign:'))
  const campaigns=[...new Set(eligible.map(d=>d.campaign_id))]
  const partial=inPeriod.filter(d=>!include(kind(d)))
  const overlap=partial.some(d=>auds.includes(d.adset_id))
  const canFilterCampaign=!partial.some(d=>campaigns.includes(d.campaign_id))
  const canReport=!overlap&&(!absent||canFilterCampaign)
  const only=partial.length&&eligible.length&&!aud&&!ad?{filtering:JSON.stringify([{field:canFilterCampaign?'campaign.id':'adset.id',operator:'IN',value:canFilterCampaign?campaigns:auds}])}:filter
  const unique=selected==='reach'
  const aggregate=(l,fields)=>get(l,{...only,fields,time_increment:'all_days'},range)
  async function splitBy(breakdowns){
   const dimLevel=unique?'account':absent?'campaign':'adset'
   const extra=dimLevel==='campaign'?',campaign_id':dimLevel==='adset'?',adset_id,campaign_id':''
   const args={...only,breakdowns,time_increment:changes?'1':'all_days'}
   const basic='date_start,spend,impressions,inline_link_clicks'+extra
   const metrics=unique?',reach':',actions,conversions'+(selected==='profile'?',results':'')+(selected==='thru'?',video_thruplay_watched_actions':'')
   let records,limited=false
   try{records=await get(dimLevel,{...args,fields:basic+metrics},range)}
   catch(e){
    if(e.status!==502){detailOrEmpty(e);return null}
    try{records=await get(dimLevel,{...args,fields:basic},range);limited=true}catch(e){detailOrEmpty(e);return null}
   }
   const rows=[]
   for(const d of records){
    const k=unique?'reach':detailKind({...d,adset_id:d.adset_id||'campaign:'+d.campaign_id})
    if(k==='other')continue
    const label=breakdowns==='region'?[d.region||'Unknown']:[d.publisher_platform||'unknown',d.platform_position||'unknown']
    const result=limited&&!['clicks','impressions'].includes(k)?null:count(d,k)
    rows.push([label,k,+d.spend,+d.impressions,Number(d.inline_link_clicks||0),result])
   }
   return rows
  }
  const demographic=needs('publico')&&!unique&&selected!=='profile'
  const detailLevel=view==='publico'?'adset':'ad'
  const detailFields=fields+',adset_id,adset_name,reach'+(detailLevel==='ad'?',ad_id,ad_name':'')+(selected==='profile'?',results':'')
  const [reach,details,campReach,setReach,regions,placements]=eligible.length&&canReport?await Promise.all([
   (needs('overview')||view==='resultados'&&unique)?aggregate('account','reach,frequency').catch(()=>[]):[],
   auds.length&&(needs('anuncios')||view==='publico'&&demographic)?get(detailLevel,{...only,fields:detailFields,...(demographic?{breakdowns:'age,gender'}:{}),time_increment:changes?'1':'all_days'},range).catch(detailOrEmpty):[],
   unique&&needs('overview')?aggregate('campaign','campaign_id,reach').catch(detailOrEmpty):[],
   unique&&needs('publico')?aggregate('adset','adset_id,reach').catch(detailOrEmpty):[],
   needs('regiao')?splitBy('region'):null,
   needs('posicionamento')?splitBy('publisher_platform,platform_position'):null
  ]):[[],[],[],[],null,null]
  const uniqueReach={campaign:Object.fromEntries(campReach.map(d=>[d.campaign_id,+d.reach])),set:Object.fromEntries(setReach.map(d=>[d.adset_id,+d.reach]))}
  const unknownSpend=inPeriod.filter(d=>kind(d)==='other').reduce((n,d)=>n+Number(d.spend),0)
  const names=[[],[],[],[]]
  function row(d,k){
   const keys=[d.adset_name,d.ad_name,d.age,({male:'Male',female:'Female'})[d.gender]||'Unknown'].map((s,i)=>{
    s=s||'Não informado'
    if(!names[i].includes(s))names[i].push(s)
    return names[i].indexOf(s)})
   const a=[Date.parse(d.date_start)/86400000+25569,...keys,+d.spend,+d.impressions,Number(d.inline_link_clicks??0),null,count(d,k),null,null,null,null,k,d.campaign_name||'Sem nome',d.campaign_id,d.adset_id,d.ad_id||null]
   if(a.slice(0,10).some(n=>n!==null&&!Number.isFinite(n)))throw apiError(502)
   return a
  }
  const setRows=needs('publico')?chosen.filter(d=>!d.adset_id.startsWith("campaign:")).map(d=>row(d,kind(d))):[]
  let rows=chosen.map(d=>row(d,kind(d)))
  if(!aud&&!ad&&level==='campaign'){
   const simple=new Set()
   rows=[]
   for(const d of cs){
    const key=d.campaign_id+'|'+d.date_start,ks=kinds.get(key)
    if(ks?.size===1&&!skip.has(key)){rows.push(row(d,[...ks][0]));simple.add(key)}
   }
   chosen.forEach((d,i)=>{if(!simple.has(d.campaign_id+'|'+d.date_start))rows.push(row(d,kind(d)))})
  }
  const attribution=[...new Set(auds.map(a=>JSON.stringify(config.get(a)?.attribution_spec||[])))]
  if(view==='anuncios')for(const d of details)if(d.ad_id)ads.set(d.ad_id,d.ad_name)
  const adMetadata=adRequest?await adRequest:view==='anuncios'?await lookupAds():{links:{},active:null}
  const active={
   campaigns:activeCampaigns?.filter(d=>d.effective_status==='ACTIVE').map(d=>d.id)??null,
   audiences:info.filter(d=>d.effective_status==='ACTIVE').map(d=>d.id),
   ads:adList===null?null:adMetadata.active
  }
  return Response.json({view,links:adMetadata.links,active,ads:[...ads],regions,placements,absent,account,level,names,rows,setRows,details:details.map(d=>row(d,detailKind(d))),audiences:[...options],since,until,reach:reach[0]?.reach==null?null:Number(reach[0].reach),frequency:reach[0]?.frequency==null?null:Number(reach[0].frequency),attribution,groups,selected,uniqueReach,unknownSpend},{headers})
 }catch(e){return e.status?error(e.status,e.message):error(502,'Não foi possível consultar a Meta. Tente novamente em alguns instantes.')}
}
