export const emptySnapshot = () => ({animals:[], health_records:[], vaccinations:[], synced_at:null})
export const localToday = () => {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-')
}
export const daysAway = date => Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(localToday() + 'T00:00:00Z')) / 86400000)
export const statusOf = v => v.administered_date ? 'completed' : v.due_date < localToday() ? 'overdue' : v.due_date === localToday() ? 'due_today' : 'scheduled'
export const statusLabel = status => ({completed:'Completed',overdue:'Overdue',due_today:'Due today',scheduled:'Scheduled'}[status] || status)
export const formatDate = value => value ? new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric'}).format(new Date(value.length===10 ? value+'T12:00:00' : value)) : '—'
export const newId = () => crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), x=>x.toString(16).padStart(2,'0')).join('')
export const pendingId = op => 'pending:' + op.data.client_id
export function overlay(snapshot, queue, user) {
  const result = {animals:[...snapshot.animals], health_records:[...snapshot.health_records], vaccinations:[...snapshot.vaccinations]}
  const known = new Map(result.animals.filter(a=>a.client_id).map(a=>[a.client_id,a.id]))
  for (const op of queue) {
    const row = {...op.data,id:pendingId(op),pending:true,author_id:user.id,created_at:new Date().toISOString()}
    if (op.type==='animal') {
      if (known.has(row.client_id)) continue
      known.set(row.client_id,row.id)
      result.animals.push({...row,owner_id:user.id,animal_tag:'Pending sync',vet_id:null})
    } else {
      row.animal_id = op.animal_id ?? known.get(op.animal_client_id)
      const target = op.type==='health_record' ? result.health_records : result.vaccinations
      if (!target.some(r=>r.client_id===row.client_id && r.animal_id===row.animal_id)) target.push(row)
    }
  }
  return result
}
export function makeOperation(type,data,animal) {
  const op={type,data:{...data,client_id:newId()}}
  if (type!=='animal') {
    if (animal.pending) op.animal_client_id=animal.client_id
    else op.animal_id=animal.id
  }
  return op
}
export function discardOperation(queue,id) {
  const target = queue.find(op=>op.data.client_id===id)
  return queue.filter(op=>op.data.client_id!==id && !(target?.type==='animal' && op.animal_client_id===id))
}
export function summarize(records, reminderDays=7) {
  const vs=records.vaccinations
  const pending=vs.filter(v=>!v.administered_date)
  return {
    total_animals:records.animals.length,total_health_records:records.health_records.length,
    completed_vaccinations:vs.length-pending.length,scheduled_vaccinations:pending.length,
    overdue_vaccinations:pending.filter(v=>daysAway(v.due_date)<0).length,
    upcoming_vaccinations:pending.filter(v=>daysAway(v.due_date)>=0 && daysAway(v.due_date)<=reminderDays).length
  }
}
