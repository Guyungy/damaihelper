import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
rmSync('_site',{force:true,recursive:true})
mkdirSync('_site/site/vendor',{recursive:true})
for(const page of ['index.html','planner.html']) copyFileSync(page,'_site/'+page)
for (const name of readdirSync('site')) {
  if (/\.(css|mjs|svg|png|txt)$/.test(name)) copyFileSync('site/'+name, '_site/site/'+name)
}
const vendor = (source,name=source.split('/').pop()) =>
  copyFileSync('node_modules/'+source,'_site/site/vendor/'+name)
for(const f of ['tesseract.min.js','worker.min.js']) {
  vendor('tesseract.js/dist/'+f)
  vendor('tesseract.js/dist/'+f+'.LICENSE.txt')
}
for (const prefix of ['','simd-']) vendor('tesseract.js-core/tesseract-core-'+prefix+'lstm.wasm.js')
for (const lang of ['eng','chi_sim']) vendor('@tesseract.js-data/'+lang+'/4.0.0_best_int/'+lang+'.traineddata.gz')
vendor('tesseract.js/LICENSE.md','tesseract-license.txt')
vendor('tesseract.js-core/LICENSE','core-license.txt')
vendor('tesseract.js/dist/tesseract.esm.min.js')
