import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readNotice, prices, proposal, instant, calendar } from '../site/planner.mjs'

test('100 synthetic typed notices: 4 date styles × 5 prices × 5 counts',()=>{
  for (const sep of ['年','/','-','.']) for (const price of [100,380,480,680,1280]) for (let n=1;n<=5;n++){
    const date=sep==='年'?'2028年2月29日':['2028','02','29'].join(sep)
    const out=readNotice('演出名称：测试\n开票时间：'+date+' 09:05\n演出时间：2028年4月7日 19:30\n票档 '+price+' 元\n每单限购 '+n+' 张')
    assert.deepEqual(out.sale,['2028-02-29T09:05'])
    assert.deepEqual(out.show,['2028-04-07T19:30'])
    assert.equal(out.limit,n)
    assert.deepEqual(out.prices,[price])
    assert.equal(out.title,'测试')
  }
})
test('unknown OCR labels remain unassigned',()=>{
  const a=readNotice('壮 出 时 间 : 2027 年 04 月 17 日 19:30\n开票 时 间 : 2027 年 03 月 08 日 18:00')
  assert.deepEqual(a.sale,['2027-03-08T18:00'])
  assert.deepEqual(a.unknown,['2027-04-17T19:30'])
  assert.deepEqual(a.show,[])
})
test('conflicts are not automatically resolved',()=>{
  const a=readNotice('开票 2028年4月3日12:00\n调整开票 2028年4月3日 18:00\n票价 480，680，880 元')
  assert.equal(a.sale.length,2)
  assert.ok(a.problems.length)
  assert.deepEqual(a.prices,[880,680,480])
  assert.equal(readNotice('开票 3月1日18:00').sale.length,0)
  assert.equal(instant('2027-02-29T09:08'),null)
})
test('budget, fallback and unavailable price',()=>{
  const r=prices('480 / 680 / 880 / 1,080 / 480')
  assert.deepEqual(r,[1080,880,680,480])
  assert.deepEqual(proposal(r,2,1500),{price:680,backup:480,total:1360,shortfall:0})
  assert.equal(proposal(r,2,1500,480).total,960)
  assert.equal(proposal(r,3,1300).shortfall,140)
})
test('calendar encodes UTC, two alarms, escaped user input and folded lines',()=>{
  const ics=calendar([{title:'演出'.repeat(50)+'\r\nX-TEST:1,;',sale:'2028-05-06T00:05',id:'a1'}])
  assert.match(ics,/DTSTART:20280505T160500Z/)
  assert.equal(ics.match(/BEGIN:VALARM/g).length,2)
  assert.doesNotMatch(ics,/\nX-TEST/)
  assert.ok(ics.split('\r\n').every(s=>Buffer.byteLength(s)<=75))
})
test('Star is optional and links only to the project',()=>{
  for (const f of ['index.html','web/index.html','web-ui/src/App.tsx','README.md']){
    const text=readFileSync(f,'utf8')
    assert.match(text,/https:\/\/github.com\/Guyungy\/damaihelper/)
    assert.match(text,/Star/)
    assert.doesNotMatch(text,/\/user\/starred\//)
  }
})
test('same-day time change retains both original and revised time',()=>{
  assert.deepEqual(readNotice('开票时间从2027年3月8日 12:00调整至同日18:00').sale,['2027-03-08T12:00','2027-03-08T18:00'])
})
