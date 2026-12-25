import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const path=process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('../dist/events.json', import.meta.url));
const events=JSON.parse(readFileSync(path,'utf8'));
const ids=new Set(), links=new Set();
let cases=0,steps=0;
const text=v=>typeof v==='string' && v.trim().length>0;
function date(v) {
  if(typeof v!=='string'||!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(v))return false;
  const full=v.length===4?v+'-01-01':v.length===7?v+'-01':v;
  return Number.isFinite(Date.parse(full))&&new Date(full).toISOString().slice(0,10)===full;
}
function url(v){
  if(/^\.\/(?:somad-trek-note\.html|evidence\/somad\/S-[1-7]\.png|evidence\/sheng-process\/(?:(?:01-oak-acid|02-milk|03-comments|04-article)\.png|notes\.html)|evidence\/cbce2025\/(?:booth\.jpg|discussion\.png)|evidence\/meixi\/(?:(?:sale|chat)\.png|notes\.html)|evidence\/design\/sheng-(?:illustrator|reply)\.png|evidence\/dajiu\/S-[1-6]\.png|evidence\/pseudo-sue\/message\.png|evidence\/sheng\/notes\.html|evidence\/medisn\/(?:0[1-5]\.png|(?:origin|testimony)\.html))$/.test(v)){
    return readFileSync(new URL('../dist/'+v,import.meta.url)).length>0
  }
  try{return text(v)&&['https:','http:'].includes(new URL(v).protocol)}catch{return false}
}
assert(Array.isArray(events)&&events.length,'需要非空事件数组');
for(const [i,e] of events.entries()){
  const ok=(v,msg)=>assert(v,'第 '+(i+1)+' 条 '+(e?.id??'')+' | '+msg);
  ok(text(e?.id)&&/^[a-z0-9-]+$/.test(e.id)&&!ids.has(e.id),'编号为空、无效或重复');
  ids.add(e.id);
  ok(date(e.date)||(e.type==='圈内争议'&&e.date==='年份待核'),'日期无效');
  ok(['厂牌动态','资本并购','节展活动','赛事奖项','圈内争议','行业标准'].includes(e.type),'未知分类');
  ok(text(e.title)&&text(e.summary)&&typeof e.detail==='string'&&typeof e.place==='string','检查标题、摘要、详情与地点');
  ok(Array.isArray(e.brands)&&e.brands.every(text),'相关方需为字符串数组');
  ok(Array.isArray(e.sources)&&e.sources.length&&e.sources.every(s=>Array.isArray(s)&&s.length===2&&text(s[0])&&url(s[1])),'来源名称或网址无效');
  ok(e.art===undefined||(Number.isInteger(e.art)&&e.art>=0&&e.art<=5),'插画编号无效');
  if(e.type!=='圈内争议')continue;
  cases++;
  ok(['待回应','已有回应','已有后续','观点交锋'].includes(e.status),'请检查争议状态');
  ok(e.topic===undefined||typeof e.topic==='string','议题应为文字');
  ok(Array.isArray(e.steps)&&e.steps.length,'争议缺少时间线');
  let previous='';
  for(const [j,s] of e.steps.entries()){
    const at='进展 '+(j+1)+' | ';
    ok(Array.isArray(s)&&s.length===5&&(date(s[0])||s[0]==='年份待核')&&s.slice(1,4).every(text),at+'日期或字段无效');
    if(s[0]!=='年份待核')ok(s[0]>=previous,at+'需按时间正序');
    if(s[0]!=='年份待核')previous=s[0];
    ok(Number.isInteger(s[4])&&s[4]>=0&&s[4]<e.sources.length,at+'来源索引越界');
    steps++;
  }
  e.sources.forEach(s=>links.add(s[1]));
}
console.log('格式检查通过：'+cases+' 份争议，'+steps+' 条进展，'+links.size+' 个争议来源链接，'+(events.length-cases)+' 条行业事件。');
