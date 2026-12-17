import {test} from 'node:test'
import assert from 'node:assert/strict'
import {overlay,emptySnapshot,discardOperation,makeOperation,summarize,localToday,statusOf} from '../src/model.js'
test('pending animal and dependent health record are visible locally',()=>{
  const queue=[{type:'animal',data:{client_id:'a',name:'Lakshmi',species:'Cow'}},{type:'health_record',animal_client_id:'a',data:{client_id:'h',visit_date:localToday()}}]
  const view=overlay(emptySnapshot(),queue,{id:1})
  assert.equal(view.animals[0].id,'pending:a')
  assert.equal(view.health_records[0].animal_id,'pending:a')
  assert.equal(summarize(view).total_health_records,1)
  assert.equal(discardOperation(queue,'a').length,0)
})
test('replayed offline entries are not duplicated in snapshot',()=>{
  const base={...emptySnapshot(),animals:[{id:1,client_id:'a',name:'Lakshmi'}],health_records:[{id:2,animal_id:1,client_id:'h'}]}
  const queue=[{type:'animal',data:{client_id:'a',name:'Lakshmi'}},{type:'health_record',animal_client_id:'a',data:{client_id:'h'}}]
  const result=overlay(base,queue,{id:1})
  assert.equal(result.animals.length,1)
  assert.equal(result.health_records.length,1)
})
test('vaccination date status and counts',()=>{
  const records={...emptySnapshot(),vaccinations:[{due_date:localToday()},{due_date:'2000-01-01'},{due_date:'2000-01-01',administered_date:'2000-01-01'}]}
  assert.equal(statusOf(records.vaccinations[0]),'due_today')
  assert.equal(summarize(records).upcoming_vaccinations,1)
  assert.equal(summarize(records).overdue_vaccinations,1)
  assert.equal(summarize(records).completed_vaccinations,1)
})
test('new operations use stable client IDs and correct animal reference',()=>{
  const op=makeOperation('animal',{name:'Gauri',species:'Goat'})
  assert.ok(op.data.client_id)
  assert.equal(makeOperation('health_record',{}, {id:2}).animal_id,2)
  assert.equal(makeOperation('vaccination',{}, {pending:true,client_id:op.data.client_id}).animal_client_id,op.data.client_id)
})
