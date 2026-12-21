import Tesseract from './vendor/tesseract.esm.min.js'
const base=new URL('./vendor/',import.meta.url).href
export async function recognize(file,progress){
  const image=await createImageBitmap(file)
  const scale=Math.min(2,2300/Math.max(image.width,image.height))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(image.width*scale))
  canvas.height=Math.max(1,Math.round(image.height*scale))
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='white'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(image,0,0,canvas.width,canvas.height)
  image.close()
  let worker,timer
  try{
    const job=async()=>{
      worker=await Tesseract.createWorker(['chi_sim','eng'],1,{
        workerPath:base+'worker.min.js',corePath:base,langPath:base.slice(0,-1),
        logger:m=>{if(m.status==='recognizing text')progress(Math.round(m.progress*100))},
        errorHandler:()=>{}
      })
      await worker.setParameters({tessedit_pageseg_mode:'6'})
      return (await worker.recognize(canvas)).data.text.trim()
    }
    return await Promise.race([job(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),90000)})])
  }finally{
    clearTimeout(timer)
    if(worker)await worker.terminate()
  }
}
