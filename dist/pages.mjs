import {icon,esc,headline,sourceURL,dateTag} from './markup.mjs';
import {compareDate,latestStep,related,sourceGroups,normalizeStatus,undated} from './catalog.mjs';
import {updates} from './reading.mjs';

const isCase=e=>e.type==='圈内争议';
const brandURL=name=>'#brand/'+encodeURIComponent(name);
const brandLinks=names=>names.map(name=>'<a href="'+esc(brandURL(name))+'">'+esc(name)+' ↗</a>').join('');
const changeList=entry=>[...(entry?.corrections||[])].sort((a,b)=>compareDate(a.date,b.date));

function bar({timeline=false,sources=false,share=false}={}){
  return `<header class="page-bar"><div class="wrap">
    <button id="back"><i>${icon('back')}</i>返回</button>
    <a class="page-logo" href="#list"><img src="hop.svg?v=ink" alt="">酒花档案</a>
    ${timeline?'<button id="jump" data-to="time-head">时间线</button>':''}
    ${sources?'<button data-to="sources">来源</button>':''}
    ${share?'<button id="copy" aria-label="复制链接"><i>'+icon('link')+'</i>复制链接</button>':''}
  </div></header>`;
}
export function introduction(title,description,share=false){
  return bar({share})+'<section class="collection"><h1 tabindex="-1">'+esc(title)+'</h1><p>'+esc(description)+'</p>';
}

function citationType(entry,base,n){
  if(entry===base)return entry.sourceTypes?.[n]||'读者投稿';
  const [name,url]=entry.sources[n];
  const i=base?.sources.findIndex(s=>s[1]===url&&s[0]===name);
  return base?.sourceTypes?.[i]||'本机来源';
}
function sourceLink(entry,base,n){
  const [name,ref]=entry.sources[n];
  const url=sourceURL(ref),address=new URL(url);
  const local=address.origin===location.origin;
  const label=citationType(entry,base,n);
  return `<a class="source" href="${esc(url)}" target="_blank" rel="noopener noreferrer">
    <span class="source-no">[${n+1}]</span>
    <span><u>${esc(name)}</u><small><b>${esc(label)}</b> · ${local?'站内存档':esc(address.hostname)} ↗</small></span>
  </a>`;
}
function sourceDirectory(e,base){
  const types=new Set(e.sources.map((_,n)=>citationType(e,base,n)));
  const guide=sourceGroups.filter(([,labels])=>labels.some(type=>types.has(type)))
    .map(([group,labels,detail])=>'<p><b>'+group+' · '+labels.filter(t=>types.has(t)).join('、')+'</b><br>'+detail+'</p>').join('');
  const sources=e.sources.map(([,url],n)=>{
    const refs=(e.steps||[]).flatMap(([date,kind,,,index],i)=>n===index?
      ['<button data-to="step-'+i+'">'+dateTag(date)+' '+esc(kind)+' ↑</button>']:[]);
    if(e.sourceNote?.url===url)refs.push('<button data-to="source-note">单独说明 ↑</button>');
    return '<li>'+sourceLink(e,base,n)+(refs.length?'<div class="refs">'+refs.join('')+'</div>':'')+'</li>';
  });
  return `<section class="article-section" id="sources" tabindex="-1">
    <h2>资料来源 <small>${e.sources.length}</small></h2>
    ${guide?'<details class="guide"><summary>如何理解来源类别？</summary>'+guide+'</details>':''}
    <ol class="directory">${sources.join('')}</ol>
  </section>`;
}
function evidence(e,base,[date,kind,who,,n]){
  if(!base)return '';
  const src=e.sources[n][1];
  const reader=base.readerPhotos?.find(group=>base.sources[group.index]?.[1]===src&&
    base.steps.some(s=>s[0]===date&&s[1]===kind&&s[2]===who&&s[4]===group.index));
  if(reader)return '<div class="evidence"><div class="credit">读者供图 · 点击图片放大</div><div class="photos">'+
    reader.photos.map(url=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer"><img loading="lazy" src="'+esc(url)+'" alt="读者供图"></a>').join('')+'</div></div>';
  if(!base.evidence||!base.steps.some(s=>s[0]===date&&s[1]===kind&&s[2]===who&&base.sources[s[4]][1]===src))return '';
  const group=base.evidence.find(g=>g.date===date&&g.kind===kind&&(!g.who||g.who===who));
  if(!group)return '';
  const pictures=group.images.map(([file,caption,index],i)=>{
    const link=Number.isInteger(index)?'<a class="link" href="'+esc(sourceURL(base.sources[index][1]))+'" target="_blank" rel="noopener noreferrer">查看图鉴 ↗</a>':'';
    const url='evidence/'+encodeURIComponent(base.evidenceDir??'somad')+'/'+encodeURIComponent(file);
    const size=group.sizes?.[i];
    const dimensions=size?'width="'+size[0]+'" height="'+size[1]+'"':'';
    return '<figure><a title="查看大图" href="'+url+'" target="_blank" rel="noopener noreferrer"><img loading="lazy" '+dimensions+' src="'+url+'" alt="'+esc(caption)+'"></a><figcaption>'+esc(caption)+link+'</figcaption></figure>';
  }).join('');
  const layout=group.comparison?' comparisons':group.longImage?' long-image':'';
  return '<div class="evidence"><div class="credit">'+esc(group.credit)+' · 点击图片放大</div><div class="photos'+layout+'">'+pictures+'</div></div>';
}

function timeline(e,base,changes){
  const order=e.steps?.length>1?'<button id="timeline-order" aria-controls="timeline"><i>'+icon('sort')+'</i><span></span></button>':'';
  const steps=(e.steps||[]).map((step,i)=>{
    const [date,kind,who,text,n]=step;
    const fresh=changes.indices.includes(i)?'<span class="fresh">新增</span>':'';
    return `<li tabindex="-1" id="step-${i}">
      <div class="entry">${dateTag(date)}<b>${esc(kind)}</b>${fresh}</div>
      <h3>${esc(who)}</h3><p>${esc(text)}</p>
      ${sourceLink(e,base,n)}${evidence(e,base,step)}
    </li>`;
  }).join('');
  return `<section class="caseTitle" id="time-head" tabindex="-1">
    <h2>事件时间线</h2>${order}<button class="link" id="append">补充进展</button>
  </section>`+(steps?'<ol class="steps" id="timeline">'+steps+'</ol>':'');
}

function contents(e,changes,edits,more){
  const nodes=(e.steps||[]).map(([d,k,who],i)=>`<button data-to="step-${i}" title="${esc(who)}">
    ${dateTag(d)}<span>${esc(k)}${changes.indices.includes(i)?' · 新':''}</span></button>`).join('');
  return `<nav class="contents" aria-label="档案目录">
    <button data-to="overview">档案概况</button>
    ${nodes?'<button data-to="time-head">事件时间线<small>'+e.steps.length+'</small></button><div id="outline">'+nodes+'</div>':''}
    <button data-to="sources">资料来源<small>${e.sources.length}</small></button>
    ${edits?'<button data-to="changes">勘误记录<small>'+edits+'</small></button>':''}
    ${more?'<button data-to="related">关联事件<small>'+more+'</small></button>':''}
  </nav>`;
}

function correction(note){
  return '<li>'+dateTag(note.date)+'<p>'+esc(note.change)+'</p><p class="basis">'+esc(note.basis)+'</p></li>';
}
function relations(entry,others){
  if(!others.length)return '';
  return '<section class="article-section" id="related" tabindex="-1"><h2>关联事件</h2>'+
    others.map(item=>{
      const shared=item.brands.filter(name=>entry.brands.includes(name));
      return '<a class="related-link" href="#event/'+item.id+'"><span>'+dateTag(item.date)+' · '+
        esc(shared.join('、'))+' · '+esc(isCase(item)?normalizeStatus(item.status):'行业大事记')+
        '</span><strong>'+esc(item.title)+'</strong><i>'+icon('arrow')+'</i></a>';
    }).join('')+'</section>';
}

export function article(e,{base,records,meta,changes}){
  const steps=e.steps||[],latest=latestStep(e),note=e.sourceNote;
  const noteIndex=e.sources.findIndex(src=>src[1]===note?.url);
  const edits=changeList(base);
  const others=related(e,records);
  const privateEntry=e!==base;
  const progress=changes.count?'<button class="changes-jump" data-to="'+
    (changes.indices.length?'step-'+changes.indices[0]:'time-head')+'">上次阅读后新增 '+changes.count+' 条进展 ↓</button>':'';
  const latestLink=latest?'<button class="link" id="latest" data-to="step-'+steps.indexOf(latest)+'">查看最新进展'+
    (latest[0]===undated?'':' · '+esc(latest[0].replaceAll('-','.'))) + ' ↓</button>':'';
  const reminder=e.reminder?'<section class="outcome reminder"><b>给同行的提醒</b><p>'+esc(e.reminder)+'</p></section>':'';
  const current=isCase(e)?reminder+'<section class="outcome"><b>'+(e.status==='观点交锋'?'分歧在哪':'目前进展')+
    '</b><p>'+esc(e.detail||e.summary)+'</p>'+latestLink+'</section>'+timeline(e,base,changes):'<p>'+esc(e.detail)+'</p>';
  const context=noteIndex<0?'':'<section class="outcome" id="source-note" tabindex="-1"><b>'+esc(note.title)+'</b><p>'+
    esc(note.text)+'</p>'+sourceLink(e,base,noteIndex)+'</section>';
  const history=edits.length?`<section class="article-section" id="changes" tabindex="-1"><h2>勘误记录 <small>按站内修订日期</small></h2>
    <ol class="change-list">${edits.map(correction).join('')}</ol></section>`:'';
  const localActions=privateEntry?`<div class="actions"><button id="edit" class="primary">编辑记录</button>
    <button id="delete" class="secondary">${base?'恢复原版':'删除'}</button><span class="hint">改动仅存本机</span></div>`:'';
  return `${bar({timeline:!!steps.length,sources:true,share:!privateEntry})}
  <div class="reader-layout">
   <article class="article">
    <div id="overview" tabindex="-1">
      ${meta}
      <h1 tabindex="-1" id="eventTitle">${headline(e.title)}</h1>
      <div class="participants">${brandLinks(e.brands)}
      ${edits.length?'<button data-to="changes">勘误记录 '+edits.length+' ↓</button>':''}</div>
      ${progress}
      <p class="lead">${esc(e.summary)}</p>
    </div>
    ${current}${context}${sourceDirectory(e,base)}${history}${localActions}${relations(e,others)}
   </article>
   ${contents(e,changes,edits.length,others.length)}
  </div>`;
}

export function profile(name,records,canShare){
  const cases=records.filter(isCase),industry=records.filter(e=>!isCase(e));
  const overview=[cases.length&&cases.length+' 份争议档案',industry.length&&industry.length+' 条行业大事记'].filter(Boolean).join(' · ');
  function section(items,label,id){
    if(!items.length)return '';
    let year='';
    const rows=[...items].sort((a,b)=>compareDate(a.date,b.date)).map(e=>{
      const y=e.date===undated?undated:e.date.slice(0,4);
      const divider=y!==year?'<h3 class="year-mark">'+y+'</h3>':'';
      year=y;
      // Use the speaker as recorded. A reply is not necessarily by this party.
      const responses=(e.steps||[]).flatMap(([d,kind,who,text],i)=>{
        if(!['回应','声明','回应与召回','致歉','和解','群聊回应','观点'].includes(kind))return [];
        return [`<li><a href="#event/${e.id}" data-section="step-${i}">
          <span>${dateTag(d)} · ${esc(kind)} · ${esc(who)} ↗</span>${esc(text)}</a></li>`];
      });
      if(!responses.length&&normalizeStatus(e.status)==='已有回应'&&e.detail){
        responses.push('<li><a href="#event/'+e.id+'"><span>回应时间待核 ↗</span>'+esc(e.detail)+'</a></li>');
      }
      const reply=responses.length?'<ul class="responses">'+responses.join('')+'</ul>':'';
      return `${divider}<article class="profile-item">
        <div class="meta">${dateTag(e.date)}<span>${esc(isCase(e)?normalizeStatus(e.status):e.type)}</span></div>
        <h3><a href="#event/${e.id}">${esc(e.title)}</a></h3>
        <p>${esc(e.summary)}</p>${reply}
      </article>`;
    }).join('');
    return `<section class="profile-section" id="${id}" tabindex="-1"><h2>${label}</h2>${rows}</section>`;
  }
  const both=cases.length&&industry.length;
  return introduction(name,overview,canShare)+
    '<p class="hint">按事件发生年份排列。收录代表与事件有关，回应以各条标注的发声方为准。</p>'+
    (both?'<div class="shortcuts"><button data-to="profile-cases">争议与回应 ↓</button><button data-to="profile-industry">行业大事记 ↓</button></div>':'')+
    section(cases,'争议与回应','profile-cases')+section(industry,'行业大事记','profile-industry')+'</section>';
}

export function historyPage(log,entries){
  const rows=log.records.map(r=>{
    const e=entries.find(item=>item.id===r.id);
    if(!e)return '';
    const when=new Date(r.at).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
    const {count}=updates(e,r);
    return `<article class="recent-row">
      <div>${esc(when)} 读过 · ${esc(e.type)}
      ${count?'<span class="fresh">新增 '+count+' 条进展</span>':''}</div>
      <h2><a href="#event/${e.id}">${esc(e.title)}</a></h2>
    </article>`;
  }).join('');
  return introduction('阅读记录','仅保存在当前浏览器，最多保留 '+log.cap+' 份。打开档案时会记下进展条数，方便下次查看新增内容。')+
    '<div class="history-tools"><label><input id="remember" type="checkbox" '+(log.enabled?'checked':'')+'> 记住阅读记录</label>'+
    '<button id="forget" class="link" '+(log.records.length?'':'disabled')+'>清空记录</button></div>'+
    (!log.persistent?'<p role="status">浏览器储存不可用，设置和记录可能无法保存。</p>':'')+
    (rows||'<p class="empty">'+(log.enabled?'还没有读过的档案。':'已关闭阅读记录。')+' <a class="link" href="#list">浏览档案</a></p>')+
    '</section>';
}
export function correctionPage(entries){
  const rows=entries.flatMap(e=>changeList(e).map(note=>({e,note}))).sort((a,b)=>compareDate(a.note.date,b.note.date));
  return introduction('勘误记录','这里按站内修订日期列出重要更正和补充。事件的实际发生时间请看各份档案的时间线。',true)+
    '<ol class="change-list">'+rows.map(({e,note})=>
      '<li>'+dateTag(note.date)+'<h2><a href="#event/'+e.id+'" data-section="changes">'+esc(e.title)+'</a></h2>'+
      '<p>'+esc(note.change)+'</p><p class="basis">'+esc(note.basis)+'</p></li>').join('')+'</ol></section>';
}
