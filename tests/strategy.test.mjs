import {test} from 'node:test'
import assert from 'node:assert/strict'
import {infer,rank,config} from '../site/strategy.mjs'
const sample={mode:'close',rates:[380,480,680,880],count:2,budget:1500}
test('local intent classification, ambiguity and unknown texts',()=>{
  assert.equal(infer('两个人，预算 1500 元。想离舞台近一点。').id,'close')
  assert.equal(infer('两张票，能进场就行').id,'saver')
  assert.equal(infer('想看全景，预算一千').id,'middle')
  assert.equal(infer('开抢时间'),null)
  assert.equal(infer('前区优先低价优先'),null)
})
test('stock, budget and ticket limit take precedence over preference',()=>{
  assert.deepEqual(rank(sample),[680,480,380])
  assert.deepEqual(rank({...sample,sold:[680]}),[480,380])
  assert.deepEqual(rank({...sample,budget:500}),[])
  assert.deepEqual(rank({...sample,mode:'saver'}),[380,480,680])
  assert.throws(()=>rank({...sample,limit:1}))
  assert.throws(()=>rank({...sample,rates:[480,0]}))
})
test('export only the reviewed target, ordered choices and schedule',()=>{
  const input={...sample,order:rank(sample),sessions:'2 1',dates:'1 3',sale:'2027-04-01T10:00',url:'https://detail.damai.cn/item.htm?id=123'}
  const result=config(input)
  assert.deepEqual(result.accounts.local.target.priorities,{date:[1,3],session:[2,1],prices:[680,480,380]})
  assert.deepEqual(result.strategy,{auto_strike:true,strike_time:input.sale})
  assert.throws(()=>config({...input,url:'https://detail.damai.cn.fake.org/path'}))
  assert.throws(()=>config({...input,sessions:'0'}))
  assert.throws(()=>config({...input,dates:'3 / 2'}))
})
