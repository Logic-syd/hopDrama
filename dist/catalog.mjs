// The label describes how the reader can inspect a source, not a credibility score.
export const sourceGroups = [
  ['机构发布', ['官方声明','官方资料','司法文书','法院发布','行政文件'], '看原文、文件或影印件的发布者和适用范围。开庭公告只说明开庭安排。'],
  ['报道与转载', ['媒体报道','声明转载'], '报道和转载保留刊载方名称。报道提到判决，并不表示拿到了判决书。'],
  ['公开记录', ['平台记录','作品资料'], '可核对平台条目、酒评或作品，平台收录日未必是首发日。'],
  ['图像留存', ['网友截图','现场照片'], '只能核对画面可见的内容，账号身份、完整语境和拍摄时间还需其他材料。'],
  ['个人陈述', ['投稿人回忆','当事人陈述'], '由提供材料的人讲述，注意区分亲历、转述和推测。'],
  ['其他材料', ['材料整理','原文待核','读者投稿','本机来源'], '包括本站汇编、待读取的原文、未细分的投稿和本机增补。']
];
export const sourceTypes = sourceGroups.flatMap(([,types]) => types);
export const reviewTypes = sourceTypes.filter(type => !['材料整理','本机来源'].includes(type));
export const statuses = ['待回应','已有回应','已有后续','观点交锋'];
export const normalizeStatus = value => ['已和解','已有判决','已开庭'].includes(value) ? '已有后续' : value;

export const undated='年份待核';
export function latestStep(entry){
  // ISO strings retain the precision supplied by the editor. For ties use the
  // last item in the published sequence, independent of the reader's view.
  let latest;
  for(const step of entry.steps||[]){
    if(!latest||latest[0]===undated||(step[0]!==undated&&step[0]>=latest[0]))latest=step;
  }
  return latest;
}
export function recentDate(entry){
  const d=latestStep(entry)?.[0];
  return d&&d!==undated?d:entry.date;
}
export function compareDate(a,b,asc=false){
  if(a===b)return 0;
  if(a===undated||b===undated)return a===undated?1:-1;
  return (asc?1:-1)*a.localeCompare(b);
}
export function related(entry,records){
  return records.filter(item=>item.id!==entry.id&&item.brands.some(name=>name&&entry.brands.includes(name)))
    .sort((a,b)=>compareDate(recentDate(a),recentDate(b)));
}
