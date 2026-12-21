// The public website never probes localhost or asks for keys.
if(location.hostname==='127.0.0.1'&&location.pathname==='/planner.html'){
  discover().catch(()=>{})
}
async function discover(){
  const config=await fetch('/assistant/config')
  if(!config.ok)return
  const {model,host}=await config.json()
  if(!model||!host)return
  const root=document.getElementById('llm')
  const source=document.getElementById('text')
  const btn=document.createElement('button'),out=document.createElement('div'),hint=document.createElement('p')
  hint.className='muted'
  hint.textContent='仅点击后将上方全文发送给 '+host+' 的 '+model+'。请先移除个人信息。'
  btn.textContent='用 AI 标注公告原句'
  out.setAttribute('role','status')
  root.append(hint,btn,out)
  let version=0
  function clear(){version++;out.replaceChildren()}
  source.addEventListener('input',clear)
  for(const id of ['demo','paste','file','read','list'])document.getElementById(id).addEventListener('click',clear)
  btn.onclick=async()=>{
    const text=source.value,current=version
    if(!text.trim()){out.textContent='请先输入公告';return}
    btn.disabled=true
    out.textContent='正在查找原文依据…'
    try{
      const res=await fetch('/assistant/classify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text})})
      if(!res.ok)throw Error()
      const {matches}=await res.json()
      if(current!==version||source.value!==text)return
      out.replaceChildren()
      for(const [topic,ids] of Object.entries(matches)){
        for(const i of ids){
          const el=document.createElement('p')
          el.textContent=topic+' · 第 '+i+' 行　'+text.split('\n')[i-1]
          out.append(el)
        }
      }
      if(!out.children.length)out.textContent='未找到可引用行，请自行核对原文。'
      else out.prepend('仅显示能核对原文的部分建议，模型会漏掉改期通知。请逐条核对原文和计划中的全部候选时间。')
    }catch{if(current===version)out.textContent='模型未返回有效结果。请检查模型服务，仍可使用手动核对。'}
    finally{btn.disabled=false}
  }
}
