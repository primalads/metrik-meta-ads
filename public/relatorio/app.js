const $=s=>document.getElementById(s), paths={
repeat:'M3 11a9 9 0 0 1 15-6l3 3m0-6v6h-6M21 13a9 9 0 0 1-15 6l-3-3m0 6v-6h6',filter:'M2 4h20l-8 9v6l-4 2v-8Z',chart:'M3 3v18h18M7 14l5-6 4 3 5-7',target:'M21 12a9 9 0 1 1-9-9M16 12a4 4 0 1 1-4-4M12 12l9-9m-4 0v4h4',
users:'M15 21v-2q0-5-6-5t-6 5v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4q5 3 0 7m1 4q4 1 4 6',
ads:'M3 10l15-6v15L3 14ZM6 16l2 5h3l-2-5M21 9v5',
money:'M3 6h18v13H3ZM15 12.5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M3 10l4-4m10 13 4-4',
eye:'M2 12Q12-4 22 12 12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
click:'M8 8l13 6-6 1-1 6ZM3 3l2 2M2 10h2M10 2v2',
percentage:'M5 19L19 5M9 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M20 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
calendar:'M3 5h18v16H3ZM7 3v4m10-4v4M3 10h18',down:'M6 9l6 6 6-6',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2'}
const icon=(k,n=20)=>'<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon,22)))
$('print').insertAdjacentHTML('afterbegin',icon('download',17))
const reportMode=new URLSearchParams(location.search).get('mode')
const salesMode=reportMode==='sales'
const distributionMode=reportMode==='distribution'
let reportCurrency='BRL'
const iso=n=>new Date((n-25569)*86400000).toISOString().slice(0,10),serial=s=>Math.round(Date.parse(s)/86400000)+25569,date=n=>iso(n).split('-').reverse().join('/'),month=n=>serial(iso(n).slice(0,8)+'01'),fmt=(x,d=0)=>x==null?'—':x.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d}),cash=x=>x==null?'—':x.toLocaleString('pt-BR',{style:'currency',currency:reportCurrency}),pct=x=>x==null?'—':fmt(x,2)+'%',div=(a,b,k=1)=>b&&a!=null?a*k/b:null,esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const todayInSaoPaulo=()=>serial(new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}))
const today=todayInSaoPaulo(),last=today-1,previousMonthEnd=month(today)-1
let rows,names,lo=today,hi=today,daily=[],mode=0
const presets={'Este mês':[month(today),Math.max(month(today),last)],'Hoje':[today,today],'Ontem':[last,last],'Últimos 7 dias':[last-6,last],'Últimos 30 dias':[last-29,last],'Mês passado':[month(previousMonthEnd),previousMonthEnd]}
function fill(a,b){$('start').value=iso(a);$('end').value=iso(b);$('error').textContent=''}
function addPreset(key,p){let b=document.createElement('button');b.type='button';b.textContent=key;b.onclick=()=>fill(...p);$('presets').append(b)}
for(const [key,p] of Object.entries(presets))addPreset(key,p)
$('period').onclick=()=>{
 fill(lo,hi)
 const dialog=$('dialog')
 if(parent!==window&&frameElement){
  dialog.style.top=Math.max(10,12-frameElement.getBoundingClientRect().top)+'px'
  dialog.style.margin='0 auto'
  dialog.style.maxHeight=Math.max(100,parent.innerHeight-24)+'px'
 }
 dialog.showModal()
}
$('dates').onsubmit=e=>{e.preventDefault();let a=serial($('start').value),b=serial($('end').value);if(b<a)return $('error').textContent='O fim deve ser igual ou posterior ao início.';lo=a;hi=b;$('dialog').close();refreshPeriod()}
function currentTab(){
 return Array.from(document.querySelectorAll('nav a')).find(a=>a.hash===location.hash)?.hash.slice(1)||'geral'
}
function syncSection(){
 const tab=currentTab()
 document.querySelectorAll('nav a').forEach(a=>{
  const selected=a.hash==='#'+tab
  a.classList.toggle('on',selected)
  if(selected)a.setAttribute('aria-current','page')
  else a.removeAttribute('aria-current')
 })
 document.querySelectorAll('[data-report-panel]').forEach(panel=>{panel.hidden=panel.dataset.reportPanel!==tab})
}
const goals={
 reach:['Alcance','Custo por mil alcançados','Frequência','Alcance'],
 impressions:['Impressões','CPM','CTR','Impressões'],
 clicks:['Cliques no link','CPC','CTR','Cliques no link'],
 landing:['Visitas à página','Custo por visita','Visitas por clique','Visualizações da página de destino'],
 profile:['Visitas ao perfil','Custo por visita','Visitas por impressão','Visitas ao perfil'],
 engagement:['Engajamentos','Custo por engajamento','Taxa de engajamento','Engajamento'],
 purchase:['Compras','Custo por compra','Conversão em compra','Compras'],
 cart:['Adições ao carrinho','Custo por adição','Adições por clique','Carrinho'],
 video:['Visualizações','Custo por visualização','Taxa de visualização','Vídeo'],
 thru:['ThruPlays','Custo por ThruPlay','Taxa de ThruPlay','ThruPlay'],
 likes:['Curtidas','Custo por curtida','Curtidas por impressão','Curtidas'],
 install:['Instalações','Custo por instalação','Instalações por clique','Instalações']
}
const goalKey=()=>reportData.selected||'all'
const isReach=()=>goalKey()==='reach'
const rateFmt=x=>isReach()?fmt(x,2):pct(x)
const isMedia=()=>['profile','engagement','video','thru','likes','clicks'].includes(goalKey())
function total(rs){
let [s,i,c,,t,...sales]=Array.from({length:9},(_,j)=>rs.reduce((v,r)=>v+(r[j+5]||0),0))
if(isReach()&&rs.length!==1)t=null
return {s,i,c,t,sales,cost:div(s,t,['reach','impressions'].includes(goalKey())?1000:1),conv:isReach()?div(i,t):goalKey()==='impressions'?div(c,i,100):div(t,isMedia()?i:c,100),cpm:div(s,i,1000),ctr:div(c,i,100),cpc:div(s,c)}}
function group(rs,fn){let g=new Map;for(let r of rs){let k=fn(r);if(!g.has(k))g.set(k,[]);g.get(k).push(r)}return [...g].map(([k,v])=>[k,total(v)])}
function spark(k,color){let v=daily.map(d=>d[k]).filter(x=>x!=null),min=Math.min(...v),diff=Math.max(...v)-min||1;if(v.length<2)return ''
let p=v.map((x,i)=>[i*100/(v.length-1||1),29-25*(x-min)/diff].join(',')).join(' ')
return '<svg aria-hidden="true" class="spark" viewBox="0 0 100 34" preserveAspectRatio="none"><defs><linearGradient id="'+k+'" x2="0" y2="1"><stop stop-color="'+color+'" stop-opacity=".2"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></linearGradient></defs><polygon points="0,34 '+p+' 100,34" fill="url(#'+k+')"/><polyline points="'+p+'" fill="none" stroke="'+color+'" stroke-width="2" stroke-linejoin="round"/></svg>'}
const table=(heads,body)=>'<div class="scroll"><table><thead><tr>'+heads.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+body.map(r=>'<tr>'+r.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const VISIBLE_ROWS=5
const rankedResize=new ResizeObserver(entries=>entries.forEach(({target})=>{
 const fifthRow=target.tBodies[0]?.rows[VISIBLE_ROWS-1]
 if(fifthRow)target.parentElement.style.setProperty('--five-rows',Math.ceil(fifthRow.getBoundingClientRect().bottom-target.getBoundingClientRect().top)+'px')
}))
let activeEntities={}
function setRanking(id,kind,heading,markup,empty){
 const box=$(id)
 const previous=box.querySelector('table')
 if(previous)rankedResize.unobserve(previous)
 if(!activeEntities[kind]){
  box.textContent='A Meta não disponibilizou o status atual para esta lista.'
  return
 }
 box.innerHTML=markup||'<p>'+empty+'</p>'
 const grid=box.querySelector('table')
 const count=grid?.tBodies[0]?.rows.length||0
 if(count<=VISIBLE_ROWS)return
 const scroll=grid.parentElement
 scroll.classList.add('limited')
 scroll.tabIndex=0
 scroll.setAttribute('role','region')
 scroll.setAttribute('aria-label',heading)
 const hint=document.createElement('p')
 hint.className='muted more-rows'
 hint.textContent=count+' linhas de itens ativos · role a caixa para ver mais'
 box.append(hint)
 rankedResize.observe(grid)
}
const kinds={...goals,whatsapp:['Conversas iniciadas','Custo por conversa','Conversão em conversa','WhatsApp · conversas iniciadas'],message:['Conversas iniciadas','Custo por conversa','Conversão em conversa','Mensagens · conversas iniciadas'],contact:['Contatos','Custo por contato','Conversão em contato','Site · contato'],form:['Formulários','Custo por formulário','Conversão em formulário','Formulário instantâneo'],web:['Leads do site','Custo por lead','Conversão em lead','Site · lead'],all:['Leads totais','Custo por lead','Conversão em lead','Todos os leads']}
let reportData={setRows:[],details:[]},scope='all',metric,costName,rateName
const included=r=>r[14]!=='other'&&(scope==='all'||r[14]===scope)
function render(){
const tab=currentTab()
$('period').innerHTML=icon('calendar',18)+'Personalizado'+icon('down',16)
const period=rows.filter(r=>r[0]>=lo&&r[0]<=hi)
const active=Object.keys(kinds).filter(k=>k!=='all'&&period.some(r=>r[14]===k))
if(!active.includes(scope))scope='all'
const rs=period.filter(included),other=period.filter(r=>r[14]==='other')
const hasChat=active.some(k=>k==='whatsapp'||k==='message')
const overall=['Resultados totais','Custo por resultado total','Conversão em resultado']
;[metric,costName,rateName]=active.length===1?kinds[active[0]]:scope==='all'?overall:kinds[scope]
$('scope').replaceChildren()
const groups=reportData.groups||[]
if(groups.length>1)for(const g of groups){
 const button=document.createElement('button')
 button.textContent=g==='all'?'Captação':goals[g][0]
 button.setAttribute('aria-pressed',String(g===goalKey()))
 button.onclick=()=>loadReport(g)
 $('scope').append(button)
}
if(active.length>1)for(const k of ['all',...active]){
 const btn=document.createElement('button')
 btn.innerHTML=(k==='all'?overall[0]:k==='whatsapp'?'WhatsApp':k==='message'?'Mensagens':kinds[k][0])+'<b>'+fmt(total(period.filter(r=>k==='all'?r[14]!=='other':r[14]===k)).t)+'</b>'
 btn.setAttribute('aria-pressed',String(scope===k))
 btn.onclick=()=>{scope=k;render()}
 $('scope').append(btn)
}
const notes=[]
if(groups.length>1)notes.push('Os indicadores mostram apenas o objetivo selecionado. Escolha outro para comparar.')
if(reportData.unknownSpend)notes.push(cash(reportData.unknownSpend)+' sem resultado identificado pela Meta ficaram fora dos indicadores.')
if(reportData.absent)notes.push('A Meta não detalhou todos os conjuntos. Os dados disponíveis foram consultados por campanha.')
$('basis').textContent=notes.join(' ')
$('basis').hidden=!notes.length
$('empty').hidden=!!rs.length
$('empty').textContent=reportData.unknownSpend?'A Meta informou gastos, mas não identificou o resultado principal.':'Sem dados para o período selecionado.'
$('report').hidden=!rs.length
if(!rs.length){daily=[];return}
let z=total(rs)
if(isReach()){z.t=reportData.reach;z.cost=div(z.s,z.t,1000);z.conv=reportData.frequency}
if(tab==='geral'){
tabs[1].textContent=metric+' × '+costName.toLowerCase()
const campaignGroups=group(rs.filter(r=>activeEntities.campaigns?.has(r[16])),r=>JSON.stringify([r[16],r[15],r[14]])).sort((a,b)=>b[1].s-a[1].s)
setRanking('campaigns','campaigns','Campanhas ativas',campaignGroups.length?table(['Campanha','Tipo de resultado','Investimento','Resultados','Custo por resultado'],campaignGroups.map(([key,d])=>{
 const [,name,k]=JSON.parse(key)
 if(isReach()){d.t=reportData.uniqueReach.campaign[JSON.parse(key)[0]]??null;d.cost=div(d.s,d.t,1000)}
 return [name,kinds[k][3],cash(d.s),fmt(d.t),cash(d.cost)]
})):'','Nenhuma campanha ativa com dados neste período.')
$('method').textContent='O custo médio divide o investimento das campanhas selecionadas pelo total de resultados. Cada conjunto usa um único evento. Uma pessoa pode gerar mais de um resultado.'
if(isReach())$('method').textContent='O alcance do período vem da Meta e considera pessoas únicas. Os alcances das campanhas não devem ser somados. O custo é calculado por mil pessoas alcançadas.'
if(hasChat)$('method').textContent+=' Conversas iniciadas são eventos de mensagem, não pessoas únicas.'
$('delivery').textContent=reportData.reach===null?'Alcance e frequência indisponíveis para a combinação de objetivos.':'Selecione '+overall[0].toLowerCase()+' para ver o alcance e a frequência do período.'
const days=new Map(group(rs,r=>r[0]));daily=[...days.keys()].sort((a,b)=>a-b).map(n=>({n,...days.get(n)}))
const showReach=reportData.reach!==null&&(scope==='all'||active.length===1)
const stages=[
 ['money','Valor gasto',cash(z.s),'#10328c'],
 goalKey()==='impressions'?['users','Alcance',fmt(reportData.reach),'#205bd7']:['eye','Impressões',fmt(z.i),'#205bd7'],
 goalKey()==='clicks'?['users','Alcance',fmt(reportData.reach),'#83baff']:['click','Cliques no link',fmt(z.c),'#83baff'],
 ['target',metric,fmt(z.t),'#ffda24']
]
$('deliveryStats').innerHTML=showReach?((isReach()||['clicks','impressions'].includes(goalKey())?'':'<div>Alcance<b>'+fmt(reportData.reach)+'</b></div>')+'<div>Frequência<b>'+fmt(reportData.frequency,2)+'</b></div>'):''
$('deliveryStats').hidden=!showReach
$('funnel').innerHTML=stages.map(([ic,t,v,b],i)=>'<div class="step" style="background:'+b+';color:'+(i>=2?'#082154':'white')+';width:'+(100-i*11)+'%">'+icon(ic)+'<div>'+t+'<strong>'+v+'</strong></div></div>').join('')
$('delivery').hidden=showReach
const costs=[
 ['users',costName,cash(z.cost),'cost',isReach()?'Investimento por mil pessoas alcançadas.':'Investimento por resultado.'],
 ['target',rateName,rateFmt(z.conv),'conv',isReach()?'Média de impressões por pessoa.':isMedia()?'Resultados divididos pelas impressões.':'Taxa do resultado selecionado.'],
 ['eye','CPM',cash(z.cpm),'cpm','Custo por mil impressões.'],
 ['percentage','CTR',pct(z.ctr),'ctr','Cliques no link divididos pelas impressões.'],
 ['click','CPC',cash(z.cpc),'cpc','Custo por clique no link.']
]
$('metrics').innerHTML=costs.map(([symbol,label,value,key,hint],i)=>{
 const trend=isReach()&&['cost','conv'].includes(key)?'':spark(key,i?'#2464ee':'#0aaf86')
 return '<div class="row'+(trend?'':' plain')+'" title="'+hint+'"><i>'+icon(symbol)+'</i><div>'+label+'</div>'+trend+'<b>'+value+'</b></div>'
}).join('')
const windows=(reportData.attribution||[]).map(s=>JSON.parse(s).map(a=>a.window_days+' d '+({CLICK_THROUGH:'clique',VIEW_THROUGH:'visualização',ENGAGED_VIDEO_VIEW:'visualização engajada'}[a.event_type]||a.event_type)).join(', ')).filter(Boolean)
$('method').textContent+=' Atribuição do conjunto de anúncios'+(windows.length?' ('+windows.join(' / ')+')':'')+'.'
chart()
}
if(tab==='publico'){
function by(k){
 return group(reportData.details.filter(included),r=>names[k-1][r[k]]).sort((a,b)=>b[1].t-a[1].t||b[1].s-a[1].s)
}
const setGroups=group(reportData.setRows.filter(r=>r[0]>=lo&&r[0]<=hi&&included(r)&&activeEntities.audiences?.has(r[17])),r=>r[17])
if(isReach())for(const [id,d] of setGroups){d.t=reportData.uniqueReach.set[id]??null;d.cost=div(d.s,d.t,1000)}
setGroups.sort((a,b)=>b[1].t-a[1].t||b[1].s-a[1].s)
const audienceNames=new Map(reportData.audiences)
setRanking('aud','audiences','Conjuntos ativos',setGroups.length?table(['Conjunto de anúncios',metric,costName],setGroups.map(([id,d])=>[audienceNames.get(id)||id,fmt(d.t),cash(d.cost)])):'','Nenhum conjunto ativo com dados neste período.')
$('demo').hidden=isReach()||goalKey()==='profile'||!reportData.details.length;$('demo').innerHTML=[3,4].map(k=>'<div><h3>'+(k===3?'Idade':'Gênero')+' · '+metric.toLowerCase()+'</h3>'+(z.t?by(k).filter(a=>a[1].t).map(([s,d])=>'<div class="flex">'+esc(({Unknown:'Não informado',Male:'Masculino',Female:'Feminino'})[s]||s)+'<b>'+pct(d.t*100/z.t)+'</b></div><div class="bar"><div style="width:'+d.t*100/z.t+'%"></div></div>').join(''):'Sem resultados no período')+'</div>').join('')
}
if(tab==='anuncios')renderAds()
if(tab==='resultados'){
$('res').innerHTML=table(['Mês/ano','Valor gasto',metric,costName,rateName],[...(isReach()?[]:group(rs,r=>iso(r[0]).slice(0,7))).sort().map(([s,d])=>[s.split('-').reverse().join('/'),d]),['Total geral',z]].map(([s,d])=>[s,cash(d.s),fmt(d.t),cash(d.cost),rateFmt(d.conv)]))
$('res').hidden=isReach()
compare(z)
}
if(tab==='regiao')renderSplit('regions',reportData.regions,z)
if(tab==='posicionamento')renderSplit('placements',reportData.placements,z)
}
function adLinks(id,name){
 if(!/^\d+$/.test(id)||!/^act_\d+$/.test(reportData.account))return {title:esc(name),links:''}
 const data=reportData.links?.[id]||{}
 const fb=/^https:\/\/www\.facebook\.com\/\d+\/posts\/\d+\/$/.test(data.facebook)?data.facebook:''
 const ig=/^https:\/\/www\.instagram\.com\/[\w.\/-]+$/.test(data.instagram)?data.instagram:''
 const manager='https://adsmanager.facebook.com/adsmanager/manage/ads?act='+reportData.account.slice(4)+'&amp;selected_ad_ids='+id
 const target=' target="_blank" rel="noopener noreferrer"'
 const btn=(url,label,cls)=>url?'<a class="'+cls+'" href="'+url+'"'+target+'>'+label+'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M6 3H2v11h11v-4M8 2h6v6M14 2 6 10"/></svg></a>':''
 return {title:'<a class="adTitle" href="'+(fb||ig||manager)+'"'+target+'>'+esc(name)+'</a>',links:'<div class="adLinks">'+btn(fb,'Facebook','fb')+btn(ig,'Instagram','ig')+(fb&&ig?'':btn(manager,'Gerenciador','manager'))+'</div>'}
}
function renderAds(){
 const buckets=new Map()
 for(const r of reportData.details.filter(r=>included(r)&&activeEntities.ads?.has(r[18]))){
  const key=r[18]
  if(!buckets.has(key))buckets.set(key,[])
  buckets.get(key).push(r)
 }
 const entries=[...buckets.values()].map(list=>({id:list[0][18],name:names[1][list[0][2]],campaign:list[0][15],d:total(list)})).sort((a,b)=>b.d.t-a.d.t||b.d.s-a.d.s)
 const body=entries.map(({id,name,campaign,d})=>{
  const {title,links}=adLinks(id,name)
  const suffix=id&&entries.some(e=>e.name===name&&e.id!==id)?'<small>ID final '+esc(id.slice(-6))+'</small>':''
  const campaignLine=campaign?'<small class="adCampaign">Campanha · '+esc(campaign)+'</small>':''
  return '<tr><td>'+title+campaignLine+suffix+'</td><td class="linkCell">'+(links||'—')+'</td><td>'+fmt(d.t)+'</td><td>'+cash(d.cost)+'</td><td>'+cash(d.s)+'</td></tr>'
 }).join('')
 setRanking('ads','ads','Anúncios ativos',body?'<div class="scroll"><table><thead><tr><th>Anúncio</th><th class="linkCell">Links</th><th>'+metric+'</th><th>'+costName+'</th><th>Valor gasto</th></tr></thead><tbody>'+body+'</tbody></table></div>':'','Nenhum anúncio ativo com dados neste período.')
}
const readablePlacement=s=>({facebook:'Facebook',instagram:'Instagram',messenger:'Messenger',audience_network:'Audience Network',threads:'Threads',whatsapp:'WhatsApp',unknown:'Não informado',Unknown:'Não informado',feed:'Feed',story:'Stories',instagram_stories:'Stories',facebook_stories:'Stories',instagram_reels:'Reels',facebook_reels:'Reels',reels:'Reels',instagram_explore:'Explorar',marketplace:'Marketplace',right_hand_column:'Coluna da direita',search:'Pesquisa',instream_video:'Vídeo in-stream',an_classic:'Nativo, banner e intersticial',an_rewarded_video:'Vídeo com recompensa',others:'Outros'}[s]||s.replaceAll('_',' ').replace(/^./,x=>x.toUpperCase()))
function renderSplit(id,source,z){
 const box=$(id),platform=id==='placements'
 const groups=new Map()
 for(const [labels,k,s,i,c,t] of source||[]){
  if(scope!=='all'&&scope!==k)continue
  const key=JSON.stringify(labels)
  const v=groups.get(key)||{labels,s:0,i:0,c:0,t:0}
  v.s+=s;v.i+=i;v.c+=c;v.t=v.t==null||t==null?null:v.t+t
  groups.set(key,v)
 }
 const values=[...groups.values()].sort((a,b)=>b.s-a.s)
 if(!values.length){box.innerHTML='<p>A Meta não disponibilizou este detalhamento para a seleção atual.</p>';return}
 const counted=values.reduce((n,v)=>n+(v.t||0),0)
 const missing=values.some(v=>v.t===null)||(counted===0&&z.t>0)
 const heads=[...(platform?['Plataforma','Posicionamento']:['Região']),'Valor gasto','Impressões','Cliques no link',metric,costName]
 box.innerHTML=table(heads,values.map(v=>{
  const t=missing?null:v.t
  return [...v.labels.map(readablePlacement),cash(v.s),fmt(v.i),fmt(v.c),fmt(t),cash(div(v.s,t,isReach()||goalKey()==='impressions'?1000:1))]
 }))+(missing?'<p>A Meta não detalhou os resultados desta seleção. Os traços indicam dados indisponíveis.</p>':isReach()?'<p>Uma pessoa pode aparecer em mais de uma linha. Use o alcance da visão geral para o total.</p>':counted!==z.t?'<p>Os resultados detalhados pela Meta podem diferir do total atribuído na visão geral.</p>':'')
}
const tabs=document.querySelectorAll('.tabs button')
tabs.forEach((b,i)=>b.onclick=()=>{mode=i;tabs.forEach(x=>x.classList.toggle('active',x===b));chart()})
function chart(){
let box=$('plot'),w=box.clientWidth,h=214;if(!w||!daily.length)return
let keys=mode?['t','cost']:['cpm','ctr','conv'],labels=mode?[metric,costName]:['CPM','CTR',rateName],colors=['#195cf1','#f58232','#9254da'],fs=mode?[fmt,cash]:[cash,pct,rateFmt]
$('legend').innerHTML=labels.map((s,i)=>'<span style="--c:'+colors[i]+'">'+s+'</span>').join('')
let l=51,r=w-49,n=daily.length,x=i=>l+(r-l)*(i+.5)/n,scale=keys.map((k,i)=>Math.max(1,...daily.map(d=>d[k]||0)))
if(!mode)scale[1]=scale[2]=Math.max(scale[1],scale[2])
scale=scale.map(v=>Math.ceil(v/4)*4)
let y=(v,j)=>h-v*(h-20)/scale[j],svg='<svg width="'+w+'" height="250" font-size="12" fill="#62728e">'
const label=(u,v,t,anchor='middle')=>'<text x="'+u+'" y="'+v+'" text-anchor="'+anchor+'">'+t+'</text>'
for(let i=0;i<=4;i++){let a=h-i*(h-20)/4;svg+='<path stroke="#e5eaf3" d="M'+l+' '+a+'H'+r+'"/>'+label(l-8,a+4,(mode?'':'R$ ')+i*scale[0]/4,'end')+label(r+7,a+4,(mode?'R$ ':'')+i*scale[1]/4+(mode?'':'%'),'start')}
let step=Math.ceil(n/Math.max(1,Math.floor((r-l)/58)))
daily.forEach((d,i)=>{if(!(i%step))svg+=label(x(i),238,date(d.n).slice(0,5))})
keys.forEach((k,j)=>{let path='',dots='',bar=Math.min(50,(r-l)/n*.52);daily.forEach((d,i)=>{let v=d[k];if(v==null)return;let a=x(i),b=y(v,j);if(mode&&!j){dots+='<rect rx="3" x="'+(a-bar/2)+'" y="'+b+'" width="'+bar+'" height="'+(h-b)+'" fill="'+colors[j]+'"/>';return}
if(j!==2)path+=(path?'L':'M')+a+' '+b
if(n<65||j===2&&v)dots+='<circle cx="'+a+'" cy="'+b+'" r="4" stroke="white" stroke-width="1.5" fill="'+colors[j]+'"/>'})
svg+='<path d="'+path+'" fill="none" stroke="'+colors[j]+'" stroke-width="2.7" stroke-linejoin="round"/>'+dots})
box.innerHTML=svg+'</svg><div class="tip" hidden></div>'
let tip=box.lastChild;box.onpointermove=box.onpointerdown=e=>{let a=e.clientX-box.getBoundingClientRect().left,d=daily[Math.max(0,Math.min(n-1,Math.floor((a-l)*n/(r-l))))];tip.innerHTML='<b>'+date(d.n)+'</b>'+keys.map((k,j)=>'<br>'+labels[j]+': '+fs[j](d[k])).join('');tip.hidden=false;tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,a+10))+'px'};box.onpointerleave=()=>tip.hidden=true}
new ResizeObserver(chart).observe($('plot'))
function compare(z){
let end=month(lo)-1,start=month(end),rs=rows.filter(r=>r[0]>=start&&r[0]<=end&&included(r)),before=total(rs)
$('prev').textContent=date(start)+' – '+date(end);if(scope==='all'&&rs.length&&[...new Set(rs.concat(rows.filter(r=>r[0]>=lo&&r[0]<=hi&&included(r))).map(r=>r[14]))].some(k=>!rs.some(r=>r[14]===k)||!rows.some(r=>r[0]>=lo&&r[0]<=hi&&r[14]===k))){$('comparison').textContent='Os tipos de resultado mudaram. Selecione um tipo em comum para comparar.';return}
$('comparison').innerHTML=!rs.length?'Sem dados no mês anterior.':table(['Indicador','Período selecionado','Mês anterior completo','Variação'],[['Valor gasto','s',cash],['Impressões','i',fmt],['Cliques no link','c',fmt],[metric,'t',fmt],[costName,'cost',cash],[rateName,'conv',rateFmt],['CPM','cpm',cash],['CTR','ctr',pct],['CPC','cpc',cash]].map(([label,k,f])=>[label,f(z[k]),f(before[k]),z[k]==null||!before[k]?'—':pct((z[k]/before[k]-1)*100)]))}
$('report').hidden=$('empty').hidden=true
$('period').textContent='Personalizado'
addPreset('Máximo',[serial('2023-01-01'),last])
const account=$('account')
if(distributionMode){
 document.body.classList.add('distribution-mode')
 $('pagePicker').value='distribution'
 $('funnelTitle').innerHTML=icon('filter',22)+'Funil de distribuição'
 $('breakdown').hidden=true
 $('dailyChart').hidden=true
 $('comparisonPanel').hidden=true
 $('deliveryStats').hidden=true
 $('resultsTitle').innerHTML=icon('chart',22)+'Resultados por campanha'
}
if(salesMode){
 document.body.classList.add('sales-mode')
 $('pagePicker').value='sales'
 $('funnelTitle').innerHTML=icon('filter',22)+'Funil de vendas'
 $('dailyChart').hidden=true
 $('comparisonPanel').hidden=true
}
if(parent!==window){
 $('reportPages').hidden=false
 $('pagePicker').onchange=event=>parent.postMessage({type:'metrik-report-page',page:event.target.value},location.origin)
}
const quickDates=[['todayBtn','Hoje'],['yesterdayBtn','Ontem'],['weekBtn','Últimos 7 dias']]
for(const [id,label] of quickDates){
 $(id).onclick=()=>{
  const current=todayInSaoPaulo()
  const shift=current-today
  lo=presets[label][0]+shift
  hi=presets[label][1]+shift
  $('end').max=$('start').max=iso(current)
  refreshPeriod()
 }
}
function syncDates(busy){
 const current=todayInSaoPaulo()
 for(const [id,label] of quickDates){
  const [a,b]=presets[label]
  $(id).disabled=busy
  $(id).setAttribute('aria-pressed',String(lo===a+current-today&&hi===b+current-today))
 }
}
async function read(url){
 const apiOrigin='https://metrik-meta-insights.mktprimalads.workers.dev'
 const res=await fetch(new URL(url,apiOrigin),{cache:'no-store',credentials:'same-origin'})
 if(!res.headers.get('content-type')?.includes('json'))throw Error('A API do Metrik não retornou um relatório válido. Tente novamente.')
 const data=await res.json()
 if(!res.ok)throw Error(data.message||data.error||'A Meta não retornou os dados.')
 return data
}
const reportRequests=new Map()
const REPORT_CACHE_MS=2*60*1000
let requestSequence=0, accountRequest, selectedGoal
function requestReport(params){
 const key=params.toString(), now=Date.now()
 const cached=reportRequests.get(key)
 if(cached&&cached.expires>now)return cached.promise
 for(const [oldKey,entry] of reportRequests)if(entry.expires<=now)reportRequests.delete(oldKey)
 const entry={expires:now+REPORT_CACHE_MS,promise:null}
 entry.promise=read('/api/meta-report?'+key).catch(error=>{
  if(reportRequests.get(key)===entry)reportRequests.delete(key)
  throw error
 })
 reportRequests.set(key,entry)
 return entry.promise
}
function refreshPeriod(){
 selectedGoal=undefined
 scope='all'
 loadReport()
}
function openToday(){
 lo=hi=todayInSaoPaulo()
 $('end').max=$('start').max=iso(hi)
 refreshPeriod()
}
async function loadReport(goal){
 if(typeof goal==='string'){selectedGoal=goal;scope='all'}
 const current=++requestSequence,tab=currentTab()
 syncSection()
 syncDates(true)
 $('report').hidden=$('empty').hidden=$('notice').hidden=$('basis').hidden=true
 $('scope').replaceChildren()
 $('period').disabled=account.disabled=true
 $('status').textContent='Consultando a Meta…'
 $('period').title='Escolher período personalizado · '+date(lo)+' – '+date(hi)
 try{
  if(!account.value.startsWith('act_')){
   accountRequest??=read('/api/meta-accounts').finally(()=>{accountRequest=undefined})
   const list=await accountRequest
   if(current!==requestSequence)return
   const accounts=list.accounts||[]
   account.replaceChildren(...accounts.map(a=>{
    const option=new Option(a.name+(a.currency?' · '+a.currency:''),a.id)
    option.dataset.currency=a.currency||'BRL'
    return option
   }))
   const saved=localStorage.getItem('metrik.account')
   account.value=accounts.some(a=>a.id===saved)?saved:(accounts.find(a=>a.status===1)?.id||accounts[0]?.id||'')
   if(!account.value)throw Error('Nenhuma conta de anúncios disponível.')
  }
  localStorage.setItem('metrik.account',account.value)
  if(parent!==window)parent.postMessage({type:'metrik-report-account',account:account.value},location.origin)
  reportCurrency=account.selectedOptions[0]?.dataset.currency||'BRL'
  const params=new URLSearchParams({account:account.value,since:iso(lo),until:iso(hi),level:'campaign',panel:'1',view:tab==='geral'?'overview':tab})
  if(distributionMode)params.set('report','distribution')
  else if(salesMode)params.set('report','sales')
  else if(selectedGoal)params.set('goal',selectedGoal)
  const data=await requestReport(params)
  if(current!==requestSequence)return
  $('status').textContent='Meta Ads · '+date(lo)+' – '+date(hi)
  if(distributionMode){
   if(data.report!=='distribution')throw Error('O relatório de distribuição está temporariamente indisponível.')
   renderDistribution(data,tab)
  }else if(salesMode){
   if(data.report!=='sales')throw Error('O relatório de vendas está temporariamente indisponível.')
   renderSales(data,tab)
  }else{
   reportData=data;names=data.names;rows=data.rows
   activeEntities=Object.fromEntries(Object.entries(data.active||{}).map(([key,ids])=>[key,Array.isArray(ids)?new Set(ids):null]))
   render()
  }
 }catch(e){
  if(current!==requestSequence)return
  $('status').textContent='Meta Ads · Consulta indisponível'
  $('notice').hidden=false
  $('detail').textContent=e instanceof TypeError?'Falha de conexão. Tente novamente.':e.message
 }finally{
  if(current===requestSequence){
   syncDates(false)
   $('period').disabled=false;account.disabled=!account.value.startsWith('act_')
  }
 }
}
$('end').max=iso(today);$('start').max=iso(today)
$('retry').onclick=()=>loadReport()
account.onchange=openToday
if(parent!==window){
 new ResizeObserver(()=>{parent.postMessage({type:'metrik-report-height',height: document.body.getBoundingClientRect().height},location.origin)}).observe(document.body)
}
document.querySelectorAll('nav a').forEach(link=>link.addEventListener('click',event=>{
 if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
 event.preventDefault()
 if(location.hash===link.hash||(!location.hash&&link.hash==='#geral'))return
 history.pushState(null,'',link.hash)
 openToday()
}))
window.addEventListener('hashchange',openToday)
loadReport()
