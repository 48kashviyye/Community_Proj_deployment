// Cache is isolated by API, account ID and email. Never stores passwords or tokens.
const DB_NAME = 'livestock-tracker-v1'
let opened
function db() {
  if (!opened) opened = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore('accounts')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => { opened = null; reject(req.error) }
    req.onblocked = () => { opened = null; reject(new Error('Offline database is blocked.')) }
  })
  return opened
}
async function transact(mode, work) {
  const database = await db()
  return new Promise((resolve, reject) => {
    const tx = database.transaction('accounts', mode)
    const req = work(tx.objectStore('accounts'))
    tx.oncomplete = () => resolve(req.result)
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}
export const readCache = key => transact('readonly', store => store.get(key))
export const saveCache = (key, value) => transact('readwrite', store => store.put(value, key))
export const clearCache = key => transact('readwrite', store => store.delete(key))
