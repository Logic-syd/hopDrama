'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const icons={
search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
x:'<path d="m6 6 12 12M6 18 18 6"/>',
archive:'<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v12h14V8m-9 5h4"/>',
calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1"/>',
sort:'<path d="M4 6h11M4 11h8M4 16h5M18 5v15m-4-4 4 4 4-4"/>',
pen:'<path d="m4 16 12-12a2.83 2.83 0 0 1 4 4L8 20l-5 1zM14 6l4 4M13 21h8"/>',
pushpin:'<path d="M8 3h8l-1 8 3.5 3.5V16h-13v-1.5L9 11zM12 16v6"/>',
history:'<path d="M3 5v5h5M3 10a9 9 0 1 1 2 8M12 7v5l3 2"/>',
link:'<path d="M9 15l6-6m-5-2 2-2a5 5 0 0 1 7 7l-2 2m-3 3-2 2a5 5 0 0 1-7-7l2-2"/>'
};
function icon(k){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>'}
$$('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const types=['全部','厂牌动态','资本并购','节展活动','赛事奖项','圈内争议','行业标准'];
// The artwork is editorial. Evidence still comes exclusively from the source records.
const covers={
 'sheng-sabro-echo':'forest','dajiu-review-sample-resale':'parcel','somad-trek':'sail',
 'somad-10-label':'label','zuieniang-customs-hearing':'cargo','fangyuan-hunt-trait-art':'drawing',
 'zhile-dingdong':'bottles','sheng-process':'barrel','chengdu-medisn-2025':'spill',
 'infinitas-cbce-2025':'tent','tea-dispute':'tea','pseudo-sue-wechat-2024-11':'dinosaur',
 'dl-pack':'cans','wild-west-feifei-charity-sale':'candle','sheng-shancheng':'mic',
 'sheng-qixi-glass-illustration':'stars','zuieniang-luoyin-reviews':'review',
 'master-gao-mengfei':'gavel','boxing-independence':'boxing'
};
const topicCovers={厂牌动态:'factory',资本并购:'bottles',节展活动:'tent',赛事奖项:'cup',行业标准:'review'};
const fallbackCovers=['review','tent','factory','bottles','cup','barrel'];
const query=$('#query'),dlg=$('dialog'),inside=$('#inside'),key='hop-archive.v1';
let data=[],local=[],type='全部',year='',brand='',asc=false,onlyLocal=false,toastTimer;
const esc=s=>String(s??'').replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';');
const simplify=s=>s.toLowerCase().replaceAll('小帕','小啪').replace(/[\s-]/g,'').replace(/[×＊]/g,'x');
const undated='年份待核';
const caseDate=d=>d===undated||validDate(d);
const dateTag=d=>d===undated?'<span>年份待核</span>':'<time datetime="'+esc(d)+'">'+esc(d.replaceAll('-','.'))+'</time>';
const yearOf=e=>e.date===undated?undated:e.date.slice(0,4);
const isCase=e=>e.type==='圈内争议';
const all=()=>[...local,...data.filter(e=>!local.some(x=>x.id===e.id))];
const {statuses,normalizeStatus}=InboxUI;
const statusOf=e=>normalizeStatus(e.status)||'待回应';
let cases=true;
const section=()=>all().filter(e=>isCase(e)===cases);
const isBase=e=>data.some(x=>x.id===e.id);
function switchView(flag,clear=true){
 cases=flag;
 $('#home').classList.toggle('active',flag);
 $('#industry').classList.toggle('active',!flag);
 $('#home').setAttribute('aria-pressed',String(flag));
 $('#industry').setAttribute('aria-pressed',String(!flag));
 $('.headline h1').textContent=flag?'中国精酿争议录':'中国精酿大事记';
 $('aside h2').lastChild.textContent=flag?'起始年份':'年份索引';
 $('#brands').textContent=flag?'相关方索引':'厂牌索引';
 $('#add').innerHTML='<i>'+icon('pen')+'</i>'+(flag?'我要投稿':'记一笔');
 document.title='酒花档案 · '+(flag?'中国精酿争议录':'中国精酿大事记');
 if(clear)reset()
}
function drawCats(){
 const list=cases?['全部',...statuses.filter(st=>section().some(e=>statusOf(e)===st))]:types.filter(t=>t!=='圈内争议');
 const box=$('#categories');
 if(!list.includes(type))type='全部';
 if(box.dataset.items===list.join('|'))return;
 box.dataset.items=list.join('|');
 box.innerHTML=list.map(t=>'<button data-type="'+t+'">'+(t==='全部'&&cases?'<span>全部<span class="wide">争议</span></span>':t)+'</button>').join('');
}
function edition(records){
 const links=new Set(records.flatMap(e=>e.sources.map(s=>s[1])));
 const steps=records.reduce((n,e)=>n+(e.steps?.length||0),0);
 const parts=cases?[[records.length,'份档案'],[steps,'条进展']]:[[records.length,'条大事记'],[new Set(records.flatMap(e=>e.brands)).size,'个相关方']];
 parts.push([links.size,'个来源']);
 $('#edition').innerHTML=parts.map(([n,unit])=>'<span><b>'+n+'</b> '+unit+'</span>').join('');
}
const isLocal=e=>local.includes(e);
function notify(msg){const n=$('#notice');n.textContent=msg;n.style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.style.display='none',2300)}
// Keep bundled evidence portable across root and project-path deployments.
const bundled=/^\.\/(?:somad-trek-note\.html|evidence\/somad\/S-[1-7]\.png|evidence\/sheng-process\/(?:(?:01-oak-acid|02-milk|03-comments|04-article)\.png|notes\.html)|evidence\/cbce2025\/(?:booth\.jpg|discussion\.png)|evidence\/meixi\/(?:(?:sale|chat)\.png|notes\.html)|evidence\/design\/sheng-(?:illustrator|reply)\.png|evidence\/dajiu\/S-[1-6]\.png|evidence\/pseudo-sue\/message\.png|evidence\/sheng\/notes\.html|evidence\/medisn\/(?:0[1-5]\.png|(?:origin|testimony)\.html))$/;
function sourceURL(url){return bundled.test(url)?new URL(url,document.baseURI).href:url}
function validURL(url){try{return ['http:','https:'].includes(new URL(url).protocol)}catch{return false}}
function validDate(s){if(!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(s))return false;
 const d=s.length===4?s+'-01-01':s.length===7?s+'-01':s;
 return !isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d}
function check(e){return e&&(!e.status||statuses.includes(statusOf(e)))&&(!e.steps||Array.isArray(e.steps)&&e.steps.every(x=>Array.isArray(x)&&x.length===5&&x.slice(0,4).every(v=>typeof v==='string')&&caseDate(x[0])&&Number.isInteger(x[4])&&e.sources?.[x[4]]))&&(!e.topic||typeof e.topic==='string')&&/^[a-z0-9-]+$/.test(e.id)&&typeof e.id==='string'&&typeof e.date==='string'&&(isCase(e)?caseDate(e.date):validDate(e.date))&&types.slice(1).includes(e.type)&&['title','summary','detail','place'].every(k=>typeof e[k]==='string')&&e.title.trim()&&e.summary.trim()&&Array.isArray(e.brands)&&e.brands.every(b=>typeof b==='string')&&Array.isArray(e.sources)&&e.sources.length&&e.sources.every(s=>Array.isArray(s)&&s.length===2&&s.every(v=>typeof v==='string')&&validURL(sourceURL(s[1])))}
const pinned=e=>isCase(e)&&data.some(item=>item.id===e.id&&item.pinned===true);
function meta(e){
 const badge=pinned(e)?'<span class="pinned"><i>'+icon('pushpin')+'</i>置顶</span>':'';
 const topic=isCase(e)?e.topic:e.place;
 const label=isCase(e)?statusOf(e):e.type;
 const state=isCase(e)?' state'+statuses.indexOf(label):'';
 return '<div class="meta">'+badge+dateTag(e.date)+
  '<span class="tag'+state+'">'+esc(label)+'</span>'+
  (topic?'<span class="topic">'+esc(topic)+'</span>':'')+
  (isLocal(e)?'<span class="private">本机</span>':'')+'</div>';
}
// Let a phrase wrap internally only when it is wider than its column.
function headline(title){
 return (title.match(/[^：，？｜」]+[：，？｜」]?|[：，？｜」]/gu)||[]).map(part=>
  part.length<=16?'<span class="phrase">'+esc(part)+'</span>':esc(part)
 ).join('');
}
function eventHtml(e){
 const cover=(Object.hasOwn(covers,e.id)&&covers[e.id])||topicCovers[e.type]||
  (Number.isInteger(e.art)&&fallbackCovers[e.art])||'factory';
 const latest=e.steps?.at(-1)?.[0];
 const info=isCase(e)?'<div class="trail">'+
  (e.steps?.length?'<span><i>'+icon('history')+'</i>'+e.steps.length+' 条进展</span>':'')+
  '<span><i>'+icon('link')+'</i>'+e.sources.length+' 个来源</span>'+
  (latest&&latest!==undated?'<span>更新至 '+esc(latest.replaceAll('-','.'))+'</span>':'')+'</div>':'';
 return '<article class="row"><div class="text">'+meta(e)+'<h2><a href="#event/'+e.id+'">'+headline(e.title)+'</a></h2><p>'+esc(e.summary)+'</p>'+info+'</div>'+
  '<div class="poster"><img src="prints/'+cover+'.webp" width="390" height="260" loading="lazy" alt=""></div></article>'
}
function filtersOff(){query.value='';type='全部';brand='';year='';onlyLocal=false}
function reset(){filtersOff();render();$('#categories').scrollLeft=0;$('#years').scrollLeft=0}
function setBrand(s){dismiss();filtersOff();brand=s;render();$('.tools').scrollIntoView()}
function render(){
 drawCats();
 const kw=simplify(query.value.trim());
 const records=section();
 edition(records);
 const items=records.filter(e=>(!onlyLocal||isLocal(e))&&(!brand||e.brands.includes(brand))&&(type==='全部'||(cases?statusOf(e):e.type)===type)&&(!kw||simplify([e.date,e.type,e.place,e.title,e.summary,e.detail,e.reminder,e.sourceNote?.title,e.sourceNote?.text,e.topic,e.status,isCase(e)?statusOf(e):undefined,...(e.steps||[]).flatMap(step=>step.slice(0,4)),...e.sources.map(src=>src[0]),...e.brands].join(' ')).includes(kw))).sort((a,b)=>Number(pinned(b))-Number(pinned(a))||Number(b.date===undated)-Number(a.date===undated)||(asc?1:-1)*a.date.localeCompare(b.date));
 const years=[...new Set(items.map(yearOf))].sort((a,b)=>
  Number(a===undated)-Number(b===undated)||(asc?a-b:b-a));
 if(!years.includes(year))year='';
 const visible=items.filter(e=>!year||yearOf(e)===year);
 $$('#categories button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.type===type));
 $('#years').innerHTML=['',...years].map(y=>'<button aria-pressed="'+(y===year)+'" data-year="'+y+'">'+(y||'全部年份')+'<small>'+(y?items.filter(e=>yearOf(e)===y).length:items.length)+'</small></button>').join('');
 const sort=$('#sort'),label=asc?'最早在前':'最新在前';sort.querySelector('span').textContent=label;sort.classList.toggle('reverse',asc);sort.setAttribute('aria-label',label+'，点击切换排序');sort.title=sort.getAttribute('aria-label');
 const f=$('#filters'),active=[onlyLocal?'本机记录':'',brand,year,kw?'“'+query.value.trim()+'”':'',type==='全部'?'':type].filter(Boolean);
 f.hidden=!active.length;f.innerHTML='<span>'+esc(active.join(' · '))+'　'+visible.length+' 条</span><button>清除筛选</button>';f.querySelector('button').onclick=reset;
 $('#rows').innerHTML=visible.map(eventHtml).join('')||'<section class="empty"><h2>没找到相关档案</h2><p>换个关键词，或者试试其他分类。</p><button class="secondary" id="clear">查看全部事件</button></section>';
 if($('#clear'))$('#clear').onclick=reset
}

$('#categories').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;type=b.dataset.type;year='';render();b.scrollIntoView({block:'nearest',inline:'nearest'})};
$('#years').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;year=b.dataset.year;render();if($('.tools').getBoundingClientRect().top<0)$('.tools').scrollIntoView()};
$('#sort').onclick=()=>{asc=!asc;render();if(innerWidth<=760)notify(asc?'最早在前':'最新在前')};
$('#home').onclick=()=>{switchView(true);window.scrollTo(0,0)};
$('#industry').onclick=()=>{switchView(false);window.scrollTo(0,0)};
query.oninput=()=>{year='';render()};
function focusSearch(){$('#msearch').setAttribute('aria-expanded','true');$('#searchbar').classList.add('show');query.focus()}
$('#msearch').onclick=()=>{if($('#searchbar').classList.contains('show')){$('#searchbar').classList.remove('show');$('#msearch').setAttribute('aria-expanded','false');query.value='';render()}else focusSearch()};
document.addEventListener('keydown',e=>{if(e.key==='/'&&!dlg.open&&e.target!==query){e.preventDefault();focusSearch()}});
function show(html){inside.innerHTML=html;if(!dlg.open)dlg.showModal();dlg.scrollTop=0;$('.close').focus({preventScroll:true})}
function removeHash(){if(location.hash.startsWith('#event/'))history.replaceState(null,'',location.pathname+location.search)}
function dismiss(){removeHash();dlg.close()}
$('.close').onclick=dismiss;dlg.oncancel=e=>{e.preventDefault();dismiss()};
dlg.onclick=e=>{if(e.target===dlg){let r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss()}};
function sourceLink([name,url],number){
 url=sourceURL(url);
 return '<a class="source" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer"><i>'+icon('link')+'</i><span><u>['+number+'] '+esc(name)+'</u><small>'+(new URL(url).origin===location.origin?'站内存档':esc(new URL(url).hostname))+' ↗</small></span></a>'
}
function evidenceHtml(e,date,kind,who,n){
 const base=data.find(item=>item.id===e.id);
 const reader=base?.readerPhotos?.find(group=>group.index===n&&base.sources[n]?.[1]===e.sources[n]?.[1]);
 if(reader)return '<div class="evidence"><div class="credit">读者供图 · 点击图片放大</div><div class="photos">'+reader.photos.map(url=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer"><img src="'+esc(url)+'" alt="读者供图"></a>').join('')+'</div></div>';
 if(!base?.evidence||!base.steps.some(s=>s[0]===date&&s[1]===kind&&s[2]===who))return '';
 const group=base.evidence.find(g=>g.date===date&&g.kind===kind&&(!g.who||g.who===who));
 if(!group)return '';
 const pictures=group.images.map(([file,caption,index])=>{
  const link=Number.isInteger(index)?'<a class="link" href="'+esc(sourceURL(base.sources[index][1]))+'" target="_blank" rel="noopener noreferrer">查看图鉴 ↗</a>':'';
  const url='evidence/'+encodeURIComponent(base.evidenceDir??'somad')+'/'+encodeURIComponent(file);
  return '<figure><a title="查看大图" href="'+url+'" target="_blank" rel="noopener noreferrer"><img src="'+url+'" alt="'+esc(caption)+'"></a><figcaption>'+esc(caption)+link+'</figcaption></figure>'
 }).join('');
 return '<div class="evidence"><div class="credit">'+esc(group.credit)+' · 点击图片放大</div><div class="photos'+(group.comparison?' comparisons':group.longImage?' long-image':'')+'">'+pictures+'</div></div>'
}
const timelineKey='hop-timeline-order';
let newestFirst=false;
try{newestFirst=localStorage.getItem(timelineKey)==='desc'}catch{}
function setupTimeline(){
 const list=$('.steps');
 if(!list)return;
 const latest=list.lastElementChild;
 $('#latest').onclick=()=>{
  latest.focus({preventScroll:true});
  latest.scrollIntoView({block:'start'});
 };
 const toggle=$('#timeline-order');
 if(!toggle)return;
 function reverse(){
  list.replaceChildren(...Array.from(list.children).reverse());
 }
 function label(){
  toggle.querySelector('span').textContent=newestFirst?'正序看':'倒序看';
  toggle.title=newestFirst?'切换为最早进展在前':'切换为最新进展在前';
  toggle.setAttribute('aria-label',toggle.querySelector('span').textContent+'，'+toggle.title);
  toggle.classList.toggle('reverse',newestFirst);
 }
 if(newestFirst)reverse();
 label();
 toggle.onclick=()=>{
  newestFirst=!newestFirst;
  reverse();
  label();
  try{localStorage.setItem(timelineKey,newestFirst?'desc':'asc')}catch{}
 };
}
function caseView(e){
 const order=e.steps?.length>1?'<button id="timeline-order" type="button" aria-controls="timeline"><i>'+icon('sort')+'</i><span></span></button>':'';
 const steps=(e.steps||[]).map(([d,kind,who,what,n])=>'<li tabindex="-1"><div class="entry">'+dateTag(d)+'<b>'+esc(kind)+'</b></div><strong>'+esc(who)+'</strong><p>'+esc(what)+'</p>'+sourceLink(e.sources[n],n+1)+evidenceHtml(e,d,kind,who,n)+'</li>').join('');
 const reminder=e.reminder?'<section class="outcome reminder"><b>给同行的提醒</b><p>'+esc(e.reminder)+'</p></section>':'';
 return reminder+'<section class="outcome"><b>'+(e.status==='观点交锋'?'分歧在哪':'目前进展')+'</b><p>'+esc(e.detail||e.summary)+'</p>'+(steps?'<button class="link" id="latest">查看最新进展'+(e.steps.at(-1)[0]===undated?'':' · '+e.steps.at(-1)[0].replaceAll('-','.'))+' ↓</button>':'')+'</section><div class="caseTitle"><h3>事件时间线</h3>'+order+'<button class="link" id="append">补充进展</button></div>'+(steps?'<ol class="steps" id="timeline">'+steps+'</ol>':'')
}
function route(){
 if(!location.hash.startsWith('#event/')){if(dlg.open)dlg.close();return}
 const e=all().find(ent=>ent.id===location.hash.slice(7));
 if(!e){removeHash();notify('没有找到这条档案');return}
 if(!isLocal(e))track(e.id);
 if(cases!==isCase(e))switchView(isCase(e));
 const refs=new Set((e.steps||[]).map(s=>s[4]));
 const note=e.sourceNote;
 const noteIndex=e.sources.findIndex(src=>src[1]===note?.url);
 if(noteIndex>=0)refs.add(noteIndex);
 const remaining=e.sources.filter((s,i)=>!refs.has(i));
 const jump=isCase(e)&&e.steps?.length?'<button id="jump" aria-label="跳到事件时间线" aria-controls="timeline"><i>'+icon('history')+'</i>时间线</button>':'';
 const share=isLocal(e)?'':'<button id="copy"><i>'+icon('link')+'</i>复制链接</button>';
 const toolbar='<div class="reader">'+(jump||'<span>'+(isCase(e)?'争议档案':'行业大事记')+'</span>')+share+'</div>';
 show(toolbar+meta(e)+'<h2 id="modalTitle">'+headline(e.title)+'</h2><p>'+esc(e.summary)+'</p>'+
 (isCase(e)?caseView(e):'<p>'+esc(e.detail)+'</p>')+
 (noteIndex>=0?'<section class="outcome"><b>'+esc(note.title)+'</b><p>'+esc(note.text)+'</p>'+sourceLink(e.sources[noteIndex],noteIndex+1)+'</section>':'')+
 (remaining.length?'<h3>资料来源</h3>'+remaining.map(src=>sourceLink(src,e.sources.indexOf(src)+1)).join(''):'')+
 (e.brands.length?'<h3>'+(isCase(e)?'相关方':'相关厂牌')+'</h3><div class="sub">'+e.brands.map(b=>'<button>'+esc(b)+'</button>').join('')+'</div>':'')+
 (isLocal(e)?'<div class="actions"><button id="edit" class="primary">编辑记录</button><button id="delete" class="secondary">'+(isBase(e)?'恢复原版':'删除')+'</button><span class="hint">改动仅存本机</span></div>':''));
 if($('#jump'))$('#jump').onclick=()=>{
  const header=$('.caseTitle');
  header.scrollIntoView({block:'start'});
  ($('#timeline-order')||$('#append')).focus({preventScroll:true});
 };
 setupTimeline();
 if($('#append'))$('#append').onclick=()=>isBase(e)?InboxUI.compose(data,e,show,route,()=>caseEditor(e,true)):caseEditor(e,true);
 $$('.sub button').forEach(b=>b.onclick=()=>setBrand(b.textContent));
 if($('#copy'))$('#copy').onclick=async ev=>{const btn=ev.currentTarget;try{await navigator.clipboard.writeText(location.href);btn.textContent='链接已复制'}catch{btn.outerHTML='<input aria-label="复制链接" readonly value="'+esc(location.href)+'">';$('.reader input').select()}};
 if($('#edit'))$('#edit').onclick=()=>isCase(e)?caseEditor(e):edit(e);
 if($('#delete'))$('#delete').onclick=()=>{if(confirm(isBase(e)?'移除本机改动，恢复站内原版？':'从本机删除这条记录？')&&save(local.filter(x=>x!==e))){dismiss();reset();notify(isBase(e)?'已恢复站内原版':'已删除记录')}}
}
window.addEventListener('hashchange',route);
$('#brands').onclick=()=>{
 const counts=new Map();
 section().forEach(e=>e.brands.forEach(b=>counts.set(b,(counts.get(b)||0)+1)));
 const names=[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh-CN'));
 show('<h2 id="modalTitle">'+(cases?'相关方索引':'厂牌索引')+'</h2><p>'+(cases?'按公开材料中的当事方查看争议。出现次数只代表收录数量。':'选一家厂牌，查看它参与的行业事件。')+'</p><div class="index">'+names.map(([n,count])=>'<button>'+esc(n)+'<span>'+count+'</span></button>').join('')+'</div>');
 $$('.index button').forEach((b,i)=>b.onclick=()=>setBrand(names[i][0]))
};
$('#about').onclick=()=>{
 show('<h2 id="modalTitle">关于酒花档案</h2><img class="mascot" src="detective.webp" alt=""><p>把散落在声明、报道和判决里的精酿圈争议按时间串起来。缺少发生年份的档案标为「年份待核」，按材料顺序展示。首页日期取争议起始时间，时间线里也收录更早的背景。列表插画只用于区分主题，原始材料见各条进展下的截图和来源。</p><h3>如何读档案</h3><p>每条进展都标出信息来源。「待回应」表示尚未收录当事方回应，「已有回应」表示已记录相关答复。「已有后续」包括开庭、判决、和解等进展，案件是否结束请看时间线。「观点交锋」记录各方对同一问题的不同看法。公开指控代表提出者的说法。</p><h3>访问统计</h3><p>本站统计页面加载和公开档案打开次数，使用每日更换的随机标识估算访客数。启用浏览器的「请勿跟踪」或全球隐私控制可退出统计。</p><h3>如何补充</h3><p>点「我要投稿」或在公开档案中点「补充进展」，提交给站长审核。选择本机编辑器则仅保存在当前浏览器。请在清除浏览器数据前导出备份。公开分享前请隐去无关个人信息。</p><div class="actions"><button id="goManage" class="secondary">管理本机记录</button></div>');
 $('#goManage').onclick=manage
};
function save(list){try{localStorage.setItem(key,JSON.stringify(list));local=list;return true}catch{alert('本机储存空间不足或浏览器禁用了本地存储，记录未保存。');return false}}
function edit(e){
 removeHash();
 show('<h2 id="modalTitle">'+(e?'编辑记录':'记一笔')+'</h2><p class="hint">保存在当前浏览器，仅自己可见。可从页面底部导出。</p><form><label>事件标题<input name="title" maxlength="100" required placeholder="发生了什么？"></label><div class="pair"><label>时间<input name="date" required placeholder="2026-09-11"></label><label>分类<select name="type">'+types.slice(1).filter(t=>t!=='圈内争议').map(t=>'<option>'+t+'</option>').join('')+'</select></label></div><div class="pair"><label>地点<input name="place" maxlength="32" placeholder="如北京"></label><label>相关厂牌<input name="brands" placeholder="多家用逗号分隔" maxlength="150"></label></div><label>事件摘要<textarea name="summary" rows="2" required maxlength="250" placeholder="用一两句话记录经过"></textarea></label><label>详情与后续（选填）<textarea name="detail" rows="3" maxlength="5000"></textarea></label><label>来源链接<textarea name="url" required rows="2" placeholder="https://… 每行一条"></textarea></label><span class="warn" role="alert"></span><div class="actions"><button class="primary" type="submit">保存到本机</button><button type="button" class="secondary" id="cancel">取消</button></div></form>');
 const form=$('form');if(e){for(const k of ['title','date','type','place','summary','detail'])form.elements[k].value=e[k];form.elements.brands.value=e.brands.join('，');form.elements.url.value=e.sources.map(s=>s[1]).join('\n')}
 $('#cancel').onclick=dismiss;
 form.onsubmit=ev=>{
 ev.preventDefault();const obj=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
 if(!validDate(obj.date))return $('.warn').textContent='时间可写为 2026、2026-09 或 2026-09-11，请检查日期。';
 const urls=obj.url.split(/\s+/);if(!urls.every(validURL))return $('.warn').textContent='请填写 http 或 https 开头的有效来源链接。';
 obj.sources=urls.map(s=>[new URL(s).hostname,s]);delete obj.url;
 obj.brands=[...new Set(obj.brands.split(/[，,、]/).map(s=>s.trim()).filter(Boolean))];obj.id=e?.id||'note-'+crypto.randomUUID();
 if(!check(obj))return $('.warn').textContent='请填写标题、事件摘要和出处。';
 if(save([obj,...local.filter(a=>a!==e)])){dismiss();reset();location.hash='event/'+obj.id}
 }
}
$('#add').onclick=()=>cases?InboxUI.compose(data,null,show,dismiss,()=>caseEditor()):edit();
function download(list,name){
 const link=document.createElement('a');link.download=name;link.href=URL.createObjectURL(new Blob([JSON.stringify(list,null,2)],{type:'application/json'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000)
}
function manage(){
 show('<h2 id="modalTitle">管理本机记录</h2><p>本机有 '+local.length+' 条新增或修改的档案。备份包含争议和行业事件。相同记录自动跳过。同编号内容不同时，默认保留本机版本，可逐条选择替换。</p><div class="actions">'+(local.length?'<button class="primary" id="local">查看本机记录</button><button class="secondary" id="backup">备份本机记录</button>':'')+'<button class="secondary" id="import">导入备份</button><input id="file" class="hide" type="file" accept=".json,application/json"></div><p class="warn" role="alert"></p><h3>更新网站</h3><p>导出完整数据，替换站点的 events.json 并重新部署，即可让所有访问者看到新增内容。导出前请检查是否含有私人信息。</p><button class="link" id="export">导出完整 events.json</button>');
 if($('#local'))$('#local').onclick=()=>{dismiss();filtersOff();if(!section().some(isLocal))switchView(!cases,false);onlyLocal=true;render();$('.tools').scrollIntoView()};
 if($('#backup'))$('#backup').onclick=()=>download(local,'hop-notes.json');
 $('#export').onclick=()=>download(all(),'events.json');
 $('#import').onclick=()=>$('#file').click();
 $('#file').onchange=async ev=>{
 const file=ev.target.files[0];if(!file)return;
 ev.target.value='';
 try{
  const rows=JSON.parse(await file.text());
  if(!Array.isArray(rows)||!rows.every(check))throw Error();
  const invalid=rows.find(e=>e.sources.some(src=>!src[0].trim())||e.brands.some(b=>!b.trim())||
   (e.art!==undefined&&(!Number.isInteger(e.art)||e.art<0||e.art>5))||
   (isCase(e)&&(!e.status||!e.steps?.length||e.steps.some(s=>s.slice(1,4).some(v=>!v.trim())))));
  if(invalid){
   $('.warn').textContent='无法导入 '+invalid.id+'，请核对状态、进展、来源名称、相关方和插画编号。本机记录未变更。';return
  }
  if(new Set(rows.map(e=>e.id)).size!==rows.length){
   $('.warn').textContent='文件内有重复编号，请核对后重试。本机记录未变更。';return
  }
  reviewImport(rows)
 }catch{$('.warn').textContent='无法导入，请使用本站导出的 JSON 文件。'}
 }
}
function compareVersions(old,row){
 const fields={title:'标题',date:'开始时间',type:'类别',topic:'议题',status:'状态',place:'地点',brands:'相关方',summary:'焦点',detail:'结果',steps:'时间线',sources:'来源',art:'插画'};
 function format(value){
  if(!Array.isArray(value))return esc(value??'未填写');
  return value.map((v,i)=>Array.isArray(v)?(i+1)+'. '+esc(v.length===5?v.slice(0,4).join(' · ')+' ['+(v[4]+1)+']':v.join(' · ')):esc(v)).join('<br>')
 }
 const diff=Object.keys(fields).filter(k=>JSON.stringify(old[k])!==JSON.stringify(row[k]));
 return '<details><summary>查看差异</summary>'+diff.map(k=>'<b>'+fields[k]+'</b><p>原有 · '+format(old[k])+'</p><p>文件 · '+format(row[k])+'</p>').join('')+'</details>'
}
function reviewImport(rows){
 const fresh=[], conflicts=[];
 let skipped=0;
 const content=e=>JSON.stringify(Object.entries(e).filter(([k])=>k!=='revision').sort(([a],[b])=>a.localeCompare(b)));
 for(const row of rows){
  if(row.steps)row.steps.sort((a,b)=>a[0].localeCompare(b[0]));
  const current=local.find(e=>e.id===row.id);
  const base=data.find(e=>e.id===row.id);
  if((current&&content(row)===content(current))||(base&&content(row)===content(base))){skipped++;continue}
  if(current||base&&!row.revision)conflicts.push([current||base,row]);
  else fresh.push(row)
 }
 function apply(selected){
  const next=new Map(local.map(e=>[e.id,e]));
  for(const item of [...fresh,...selected]){
   const base=data.find(e=>e.id===item.id);
   if(base&&(!item.revision||item.revision===base.revision))item.revision=crypto.randomUUID();
   next.set(item.id,item)
  }
  if((fresh.length||selected.length)&&!save([...next.values()]))return;
  reset();manage();
  $('.warn').textContent='已导入 '+fresh.length+' 条，替换 '+selected.length+' 条，保留原版本 '+(conflicts.length-selected.length)+' 条，跳过相同记录 '+skipped+' 条。'
 }
 if(!conflicts.length)return apply([]);
 const describe=e=>esc(e.title)+' · '+esc(isCase(e)?statusOf(e):e.type)+' · '+(e.steps?.length?e.steps.length+' 条进展，记录至 '+e.steps.at(-1)[0]:e.date);
 show('<h2 id="modalTitle">核对 '+conflicts.length+' 份不同版本</h2><p>另有 '+fresh.length+' 条可直接导入。勾选才会用文件版本替换整份记录，未勾选的保留原样。建议先备份。</p>'+
 conflicts.map(([old,row])=>'<section class="conflict"><b>'+esc(row.id)+'</b><p>'+(isLocal(old)?'本机':'站内')+' · '+describe(old)+'</p><p>文件 · '+describe(row)+'</p>'+compareVersions(old,row)+'<label><input type="checkbox"> 使用文件版本</label></section>').join('')+
 '<div class="actions"><button class="primary" id="apply">确认导入</button><button class="secondary" id="cancel">取消</button></div>');
 $('#cancel').onclick=manage;
 $('#apply').onclick=()=>apply($$('.conflict input').flatMap((box,i)=>box.checked?[conflicts[i][1]]:[]))
}
$('#manage').onclick=manage;
function track(event=''){
 if(navigator.doNotTrack==='1'||navigator.globalPrivacyControl)return;
 let visitor=null;
 if(!event){
  try{
   const key='hop-visit',day=Math.floor((Date.now()+8*3600000)/86400000);
   const saved=JSON.parse(localStorage.getItem(key));
   const token=saved?.day===day?saved.token:crypto.randomUUID();
   localStorage.setItem(key,JSON.stringify({day,token}));
   visitor=token;
  }catch{}
 }
 fetch('./api/traffic',{method:'POST',body:JSON.stringify({event,visitor}),
  credentials:'omit',referrerPolicy:'no-referrer',keepalive:true}).catch(()=>{});
}
async function start(){
 track();
 try{const res=await fetch('events.json?v=dajiu',{cache:'no-cache'});data=await res.json();if(!data.every(check))throw Error()}catch{$('#rows').textContent='档案加载失败，请刷新页面。';return}
 try{local=JSON.parse(localStorage.getItem(key)||'[]').filter(e=>check(e)&&!data.some(b=>b.id===e.id&&(!e.revision||b.revision===e.revision)))}catch{notify('本机记录不可用')}
 try{
  const items=await InboxUI.request('archive',{signal:AbortSignal.timeout(4500)});
  InboxUI.merge(data,items);
 }catch{notify('暂时只显示预置和本机档案')}
 render();route()
}
start()
function caseEditor(e,append=false){
 const title=append?'补充进展':e?'编辑争议':'记录争议';
 const typesOfStep=['起因','背景','质疑','回应','进展','讨论','观点','起诉','开庭','判决','和解','结果','更正'];
 const options=(xs,v)=>(v&&!xs.includes(v)?[...xs,v]:xs).map(t=>'<option'+(t===v?' selected':'')+'>'+esc(t)+'</option>').join('');
 const originalSteps=e?.steps||[];
 const extras=e?.sources.filter((src,i)=>!originalSteps.some(x=>x[4]===i))||[];
 show('<h2 id="modalTitle">'+title+'</h2><p class="hint">'+(append?esc(e.title)+' · ':'')+'仅保存在当前浏览器，可导出备份。</p><form class="caseForm">'+
 '<details '+(append?'':'open')+'><summary>争议概况</summary><div class="stack">'+
 '<label>标题<input name="title" maxlength="160" placeholder="谁和谁，因为什么产生分歧？" value="'+esc(e?.title)+'"></label>'+
 '<label>争议焦点<textarea name="summary" rows="2" maxlength="400" placeholder="简述争议，注明说法来自谁">'+esc(e?.summary)+'</textarea></label>'+
 '<div class="pair"><label>争议开始时间<input name="date" placeholder="默认取第一条进展" value="'+esc(e?.date)+'"></label><label>议题<input name="topic" maxlength="24" placeholder="如酒标设计" value="'+esc(e?.topic)+'"></label></div>'+
 '<div class="pair"><label>相关方<input name="brands" placeholder="用逗号分隔" value="'+esc(e?.brands.join('，'))+'"></label><label>地点（选填）<input name="place" value="'+esc(e?.place)+'"></label></div></div></details>'+
 '<div id="steps"></div><button type="button" class="secondary" id="moreStep">添加一条进展</button>'+
 '<label>当前状态<select name="status">'+options(statuses,normalizeStatus(e?.status))+'</select></label>'+
 '<label>目前的结果或仍待确认的事<textarea rows="2" name="detail" placeholder="例如：目前只查到厂牌的回应">'+esc(e?.detail)+'</textarea></label>'+
 '<span role="alert" class="warn"></span><div class="actions"><button type="submit" class="primary">保存到本机</button><button type="button" id="cancel" class="secondary">取消</button></div></form>');
 const form=$('form'),list=$('#steps');
 const warning=form.querySelector('[role="alert"]');
 function clearError(){
  warning.textContent='';
  form.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid')
 }
 form.addEventListener('input',clearError);
 function addStep(step,open=true){
 const [date,kind,who,text,n]=step||['',list.children.length?'进展':'起因','','',-1];
 const pair=e?.sources[n]||['',''];
 const row=document.createElement('details');row.open=open;
 row.innerHTML='<summary>'+esc(date?date+' · '+who:'新增进展')+'</summary><div class="stack">'+
 '<div class="pair"><label>时间<input class="day" placeholder="年、年月或年月日" value="'+esc(date)+'"></label><label>类型<select class="kind">'+options(typesOfStep,kind)+'</select></label></div>'+
 '<label>发声方或事件<input class="who" placeholder="例如：酒厂发布声明" value="'+esc(who)+'"></label>'+
 '<label>发生了什么<textarea rows="3" class="what">'+esc(text)+'</textarea></label>'+
 '<label>来源链接<input type="url" class="url" placeholder="https://…" value="'+esc(pair[1])+'"></label>'+
 '<label>来源名称（选填）<input class="sourceLabel" placeholder="例如：酒厂公众号" value="'+esc(pair[0])+'"></label>'+
 '<button type="button" class="remove warn">移除此条进展</button></div>';
 row.querySelector('.remove').onclick=()=>{
  if([...row.querySelectorAll('input,textarea')].some(el=>el.value)&&!confirm('移除此条进展和对应的来源引用？'))return;
  clearError();row.remove()
 };
 const update=()=>row.querySelector('summary').textContent=[row.querySelector('.day').value,row.querySelector('.who').value].filter(Boolean).join(' · ')||'新增进展';
 row.oninput=update;list.appendChild(row);return row
 }
 originalSteps.forEach(s=>addStep(s,false));
 if(e&&!originalSteps.length){addStep([e.date,'起因',e.brands.join('、')||e.topic||'资料记录',e.summary,0],false);extras.shift()}
 function newStep(){
  const row=addStep();
  row.querySelector('.day').focus({preventScroll:true});
  row.scrollIntoView({block:'start'})
 }
 if(append)newStep();else if(!e)addStep();
 $('#moreStep').onclick=newStep;
 $('#cancel').onclick=()=>e?route():dismiss();
 function fail(message,field=$('#moreStep')){
  clearError();
  const details=field.closest('details');
  if(details)details.open=true;
  const label=field.closest('label');
  (label||field).after(warning);
  warning.textContent=message;
  field.setAttribute('aria-invalid','true');
  field.focus({preventScroll:true});
  field.scrollIntoView({block:'center'})
 }
 form.noValidate=true;
 form.onsubmit=ev=>{
 ev.preventDefault();
 const obj=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
 if(!obj.title||!obj.summary)return fail('请填写标题和争议焦点。',form.elements[!obj.title?'title':'summary']);
 obj.brands=[...new Set(obj.brands.split(/[，,、]/).map(s=>s.trim()).filter(Boolean))];
 obj.steps=[];obj.sources=[];
 for(const row of list.children){
 const val=k=>row.querySelector('.'+k).value.trim();
 if(!caseDate(val('day')))return fail('日期无效，请填写真实的年份、年月或年月日，如 2026-04-17。',row.querySelector('.day'));
 for(const k of ['who','what'])if(!val(k))return fail('请填写进展内容和发声方。',row.querySelector('.'+k));
 if(!validURL(sourceURL(val('url'))))return fail('请附上 http 或 https 开头的公开链接。',row.querySelector('.url'));
 let index=obj.sources.findIndex(x=>x[1]===val('url'));
 if(index!==-1&&val('sourceLabel')&&obj.sources[index][0]&&obj.sources[index][0]!==val('sourceLabel'))
  return fail('同一链接已使用名称「'+obj.sources[index][0]+'」，请统一名称或留空。',row.querySelector('.sourceLabel'));
 if(index===-1)index=obj.sources.push([val('sourceLabel'),val('url')])-1;
 else if(val('sourceLabel'))obj.sources[index][0]=val('sourceLabel');
 obj.steps.push([val('day'),val('kind'),val('who'),val('what'),index])
 }
 if(!obj.steps.length)return fail('至少添加一条带来源的进展。');
 obj.steps.sort((a,b)=>Number(b[0]===undated)-Number(a[0]===undated)||a[0].localeCompare(b[0]));
 obj.date=obj.date||obj.steps[0][0];
 if(!caseDate(obj.date))return fail('请检查争议开始时间。',form.elements.date);
 for(const src of obj.sources)if(!src[0])src[0]=new URL(sourceURL(src[1])).hostname;
 obj.sources.push(...extras.filter(x=>!obj.sources.some(y=>x[1]===y[1])));
 obj.type='圈内争议';obj.id=e?.id||'note-'+crypto.randomUUID();obj.revision=crypto.randomUUID();obj.art=e?.art??5;
 if(e?.sourceNote)obj.sourceNote=e.sourceNote;
 if(e?.reminder)obj.reminder=e.reminder;
 if(e?.evidence)obj.evidence=e.evidence;
 if(e?.evidenceDir)obj.evidenceDir=e.evidenceDir;
 if(e&&pinned(e))obj.pinned=true;
 if(!check(obj))return fail('记录格式有误，请检查进展和来源。');
 if(save([obj,...local.filter(x=>x.id!==obj.id)])){
 reset();if(location.hash==='#event/'+obj.id)route();else location.hash='event/'+obj.id
 }
 }
}
