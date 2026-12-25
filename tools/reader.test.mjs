import test from 'node:test';
import assert from 'node:assert/strict';
import {compareDate,latestStep,recentDate,related,undated} from '../dist/catalog.mjs';
import {readingLog,updates} from '../dist/reading.mjs';
import {article,profile,correctionPage} from '../dist/pages.mjs';

const step=(day,who)=>[day,'回应',who,'示例材料',0];
const event={
  id:'example',date:'2023',type:'圈内争议',title:'示例档案',brands:['甲厂','乙厂'],status:'已有回应',
  summary:'示例摘要',detail:'示例进展',sources:[['示例来源','https://example.org/a']],sourceTypes:['媒体报道'],
  steps:[step('2023','甲厂'),step('2024-01','乙厂')]
};
const other={...event,id:'other',date:'2022',brands:['甲厂'],steps:[step('2026','甲厂')]};
function memory(){
  const data=new Map();
  return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
}

test('按更新可找到旧案，同日以最后一条为准，缺日期时不抢占首位',()=>{
  const latest=step('2024-01','丙厂');
  const sameDay={...event,steps:[...event.steps,latest,step(undated,'待核')]};
  assert.equal(latestStep(sameDay),latest);
  assert.equal(recentDate(sameDay),'2024-01');
  assert.equal(recentDate({...event,steps:[]}),event.date);
  assert.equal(recentDate({...event,steps:[step(undated,'待核')]}),event.date);
  assert.ok(compareDate(event.date,other.date)<0);
  assert.ok(compareDate(recentDate(event),recentDate(other))>0);
  assert.ok(compareDate(undated,event.date,true)>0&&compareDate(undated,event.date)>0);
});

test('记录新进展，忽略文字勘误，允许同一来源同日多次补充',()=>{
  const storage=memory(),log=readingLog(()=>storage);
  assert.equal(updates(event,log.get(event)).count,0);
  log.mark(event);
  const old=readingLog(()=>storage).get(event);
  assert.ok(!JSON.stringify(old).includes('甲厂')&&!JSON.stringify(old).includes('example.org'));
  const added={...event,steps:[step('2022','丙厂'),...event.steps,step('2024-01','乙厂')]};
  assert.deepEqual(updates(added,old),{count:2,indices:[0,3]});
  const edited=structuredClone(event);
  edited.steps[0][3]='纠正错字';
  assert.equal(updates(edited,old).count,0);
  edited.steps[0][2]='更正名称';
  edited.steps.push(step('2026','乙厂'));
  assert.deepEqual(updates(edited,old),{count:1,indices:[]});
});

test('同一档案不重复保存，清空、关闭、上限和浏览器禁用存储',()=>{
  const storage=memory(),log=readingLog(()=>storage);
  log.mark(event);log.mark(other);log.mark(event);
  assert.deepEqual(log.records.map(r=>r.id),['example','other']);
  for(let i=0;i<log.cap;i++)log.mark({...event,id:'ex-'+i});
  assert.equal(log.records.length,log.cap);
  assert.equal(log.get(event),undefined);
  log.setEnabled(false);log.mark(event);
  const disabled=readingLog(()=>storage);
  assert.equal(disabled.enabled,false);
  assert.deepEqual(disabled.records,[]);
  const unavailable=readingLog(()=>{throw Error('disabled')});
  unavailable.mark(event);
  assert.equal(unavailable.persistent,false);
  assert.equal(unavailable.get(event).id,event.id);
});

test('只按相关方全名关联，排除自身并按进展倒序',()=>{
  const third={...event,id:'third',brands:['乙厂']};
  const similar={...event,id:'similar',brands:['甲厂酒友']};
  const result=related(event,[event,third,similar,other]);
  assert.deepEqual(result.map(e=>e.id),['other','third']);
});

test('详情目录、资料引用、厂牌回应和勘误都能定位回原档案',()=>{
  globalThis.location=new URL('https://archive.example/');
  try{
    const item={...event,corrections:[{date:'2026-03-04',change:'修订标题',basis:'核对<报道>'}]};
    const html=article(item,{base:item,records:[item,other],meta:'',changes:{count:1,indices:[1]}});
    assert.match(html,/id="eventTitle"/);
    assert.match(html,/id="sources"/);
    assert.match(html,/id="related"/);
    assert.match(html,/href="#event\/other"/);
    assert.match(html,/class="changes-jump" data-to="step-1"/);
    assert.match(html,/class="refs"><button data-to="step-0"/);
    assert.match(html,/<b>媒体报道<\/b>/);
    assert.match(profile('甲厂',[item],true),/data-section="step-1"/);
    assert.match(correctionPage([item]),/data-section="changes"/);
    assert.ok(!html.includes('<报道>'));
  }finally{delete globalThis.location}
});
