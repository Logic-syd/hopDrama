import {statuses,normalizeStatus,reviewTypes} from './catalog.mjs';

export const InboxUI=(()=>{
 const escape=s=>String(s??'').replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';');
 function fields(events,item={},review=false){
  const options=events.filter(e=>e.type==='圈内争议'&&e.id!=='reader-'+item.id).map(e=>
   '<option value="'+escape(e.id)+'" '+(e.id===item.target?'selected':'')+'>'+escape(e.title)+'</option>').join('');
  return '<label>投稿类型<select name="target"><option value="">新争议</option>'+options+'</select></label>'+
   '<label>标题或进展主题<input required name="title" maxlength="120" placeholder="一句话说明发生了什么" value="'+escape(item.title)+'"></label>'+
   '<label>涉及厂牌或相关方<input required name="brands" maxlength="160" placeholder="多个名称用逗号分隔" value="'+escape(item.brands)+'"></label>'+
   '<label>发生时间<input required name="date" maxlength="10" placeholder="2025、2025-03 或 2025-03-16" value="'+escape(item.date)+'"></label>'+
   '<label>事件经过<textarea required name="text" maxlength="3000" rows="5" placeholder="谁提出了什么？有哪些回应？请区分亲历、转述和猜测。">'+escape(item.text)+'</textarea></label>'+
   '<label>材料来源<input required name="source" maxlength="100" placeholder="如厂牌公告、酒友亲历、小红书截图" value="'+escape(item.source)+'"></label>'+
   '<label>公开原文链接（有截图可留空）<input type="url" name="url" maxlength="1500" placeholder="https://…" value="'+escape(item.url)+'"></label>'+
   (review?'<label>来源类别<select name="sourceType">'+['读者投稿',...reviewTypes.filter(type=>type!=='读者投稿')].map(type=>
     '<option '+(type===item.sourceType?'selected':'')+'>'+type+'</option>').join('')+'</select></label>'+
    '<span class="hint">按读者能看到的材料分类。原文没核实或只有转述时，请保留「读者投稿」。</span>'+
    (item.live?'<label>公开勘误说明（选填）<textarea name="correction" maxlength="240" rows="2" placeholder="写清改了什么、依据是什么。避免复述个人隐私。"></textarea></label>':'')+
    '<label>新档案状态（补充进展保留原状态）<select name="status">'+statuses.map(s=>'<option '+(s===normalizeStatus(item.status)?'selected':'')+'>'+s+'</option>').join('')+'</select></label>':'');
 }
 async function request(path,options={}){
  const res=await fetch('./api/'+path,{cache:'no-store',...options});
  const body=await res.json().catch(()=>null);
  if(!body||!res.ok)throw Error(body?.error||'投稿服务暂不可用，请稍后重试。');
  return body;
 }
 async function compress(file){
  if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>12*1024*1024)throw Error('请选择不超过 12 MB 的 JPG、PNG 或 WebP 图片。');
  const bitmap=await createImageBitmap(file).catch(()=>null);
  if(!bitmap)throw Error('无法读取图片，请重新选择。');
  try{
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
   for(const max of [2400,1800,1280,960]){
    const ratio=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
    canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.84));
    if(blob&&blob.size<=500000)return blob;
   }
   throw Error('图片过大，请裁剪后再试。');
  }finally{bitmap.close()}
 }
 function compose(events,event,show,dismiss,localEdit){
  show('<h2 id="modalTitle">'+(event?'补充进展':'匿名投稿')+'</h2>'+
   '<p class="hint">稿件先交给站长审核。无需登录，正文、来源和选中的截图可能公开，请先遮住头像、昵称、电话和订单号。</p>'+
   '<form class="submission">'+fields(events,event?{target:event.id,brands:event.brands.join('，')}:{})+
   '<label>截图（最多 3 张）<input id="shots" type="file" accept="image/png,image/jpeg,image/webp" multiple></label>'+
   '<div class="previews"></div><span class="warn" role="alert"></span>'+
   '<div class="actions"><button type="submit" class="primary">提交审核</button><button type="button" class="secondary" id="cancel">取消</button></div></form>'+
   '<button class="link localOnly">只想自己记？打开本机编辑器</button>');
  const form=document.querySelector('.submission'),input=form.querySelector('#shots'),warn=form.querySelector('.warn');
  const localButton=document.querySelector('.localOnly');
  localButton.onclick=localEdit;
  form.querySelector('#cancel').onclick=dismiss;
  let pictures=[],busy=false;
  input.onchange=async()=>{
   pictures=[];warn.textContent='';
   const box=form.querySelector('.previews');
   box.replaceChildren();
   busy=true;input.disabled=true;
   try{
    if(input.files.length>3)throw Error('最多可选 3 张截图。');
    for(const file of input.files){
     const blob=await compress(file);
     pictures.push(blob);
     const img=new Image();
     img.alt='截图预览';img.onload=()=>URL.revokeObjectURL(img.src);
     img.src=URL.createObjectURL(blob);box.append(img);
    }
   }catch(error){input.value='';pictures=[];box.replaceChildren();warn.textContent=error.message}
   finally{busy=false;input.disabled=false}
  };
  form.onsubmit=async ev=>{
   ev.preventDefault();
   if(busy){warn.textContent='图片处理中，请稍候。';return}
   const body=new FormData(form);
   if(!pictures.length&&!body.get('url')){warn.textContent='请提供原文链接或至少一张截图。';return}
   pictures.forEach(blob=>body.append('photo',blob,'photo.jpg'));
   const controls=[...form.elements,localButton];
   controls.forEach(el=>el.disabled=true);warn.textContent='正在提交…';
   try{
    const result=await request('submit',{method:'POST',body});
    if(!result.id)throw Error('未收到投稿回执，请稍后重试。');
    if(!form.isConnected||!form.closest('dialog').open)return;
    show('<h2 id="modalTitle">投稿已收到</h2><p>稿件已进入站长的待审列表，审核通过后才会公开。</p><p class="hint">投稿编号 '+escape(result.id)+'</p><button class="primary" id="done">完成</button>');
    document.querySelector('#done').onclick=dismiss;
   }catch(error){warn.textContent=error.message;controls.forEach(el=>el.disabled=false)}
  };
 }
 function merge(events,items){
  const ordered=[...items].sort((a,b)=>Boolean(a.target)-Boolean(b.target));
  for(const item of ordered){
   const id='reader-'+item.id;
   const brands=item.brands.split(/[，,、]/).map(s=>s.trim()).filter(Boolean);
   const photos=item.photos.map(n=>new URL('./api/photo/'+item.id+'/'+n,document.baseURI).href);
   const source=[item.source,item.url||photos[0]];
   const step=[item.date,item.target?'读者补充':'读者投稿',item.target?item.title:brands.join('、'),item.text,0];
   let entry;
   if(item.target){
    entry=events.find(e=>e.id===item.target);
    if(!entry)continue;
    step[4]=entry.sources.push(source)-1;
    entry.steps.push(step);entry.steps.sort((a,b)=>Number(b[0]==='年份待核')-Number(a[0]==='年份待核')||a[0].localeCompare(b[0]));
   }else{
    if(events.some(e=>e.id===id))continue;
    entry={id,type:'圈内争议',date:item.date,place:'',brands,title:item.title,summary:item.text.slice(0,120)+(item.text.length>120?'…':''),
     status:normalizeStatus(item.status),topic:'读者投稿',detail:'以下为读者提供的材料，已由站长审核。',sources:[source],steps:[step]};
    events.push(entry);
   }
   if(!entry.sourceTypes)entry.sourceTypes=Array(step[4]).fill('材料整理');
   entry.sourceTypes.push(reviewTypes.includes(item.sourceType)?item.sourceType:'读者投稿');
   if(item.corrections?.length)(entry.corrections??=[]).push(...item.corrections);
   if(photos.length)(entry.readerPhotos??=[]).push({index:step[4],photos});
  }
 }
 return {request,fields,compose,merge,escape,statuses,normalizeStatus};
})();
