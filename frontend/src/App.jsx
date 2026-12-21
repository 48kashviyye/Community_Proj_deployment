import React,{useCallback,useEffect,useRef,useState} from 'react'
import {LayoutDashboard,PawPrint,ClipboardPlus,Syringe,ScanLine,CloudUpload,Settings,LogOut,Menu,X,ChevronRight,ShieldCheck,ArrowRight,Wifi,WifiOff,LoaderCircle,CheckCircle2,AlertTriangle,UserRound,Eye,EyeOff,Download,Info,CalendarClock,Stethoscope,LockKeyhole} from 'lucide-react'
import {request} from './api'
import useWorkspace from './useWorkspace'
import {Button,Logo,Field,Modal,FormModal,Badge} from './components'
import {Dashboard,Animals,AnimalDetail,Records,Identify,SyncPage,Settings as SettingsPage,PageHeader} from './pages'
import {localToday,formatDate,statusLabel,statusOf} from './model'

const SESSION='livestock-session-v1'
const pages=[
  ['dashboard','Overview',LayoutDashboard],['animals','Livestock',PawPrint],['health','Health records',ClipboardPlus],['vaccinations','Vaccinations',Syringe],
  ['identify','Identify animal',ScanLine],['sync','Offline & sync',CloudUpload],['settings','Settings',Settings]
]
const navPage=()=>{let value=location.hash.slice(1);return pages.some(p=>p[0]===value)?value:'dashboard'}
const clean=values=>Object.fromEntries(Object.entries(values).map(([key,value])=>[key,value===''?null:key==='weight_kg'?Number(value):value]))
const fieldsAnimal=[
  {name:'name',label:'Animal name',required:true,maxLength:120,placeholder:'e.g. Lakshmi'},
  {name:'species',label:'Species',required:true,maxLength:80,placeholder:'e.g. Cow'},
  {name:'breed',label:'Breed',maxLength:100,placeholder:'e.g. Jersey'},
  {name:'sex',label:'Sex',options:['Female','Male','Unknown']},
  {name:'date_of_birth',label:'Date of birth',type:'date',max:localToday()},
  {name:'rfid',label:'RFID identifier',maxLength:120,placeholder:'e.g. RF-001'},
  {name:'notes',label:'Notes',type:'textarea',placeholder:'Additional information'}
]
const fieldsHealth=[
  {name:'visit_date',label:'Visit date',type:'date',required:true,max:localToday()},
  {name:'weight_kg',label:'Weight (kg)',type:'number',min:0.01,step:'0.01',placeholder:'e.g. 350'},
  {name:'symptoms',label:'Observed symptoms',type:'textarea'},
  {name:'diagnosis',label:'Recorded diagnosis',type:'textarea'},
  {name:'treatment',label:'Recorded treatment',type:'textarea'},
  {name:'medication',label:'Recorded medication',type:'textarea'},
  {name:'notes',label:'Notes',type:'textarea'}
]
const fieldsVaccine=[
  {name:'vaccine_name',label:'Vaccine / appointment name',required:true,maxLength:150},
  {name:'due_date',label:'Scheduled date',type:'date',required:true},
  {name:'administered_date',label:'Administered date',type:'date',max:localToday()},
  {name:'next_due_date',label:'Next due date (reference)',type:'date',hint:'Create a separate appointment to track the next dose.'},
  {name:'notes',label:'Notes',type:'textarea'}
]

function Auth({onAuth,authMessage}){
  const [mode,setMode]=useState('login'),[role,setRole]=useState('farmer'),[name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[show,setShow]=useState(false),[phone,setPhone]=useState(''),[optIn,setOptIn]=useState(false),[error,setError]=useState(authMessage||''),[working,setWorking]=useState(false),[health,setHealth]=useState(null)
  useEffect(()=>{let alive=true;const check=()=>request('/health').then(()=>{if(alive)setHealth(true)}).catch(()=>{if(alive)setHealth(false)});check();let timer=setInterval(check,10000);return()=>{alive=false;clearInterval(timer)}},[])
  async function submit(e){
    e.preventDefault();setWorking(true);setError('')
    try{
      const data=mode==='login'?{email,password}:{name,email,password,role,phone:phone||null,sms_opt_in:optIn}
      const result=await request('/auth/'+(mode==='login'?'login':'register'),{method:'POST',data})
      onAuth(result)
    }catch(e){setError(e.message)}finally{setWorking(false)}
  }
  return <main className="auth-layout">
    <section className="auth-story"><Logo light/><div className="auth-story-inner"><div className="auth-emblem"><ShieldCheck size={59} strokeWidth={1.3}/><span><PawPrint size={30}/></span></div><h1>Healthier herds.<br/><em>Better records.</em></h1><p>One place to manage your livestock, health history and vaccination appointments.</p><div className="auth-pillars"><div><PawPrint size={22}/><span>Individual animal profiles</span></div><div><CalendarClock size={22}/><span>Upcoming vaccination reminders</span></div><div><ScanLine size={22}/><span>QR & RFID identification</span></div></div></div><div className="auth-footer"><ShieldCheck size={16}/> Farmer & veterinarian workspace</div></section>
    <section className="auth-workspace"><div className="mobile-brand"><Logo/></div><div className="auth-box"><div className="connection-preview"><Badge status={health===true?'active':health===false?'overdue':'pending'}>{health===true?'Backend connected':health===false?'Backend unavailable':'Checking backend…'}</Badge></div><h2>{mode==='login'?'Welcome back':'Create your account'}</h2><p>{mode==='login'?'Sign in to access your livestock workspace.':'Choose your role and register to get started.'}</p>
      <form className="auth-form" onSubmit={submit}>{mode==='register'&&<><div className="role-picker"><button type="button" className={role==='farmer'?'selected':''} onClick={()=>setRole('farmer')}><PawPrint size={22}/><span>Farmer</span></button><button type="button" className={role==='veterinarian'?'selected':''} onClick={()=>setRole('veterinarian')}><Stethoscope size={22}/><span>Veterinarian</span></button></div><Field label="Full name"><input required maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" autoComplete="name"/></Field></>}
      <Field label="Email address"><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email"/></Field><Field label="Password"><div className="password-field"><input type={show?'text':'password'} required minLength={mode==='register'?8:undefined} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter password" autoComplete={mode==='login'?'current-password':'new-password'}/><button type="button" aria-label={show?'Hide password':'Show password'} onClick={()=>setShow(!show)}>{show?<EyeOff size={19}/>:<Eye size={19}/>}</button></div></Field>
      {mode==='register'&&<><Field label="Phone (optional)" hint="Include country code, e.g. +91…"><input value={phone} onChange={e=>setPhone(e.target.value)} type="tel" placeholder="+91"/></Field><label className="checkbox-line"><input type="checkbox" checked={optIn} onChange={e=>setOptIn(e.target.checked)}/> Receive SMS reminders</label></>}
      {error&&<div className="alert error"><AlertTriangle size={18}/>{error}</div>}<Button type="submit" className="full" disabled={working}>{working?<LoaderCircle size={18} className="spin"/>:null}{mode==='login'?'Sign in':'Create account'}<ArrowRight size={19}/></Button></form>
      <div className="auth-switch">{mode==='login'?"Don't have an account?":"Already have an account?"} <button onClick={()=>{setMode(mode==='login'?'register':'login');setError('')}}>{mode==='login'?'Register':'Sign in'}</button></div>
      {health===false&&<div className="note"><Info size={17}/> Start your Flask backend on port 5000, then try again.</div>}
      <div className="auth-privacy"><LockKeyhole size={16}/> Your account only accesses owned or assigned livestock.</div></div></section>
  </main>
}
function QRDialog({animal,workspace,onClose,notify}){
  const [url,setUrl]=useState(''),[error,setError]=useState('')
  useEffect(()=>{let alive=true,objectUrl;workspace.fetchApi('/animals/'+animal.id+'/qr',{blob:true}).then(blob=>{objectUrl=URL.createObjectURL(blob);if(alive)setUrl(objectUrl);else URL.revokeObjectURL(objectUrl)}).catch(err=>{if(alive)setError(err.message)});return()=>{alive=false;if(objectUrl)URL.revokeObjectURL(objectUrl)}},[animal.id,workspace.fetchApi])
  return <Modal title={animal.name+' — QR identification'} subtitle="Scan this QR code to open the animal's digital profile." onClose={onClose}><div className="qr-content">{error?<div className="alert error">{error}</div>:url?<img src={url} alt={'QR code for '+animal.name}/>:<LoaderCircle className="spin" size={36}/>}<code>{animal.animal_tag}</code>{url&&<a className="btn btn-primary" href={url} download={animal.name.replace(/[^a-zA-Z0-9_-]/g,'_')+'_QR.png'}><Download size={18}/> Download PNG</a>}<Button variant="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(animal.animal_tag);notify('Animal tag copied.')}catch{notify('Copy failed. Select the tag text manually.','error')}}}>Copy animal tag</Button></div></Modal>
}
function Workspace({session,onLogout,onExpired,onUser}){
  const workspace=useWorkspace(session,onExpired),user=session.user
  const requestedAnimalId = new URLSearchParams(window.location.search).get('animal')
  const qrHandled = useRef(false)
  const [page,setPage]=useState(navPage),[mobile,setMobile]=useState(false),[selected,setSelected]=useState(null),[modal,setModal]=useState(null),[toast,setToast]=useState(null)
  const notify=useCallback((text,type='success')=>setToast({text,type,id:Date.now()}),[])
  const close=useCallback(()=>setModal(null),[])
  useEffect(()=>{if(!toast)return;let id=setTimeout(()=>setToast(null),4500);return()=>clearTimeout(id)},[toast])
  const navigate=useCallback(p=>{setPage(p);setMobile(false);if(p!=='detail')setSelected(null);location.hash=p==='detail'?'animals':p;window.scrollTo({top:0,behavior:'instant'})},[])
  useEffect(()=>{function change(){setPage(p=>p==='detail'&&location.hash==='#animals'?p:navPage());setMobile(false)}window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change)},[])
  
  useEffect(() => {
    if (!workspace.ready || !requestedAnimalId || qrHandled.current) return

    qrHandled.current = true

    // Remove the QR parameter after retrieving it.
    window.history.replaceState(
      {},
      '',
      window.location.pathname + window.location.hash
    )

    if (!/^\d+$/.test(requestedAnimalId)) {
      notify('Invalid animal QR link.', 'error')
      return
    }

    let active = true

    workspace.fetchApi('/animals/' + requestedAnimalId)
      .then(animal => {
        if (!active) return

        setSelected(animal)
        setPage('detail')
        setMobile(false)
        location.hash = 'animals'
        window.scrollTo({ top: 0, behavior: 'instant' })
      })
      .catch(error => {
        if (active) {
          notify('Could not open animal profile: ' + error.message, 'error')
          navigate('animals')
        }
      })

    return () => {
      active = false
    }
  }, [workspace.ready, workspace.fetchApi, requestedAnimalId, notify, navigate])

  const selectedAnimal=selected&&(workspace.records.animals.find(a=>a.id===selected.id||(selected.client_id&&a.client_id===selected.client_id))||null)
  const actions={
    details:a=>{setSelected(a);navigate('detail');if(!workspace.records.animals.some(x=>x.id===a.id))workspace.refresh()},
    animal:a=>setModal({kind:'animal',animal:a}),
    health:(a,r)=>setModal({kind:'health',animal:a,record:r}),
    vaccine:(a,r)=>setModal({kind:'vaccine',animal:a,record:r}),
    qr:a=>setModal({kind:'qr',animal:a}),
    assign:a=>setModal({kind:'assign',animal:a}),
    complete:(a,r)=>setModal({kind:'complete',animal:a,record:r}),
    viewRecord:(kind,r,a)=>setModal({kind:'view',recordKind:kind,animal:a,record:r}),
    removeAnimal:a=>setModal({kind:'delete',animal:a}),
    removeRecord:(kind,a,r)=>setModal({kind:'delete',recordKind:kind,animal:a,record:r})
  }
  const logout=async()=>{if(await workspace.logout())onLogout()}
  async function saveForm(form){
    const {kind,animal,record}=modal
    let payload=clean(form),target=animal
    if(!target && kind!=='animal'){target=workspace.records.animals.find(a=>String(a.id)===String(form.animal_id));delete payload.animal_id;if(!target)throw new Error('Select an animal.')}
    let result
    if(kind==='animal'){
      if(animal){await workspace.mutate('/animals/'+animal.id,'PATCH',payload);result='Animal details updated.'}
      else result=await workspace.create('animal',payload)
    }else if(kind==='health'||kind==='vaccine'){
      const recordPath='/animals/'+target.id+'/'+(kind==='health'?'health-records':'vaccinations')
      if(record){await workspace.mutate(recordPath+'/'+record.id,'PATCH',payload);result='Record updated.'}
      else result=await workspace.create(kind==='health'?'health_record':'vaccination',payload,target)
    }else if(kind==='assign'){
      await workspace.mutate('/animals/'+animal.id+'/veterinarian','PUT',{email:payload.email});result=payload.email?'Veterinarian assigned.':'Veterinarian unassigned.'
    }else if(kind==='complete'){
      await workspace.mutate('/animals/'+animal.id+'/vaccinations/'+record.id,'PATCH',payload);result='Vaccination marked administered.'
    }
    notify(result)
  }
  async function deleteRecord(){
    const {animal,recordKind,record}=modal
    const path='/animals/'+animal.id+(record?'/'+(recordKind==='health'?'health-records':'vaccinations')+'/'+record.id:'')
    await workspace.mutate(path,'DELETE')
    notify(record?'Record deleted.':'Animal and its related records deleted.')
    if(!record)navigate('animals')
  }
  const currentNav=pages.find(p=>p[0]===(page==='detail'?'animals':page))
  function renderModal(){
    if(!modal)return null
    const {kind,animal,record,recordKind}=modal
    if(kind==='qr')return <QRDialog animal={animal} workspace={workspace} onClose={close} notify={notify}/>
    if(kind==='delete')return <ConfirmDelete animal={animal} record={record} onClose={close} onDelete={deleteRecord}/>
    if(kind==='view'){const list=recordKind==='health'?[['Visit date',formatDate(record.visit_date)],['Weight',record.weight_kg!=null?record.weight_kg+' kg':'—'],['Symptoms',record.symptoms],['Diagnosis',record.diagnosis],['Treatment',record.treatment],['Medication',record.medication],['Notes',record.notes]]:[['Vaccine',record.vaccine_name],['Scheduled date',formatDate(record.due_date)],['Administered date',formatDate(record.administered_date)],['Next due date',formatDate(record.next_due_date)],['Status',statusLabel(statusOf(record))],['SMS submitted',formatDate(record.reminder_sent_at)],['Notes',record.notes]]
      return <Modal title={recordKind==='health'?'Health record':'Vaccination record'} subtitle={animal?.name||''} onClose={close}><div className="record-detail-list">{list.map(([key,value])=><div key={key}><span>{key}</span><strong>{value||'—'}</strong></div>)}</div><div className="dialog-footer"><Button variant="secondary" onClick={close}>Close</Button></div></Modal>}
    if(kind==='assign')return <FormModal title="Assign veterinarian" subtitle="Enter the registered veterinarian’s email. Leave it blank to remove the assignment." fields={[{name:'email',label:'Veterinarian email',type:'email',placeholder:'vet@example.com'}]} initial={{email:''}} onClose={close} onSave={saveForm} submitLabel="Save assignment"/>
    if(kind==='complete')return <FormModal title="Record vaccination administration" subtitle={record.vaccine_name+' · '+animal.name} fields={[{name:'administered_date',label:'Actual administration date',type:'date',required:true,max:localToday()},{name:'next_due_date',label:'Next due date (optional)',type:'date'}]} initial={{administered_date:localToday(),next_due_date:record.next_due_date||''}} onClose={close} onSave={saveForm} submitLabel="Mark administered"/>
    const base=kind==='animal'?fieldsAnimal:kind==='health'?fieldsHealth:fieldsVaccine
    const fields=kind!=='animal'&&!animal?[{name:'animal_id',label:'Animal',required:true,options:workspace.records.animals.map(a=>({value:a.id,label:a.name+' · '+a.species}))},...base]:base
    const data=record||(kind==='animal'?animal:null)||{}
    const defaults={visit_date:localToday(),due_date:localToday()}
    const initial=Object.fromEntries(fields.map(f=>[f.name,data[f.name]??defaults[f.name]??'']))
    const title=kind==='animal'?(animal?'Edit livestock':'Register livestock'):kind==='health'?(record?'Edit health record':'Add health record'):(record?'Edit vaccination':'Schedule vaccination')
    return <FormModal title={title} subtitle={animal&&kind!=='animal'?animal.name+' · '+animal.species:kind==='vaccine'?'Enter the appointment from your veterinary records.':undefined} fields={fields} initial={initial} onClose={close} onSave={saveForm} submitLabel={kind==='animal'?'Save animal':'Save record'}/>
  }
  return <div className="app-shell">
    {mobile&&<div className="mobile-overlay" onClick={()=>setMobile(false)}/>}
    <aside className={'sidebar '+(mobile?'mobile-open':'')}><Logo light/><div className="workspace-label">WORKSPACE</div><nav aria-label="Main navigation">{pages.map(([id,label,Icon])=><button key={id} onClick={()=>navigate(id)} className={(page===id||(page==='detail'&&id==='animals')?'active':'')}><Icon size={20}/><span>{label}</span>{id==='sync'&&workspace.store.queue.length>0&&<span className="nav-count">{workspace.store.queue.length}</span>}</button>)}</nav><div className="sidebar-bottom"><div className="sidebar-account"><div className="account-avatar">{user.name.slice(0,1).toUpperCase()}</div><div><strong>{user.name}</strong><span>{user.role}</span></div></div><button className="nav-logout" onClick={logout}><LogOut size={18}/> Sign out</button><div className="sidebar-foot">Livestock Health Tracker</div></div></aside>
    <div className="app-main"><header className="topbar"><div className="breadcrumb"><button className="icon-btn mobile-menu" aria-label="Open navigation" onClick={()=>setMobile(true)}><Menu/></button><span>Workspace</span><ChevronRight size={16}/><strong>{currentNav?.[1]||'Livestock'}</strong></div><div className="topbar-right"><button className="connection-button" onClick={()=>navigate('sync')}><span className={'connection-dot '+(workspace.connected?'online':'offline')}/>{workspace.connected?'Connected':workspace.connected===null?'Checking…':'Offline'}</button><button className="header-profile" aria-label="Account settings" onClick={()=>navigate('settings')}><span>{user.name.slice(0,1).toUpperCase()}</span><div><strong>{user.name}</strong><small>{user.role}</small></div></button></div></header>
      <main className="content">
      {!workspace.ready?<section className="loading panel"><LoaderCircle className="spin" size={28}/> Loading livestock records…</section>:<>
        {workspace.connected===false&&<div className="alert offline-alert"><WifiOff size={19}/><span>Backend unavailable. Viewing cached records; new entries can be queued locally.</span><Button variant="secondary" onClick={()=>workspace.refresh()} disabled={workspace.busy}>Retry</Button></div>}
        {!workspace.storageAvailable&&<div className="alert error"><AlertTriangle size={19}/> Browser storage is unavailable. Offline entries may not persist.</div>}
        {workspace.error&&<div className="alert error"><AlertTriangle size={19}/><span>{workspace.error}</span>{workspace.store.queue.length>0&&<button className="text-btn" onClick={()=>navigate('sync')}>Review queue</button>}</div>}
        {workspace.connected===null&&workspace.busy&&<div className="loading-line"><LoaderCircle size={16} className="spin"/> Connecting to your database…</div>}
        {page==='dashboard'&&<Dashboard workspace={workspace} user={user} actions={actions} navigate={navigate}/>}
        {page==='animals'&&<Animals workspace={workspace} user={user} actions={actions}/>}
        {page==='detail'&&<AnimalDetail animal={selectedAnimal} workspace={workspace} user={user} actions={actions} onBack={()=>navigate('animals')}/>}
        {(page==='health'||page==='vaccinations')&&<Records key={page} kind={page==='health'?'health':'vaccine'} workspace={workspace} user={user} actions={actions}/>}
        {page==='identify'&&<Identify workspace={workspace} actions={actions}/>}
        {page==='sync'&&<SyncPage workspace={workspace} notify={notify}/>}
        {page==='settings'&&<SettingsPage user={user} workspace={workspace} onUser={onUser} notify={notify}/>}
      </> }
      <footer className="app-footer"><span>Livestock Tracker</span><span>{workspace.lastSync?'Last synchronized '+new Date(workspace.lastSync).toLocaleString('en-IN'):'Not yet synchronized'}</span></footer>
      </main>
    </div>{renderModal()}{toast&&<div className={'toast '+toast.type} role="status">{toast.type==='error'?<AlertTriangle size={21}/>:<CheckCircle2 size={21}/>}<span>{toast.text}</span><button className="icon-btn" onClick={()=>setToast(null)} aria-label="Dismiss message"><X size={18}/></button></div>}</div>
}
function ConfirmDelete({animal,record,onDelete,onClose}){
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  return <Modal title={record?'Delete this record?':'Delete '+animal.name+'?'} subtitle={record?'This action permanently deletes the selected record.':'This permanently deletes the animal and its health and vaccination history.'} onClose={()=>!busy&&onClose()}><div className="confirm-content"><div className="alert error"><AlertTriangle size={19}/> This action cannot be undone.</div>{error&&<div className="alert error">{error}</div>}</div><div className="dialog-footer"><Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button><Button variant="danger" disabled={busy} onClick={async()=>{setBusy(true);try{await onDelete();onClose()}catch(e){setError(e.message)}finally{setBusy(false)}}}>{busy?'Deleting…':'Delete permanently'}</Button></div></Modal>
}
export default function App(){
  const [session,setSession]=useState(()=>{try{return JSON.parse(sessionStorage.getItem(SESSION))}catch{return null}}),[message,setMessage]=useState('')
  const onAuth=useCallback(value=>{sessionStorage.setItem(SESSION,JSON.stringify(value));setSession(value);setMessage('');location.hash='dashboard'},[])
  const onLogout=useCallback(()=>{sessionStorage.removeItem(SESSION);setSession(null);setMessage('');location.hash=''},[])
  const onExpired=useCallback(()=>{sessionStorage.removeItem(SESSION);setSession(null);setMessage('Your session expired. Sign in again to synchronize saved local entries.')},[])
  const onUser=useCallback(user=>setSession(prev=>{const next={...prev,user};sessionStorage.setItem(SESSION,JSON.stringify(next));return next}),[])
  return session?<Workspace key={session.user.id+'-'+session.user.email} session={session} onLogout={onLogout} onExpired={onExpired} onUser={onUser}/>:<Auth onAuth={onAuth} authMessage={message}/>
}
