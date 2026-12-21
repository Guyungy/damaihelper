const $=id=>document.getElementById(id)
const seats=[
  ['内场',880,'离舞台较近，可能受前排遮挡。两人超出预算 260 元。'],
  ['左侧',580,'视线较斜，留意侧屏遮挡。两人共 1,160 元。'],
  ['正面',680,'视角居中，适合看全景。两人共 1,360 元。'],
  ['右侧',580,'视线较斜，留意设备遮挡。两人共 1,160 元。'],
  ['后区',380,'离舞台较远，适合控制预算。两人共 760 元。']
]
let start=0,closed=-1,missed=0,pick=2
const cards=seats.map(([name,price,reason],index)=>{
  const b=document.createElement('button')
  b.textContent=name+' ¥'+price
  b.onclick=()=>{
    pick=index
    cards.forEach((card,i)=>card.setAttribute('aria-pressed',i===index))
    $('advice').textContent=reason
    if(!start)return
    if(index===closed||price*2>1500){
      missed++
      $('round').textContent=index===closed?'该区已售罄，请选备选区域':'超出预算，请换一个区域'
      return
    }
    const elapsed=(performance.now()-start)/1000
    $('round').textContent='练习完成 · '+elapsed.toFixed(1)+' 秒'
    $('review').textContent='选中'+name+'，剩余 ¥'+(1500-price*2)+'。'+(missed?'调整了 '+missed+' 次。下次先看售罄标记和两人总额。':'一次选中预算内区域。')+' 未生成订单。'
    start=0
    $('play').textContent='再练一次'
  }
  $('blocks').append(b)
  return b
})
$('play').onclick=()=>{
  if(start){
    start=0
    $('play').textContent='开始模拟'
    $('round').textContent='本轮已结束'
    $('advice').textContent='点击区域，查看各区预算和视角。'
  }else{
    closed=pick
    start=performance.now()
    missed=0
    $('round').textContent='模拟开票 · 选一个预算内的可用区域'
    $('play').textContent='停止练习'
    $('advice').textContent='首选区域售罄了，尝试换个区域。'
  }
  $('review').textContent=''
  cards.forEach((b,i)=>{
    b.textContent=seats[i][0]+(start&&i===closed?' 售罄':' ¥'+seats[i][1])
    b.setAttribute('aria-pressed','false')
  })
}
