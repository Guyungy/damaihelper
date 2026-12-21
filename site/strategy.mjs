// A small, auditable nearest-neighbour classifier. Keep quantity and money
// out of the model: only explicit, separately reviewed values reach Chrome.
const corpus = {
  saver: ['能省则省','想少花钱','越便宜越好','先抢最低票价','优先低价','学生党预算有限','能进场就行','便宜的优先','陪朋友看省点钱','最便宜的票','不想花太多','不在乎位置','只求入场'],
  close: ['想离舞台近一点','想看清表情','内场优先','越靠前越好','要前排','近距离看现场','想靠近舞台','预算内选最高档','想坐前面','喜欢内场','前区优先','想看得清楚','优先高价票'],
  middle: ['优先看台','要性价比','不要太贵也不要太远','喜欢中间档','兼顾价格和体验','平衡一点','中档优先','不要内场','想看全景','预算留点余地','别太靠前','看台就好','不要最便宜的']
}
export const labels={saver:'低价优先',close:'高档优先',middle:'中档优先'}
function vector(text){
  const s=text.replace(/[^\u4e00-\u9fff]/gu,'')
  const v=new Map()
  for(let i=0;i<s.length;i++){
    v.set(s[i],1)
    if(i)v.set(s.slice(i-1,i+1),2)
  }
  const norm=Math.hypot(...v.values())||1
  return new Map([...v].map(([token,w])=>[token,w/norm]))
}
const samples=Object.entries(corpus).flatMap(([id,rows])=>rows.map(line=>({id,line,v:vector(line)})))
export function infer(text){
  const input=vector(text)
  const result=samples.map(({id,line,v})=>({id,line,score:[...v].reduce((n,[k,w])=>n+w*(input.get(k)||0),0)}))
    .sort((a,b)=>b.score-a.score)
  const best=result[0], alt=result.find(r=>r.id!==best.id)
  if(best.score<.26||best.score-alt.score<.035)return null
  return best
}
export function rank({rates,count,budget,mode,sold=[],limit}){
  if(!Number.isInteger(count)||count<1||count>20||!Number.isSafeInteger(budget)||budget<=0)
    throw Error('请核对张数与总预算')
  if(limit&&count>limit)throw Error('超出每单限购 '+limit+' 张，请减少张数')
  const tiers=[...new Set(rates)].sort((a,b)=>a-b)
  if(!tiers.length || tiers.length>8 || tiers.some(n=>!Number.isInteger(n)||n<1||n>99999))
    throw Error('请填写 1 至 8 个有效的整元票档')
  const mid=tiers[Math.floor((tiers.length-1)/2)]
  const score=x=>mode==='saver'?x:mode==='close'?-x:Math.abs(x-mid)
  return tiers.filter(n=>!sold.includes(n)&&n*count<=budget)
    .sort((a,b)=>score(a)-score(b)||a-b)
}
export function config({url,sale,sessions,order,count,budget,dates="1"}){
  if(!order.length)throw Error('没有可执行的票档')
  if(!/^[1-9]\d?(?:[ ,，、]+[1-9]\d?)*$/.test(sessions.trim()))throw Error('场次请按优先顺序填序号，如 2 1')
  if(url){
    const u=new URL(url)
    if(!/^https:\/\/(?:detail|m|m-detail|item|www)\.damai\.cn\/[^/]/.test(url)||u.username||u.password||u.pathname==='/')
      throw Error('仅支持大麦 HTTPS 演出详情链接')
  }
  if(!/^[1-9]\d?(?:[ ,，、]+[1-9]\d?)*$/.test(dates.trim()))throw Error('日期请按优先顺序填序号，如 1 2')
  const date=[...new Set(dates.trim().split(/[ ,，、]+/).map(Number))]
  const session=[...new Set(sessions.trim().split(/[ ,，、]+/).map(Number))]
  return {accounts:{local:{platform:'damai',target:{event_url:url,tickets:count,budget,
    priorities:{session,date,prices:order}}}},strategy:{auto_strike:!!sale,strike_time:sale}}
}
