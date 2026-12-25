import {readFileSync,statSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {bundled} from '../dist/markup.mjs';
import {statuses,sourceTypes} from '../dist/catalog.mjs';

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
  if(bundled.test(v)){
    const file=new URL('../dist/'+v,import.meta.url);
    const contents=readFileSync(file);
    return file.hash?contents.includes('id="'+file.hash.slice(1)+'"'):contents.length>0;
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
  if(!process.argv[2]||e.sourceTypes!==undefined){
    ok(Array.isArray(e.sourceTypes)&&e.sourceTypes.length===e.sources.length&&
      e.sourceTypes.every(type=>sourceTypes.includes(type)),'来源类别必须与来源逐条对应');
  }
  if(e.corrections!==undefined){
    ok(Array.isArray(e.corrections)&&e.corrections.every(note=>note?.date?.length===10&&date(note.date)&&
      text(note.change)&&text(note.basis)),'勘误需有完整日期、修改内容和依据');
  }
  ok(e.art===undefined||(Number.isInteger(e.art)&&e.art>=0&&e.art<=5),'插画编号无效');
  if(e.type!=='圈内争议')continue;
  cases++;
  ok(statuses.includes(e.status),'请检查争议状态');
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
  if(e.evidence){
    const dir=e.evidenceDir??'somad';
    ok(/^[a-z0-9-]+$/.test(dir)&&Array.isArray(e.evidence),'配图目录或列表无效');
    const matched=new Set();
    for(const group of e.evidence){
      const nodes=e.steps.filter(([date,kind,who])=>date===group.date&&kind===group.kind&&(!group.who||who===group.who));
      ok(nodes.length===1&&!matched.has(nodes[0]),'配图需要唯一对应的时间线节点');
      matched.add(nodes[0]);
      ok(text(group.credit)&&Array.isArray(group.images)&&group.images.length,'配图缺少出处或图片');
      if(!process.argv[2]||group.sizes){
        ok(group.sizes?.length===group.images.length&&group.sizes.every(size=>
          Array.isArray(size)&&size.length===2&&size.every(v=>Number.isInteger(v)&&v>0)),'请逐张填写图片宽高');
      }
      for(const [name,caption,ref] of group.images){
        ok(/^[a-z0-9_.-]+\.(?:png|webp|jpe?g)$/i.test(name)&&text(caption),'图片文件名或图注无效');
        ok(statSync(new URL('../dist/evidence/'+dir+'/'+name,import.meta.url),{throwIfNoEntry:false})?.size,'找不到图片 '+name);
        ok(ref===undefined||Number.isInteger(ref)&&e.sources[ref],'图注的来源索引越界');
      }
    }
  }
  e.sources.forEach(s=>links.add(s[1]));
}
console.log('格式检查通过：'+cases+' 份争议，'+steps+' 条进展，'+links.size+' 个争议来源链接，'+(events.length-cases)+' 条行业事件。');
