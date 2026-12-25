import {InboxUI} from './inbox.js';
const $=s=>document.querySelector(s);
let password='',live=false,items=[],targets=[];
const headers=()=>({Authorization:'Bearer '+encodeURIComponent(password)});
function showList(){
 const selected=items.filter(item=>item.live===live);
 const pending=items.filter(i=>!i.live).length;
 $('#badge').hidden=!pending;
 $('#badge').textContent=pending;
 $('#pending').textContent='待审核 · '+pending;
 $('#live').textContent='已发布 · '+items.filter(i=>i.live).length;
 $('#pending').className=live?'secondary':'primary';
 $('#live').className=live?'primary':'secondary';
 $('#list').replaceChildren();
 if(!selected.length)$('#list').textContent=live?'暂无已发布稿件':'暂无待审稿件';
 for(const item of selected){
  const box=document.createElement('details');
  const summary=document.createElement('summary');
  summary.textContent=new Date(item.created).toLocaleDateString('zh-CN')+' · '+item.title;
  box.append(summary);
  box.ontoggle=()=>{
   if(!box.open||box.querySelector('form'))return;
   const form=document.createElement('form');
   form.innerHTML=InboxUI.fields(targets,item,true)+
    '<p class="hint">请核对事实和隐私。仅勾选的截图会公开。修改后点击发布，公众即可查看。</p>'+
    '<div class="moderation"></div><span class="warn" role="alert"></span><div class="actions"><button class="primary">'+(live?'更新发布':'审核并发布')+'</button><button type="button" class="secondary">'+(live?'下架并删除':'拒绝并删除')+'</button></div>';
   box.append(form);
   const warn=form.querySelector('.warn');
   if(item.target&&!form.elements.target.value)warn.textContent='原档案不可用，请重新选择投稿类型。';
   for(let i=0;i<item.count;i++){
    const label=document.createElement('label');
    label.innerHTML='<img alt="待审截图"><span><input type="checkbox" name="keep" value="'+i+'" disabled> 公开第 '+(i+1)+' 张</span>';
    form.querySelector('.moderation').append(label);
    const img=label.querySelector('img'),check=label.querySelector('input');
    fetch('./api/admin/photo/'+item.id+'/'+i,{headers:headers(),cache:'no-store'}).then(async res=>{
     if(!res.ok)throw Error();
     img.src=URL.createObjectURL(await res.blob());
     try{await img.decode()}finally{URL.revokeObjectURL(img.src)}
     check.disabled=false;check.checked=item.photos?.includes(i)??false;
    }).catch(()=>{warn.textContent='有图片加载失败，请刷新后再审核。'});
   }
   async function act(op){
    const publish=op==='publish';
    if(publish&&form.querySelector('input[name=keep]:disabled')){warn.textContent='请等待截图加载完成。';return}
    if(!confirm(publish?'确认将编辑后的内容及所选图片公开？':'确认永久删除此稿及其图片？'))return;
    const body=publish?new FormData(form):new FormData();
    if(!publish)body.set('remove','1');
    try{
     await InboxUI.request('admin/'+op+'/'+item.id,{method:'POST',headers:headers(),body});
     await refresh();
     $('#feedback').textContent=publish?'已发布，刷新首页即可查看。':'已删除。';
    }catch(error){warn.textContent=error.message}
   }
   form.onsubmit=ev=>{ev.preventDefault();act('publish')};
   form.querySelector('[type=button]').onclick=()=>act('remove');
  };
  $('#list').append(box);
 }
}
async function refresh(){
 $('#feedback').textContent='正在读取…';
 try{
  items=await InboxUI.request('admin/notes',{headers:headers()});
  targets=await (await fetch('events.json',{cache:'no-cache'})).json();
  InboxUI.merge(targets,items.filter(i=>i.live));
  const first=$('#queue').hidden;
  $('#login').hidden=true;$('#queue').hidden=false;$('#logout').hidden=false;
  $('#feedback').textContent='';showList();if(first)report();
 }catch(error){$('#feedback').textContent=error.message}
}
$('#login').onsubmit=ev=>{ev.preventDefault();password=$('#login input').value;$('#login').reset();refresh()};
$('#logout').onclick=()=>location.reload();
$('#refresh').onclick=()=>$('#traffic').hidden?refresh():report();
for(const button of document.querySelectorAll('.desk-menu button')){
 button.onclick=()=>{
  if(button.hasAttribute('aria-current'))return;
  $('.desk-menu [aria-current]').removeAttribute('aria-current');
  button.setAttribute('aria-current','page');
  const panel=document.getElementById(button.getAttribute('aria-controls'));
  $('#traffic').hidden=panel!==$('#traffic');
  $('#submissions').hidden=panel!==$('#submissions');
  $('#page-title').textContent=panel.getAttribute('aria-label');
  $('#feedback').textContent='';
  if(panel===$('#traffic'))report();
 };
}
$('#pending').onclick=()=>{live=false;showList()};
$('#live').onclick=()=>{live=true;showList()};

async function report(){
 const panel=$('#report');
 panel.textContent='统计读取中…';
 try{
  const {days,events}=await InboxUI.request('admin/traffic',{headers:headers()});
  const titles=new Map(targets.map(e=>[e.id,e.title]));
  panel.innerHTML='<div class="desk-today"></div><h2>近 7 天流量</h2><table><thead><tr><th>日期</th><th>访问量</th><th>访客数</th><th>打开详情</th></tr></thead><tbody></tbody></table><h2>近 7 天热门事件</h2><ol></ol>';
  for(const [label,key] of [['今日访问量','views'],['今日访客','visitors'],['详情打开','opens']]){
   const stat=document.createElement('div');
   const value=document.createElement('strong');
   value.textContent=days[0][key].toLocaleString('zh-CN');
   stat.append(label,value);
   panel.querySelector('.desk-today').append(stat);
  }
  days.forEach(({date,views,visitors,opens},i)=>{
   const row=panel.querySelector('tbody').insertRow();
   for(const value of [i?date.slice(5):'今天',views,visitors,opens])row.insertCell().textContent=value;
  });
  const list=panel.querySelector('ol');
  for(const [id,count] of events){
   if(!titles.has(id))continue;
   const li=document.createElement('li');
   li.textContent=titles.get(id)+' · '+count+' 次';
   list.append(li);
   if(list.children.length===5)break;
  }
  if(!list.children.length)list.textContent='暂无公开事件浏览记录';
 }catch(error){panel.textContent=error.message}
}
