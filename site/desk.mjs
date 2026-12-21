import {infer,labels,rank,config} from './strategy.mjs'
import {instant} from './planner.mjs'

const $=id=>document.getElementById(id)
const yen=n=>'¥'+n.toLocaleString('en-US')
const sold=new Set()
let mode='close', plan, limit=null, pin=null, revision=0
const presets=['saver','middle','close']
function button(label,action){
  const b=document.createElement('button')
  b.textContent=label
  b.onclick=action
  return b
}
for(const key of presets){
  $('modes').append(button(labels[key],()=>{
    pin=null
    mode=key
    $('match').textContent='已手动指定排序，优先使用表单中的数字。'
    render()
  }))
}

// Ticket fan. Each price owns a row of sections, not a live inventory count.
function arena(tiers,first){
  const n=tiers.length
  let svg='<svg viewBox="0 0 560 244" role="img" aria-label="示意看台，高价在内圈，高亮为当前首选"><defs><linearGradient id="stage"><stop stop-color="#b395ff"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#91baff"/></linearGradient></defs>'
  svg+='<path d="M193 17 Q280 7 367 17 L359 47 Q280 38 201 47Z" fill="url(#stage)"/><text x="280" y="34" fill="#251d67" font-weight="800" font-size="14" text-anchor="middle">舞 台</text>'
  const point=(r,a)=>[280+(90+172*r)*Math.sin(a),23+(64+145*r)*Math.cos(a)]
  for(let k=0;k<n;k++){
    const amount=tiers[n-1-k],chosen=first===amount,off=sold.has(amount)
    const fill=off?'#4a427d':chosen?'#ff659b':['#a396ff','#8db2ff','#bbaaff','#8471d5'][k%4]
    const rows=Math.max(1,Math.floor(12/n))
    for(let j=-3;j<=3;j++){
      const a=j*.405, half=.177
      for(let l=0;l<rows;l++){
        const r=(k+(l+.5)/rows)/n
        const steps=Math.max(1,Math.round((78+134*r)*half*.117))
        for(let i=-steps;i<=steps;i++){
          const [x,y]=point(r,a+half*i/steps)
          svg+='<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+(chosen?3.25:2.55)+'" fill="'+fill+'"/>'
        }
      }
    }
    const y=point((k+.5)/n,0)[1]
    if(n<=5||chosen){
      svg+='<rect x="249" y="'+(y-11)+'" width="62" height="22" rx="7" fill="'+(chosen?'#ff508b':'#211955')+'"/><text x="280" y="'+(y+5)+'" font-size="14" fill="#fff" text-anchor="middle" font-weight="700">'+(off?'售罄':'¥'+amount)+'</text>'
    }
  }
  $('arena').innerHTML=svg+'</svg>'
  $('legend').replaceChildren()
  for(const x of tiers){
    const b=button((sold.has(x)?'售罄 ':'')+yen(x),()=>{
      if(!sold.delete(x))sold.add(x)
      render()
    })
    b.setAttribute('aria-pressed',sold.has(x))
    b.classList.toggle('chosen',first===x)
    $('legend').append(b)
  }
}
function render(){
  revision++
  plan=null
  $('order').replaceChildren()
  $('create').disabled=true
  $('left').textContent=$('total').textContent=''
  for(const [i,el] of [...$('modes').children].entries())el.setAttribute('aria-pressed',mode===presets[i])
  const count=$('count').valueAsNumber,budget=$('money').valueAsNumber
  const rates=[...new Set($('rates').value.trim().split(/[\s/、，,]+/).map(Number))].sort((a,b)=>a-b)
  try{
    if(!/^\d+(?:[\s/、，,]+\d+)*$/.test($('rates').value.trim()))throw Error('请用空格分开整元票价')
    const order=rank({rates,count,budget,mode,sold:[...sold],limit})
    if(pin && order.includes(pin))order.unshift(...order.splice(order.indexOf(pin),1))
    else pin=null
    arena(rates,order[0])
    if(!order.length)throw Error('没有符合条件的票档，请调整预算、张数或售罄标记。')
    const total=order[0]*count
    $('left').textContent='余 '+yen(budget-total)
    for(const [i,price] of order.entries()){
      const badge=document.createElement('span')
      badge.textContent=(i?'备选 '+i+'  ':'首选  ')+yen(price)
      $('order').append(badge)
    }
    $('total').textContent=yen(order[0])+' × '+count+' 张　票面合计 '+yen(total)
    config({order,count,budget,sessions:$('sessions').value})
    plan={order,count,budget,sessions:$('sessions').value}
    $('create').disabled=false
  }catch(e){
    if(!rates.length||rates.length>8||rates.some(n=>!Number.isInteger(n)||n<=0||n>99999)){
      $('arena').replaceChildren()
      $('legend').replaceChildren()
    }else arena(rates)
    $('order').textContent=e.message
  }
}
function analyze(){
  pin=null
  const text=$('wish').value.normalize('NFKC').replace(/(\d),(?=\d{3})/g,'$1')
  const result=infer(text)
  const num=text.match(/(\d+|[一二两三四五六七八九十])\s*(?:个?人|张)/)?.[1]
  const money=text.match(/(?:总?预算|合计|一共|总共|不超过)\s*(?:是|为|在|[:¥])?\s*(\d+)(?![\d.])/)
  if(num)$('count').value=Number(num)||('一二三四五六七八九十'.indexOf(num.replace('两','二'))+1)
  if(money&&!/每人|人均|每张|单张/.test(text))$('money').value=money[1]
  if(result)mode=result.id
  $('match').textContent=(result?'接近「'+result.line+'」，按'+labels[mode]+'排序。':'偏好不明确，沿用当前排序。')+'请核对张数和总预算。'
  render()
}
$('infer').onclick=analyze
$('wish').oninput=()=>{
  revision++
  pin=null
  $('match').textContent='文字已修改。点击分析，或手动指定下方参数。'
  $('create').disabled=true
}
for(const id of ['count','money','rates','sessions']){
  $(id).oninput=()=>{
    pin=null
    if(id==='rates')sold.clear()
    render()
  }
}
$('reset').onclick=()=>{
  for(const id of ['wish','count','money','rates','sessions'])$(id).value=$(id).defaultValue
  limit=null
  $('dates').value='1'
  $('status').textContent=$('sale').value=$('url').value=''
  sold.clear()
  analyze()
}
$('create').onclick=()=>{
  if(!plan)return
  $('review').textContent='场次顺序 '+plan.sessions+'　·　'+plan.count+' 张　·　总预算 '+yen(plan.budget)+'。票档顺序 '+plan.order.map(yen).join(' → ')
  $('ack').checked=false
  $('feedback').textContent=''
  $('task').showModal()
}
$('close').onclick=$('steps').onclick=()=>$('task').close()
for(const id of ['url','sale','dates'])$(id).oninput=()=>$('ack').checked=false
async function submit(live){
  const url=$('url').value.trim(),sale=$('sale').value
  try{
    if(!url)throw Error('请粘贴大麦演出详情页链接。')
    if($('sale').validity.badInput || (sale&&(!instant(sale.slice(0,16))||Date.parse(sale+'+08:00')<=Date.now())))throw Error('请选择未来的开售时间，立即启动请留空。')
    const data=config({...plan,url,sale,dates:$('dates').value})
    if(!$('ack').checked)throw Error('请先确认任务内容。')
    if(live){
      $('run').disabled=true
      try{
        await post('start',{confirmed:true,config:data})
        $('task').close()
        $('log').hidden=false
        $('log').scrollIntoView({block:'center'})
        poll()
      }finally{$('run').disabled=false}
      return
    }
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
    a.download='task.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    $('feedback').textContent='已请求下载。请把 task.json 放到本地助手目录。'
  }catch(e){$('feedback').textContent=e.message}
}
analyze()
if(location.hash==='#lab'||location.hash==='#saved'||location.hash==='#plan')location.replace('./planner.html'+location.hash)
if(location.hash==='#import'){
  try{
    const data=JSON.parse(sessionStorage.getItem('ticket-input'))
    sessionStorage.removeItem('ticket-input')
    $('money').value=data.budget
    $('count').value=data.count
    $('rates').value=data.rates.join(' ')
    $('sale').value=data.sale
    $('wish').value=''
    pin=data.price||null
    limit=data.limit
    $('status').textContent='已导入 '+data.title+'　开票 '+data.sale.replace('T',' ')+(limit?'　限购 '+limit+' 张':'')
    $('match').textContent='已保留海报页首选。切换偏好可重新排序。'
    render()
    history.replaceState(null,'','./')
  }catch{$('status').textContent='未读取到海报，请重新导入。'}
}

$('save').onclick=()=>submit(false)
async function post(name,data){
  const response=await fetch('/assistant/'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  const result=await response.json()
  if(!response.ok) throw Error(result.message||result.error||'请求未成功，请检查本机服务')
  return result
}
let timer
async function poll(){
  clearTimeout(timer)
  try{
    const state=await (await fetch('/assistant/status')).json()
    if(!state.task_id)return
    $('log').hidden=false
    $('events').textContent=state.logs.map(l=>l.ts+'  '+l.message).join('\n')+'\n'+state.status+' · '+state.message
    $('stop').hidden=!state.busy
    if(state.busy)timer=setTimeout(poll,1000)
  }catch{$('events').textContent='连接中断，请查看终端和 Chrome 窗口。'}
}
async function local(){
  const {host,model}=await (await fetch('/assistant/config')).json()
  if(!host||!model)return
  $('edition').textContent='本机控制台'
  $('edition').href='#desk'
  $('run').hidden=false
  $('run').onclick=()=>submit(true)
  $('stop').onclick=async()=>{
    try{await post('stop',{});poll()}catch(e){$('events').textContent=e.message}
  }
  $('downloadHint').textContent='实机模式由本机 Chrome 选票，登录、验证与下单需自行完成。'
  const hint=document.createElement('p')
  const ask=button('请大模型推荐首选票档',async()=>{
    if(!plan||!$('wish').value.trim()||$('create').disabled){
      hint.textContent='请先分析偏好并确认有可用票档。'
      return
    }
    const original=revision
    ask.disabled=true
    hint.textContent='正在比较候选票档…'
    try{
      const {price}=await post('rank',{text:$('wish').value,prices:plan.order})
      if(original!==revision||!plan?.order.includes(price)){
        hint.textContent='策略已变更，请重新分析。'
        return
      }
      const adopt=button('采用 '+yen(price)+' 作为首选',()=>{
        if(original!==revision){hint.textContent='策略已更新，旧建议失效。';return}
        pin=price
        render()
        $('match').textContent='已采用大模型建议。切换偏好可重新排序。'
        hint.textContent='已更新抢票顺序，请核对。'
      })
      hint.replaceChildren(adopt)
    }catch(e){hint.textContent=e.message}
    finally{ask.disabled=false}
  })
  $('model').hidden=false
  $('model').append(ask,document.createTextNode('　点击会将偏好文字和候选价格发给 '+host+' 的 '+model+'，请勿填写个人信息。'),hint)
  poll()
}
if(location.hostname==='127.0.0.1'&&location.pathname==='/')local().catch(()=>{})
