// One viewer per page. Its order always follows the displayed timeline, including
// after reversing it. Gestures are confined to the image, not the document.
export function createGallery(dialog, close) {
  const stage=dialog.querySelector('.stage');
  const picture=stage.querySelector('img');
  const message=stage.querySelector('[role=status]');
  const button=action=>dialog.querySelector('[data-action='+action+']');
  const clamp=(v,bound)=>Math.max(-bound,Math.min(bound,v));
  const pointers=new Map();
  let items=[],index=0,scale=1,x=0,y=0,fit=1,limit=8,loaded=false;
  let start=null,lastTap=null,previous=null,origin=null;

  function layout(){
    if(!loaded)return;
    const w=picture.naturalWidth,h=picture.naturalHeight;
    fit=Math.min(stage.clientWidth/w,stage.clientHeight/h);
    limit=Math.max(6,2*stage.clientWidth/(fit*w));
    picture.style.width=w*fit+'px';
    picture.style.height=h*fit+'px';
    paint();
  }
  function paint(){
    if(!loaded)return;
    scale=Math.min(limit,Math.max(1,scale));
    x=clamp(x,Math.max(0,(picture.naturalWidth*fit*scale-stage.clientWidth)/2));
    y=clamp(y,Math.max(0,(picture.naturalHeight*fit*scale-stage.clientHeight)/2));
    picture.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+scale+')';
    stage.classList.toggle('zoomed',scale>1);
    button('out').disabled=scale<=1;
    button('in').disabled=scale>=limit;
    button('fit').textContent=scale>1?'复位':'适宽';
    button('fit').disabled=scale===1&&picture.naturalWidth*fit>=stage.clientWidth-1;
  }
  function zoom(to,point={x:0,y:0}){
    if(!loaded)return;
    const target=Math.max(1,Math.min(to,limit));
    const ratio=target/scale;
    x=point.x+(x-point.x)*ratio;
    y=point.y+(y-point.y)*ratio;
    scale=target;
    paint();
  }
  function toggle(point){
    zoom(scale>1?1:Math.max(2.5,stage.clientWidth/(picture.naturalWidth*fit)),point);
  }
  function go(to){
    if(to<0||to>=items.length)return;
    index=to;
    const {url,caption,context}=items[index];
    start=lastTap=previous=null;
    pointers.clear();
    x=y=0;scale=1;loaded=false;
    stage.classList.remove('zoomed');
    picture.hidden=true;
    picture.alt=caption;
    message.textContent='图片载入中…';
    dialog.querySelector('.viewer-page').textContent=(index+1)+' / '+items.length;
    dialog.querySelector('.viewer-caption').textContent=caption;
    dialog.querySelector('.viewer-context').textContent=context;
    dialog.querySelector('.original').href=url;
    button('prev').disabled=index===0;
    button('next').disabled=index===items.length-1;
    for(const action of ['in','out','fit'])button(action).disabled=true;
    picture.onload=()=>{
      loaded=true;
      picture.hidden=false;
      message.textContent='';
      layout();
    };
    picture.onerror=()=>{message.textContent='图片未能载入，请尝试打开原图。'};
    picture.src=url;
  }
  function open(links,target,link=links[target]){
    items=links.map(link=>({
      url:link.href,
      caption:link.querySelector('img').alt,
      context:link.closest('li')?.querySelector('h3')?.textContent||'档案配图'
    }));
    if(!items.length)return;
    origin=link?{link,top:link.getBoundingClientRect().top,width:innerWidth,y:scrollY}:null;
    dialog.showModal();
    go(Math.min(items.length-1,Math.max(0,target)));
    button('close').focus({preventScroll:true});
  }
  function hide(){
    if(!dialog.open)return;
    const saved=origin;
    origin=null;
    dialog.close();
    // Rotation and native dialog focus restoration can shift the document.
    // Keep the originating link visible, even after turning the device.
    if(saved?.link.isConnected){
      saved.link.focus({preventScroll:true});
      if(innerWidth===saved.width)window.scrollTo(0,saved.y);
      else window.scrollBy(0,saved.link.getBoundingClientRect().top-Math.min(saved.top,innerHeight/2));
    }
    loaded=false;
    picture.onload=picture.onerror=null;
    picture.removeAttribute('src');
    pointers.clear();
    items=[];
  }
  button('close').onclick=close;
  dialog.oncancel=ev=>{ev.preventDefault();close()};
  button('prev').onclick=()=>go(index-1);
  button('next').onclick=()=>go(index+1);
  button('in').onclick=()=>zoom(scale*1.5);
  button('out').onclick=()=>zoom(scale/1.5);
  button('fit').onclick=()=>{
    if(scale>1)zoom(1);
    else{zoom(stage.clientWidth/(picture.naturalWidth*fit));y=Infinity;paint()}
  };
  // A zoom or paging button can lose focus when it becomes disabled.
  document.addEventListener('keydown',ev=>{
    if(!dialog.open||ev.metaKey||ev.altKey||ev.ctrlKey)return;
    switch(ev.key){
      case 'ArrowLeft':go(index-1);break;
      case 'ArrowRight':go(index+1);break;
      case 'ArrowDown':y-=100;paint();break;
      case 'ArrowUp':y+=100;paint();break;
      case '+':case '=':zoom(scale*1.5);break;
      case '-':zoom(scale/1.5);break;
      case '0':zoom(1);break;
      default:return;
    }
    ev.preventDefault();
  });
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function point(ev){
    const r=stage.getBoundingClientRect();
    return {x:ev.clientX-r.left-r.width/2,y:ev.clientY-r.top-r.height/2};
  }
  function pair(){
    const [a,b]=pointers.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,distance(a,b))};
  }
  stage.onpointerdown=ev=>{
    if(ev.button!==0||pointers.size>=2)return;
    stage.setPointerCapture(ev.pointerId);
    const p=point(ev);
    pointers.set(ev.pointerId,p);
    if(pointers.size===2){
      previous=pair();start=lastTap=null;
    }else start={...p,t:ev.timeStamp};
  };
  stage.onpointermove=ev=>{
    const old=pointers.get(ev.pointerId);
    if(!old)return;
    const p=point(ev);
    pointers.set(ev.pointerId,p);
    if(pointers.size===2){
      const next=pair();
      zoom(scale*next.d/previous.d,previous);
      x+=next.x-previous.x;y+=next.y-previous.y;
      previous=next;
    }else if(scale>1){
      x+=p.x-old.x;y+=p.y-old.y;
    }
    paint();
  };
  stage.onpointerup=ev=>{
    if(!pointers.delete(ev.pointerId)||!start||pointers.size)return;
    const p=point(ev),dx=p.x-start.x,dy=p.y-start.y;
    if(scale===1&&Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4){
      go(index+(dx<0?1:-1));
    }else if(distance(start,p)<9&&ev.timeStamp-start.t<400){
      if(lastTap&&ev.timeStamp-lastTap.t<330&&distance(p,lastTap)<32){
        toggle(p);lastTap=null;
      }else lastTap={...p,t:ev.timeStamp};
    }
    start=null;
  };
  stage.onpointercancel=stage.onlostpointercapture=ev=>{
    if(pointers.delete(ev.pointerId))start=lastTap=null;
  };
  stage.addEventListener('wheel',ev=>{
    ev.preventDefault();
    if(scale>1&&!ev.ctrlKey&&picture.naturalHeight*fit*scale>stage.clientHeight){
      y-=ev.deltaY;x-=ev.deltaX;paint();
    }else zoom(scale*Math.exp(-ev.deltaY*.002),point(ev));
  },{passive:false});
  new ResizeObserver(layout).observe(stage);
  return {open,hide};
}
