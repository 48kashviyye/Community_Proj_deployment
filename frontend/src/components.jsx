import React,{useEffect,useRef,useState} from 'react'
import {X,CheckCircle2,AlertTriangle,LoaderCircle,PawPrint,WifiOff,Inbox,Search,Camera,QrCode,ImageUp,ScanLine} from 'lucide-react'
import jsQR from 'jsqr'
import {statusLabel} from './model'

export function Logo({light=false}){
  return <div className={'brand '+(light?'brand-light':'')}><div className="brand-mark"><PawPrint size={23} strokeWidth={2.4}/></div><div><strong>Livestock<span>Tracker</span></strong><small>Health & vaccination</small></div></div>
}
export const Button=({children,variant='primary',className='',...props})=><button className={'btn btn-'+variant+' '+className} {...props}>{children}</button>
export const Badge=({status,children})=><span className={'status status-'+(status||'neutral')}><span className="status-dot"/>{children||statusLabel(status)}</span>
export const Empty=({title,detail,action})=><div className="empty"><span className="empty-icon"><Inbox size={28}/></span><h3>{title}</h3><p>{detail}</p>{action}</div>
export const SearchInput=({value,onChange,placeholder='Search…'})=><div className="search-input"><Search size={18}/><input aria-label={placeholder} placeholder={placeholder} value={value} onChange={e=>onChange(e.target.value)}/>{value&&<button aria-label="Clear search" onClick={()=>onChange('')}><X size={15}/></button>}</div>
export const Field=({label,children,hint})=><label className="field"><span>{label}</span>{children}{hint&&<small>{hint}</small>}</label>
export function Modal({title,subtitle,children,onClose}){
  const el=useRef(null),closeRef=useRef(onClose)
  closeRef.current=onClose
  useEffect(()=>{const previous=document.activeElement;el.current?.focus();function key(e){
    if(e.key==='Escape')closeRef.current()
    if(e.key==='Tab'){const focusable=Array.from(el.current?.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]')||[]);if(!focusable.length)return
      const first=focusable[0],last=focusable.at(-1)
      if(e.shiftKey&&(document.activeElement===first||document.activeElement===el.current)){e.preventDefault();last.focus()}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
    }
  }document.addEventListener('keydown',key);const previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.removeEventListener('keydown',key);document.body.style.overflow=previousOverflow;previous?.focus()}},[])
  return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><section ref={el} tabIndex={-1} className="modal" role="dialog" aria-modal="true" aria-label={title}><header><div><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div><button className="icon-btn" onClick={onClose} aria-label="Close dialog"><X/></button></header>{children}</section></div>
}
export function FormModal({title,subtitle,fields,initial,onClose,onSave,submitLabel='Save record'}){
  const [form,setForm]=useState(initial),[working,setWorking]=useState(false),[error,setError]=useState('')
  async function submit(e){e.preventDefault();setWorking(true);setError('');try{await onSave(form);onClose()}catch(err){setError(err.message)}finally{setWorking(false)}}
  return <Modal title={title} subtitle={subtitle} onClose={()=>!working&&onClose()}>
    <form onSubmit={submit} className="modal-form"><div className="form-grid">{fields.map(f=><Field key={f.name} label={f.label+(f.required?' *':'')} hint={f.hint}>
      {f.options?<select aria-label={f.label} required={f.required} value={form[f.name]??''} onChange={e=>setForm({...form,[f.name]:e.target.value})}><option value="">Select…</option>{f.options.map(option=><option key={typeof option==='string'?option:option.value} value={typeof option==='string'?option:option.value}>{typeof option==='string'?option:option.label}</option>)}</select>
      :f.type==='textarea'?<textarea rows={3} maxLength={f.maxLength||5000} value={form[f.name]??''} onChange={e=>setForm({...form,[f.name]:e.target.value})} placeholder={f.placeholder}/>
      :<input type={f.type||'text'} required={f.required} value={form[f.name]??''} maxLength={f.maxLength} min={f.min} max={f.max} step={f.step} placeholder={f.placeholder} onChange={e=>setForm({...form,[f.name]:e.target.value})}/>}
    </Field>)}</div>{error&&<div className="alert error"><AlertTriangle size={17}/>{error}</div>}<footer><Button variant="secondary" type="button" onClick={onClose} disabled={working}>Cancel</Button><Button disabled={working} type="submit">{working&&<LoaderCircle className="spin" size={17}/>} {submitLabel}</Button></footer></form>
  </Modal>
}

export function QRScanner({onDetected,onClose}){
  const video=useRef(null),canvas=useRef(null),stream=useRef(null),raf=useRef(null),running=useRef(false),[error,setError]=useState(''),[scanning,setScanning]=useState(false)
  const callback=useRef(onDetected);callback.current=onDetected
  function stop(){running.current=false;cancelAnimationFrame(raf.current);stream.current?.getTracks().forEach(track=>track.stop());stream.current=null;setScanning(false)}
  useEffect(()=>()=>{running.current=false;cancelAnimationFrame(raf.current);stream.current?.getTracks().forEach(track=>track.stop())},[])
  function scanFrame(){
    if(!running.current)return
    const v=video.current,c=canvas.current
    if(v&&c&&v.readyState>=2&&v.videoWidth){
      c.width=v.videoWidth;c.height=v.videoHeight
      const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(v,0,0)
      const data=ctx.getImageData(0,0,c.width,c.height),code=jsQR(data.data,data.width,data.height)
      if(code){stop();callback.current(code.data);return}
    }
    raf.current=requestAnimationFrame(scanFrame)
  }
  async function camera(){
    setError('');running.current=true
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw new Error('Camera access requires localhost or HTTPS.')
      const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
      if(!running.current){media.getTracks().forEach(t=>t.stop());return}
      stream.current=media;video.current.srcObject=media;await video.current.play();setScanning(true);scanFrame()
    }catch(e){stop();setError(e.message||'Unable to access camera.')}
  }
  async function file(e){
    const photo=e.target.files?.[0];if(!photo)return
    setError('');stop()
    try{
      const bitmap=await createImageBitmap(photo),c=canvas.current
      const ratio=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));c.width=Math.round(bitmap.width*ratio);c.height=Math.round(bitmap.height*ratio)
      const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0,c.width,c.height);bitmap.close()
      const data=ctx.getImageData(0,0,c.width,c.height),code=jsQR(data.data,data.width,data.height)
      if(!code)throw new Error('No readable QR code found. Try a clearer image.')
      callback.current(code.data)
    }catch(err){setError(err.message)}
    e.target.value=''
  }
  return <Modal title="Scan an animal QR code" subtitle="Use your camera or select a saved QR image." onClose={onClose}>
    <div className="scanner"><video ref={video} autoPlay playsInline muted style={{display:scanning?'block':'none'}}/>{!scanning&&<div className="scan-placeholder"><ScanLine size={50}/><p>Position the QR inside the camera frame</p></div>}<canvas ref={canvas} hidden/>
    {error&&<div className="alert error"><AlertTriangle size={17}/>{error}</div>}<div className="split-actions">{scanning?<Button variant="secondary" onClick={stop}>Stop camera</Button>:<Button onClick={camera}><Camera size={17}/> Start camera</Button>}<label className="btn btn-secondary file-button"><ImageUp size={17}/> Upload image<input type="file" accept="image/*" onChange={file}/></label></div></div>
  </Modal>
}
