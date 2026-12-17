import {useState,useRef,useEffect,useCallback} from 'react'
import {request,API_BASE} from './api'
import {readCache,saveCache,clearCache} from './storage'
import {emptySnapshot,overlay,makeOperation,discardOperation} from './model'

const blank = () => ({snapshot:emptySnapshot(),queue:[],dashboard:null,reminders:[]})
export default function useWorkspace(session,onExpired) {
  const key = API_BASE + '|' + session.user.id + '|' + session.user.email
  const [store,setStore]=useState(blank)
  const ref=useRef(store)
  const active=useRef(false), lock=useRef(false)
  const [ready,setReady]=useState(false)
  const [connected,setConnected]=useState(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [storageAvailable,setStorageAvailable]=useState(true)
  const [lastSync,setLastSync]=useState(null)
  const fetchApi=useCallback((path,opts={})=>request(path,{token:session.token,...opts}),[session.token])
  const persist=useCallback(async(next)=>{
    ref.current=next
    if(active.current) setStore(next)
    try { await saveCache(key,next) }
    catch { if(active.current) setStorageAvailable(false); throw new Error('Could not save on this device. Keep this page open and retry sync.') }
  },[key])
  const handleError=useCallback((err)=>{
    if(!active.current)return
    if(err.status===401){onExpired();return}
    if(err.status===0 || err.status>=500)setConnected(false)
    else if(err.status>=400)setConnected(true)
    setError(err.message)
  },[onExpired])

  const refresh=useCallback(async({flush=true}={})=>{
    if(lock.current||!active.current)return false
    lock.current=true;setBusy(true);setError('')
    try {
      if(!navigator.onLine){setConnected(false);return false}
      if(flush && ref.current.queue.length){
        while(ref.current.queue.length){
          const operations=ref.current.queue.slice(0,100)
          const result=await fetchApi('/sync',{method:'POST',data:{operations}})
          // Replace accepted operations with the server snapshot only after the server confirms.
          const snapshot=await fetchApi('/sync')
          const accepted=new Set(result.results.map(r=>r.record.client_id))
          await persist({...ref.current,snapshot,queue:ref.current.queue.filter(op=>!accepted.has(op.data.client_id))})
        }
      }
      const [snapshot,dashboard,reminders]=await Promise.all([fetchApi('/sync'),fetchApi('/dashboard'),fetchApi('/reminders')])
      try{await persist({...ref.current,snapshot,dashboard,reminders})}
      catch(e){setError(e.message)}
      if(active.current){setConnected(true);setLastSync(snapshot.synced_at)}
      return true
    }catch(err){handleError(err);return false}
    finally{lock.current=false;if(active.current)setBusy(false)}
  },[fetchApi,persist,handleError])

  useEffect(()=>{
    active.current=true
    let cancelled=false
    ;(async()=>{
      try{
        const saved=await readCache(key)
        if(cancelled)return
        if(saved){ref.current={...blank(),...saved};setStore(ref.current);setLastSync(saved.snapshot?.synced_at)}
      }catch{if(!cancelled)setStorageAvailable(false)}
      if(cancelled)return
      setReady(true)
      await refresh()
    })()
    const online=()=>refresh()
    const offline=()=>setConnected(false)
    window.addEventListener('online',online);window.addEventListener('offline',offline)
    const timer=setInterval(()=>{if(navigator.onLine)refresh()},45000)
    return()=>{cancelled=true;active.current=false;clearInterval(timer);window.removeEventListener('online',online);window.removeEventListener('offline',offline)}
  },[key,refresh])

  async function create(type,data,animal){
    if(lock.current)throw new Error('Please wait for the current synchronization to finish.')
    const operation=makeOperation(type,data,animal)
    // Use durable queue even while online; retries cannot duplicate client IDs.
    let durable=true
    lock.current=true
    try{await persist({...ref.current,queue:[...ref.current.queue,operation]})}
    catch(err){
      durable=false
      // Data remains in page memory. Try online immediately, do not claim it was saved offline.
      if(!navigator.onLine)throw err
    }finally{lock.current=false}
    const synced=await refresh()
    if(!synced && !durable)throw new Error('Record is in memory only. Keep this page open and retry sync.')
    return synced?'Saved to database':'Saved in local queue. Sync when connected.'
  }
  async function mutate(path,method,data){
    if(lock.current)throw new Error('Please wait for synchronization.')
    if(!navigator.onLine)throw new Error('Editing and deleting existing records requires a connection.')
    lock.current=true;setBusy(true)
    try{
      const result=await fetchApi(path,{method,data})
      setConnected(true)
      return result
    }catch(err){handleError(err);throw err}
    finally{lock.current=false;setBusy(false);await refresh()}
  }
  async function discard(id){
    if(lock.current)throw new Error('Wait for synchronization to finish.')
    await persist({...ref.current,queue:discardOperation(ref.current.queue,id)})
  }
  async function logout(){
    if(ref.current.queue.length && !window.confirm('You have unsynced records. Signing out removes this device’s local cache and unsynced entries. Continue?'))return false
    if(lock.current){setError('Please wait for synchronization before signing out.');return false}
    try{await clearCache(key)}catch{setError('Unable to clear offline cache. Clear this site’s data in your browser.');return false}
    return true
  }
  return {store,records:overlay(store.snapshot,store.queue,session.user),ready,connected,busy,error,storageAvailable,lastSync,refresh,create,mutate,discard,logout,fetchApi}
}
