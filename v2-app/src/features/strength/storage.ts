let opened: Promise<IDBDatabase> | undefined
function database() {
  return (opened ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('health-os-strength', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('records')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => {
      opened = undefined
      reject(request.error)
    }
  }))
}
async function access<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await database()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction('records', mode),
      request = run(tx.objectStore('records'))
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = () => reject(tx.error)
    tx.onerror = () => reject(tx.error)
  })
}
export const put = (key: string, value: unknown) => access('readwrite', (s) => s.put(value, key))
export const get = <T>(key: string) => access<T | undefined>('readonly', (s) => s.get(key))
export const remove = (key: string) => access('readwrite', (s) => s.delete(key))
export const keys = () => access('readonly', (s) => s.getAllKeys())
export async function purgeStrength(owner?: string) {
  if (typeof indexedDB === 'undefined') return
  const db = await database()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('records', 'readwrite')
    const cursor = tx.objectStore('records').openCursor()
    cursor.onsuccess = () => {
      const c = cursor.result
      if (!c) return
      if (!owner || !String(c.key).startsWith(owner + '/')) c.delete()
      c.continue()
    }
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
  })
}

// A response in another tab can arrive after a newer local edit was queued.
export async function removeIfUnchanged(key: string, expected: unknown) {
  const db = await database()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction('records', 'readwrite')
    const store = tx.objectStore('records')
    const request = store.get(key)
    request.onsuccess = () => {
      if (JSON.stringify(request.result) === JSON.stringify(expected)) store.delete(key)
    }
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
  })
}
