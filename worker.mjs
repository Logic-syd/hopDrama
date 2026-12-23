import { DurableObject } from 'cloudflare:workers';
import events from './dist/events.json';

const headers = {'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff'};
const json = (body,status=200) => Response.json(body,{status,headers});
function requireThat(ok,message='材料格式有误，请检查后再试。',status=400){
  if(!ok) throw json({error:message},status);
}
const statuses=['待回应','已有回应','已和解','已有判决','观点交锋'];
const baseIds=new Set(events.filter(e=>e.type==='圈内争议').map(e=>e.id));

function entry(form){
  function field(key,max,required=false){
    const value=form.get(key)??'';
    requireThat(typeof value==='string' && value.length<=max && (!required||value.trim()));
    return value.trim();
  }
  const date=field('date',10,true);
  const day=date.length===4?date+'-01-01':date.length===7?date+'-01':date;
  requireThat(/^\d{4}(-\d\d(-\d\d)?)?$/.test(date) && Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().slice(0,10)===day,'日期无效，请填写真实的年份、年月或年月日。');
  const url=field('url',1500);
  if(url){
    const link=URL.canParse(url)&&new URL(url);
    requireThat(link && ['http:','https:'].includes(link.protocol) && !link.username && !link.password,'请填写公开的 HTTP(S) 原文链接。');
  }
  const status=field('status',10)||'待回应';
  requireThat(statuses.includes(status));
  const target=field('target',160);
  requireThat(!target||/^[a-z0-9-]+$/.test(target));
  return {date,url,target,status,title:field('title',120,true),brands:field('brands',160,true),
    text:field('text',3000,true),source:field('source',100,true)};
}

export default {
  async fetch(request,env){
    try{
      const path=new URL(request.url).pathname;
      if(!path.startsWith('/api/')) return json({},404);
      if(request.method==='POST'){
        requireThat(request.headers.get('Origin')===new URL(request.url).origin,'请从本站提交。',403);
        const length=Number(request.headers.get('content-length'));
        requireThat(length>0 && length<=1600000,'投稿过大，请减少图片。',413);
      }
      return await env.INBOX.getByName('archive').fetch(request);
    }catch(error){
      return error instanceof Response?error:json({error:'服务暂不可用，请稍后重试。'},503);
    }
  }
};

export class Inbox extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    this.sql=ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS notes(id TEXT PRIMARY KEY, created INTEGER, draft TEXT, published TEXT, count INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS photos(id TEXT, idx INTEGER, bytes BLOB, PRIMARY KEY(id,idx))');
    this.sql.exec('CREATE TABLE IF NOT EXISTS limits(key TEXT PRIMARY KEY, expires INTEGER, hits INTEGER)');
  }
  row(query,...args){ return this.sql.exec(query,...args).toArray()[0]; }
  async limit(request,scope,max){
    const hour=Math.floor(Date.now()/3600000);
    const input=scope+hour+':'+(request.headers.get('CF-Connecting-IP')||'local');
    const key=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input)))).join('.');
    this.sql.exec('DELETE FROM limits WHERE expires<=?',hour);
    const row=this.row('INSERT INTO limits VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits',key,hour+1);
    requireThat(row.hits<=max,'操作频繁，请稍后再试。',429);
  }
  async admin(req){
    const secret=this.env.ADMIN_PASSWORD;
    requireThat(secret && secret.length>=16,'后台尚未配置管理员密码。',503);
    const auth=req.headers.get('Authorization')||'';
    const hash=s=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));
    if(!crypto.subtle.timingSafeEqual(await hash(auth),await hash('Bearer '+encodeURIComponent(secret)))){
      await this.limit(req,'login',10);
      throw json({error:'管理员密码不正确。'},401);
    }
  }
  async fetch(req){
    try{return await this.route(req)}
    catch(error){return error instanceof Response?error:json({error:'操作失败，请稍后重试。'},500)}
  }
  async route(req){
    const {pathname:path}=new URL(req.url);
    const get=req.method==='GET';
    if(path.startsWith('/api/admin/')) await this.admin(req);
    if(get && path==='/api/archive'){
      const rows=this.sql.exec('SELECT published FROM notes WHERE published IS NOT NULL ORDER BY created').toArray();
      return json(rows.map(r=>JSON.parse(r.published)));
    }
    const image=path.match(/^\/api\/(admin\/)?photo\/([a-f0-9-]{36})\/([012])$/);
    if(get && image){
      const [,privateRoute,id,n]=image;
      const note=this.row('SELECT published FROM notes WHERE id=?',id);
      if(privateRoute||JSON.parse(note?.published||'null')?.photos.includes(+n)){
        const photo=this.row('SELECT bytes FROM photos WHERE id=? AND idx=?',id,+n);
        if(photo)return new Response(photo.bytes,{headers:{...headers,'Content-Type':'image/jpeg','Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'}});
      }
      return json({},404);
    }
    if(req.method==='POST' && path==='/api/submit'){
      await this.limit(req,'submit',8);
      const form=await req.formData();
      const draft=entry(form);
      const files=form.getAll('photo');
      requireThat(files.length<=3 && (draft.url||files.length),'请附上原文链接或截图，最多 3 张。');
      const photos=[];
      for(const file of files){
        requireThat(file.type==='image/jpeg' && file.size<=500000,'每张图片压缩后需小于 500 KB。');
        const bytes=new Uint8Array(await file.arrayBuffer());
        requireThat(bytes[0]===255 && bytes[1]===216 && bytes[2]===255 && bytes.at(-2)===255 && bytes.at(-1)===217,'图片无法识别。');
        photos.push(bytes);
      }
      const id=crypto.randomUUID();
      requireThat(this.row('SELECT count(*) AS total FROM notes WHERE published IS NULL').total<200,'投稿箱已满，请稍后再试。',503);
      this.ctx.storage.transactionSync(()=>{
        this.sql.exec('INSERT INTO notes VALUES(?,?,?,NULL,?)',id,Date.now(),JSON.stringify(draft),photos.length);
        photos.forEach((bytes,i)=>this.sql.exec('INSERT INTO photos VALUES(?,?,?)',id,i,bytes));
      });
      return json({id},201);
    }
    if(get && path==='/api/admin/notes'){
      const rows=this.sql.exec('SELECT * FROM notes ORDER BY published IS NOT NULL, created DESC').toArray();
      return json(rows.map(r=>({id:r.id,created:r.created,count:r.count,live:!!r.published,...JSON.parse(r.published||r.draft)})));
    }
    const action=path.match(/^\/api\/admin\/(publish|remove)\/([a-f0-9-]{36})$/);
    if(req.method==='POST' && action){
      const [,op,id]=action;
      const form=await req.formData();
      const row=this.row('SELECT count,published FROM notes WHERE id=?',id);
      requireThat(row,'记录已不存在。',404);
      const hasChildren=this.row("SELECT id FROM notes WHERE json_extract(published,'$.target')=? LIMIT 1",'reader-'+id);
      if(op==='remove'){
        requireThat(!hasChildren,'请先移除这份档案已发布的后续。',409);
        this.ctx.storage.transactionSync(()=>{
          this.sql.exec('DELETE FROM photos WHERE id=?',id);
          this.sql.exec('DELETE FROM notes WHERE id=?',id);
        });
      }else{
        const item=entry(form);
        if(item.target){
          const parent=this.row('SELECT published FROM notes WHERE id=?',item.target.replace(/^reader-/,''));
          requireThat(!hasChildren && (baseIds.has(item.target)||
            (item.target.startsWith('reader-') && item.target!=='reader-'+id && parent?.published && !JSON.parse(parent.published).target)),'请重新选择要补充的档案。');
        }
        const photos=[...new Set(form.getAll('keep').map(Number))];
        requireThat(photos.every(n=>Number.isInteger(n)&&n>=0&&n<row.count));
        requireThat(item.url||photos.length,'请保留来源链接或至少一张可公开的截图。');
        this.sql.exec('UPDATE notes SET published=? WHERE id=?',JSON.stringify({...item,id,photos}),id);
      }
      return json({ok:true});
    }
    return json({},404);
  }
}
