const key='hop-reading.v1';
const cap=100;

// A compact comparison key, never used for identity or authentication. Leave
// names, source URLs and the original text out of browser history storage.
function tokens(entry){
  return (entry.steps||[]).map(([date,kind,who,,i])=>{
    const ref=JSON.stringify([date,kind,who,entry.sources[i]?.[1]]);
    let n=0;
    for(let j=0;j<ref.length;j++)n=(Math.imul(n,31)+ref.charCodeAt(j))|0;
    return n;
  });
}
export function updates(entry,record){
  const count=record?Math.max(0,(entry.steps?.length||0)-record.steps.length):0;
  if(!count)return {count,indices:[]};
  const old=record.steps.slice(),added=[];
  tokens(entry).forEach((value,i)=>{
    const at=old.indexOf(value);
    if(at<0)added.push(i);
    else old.splice(at,1);
  });
  // An edit and an insertion together can be ambiguous. Only highlight exact matches.
  return {count,indices:added.length===count?added:[]};
}

export function readingLog(storage){
  let enabled=true,records=[];
  const log={
    get enabled(){return enabled},
    get records(){return records},
    get cap(){return cap},
    persistent:true,
    load(){
      try{
        const s=JSON.parse(storage().getItem(key)||'{}');
        enabled=s?.enabled!==false;
        records=enabled&&Array.isArray(s?.records)?s.records.filter(r=>
          typeof r?.id==='string'&&Number.isFinite(r.at)&&r.at>0&&r.at<8.64e15&&
          Array.isArray(r.steps)&&r.steps.every(Number.isInteger)
        ).slice(0,cap):[];
      }catch{log.persistent=false}
    },
    setEnabled(flag){
      enabled=flag;
      records=[];
      write();
    },
    mark(entry){
      if(!enabled)return;
      const record={id:entry.id,at:Date.now(),steps:tokens(entry)};
      records=[record,...records.filter(r=>r.id!==entry.id)].slice(0,cap);
      write();
    },
    get(entry){return records.find(r=>r.id===entry.id)}
  };
  function write(){
    try{
      storage().setItem(key,JSON.stringify({enabled,records}));
      log.persistent=true;
    }catch{log.persistent=false}
  }
  log.load();
  return log;
}
