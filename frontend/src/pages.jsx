import React,{useEffect,useState} from 'react'
import {ArrowRight,ArrowLeft,Plus,PawPrint,ClipboardPlus,Syringe,CalendarClock,AlertCircle,CheckCircle2,ChevronRight,UserRound,ScanLine,Download,Search,Settings2,CloudUpload,CloudOff,RefreshCw,Trash2,Edit3,QrCode,Stethoscope,ShieldCheck,Wifi,Info,MoreHorizontal,Phone,Mail} from 'lucide-react'
import {Button,Badge,Empty,SearchInput,Field,Modal,QRScanner} from './components'
import {formatDate,daysAway,statusOf,summarize,localToday} from './model'

export const animalName=(records,id)=>records.animals.find(a=>String(a.id)===String(id))?.name||'Unknown animal'
export function PageHeader({title,description,actions}){return <div className="page-heading"><div><h1>{title}</h1><p>{description}</p></div>{actions&&<div className="heading-actions">{actions}</div>}</div>}
export const AnimalAvatar=({animal,size='normal'})=><div className={'animal-avatar '+size}><PawPrint size={size==='large'?29:21}/></div>
const VaccinationStatus=({v})=>v.pending?<Badge status="pending">Pending sync</Badge>:<Badge status={statusOf(v)}/>
export function Dashboard({workspace,user,actions,navigate}){
  const {records,store,connected}=workspace
  const stats=connected&&store.dashboard&&!store.queue.length?store.dashboard:summarize(records)
  const reminders=connected&&store.dashboard&&!store.queue.length?store.reminders:records.vaccinations.filter(v=>!v.administered_date&&daysAway(v.due_date)<=7).map(v=>({...v,animal_name:animalName(records,v.animal_id)}))
  const upcoming=[...reminders].sort((a,b)=>a.due_date.localeCompare(b.due_date)).slice(0,5)
  const finished=stats.completed_vaccinations, pending=stats.scheduled_vaccinations, overdue=stats.overdue_vaccinations
  const activePending=Math.max(0,pending-overdue),total=finished+pending
  const completion=total?Math.round(finished/total*100):0
  const cards=[['Livestock',stats.total_animals,PawPrint,'green','animals'],['Health records',stats.total_health_records,ClipboardPlus,'blue','health'],['Upcoming vaccinations',stats.upcoming_vaccinations,CalendarClock,'amber','vaccinations'],['Overdue vaccinations',overdue,AlertCircle,'red','vaccinations']]
  return <>
    <PageHeader title="Farm health overview" description="Monitor animal health, records and upcoming vaccination appointments." actions={<Button variant="secondary" onClick={()=>workspace.refresh()} disabled={workspace.busy}><RefreshCw size={17} className={workspace.busy?'spin':''}/> Refresh</Button>}/>
    <div className="welcome"><div className="welcome-content"><div className="welcome-date"><CalendarClock size={16}/>{new Intl.DateTimeFormat('en-IN',{dateStyle:'full'}).format(new Date())}</div><h2>Welcome back, {user.name.split(' ')[0]}.</h2><p>{user.role==='farmer'?'Keep your livestock records organized and vaccination appointments on track.':'Review assigned livestock and maintain their health records.'}</p><div className="welcome-actions">{user.role==='farmer'&&<Button onClick={()=>actions.animal()}><Plus size={19}/> Register animal</Button>}<Button variant="light" onClick={()=>navigate('identify')}><ScanLine size={18}/> Identify animal</Button></div></div><div className="welcome-art" aria-hidden="true"><div className="orbit one"/><div className="orbit two"/><div className="art-card"><ShieldCheck size={75} strokeWidth={1.15}/><span><PawPrint size={24}/></span></div></div></div>
    <div className="stat-grid">{cards.map(([label,value,Icon,theme,page])=><button key={label} className="stat-card" onClick={()=>navigate(page)}><div className={'stat-icon '+theme}><Icon size={22}/></div><span className="stat-arrow"><ChevronRight size={19}/></span><strong>{value}</strong><span>{label}</span></button>)}</div>
    <div className="dashboard-grid">
      <section className="panel chart-panel"><div className="panel-heading"><div><h2>Vaccination progress</h2><p>All recorded vaccination appointments</p></div><Syringe size={21} className="muted"/></div><div className="chart-body"><div className="donut" role="img" aria-label={completion+' percent completed'} style={{background:total?'conic-gradient(#238564 0 '+(finished/total*100)+'%, #edb458 '+(finished/total*100)+'% '+((finished+activePending)/total*100)+'%, #d66560 '+((finished+activePending)/total*100)+'% 100%)':'#e6ebe6'}}><div><strong>{completion}%</strong><span>Completed</span></div></div><div className="legend"><div><i className="green-dot"/> Completed <strong>{finished}</strong></div><div><i className="amber-dot"/> Scheduled <strong>{activePending}</strong></div><div><i className="red-dot"/> Overdue <strong>{overdue}</strong></div><div className="legend-total">Total <strong>{total}</strong></div></div></div><button className="text-btn" onClick={()=>navigate('vaccinations')}>View vaccination schedule <ArrowRight size={16}/></button></section>
      <section className="panel"><div className="panel-heading"><div><h2>Upcoming & overdue</h2><p>{connected?'Reminders from the backend':'Local estimate · 7-day window'}</p></div><CalendarClock size={21} className="muted"/></div>{upcoming.length?<div className="reminder-list">{upcoming.map(v=><button key={v.id} className="reminder-row" onClick={()=>navigate('vaccinations')}><span className={'date-chip '+(daysAway(v.due_date)<0?'late':'')}><strong>{new Date(v.due_date+'T12:00:00').getDate()}</strong><small>{new Date(v.due_date+'T12:00:00').toLocaleString('en-IN',{month:'short'})}</small></span><span className="reminder-info"><strong>{v.vaccine_name}</strong><span>{v.animal_name||animalName(records,v.animal_id)}</span></span><VaccinationStatus v={v}/></button>)}</div>:<Empty title="You're all caught up" detail="No upcoming or overdue appointments."/>}<button className="text-btn" onClick={()=>navigate('vaccinations')}>View all appointments <ArrowRight size={16}/></button></section>
    </div>
    <section className="panel recent"><div className="panel-heading"><div><h2>Recently registered livestock</h2><p>Your latest accessible animals</p></div><button className="text-btn" onClick={()=>navigate('animals')}>View all <ArrowRight size={16}/></button></div>{records.animals.length?<div className="recent-list">{[...records.animals].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))).slice(0,4).map(a=><button className="recent-animal" key={a.id} onClick={()=>actions.details(a)}><AnimalAvatar animal={a}/><span><strong>{a.name}</strong><small>{a.species}{a.breed?' · '+a.breed:''}</small></span><ChevronRight size={17}/></button>)}</div>:<Empty title="No livestock yet" detail={user.role==='farmer'?'Register your first animal to start tracking health.':'Ask a farmer to assign their animals to your account.'}/>}</section>
  </>
}

export function Animals({workspace,user,actions}){
  const [search,setSearch]=useState(''),[species,setSpecies]=useState('all')
  const animals=workspace.records.animals
  const speciesList=[...new Set(animals.map(a=>a.species))].sort()
  const q=search.trim().toLowerCase()
  const filtered=animals.filter(a=>(species==='all'||species===a.species)&&[a.name,a.species,a.breed,a.rfid,a.animal_tag].some(x=>String(x||'').toLowerCase().includes(q)))
  return <><PageHeader title="Livestock" description="Register and manage animals you own or have been assigned." actions={user.role==='farmer'&&<Button onClick={()=>actions.animal()}><Plus size={18}/> Register animal</Button>}/>
    <div className="toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search name, tag or RFID"/><select aria-label="Filter species" value={species} onChange={e=>setSpecies(e.target.value)}><option value="all">All species</option>{speciesList.map(s=><option key={s}>{s}</option>)}</select><span className="results-count">{filtered.length} animal{filtered.length===1?'':'s'}</span></div>
    {filtered.length?<div className="animal-grid">{filtered.map(a=><article className="animal-card" key={a.id}><div className="animal-card-top"><AnimalAvatar size="large" animal={a}/><div className="animal-title"><h2>{a.name}</h2><p>{a.species}{a.breed?' · '+a.breed:''}</p></div>{a.pending?<Badge status="pending">Pending</Badge>:<Badge status="active">Registered</Badge>}</div><div className="animal-meta"><div><span>Animal tag</span><strong title={a.animal_tag}>{a.animal_tag}</strong></div><div><span>RFID</span><strong>{a.rfid||'Not assigned'}</strong></div><div><span>Sex</span><strong>{a.sex||'—'}</strong></div></div><div className="animal-card-actions"><Button variant="secondary" onClick={()=>actions.details(a)}>View records <ChevronRight size={16}/></Button><button className="icon-btn bordered" disabled={a.pending||!workspace.connected} onClick={()=>actions.qr(a)} aria-label={'Show QR for '+a.name}><QrCode size={21}/></button></div></article>)}</div>:<section className="panel"><Empty title={animals.length?'No matching animals':'No animals registered'} detail={animals.length?'Try another search or species.':user.role==='farmer'?'Your registered livestock will appear here.':'Ask an owner to assign an animal to you.'} action={user.role==='farmer'&&!animals.length&&<Button onClick={()=>actions.animal()}><Plus size={17}/> Register first animal</Button>}/></section>}
  </>
}

export function AnimalDetail({animal,workspace,user,actions,onBack}){
  if(!animal)return <><Button variant="secondary" onClick={onBack}><ArrowLeft size={17}/> Livestock</Button><Empty title="Animal no longer available" detail="Return to the livestock list."/></>
  const owner=animal.owner_id===user.id, online=workspace.connected&&!animal.pending
  const health=workspace.records.health_records.filter(r=>String(r.animal_id)===String(animal.id))
  const vaccines=workspace.records.vaccinations.filter(r=>String(r.animal_id)===String(animal.id))
  return <><button className="back-btn" onClick={onBack}><ArrowLeft size={17}/> Back to livestock</button><PageHeader title={animal.name} description={animal.species+(animal.breed?' · '+animal.breed:'')} actions={<>{owner&&online&&<Button variant="secondary" onClick={()=>actions.animal(animal)}><Edit3 size={16}/> Edit details</Button>}{online&&<Button onClick={()=>actions.qr(animal)}><QrCode size={18}/> Animal QR</Button>}</>}/>
    <section className="panel animal-profile"><AnimalAvatar size="large" animal={animal}/><div className="profile-grid">{[['Animal tag',animal.animal_tag],['RFID',animal.rfid],['Sex',animal.sex],['Date of birth',formatDate(animal.date_of_birth)],['Veterinarian',animal.vet_id?'Assigned (ID '+animal.vet_id+')':'Not assigned'],['Notes',animal.notes]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value||'—'}</strong></div>)}</div>{owner&&online&&<div className="profile-actions"><Button variant="secondary" onClick={()=>actions.assign(animal)}><Stethoscope size={17}/> Assign veterinarian</Button><Button variant="danger" onClick={()=>actions.removeAnimal(animal)}><Trash2 size={16}/> Delete animal</Button></div>}</section>
    <section className="panel"><div className="panel-heading"><div><h2>Health history</h2><p>{health.length} records</p></div><Button onClick={()=>actions.health(animal)}><Plus size={17}/> Add record</Button></div><HealthTable rows={health} workspace={workspace} user={user} actions={actions} hideAnimal/></section>
    <section className="panel"><div className="panel-heading"><div><h2>Vaccinations</h2><p>{vaccines.length} appointments</p></div><Button onClick={()=>actions.vaccine(animal)}><Plus size={17}/> Schedule</Button></div><VaccineTable rows={vaccines} workspace={workspace} user={user} actions={actions} hideAnimal/></section>
  </>
}
function RecordActions({row,animal,workspace,user,onEdit,onDelete,onView,extra}){
  const allowDelete=animal?.owner_id===user.id||row.author_id===user.id
  return <div className="table-actions">{onView&&<button className="icon-btn" aria-label="View record" title="View record" onClick={onView}><Info size={18}/></button>}{!row.pending&&workspace.connected&&onEdit&&<button className="icon-btn" aria-label="Edit record" title="Edit record" onClick={onEdit}><Edit3 size={17}/></button>}{extra}{!row.pending&&allowDelete&&workspace.connected&&<button className="icon-btn danger-icon" aria-label="Delete record" title="Delete record" onClick={onDelete}><Trash2 size={17}/></button>}{row.pending&&<Badge status="pending">Pending</Badge>}</div>
}
export function HealthTable({rows,workspace,user,actions,hideAnimal=false}){
  if(!rows.length)return <Empty title="No health records" detail="Recorded visits and observations will appear here."/>
  return <div className="table-scroll"><table><thead><tr>{!hideAnimal&&<th>Animal</th>}<th>Visit date</th><th>Observation / diagnosis</th><th>Weight</th><th>Actions</th></tr></thead><tbody>{[...rows].sort((a,b)=>b.visit_date.localeCompare(a.visit_date)).map(r=>{
    const a=workspace.records.animals.find(a=>String(a.id)===String(r.animal_id)),edit=a&&(a.owner_id===user.id||r.author_id===user.id)
    return <tr key={r.id}>{!hideAnimal&&<td><button className="record-link" onClick={()=>a&&actions.details(a)}>{a?.name||'Unknown'}</button><small>{a?.species}</small></td>}<td>{formatDate(r.visit_date)}</td><td className="wide-cell">{r.diagnosis||r.symptoms||r.notes||'Routine visit'}<small>{r.treatment||r.medication||''}</small></td><td>{r.weight_kg==null?'—':r.weight_kg+' kg'}</td><td><RecordActions row={r} animal={a} workspace={workspace} user={user} onView={()=>actions.viewRecord('health',r,a)} onEdit={edit?()=>actions.health(a,r):null} onDelete={()=>actions.removeRecord('health',a,r)}/></td></tr>
  })}</tbody></table></div>
}
export function VaccineTable({rows,workspace,user,actions,hideAnimal=false}){
  if(!rows.length)return <Empty title="No vaccination records" detail="Add a veterinarian-confirmed appointment to begin tracking."/>
  return <div className="table-scroll"><table><thead><tr>{!hideAnimal&&<th>Animal</th>}<th>Vaccine</th><th>Due date</th><th>Status</th><th>Actions</th></tr></thead><tbody>{[...rows].sort((a,b)=>a.due_date.localeCompare(b.due_date)).map(r=>{
    const a=workspace.records.animals.find(a=>String(a.id)===String(r.animal_id))
    return <tr key={r.id}>{!hideAnimal&&<td><button className="record-link" onClick={()=>a&&actions.details(a)}>{a?.name||'Unknown'}</button><small>{a?.species}</small></td>}<td className="wide-cell"><strong>{r.vaccine_name}</strong>{r.administered_date&&<small>Administered {formatDate(r.administered_date)}</small>}</td><td>{formatDate(r.due_date)}</td><td><VaccinationStatus v={r}/></td><td><RecordActions row={r} animal={a} workspace={workspace} user={user} onView={()=>actions.viewRecord('vaccine',r,a)} onEdit={()=>actions.vaccine(a,r)} onDelete={()=>actions.removeRecord('vaccine',a,r)} extra={!r.pending&&!r.administered_date&&workspace.connected&&<button className="icon-btn success-icon" title="Mark administered" aria-label="Mark administered" onClick={()=>actions.complete(a,r)}><CheckCircle2 size={19}/></button>}/></td></tr>
  })}</tbody></table></div>
}
export function Records({kind,workspace,user,actions}){
  const isHealth=kind==='health', [search,setSearch]=useState(''),[filter,setFilter]=useState('all')
  const rows=isHealth?workspace.records.health_records:workspace.records.vaccinations
  const filtered=rows.filter(r=>(filter==='all'||(isHealth?String(r.animal_id)===filter:statusOf(r)===filter))&&[animalName(workspace.records,r.animal_id),r.vaccine_name,r.symptoms,r.diagnosis,r.notes].some(v=>String(v||'').toLowerCase().includes(search.toLowerCase())))
  return <><PageHeader title={isHealth?'Health records':'Vaccinations'} description={isHealth?'View recorded examinations, observations and treatment history.':'Schedule appointments and track recorded vaccination status.'} actions={<Button disabled={!workspace.records.animals.length} onClick={()=>isHealth?actions.health():actions.vaccine()}><Plus size={18}/> {isHealth?'Add health record':'Schedule vaccination'}</Button>}/><div className="toolbar"><SearchInput value={search} onChange={setSearch} placeholder={isHealth?'Search animal or observation':'Search animal or vaccine'}/><select value={filter} onChange={e=>setFilter(e.target.value)} aria-label={isHealth?'Filter animal':'Filter status'}><option value="all">{isHealth?'All animals':'All statuses'}</option>{isHealth?workspace.records.animals.map(a=><option key={a.id} value={a.id}>{a.name}</option>):[['scheduled','Scheduled'],['due_today','Due today'],['overdue','Overdue'],['completed','Completed']].map(([k,v])=><option value={k} key={k}>{v}</option>)}</select><span className="results-count">{filtered.length} records</span></div><section className="panel records-panel">{isHealth?<HealthTable rows={filtered} workspace={workspace} user={user} actions={actions}/>:<VaccineTable rows={filtered} workspace={workspace} user={user} actions={actions}/>}</section>{!isHealth&&<div className="note"><Info size={18}/> Dates and vaccine names are entered from veterinary records. A next due date is a reference; schedule a new appointment for that date to receive an additional reminder.</div>}</>
}

export function Identify({workspace,actions}){
  const [mode,setMode]=useState('tag'),[value,setValue]=useState(''),[scan,setScan]=useState(false),[result,setResult]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[cached,setCached]=useState(false)
    
  async function lookup(newValue=value,newMode=mode){
    const input = newValue.trim()

    setError('')
    setResult(null)
    setCached(false)

    if (!input) {
      setError('Enter an animal tag or RFID value.')
      return
    }

    setBusy(true)

    try {
      let qrAnimalId = null

      try {
        const scannedUrl = new URL(input)
        if (scannedUrl.origin === window.location.origin) {
          qrAnimalId = scannedUrl.searchParams.get('animal')
        }
      } catch {}

      if (qrAnimalId) {
        if (!/^\d+$/.test(qrAnimalId)) {
          throw new Error('Invalid animal QR code.')
        }

        if (!navigator.onLine || workspace.connected === false) {
          const local = workspace.records.animals.find(
            a => String(a.id) === qrAnimalId && !a.pending
          )

          if (!local) {
            throw new Error('Animal not found in local cache. Connect to the backend.')
          }

          setCached(true)
          setResult(local)
        } else {
          setResult(await workspace.fetchApi('/animals/' + qrAnimalId))
        }

      } else if (!navigator.onLine || workspace.connected === false) {
        const local = workspace.records.animals.find(
          a => !a.pending &&
          (newMode === 'tag' ? a.animal_tag : a.rfid) === input
        )

        if (!local) {
          throw new Error('Animal not found in local cache. Connect to search the backend.')
        }

        setCached(true)
        setResult(local)

      } else {
        setResult(await workspace.fetchApi(
          '/animals/lookup?' + newMode + '=' + encodeURIComponent(input)
        ))
      }

    } catch(e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return <><PageHeader title="Identify livestock" description="Find an accessible animal by its unique QR tag or RFID identifier."/><div className="identify-grid"><section className="panel identify-panel"><div className="identify-icon"><ScanLine size={31}/></div><h2>Animal lookup</h2><div className="tabs"><button className={mode==='tag'?'active':''} onClick={()=>{setMode('tag');setValue('');setResult(null);setError('')}}><QrCode size={17}/> QR / Tag</button><button className={mode==='rfid'?'active':''} onClick={()=>{setMode('rfid');setValue('');setResult(null);setError('')}}><ScanLine size={17}/> RFID</button></div><form onSubmit={e=>{e.preventDefault();lookup()}}><Field label={mode==='tag'?'Animal identification tag':'RFID identifier'} hint={mode==='rfid'?'Enter a tag read from your compatible device, or type it manually.':'Scan or enter the unique LST- tag.'}><input value={value} onChange={e=>setValue(e.target.value)} placeholder={mode==='tag'?'LST-…':'RF-001'} required/></Field><Button className="full" disabled={busy}><Search size={17}/> {busy?'Searching…':'Find animal'}</Button></form>{mode==='tag'&&<Button variant="secondary" className="full" onClick={()=>setScan(true)}><QrCode size={18}/> Scan QR code / image</Button>}{error&&<div className="alert error">{error}</div>}</section><section className="panel lookup-result"><h2>Lookup result</h2>{result?<><div className="animal-card-top"><AnimalAvatar animal={result} size="large"/><div><h3>{result.name}</h3><p>{result.species} · {result.breed||'Breed not recorded'}</p></div></div><div className="profile-grid"><div><span>Tag</span><strong>{result.animal_tag}</strong></div><div><span>RFID</span><strong>{result.rfid||'—'}</strong></div></div>{cached&&<Badge status="pending">Cached record</Badge>}<Button onClick={()=>actions.details(result)}>Open animal record <ArrowRight size={17}/></Button></>:<Empty title="Ready to identify" detail="Use the lookup form to find an animal in your records."/>}</section></div>{scan&&<QRScanner onClose={()=>setScan(false)} onDetected={code=>{setScan(false);setMode('tag');setValue(code);lookup(code,'tag')}}/>}</>
}

export function SyncPage({workspace,notify}){
  const {store,connected,busy}=workspace
  return <><PageHeader title="Offline & sync" description="Review local records and synchronize new entries with the Flask database." actions={<Button onClick={async()=>{const ok=await workspace.refresh();notify(ok?'All accessible records refreshed.':'Sync not completed. Check connection and queue.')}} disabled={busy}><RefreshCw size={18} className={busy?'spin':''}/> Sync now</Button>}/><div className="sync-cards"><article className="panel sync-card"><div className="stat-icon green"><Wifi size={23}/></div><h3>{connected?'Backend connected':connected===null?'Checking connection':'Backend unavailable'}</h3><p>{connected?'New records synchronize automatically.':'New entries can be queued on this device.'}</p></article><article className="panel sync-card"><div className="stat-icon amber"><CloudUpload size={23}/></div><h3>{store.queue.length} pending</h3><p>Offline creates waiting to upload.</p></article><article className="panel sync-card"><div className="stat-icon blue"><RefreshCw size={23}/></div><h3>Last successful sync</h3><p>{workspace.lastSync?new Date(workspace.lastSync).toLocaleString('en-IN'):'Not yet synchronized'}</p></article></div><section className="panel"><div className="panel-heading"><div><h2>Pending entries</h2><p>Do not clear browser data until they are synchronized.</p></div></div>{store.queue.length?<div className="queue-list">{store.queue.map(op=><div key={op.data.client_id} className="queue-row"><div className="stat-icon amber"><CloudUpload size={20}/></div><div><strong>{op.data.name||op.data.vaccine_name||'Health observation'}</strong><p>{op.type.replace('_',' ')} · Waiting to sync</p></div><Button variant="danger" disabled={busy} onClick={async()=>{if(window.confirm('Discard this local entry? Related pending records for this animal will also be discarded.')){try{await workspace.discard(op.data.client_id);notify('Local entry discarded.')}catch(e){notify(e.message,'error')}}}}><Trash2 size={16}/> Discard</Button></div>)}</div>:<Empty title="No unsynced records" detail="Your local queue is empty."/>}</section><div className="note"><Info size={18}/> Offline support covers new animal, health and vaccination records. Existing records can only be edited or deleted online. The production build also supports reopening the cached app in the same signed-in tab.</div></>
}

export function Settings({user,workspace,onUser,notify}){
  const [name,setName]=useState(user.name),[phone,setPhone]=useState(user.phone||''),[opt,setOpt]=useState(user.sms_opt_in),[working,setWorking]=useState(false),[error,setError]=useState('')
  async function save(e){e.preventDefault();setWorking(true);setError('');try{const updated=await workspace.mutate('/auth/me','PATCH',{name,phone:phone||null,sms_opt_in:opt});onUser(updated);notify('Profile saved.')}catch(e){setError(e.message)}finally{setWorking(false)}}
  return <><PageHeader title="Account settings" description="Manage your profile and reminder preferences."/><div className="settings-grid"><section className="panel settings-form"><div className="panel-heading"><div><h2>Profile details</h2><p>Update your contact details.</p></div><UserRound size={21}/></div><form onSubmit={save}><Field label="Full name"><input required value={name} maxLength={120} onChange={e=>setName(e.target.value)}/></Field><Field label="Email address"><input value={user.email} disabled/></Field><Field label="Account role"><input value={user.role} disabled/></Field><Field label="Phone number" hint="International format, e.g. +919876543210."><input type="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+91…"/></Field><label className="checkbox-line"><input type="checkbox" checked={opt} onChange={e=>setOpt(e.target.checked)}/><span>Opt in to SMS vaccination reminders</span></label>{error&&<div className="alert error">{error}</div>}<Button disabled={working||!workspace.connected}>Save preferences</Button></form></section><section className="panel sms-info"><div className="stat-icon green"><Phone size={22}/></div><h2>SMS reminders</h2><p>When enabled and a valid phone number is saved, the backend reminder worker checks eligible upcoming and overdue vaccinations.</p><div className="note"><Info size={18}/> Real SMS delivery requires configured Twilio credentials and a running reminder worker. The website does not send SMS directly.</div><h3>Account access</h3><p>Farmers can assign registered veterinarian accounts to individual animals. This prototype does not independently verify veterinary credentials.</p></section></div></>
}
