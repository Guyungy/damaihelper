export function normalized(input) {
  return input.normalize('NFKC').replace(/[ \t\u3000]+/g, ' ')
    .replace(/(?<=[\u4e00-\u9fff]) +(?=[\u4e00-\u9fff])/gu, '')
    .replace(/(?<=\b\d),(?=\d{3}\b)/g,'')
    .replace(/ *([年月日:]) */g,'$1')
}
export function instant(value) {
  if (!/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(value)) return null
  const local = Date.parse(value+':00Z')
  if (!Number.isFinite(local) || new Date(local).toISOString().slice(0,16)!==value) return null
  return local - 8*3600000
}
export function prices(text) {
  return [...new Set((normalized(text).match(/\d+(?:\.\d+)?/g)||[]).map(Number)
    .filter(x=>Number.isInteger(x)&&x>0&&x<=99999))].sort((a,b)=>b-a)
}
export function readNotice(text) {
  const lines=normalized(text).split(/[\n。;；]+/).map(s=>s.trim()).filter(Boolean)
  const dates={sale:[],show:[],unknown:[]},rules=[],amounts=[],problems=[]
  let limit=null
  for(let line of lines) {
    const date=line.match(/20\d{2}年\d{1,2}月\d{1,2}日/)?.[0]||dates.sale.at(-1)?.slice(0,10)
    if(date&&/(开票|开售|发售|预售|调整)/.test(line)){
      line=line.replace(/(调整至|改至|改为|推迟至|提前至)\s*同日\s*(?=\d{1,2}:)/g, '开票调整至 '+date+' ')
    }
    // Expand explicit same-day changes only when the notice has a full date.
    const cap=line.match(/(?:限购|每单最多|每笔最多|每人最多)\s*(\d{1,2})\s*张/)
    if(cap&&+cap[1]) {
      if(limit&&limit!==+cap[1]) problems.push('限购数量有变化，请核对')
      limit=+cap[1]
    }
    if(/限购|实名|退票|退改|入场/.test(line)) rules.push(line)
    const price=line.match(/(?:票价|票档|价格|看台|内场|售价|票面)\s*:?\s*((?:[\d\s、,元¥/|]+|看台|内场)+)/)
    if(price) amounts.push(...prices(price[1]))
    for(const m of line.matchAll(/(20\d\d)\s*[年./-]\s*(\d{1,2})\s*[月./-]\s*(\d{1,2})日?(?:\s*[(（]?(?:周|星期)[一二三四五六日天][)）]?)?\s*(\d{1,2}):(\d{2})/g)){
      const [,y,M,d,h,min]=m
      const v=y+'-'+M.padStart(2,'0')+'-'+d.padStart(2,'0')+'T'+h.padStart(2,'0')+':'+min
      if(!instant(v)){problems.push('原文日期无效，请手动填写');continue}
      const before=line.slice(0,m.index)
      const tag=before.match(/开售|开票|预售|发售|售票|演出时间|演出日期|开演|演出|场次/g)?.pop()
        ||line.slice(m.index+m[0].length).match(/开售|开票|预售|发售|售票|演出|开演/)?.[0]
      if(!tag){dates.unknown.push(v);continue}
      const bucket=/演出|开演|场次/.test(tag)?dates.show:dates.sale
      if(!bucket.includes(v)) bucket.push(v)
    }
  }
  if(dates.unknown.length) problems.push('发现未标明用途的时间，请对照原文选择')
  if(dates.sale.length>1) problems.push('有多个开票时间，请核对原文并选择')
  if(dates.show.length>1) problems.push('有多个演出时间，请选择场次')
  const title=lines.find(s=>/^(项目|名称|演出名称|演出名|活动名称):/.test(s))?.split(':').slice(1).join(':').trim()||text.match(/《([^》\n]+)》/)?.[1]||''
  return {title,sale:dates.sale,show:dates.show,unknown:dates.unknown,limit,prices:prices(amounts.join(' ')),rules,problems}
}
export function proposal(rates,people,budget,selected) {
  const choices=rates.filter(x=>people*x<=budget)
  const price=choices.includes(selected)?selected:choices[0]
  return {price,backup:choices.find(x=>x<price),total:price*people,shortfall:rates.length?Math.max(0,Math.min(...rates)*people-budget):0}
}
const stamp=ms=>new Date(ms).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
const safe=t=>t.replace(/\\/g,'\\\\').replace(/[\r\n]+/g,' ').replace(/[,;]/g,'\\$&')
function fold(s) {
  let n=0,result=''
  for(const c of s){
    const len=new TextEncoder().encode(c).length
    if(n+len>75){result+='\r\n ';n=1}
    result+=c;n+=len
  }
  return result
}
export function calendar(events,now=Date.now()){
  const out=['BEGIN:VCALENDAR','PRODID:-//DamaiHelper//Planner//ZH','VERSION:2.0']
  for(const {id,title,sale} of events){
    const t=instant(sale)
    if(!t||!/^[-\w]+$/.test(id)) throw Error('请检查开票日期和编号')
    out.push('BEGIN:VEVENT','UID:'+id+'@guyungy.github.io','DTSTAMP:'+stamp(now),'DTSTART:'+stamp(t),
      'DTEND:'+stamp(t+900000),'SUMMARY:'+safe(title)+' 开票')
    for(const minutes of [30,5]) out.push('BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:-PT'+minutes+'M','DESCRIPTION:开票提醒','END:VALARM')
    out.push('END:VEVENT')
  }
  return [...out,'END:VCALENDAR',''].map(fold).join('\r\n')
}
