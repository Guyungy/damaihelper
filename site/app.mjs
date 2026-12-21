import './assistant.mjs'
import { readNotice, prices, proposal, instant, calendar } from './planner.mjs'
import './practice.mjs'

const $=id=>document.getElementById(id)
const demoYear=Math.max(2027,new Date().getUTCFullYear()+(new Date().getUTCMonth()>=2?1:0))
$('tour').textContent='海屿乐团　'+demoYear+' 巡演'
const sample=`演出名称：潮汐之后 · 上海站（虚构示例）
开票时间：${demoYear}年3月8日 12:00
演出时间：${demoYear}年4月17日 19:30
票价：看台 480 / 680 元，内场 880 / 1080 元
每单限购 2 张，实名入场。
补充通知：开票调整至 ${demoYear}年3月8日 18:00`
const ids=['title','sale','show','rates','cap','count','budget']
const key='damaihelper:plans:1'
let selected,record,share,editingId,dirty=false,photo,reading=false
let history=[]
const fmt=s=>s.replace('T',' ')
function button(text,action,pressed){
  const b=document.createElement('button')
  b.textContent=text
  b.onclick=action
  if(pressed!==undefined)b.setAttribute('aria-pressed',pressed)
  return b
}
function read() {
  const parsed=readNotice($('text').value)
  selected=undefined
  dirty=false
  record=undefined
  editingId=undefined
  $('title').value=parsed.title.slice(0,90)
  $('rates').value=parsed.prices.join(' ')
  $('cap').value=parsed.limit||''
  $('times').replaceChildren()
  for(const field of ['sale','show']){
    const choices=parsed[field]
    $(field).value=choices.length===1?choices[0]:''
    const candidates=new Set([...(choices.length>1?choices:[]), ...parsed.unknown])
    for(const v of candidates){
      const b=button((field==='sale'?'开票 ':'演出 ')+fmt(v),()=>{
        $(field).value=v
        update()
      })
      b.dataset.field=field
      b.dataset.value=v
      $('times').append(b)
    }
  }
  $('policy').textContent=parsed.rules.map(s=>s.slice(0,180)).join(' · ').slice(0,360)
  $('alert').textContent=parsed.problems.join('。')
  $('conflict').hidden=!parsed.problems.length
  $('readState').textContent=$('text').value.trim()?'已提取，请补全空项并核对':'可直接手填计划'
  update()
}
function update(reset=true){
  if(reset)$('confirm').checked=false
  $('manual').hidden=true
  $('thanks').hidden=true
  for(const b of $('times').children)b.setAttribute('aria-pressed',$(b.dataset.field).value===b.dataset.value)
  const fields=Object.fromEntries(ids.map(id=>[id,$(id).value.trim()]))
  const {title,sale,show,rates,cap}=fields
  const n=$('count').valueAsNumber,budget=$('budget').valueAsNumber
  const valid=Number.isInteger(n)&&n>0&&n<=99&&Number.isInteger(budget)&&budget>=0&&budget<=999999
  const bands=prices(rates)
  const invalidRate=rates&&(!/^[0-9 ,，、/]+$/.test(rates)||!bands.length||rates.split(/[ ,，、/]+/).some(v=>v&&(Number(v)<=0||Number(v)>99999)))
  const {price,backup,total,shortfall}=proposal(bands,n,budget,selected)
  const over=cap&&n>Number(cap)
  selected=price
  $('quote').textContent=!valid?'请检查人数和预算':!bands.length?'请补充票价':price?
    '¥'+price+' × '+n+' 人 = ¥'+total:'最低票档还差 ¥'+shortfall
  $('summary').textContent=valid&&price?'剩余 ¥'+(budget-total)+(backup?'，备选 ¥'+backup+'/人':'')+'。未计服务费。':'可以先单独导出开票提醒。'
  $('tiers').replaceChildren()
  for(const v of bands){
    const b=button('¥'+v,()=>{selected=v;update();Array.from($('tiers').children)[bands.indexOf(v)].focus()},v===price)
    b.disabled=!valid||v*n>budget
    if(b.disabled&&valid)b.title='超出预算 ¥'+(n*v-budget)
    $('tiers').append(b)
  }
  $('warning').textContent=over?'超过每单限购 '+cap+' 张，无法一次下单。请确认同行安排。':''
  const issue=reading?'正在识读图片':dirty?'原文有变化，请重新提取':!title?'请填写演出名称':
    !instant(sale)?'请填写或选择开票时间':instant(sale)<=Date.now()?'开票时间已过，请核实日期':
    show&&(!instant(show)||instant(show)<=instant(sale))?'演出时间应晚于开票时间':
    invalidRate?'票价请填 1 至 99999 的整数，用空格分隔':
    !$('cap').validity.valid?'限购数应为 1 至 99 的整数':
    !valid?'人数应为 1 至 99，预算为 0 至 999999 的整数':
    !$('confirm').checked?'核对原文并勾选确认后，即可导出提醒。':''
  $('confirm').disabled=dirty||reading
  $('export').disabled=$('save').disabled=!!issue
  $('copy').disabled=!!issue||!price
  $('transfer').disabled=!!issue||!price||n>20||over
  $('status').textContent=issue||'开票前 30 分钟和 5 分钟各提醒一次。'
  const same=history.find(r=>r.title===title&&r.show===show&&r.sale===sale)
  const previous=history.some(r=>r.id===record?.id)?undefined:record?.id
  record={...fields,price,id:same?.id||editingId||previous||crypto.randomUUID()}
  share=[title,'开票 '+fmt(sale)+'（北京时间）',show?'演出 '+fmt(show):'',
    n+' 人，¥'+price+'/人，共 ¥'+total+'（不含服务费）',backup?'备选 ¥'+backup+'/人':'',
    $('warning').textContent,'以主办方公告为准。'].filter(Boolean).join('\n')
  if(same||editingId)$('save').textContent='更新计划'
  else $('save').textContent='保存计划'
}
function announce(message){
  $('status').textContent=message
  $('thanks').hidden=false
}
function download(items){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([calendar(items)],{type:'text/calendar;charset=UTF-8'}))
  a.download='DamaiHelper.ics'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function store(items) {
  try{localStorage.setItem(key,JSON.stringify(items))}
  catch{window.alert('无法保存到本机。请允许站点存储，或导出日历。');return false}
  history=items
  listing()
  return true
}
function listing(){
  const box=$('list')
  box.replaceChildren()
  history.sort((a,b)=>a.sale.localeCompare(b.sale))
  $('all').disabled=!history.length
  if(!history.length)box.textContent='暂无计划。核对上方时间，点击“保存计划”。'
  for(const item of history){
    const row=document.createElement('div'),name=document.createElement('b'),time=document.createElement('span')
    row.className='row'
    name.textContent=item.title
    const clash=history.some(r=>r.id!==item.id&&Math.abs(instant(r.sale)-instant(item.sale))<15*60000)
    time.textContent=fmt(item.sale)+(clash?' · 开票相隔不足 15 分钟':'')
    row.append(name,time,button('编辑',()=>{
      restore('')
      for(const id of ids)$(id).value=item[id]||''
      editingId=item.id
      record=item
      selected=item.price
      update()
      $('readState').textContent='已载入保存的字段，未保存原图和原文。'
      $('title').focus()
    }),button('删除',()=>{
      if(confirm('删除此次本机记录？已导出的日历不会改变。'))store(history.filter(r=>r.id!==item.id))
    }))
    box.append(row)
  }
}
$('save').onclick=()=>{
  if(editingId&&record.id!==editingId){
    $('status').textContent='已有相同演出及开票时间，请编辑已有记录或调整输入。'
    return
  }
  if(store([...history.filter(r=>r.id!==record.id),record])){
    editingId=undefined
    announce('已保存到本机。需要手机提醒时，请导出日历。')
    $('save').textContent='更新计划'
  }
}
$('export').onclick=()=>{download([record]);announce('日历已生成，请导入日历应用并核对时区。')}
$('all').onclick=()=>download(history)
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(share);announce('计划已复制，可发给同行人。')}
  catch{$('manual').value=share;$('manual').hidden=false;$('manual').select();$('status').textContent='请手动复制下面的计划。'}
}
function restore(text){
  if(photo)URL.revokeObjectURL(photo)
  $('preview').hidden=true
  $('preview').removeAttribute('src')
  $('poster').hidden=!text
  $('text').value=text
  $('ocr').textContent='使用本机 AI 文字识别，原图不上传。首次加载约 9 MB。'
  $('count').value=2
  $('budget').value=1500
  read()
}
$('demo').onclick=()=>restore(sample)
$('paste').onclick=()=>{restore('');$('text').focus()}
$('text').oninput=()=>{dirty=true;$('poster').hidden=true;$('readState').textContent='请重新提取';update()}
$('read').onclick=()=>{read();$('title').focus()}
$('confirm').onchange=()=>update(false)
for(const id of ids)$(id).oninput=()=>{
  if(['rates','budget','count'].includes(id))selected=undefined
  if(['title','show','sale'].includes(id)&&!history.includes(record))record=undefined
  update()
}
$('upload').onclick=()=>$('file').click()
$('file').onchange=async()=>{
  const file=$('file').files[0]
  $('file').value=''
  if(!file||reading)return
  if(!['image/png','image/webp','image/jpeg'].includes(file.type)||file.size>12*1024*1024){
    $('ocr').textContent='请上传不超过 12 MB 的 PNG、JPEG 或 WebP。';return
  }
  restore('')
  photo=URL.createObjectURL(file)
  $('preview').src=photo
  $('preview').hidden=false
  reading=true
  for(const id of ['upload','demo','paste','text','read',...ids])$(id).disabled=true
  update()
  $('ocr').textContent='正在加载本机文字识别模型…'
  try{
    const {recognize}=await import('./ocr.mjs')
    const result=await recognize(file,p=>{$('ocr').textContent='正在识读 '+p+'%'})
    $('text').value=result.slice(0,8000)
    $('ocr').textContent=result?'已识读。请对照图片修正原文，尤其是日期、票价和场次。':'未识别出文字，请裁剪公告区域或手动输入。'
  }catch{
    $('ocr').textContent='图片或识别组件加载失败。请重试或手动粘贴公告。'
  }finally{
    reading=false
    for(const id of ['upload','demo','paste','text','read',...ids])$(id).disabled=false
    read()
  }
}
try{
  const data=JSON.parse(localStorage.getItem(key)||'[]')
  if(Array.isArray(data))history=data.filter(r=>r&&instant(r.sale)&&typeof r.title==='string'&&/^[-\w]+$/.test(r.id))
}catch{/* storage is optional */}
listing()
restore(sample)
$('transfer').onclick=()=>{
  try{
    sessionStorage.setItem('ticket-input',JSON.stringify({
      title:$('title').value,sale:$('sale').value,count:$('count').valueAsNumber,
      price:record?.price,rates:prices($('rates').value),limit:Number($('cap').value),budget:$('budget').valueAsNumber
    }))
    location.href='./#import'
  }catch{$('status').textContent='无法临时保存参数，请手动填写。'}
}
