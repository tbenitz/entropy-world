const version = 1
let database
async function db() {
  if (!database)
    database = new Promise((resolve, reject) => {
      const r = indexedDB.open('entropy-alder', version)
      r.onupgradeneeded = () => r.result.createObjectStore('cities')
      r.onerror = () => reject(r.error)
      r.onsuccess = () => resolve(r.result)
    })
  return database
}
export async function read(name = 'autosave') {
  try {
    const d = await db()
    const data = await new Promise((ok, no) => {
      const req = d.transaction('cities').objectStore('cities').get(name)
      req.onsuccess = () => ok(req.result)
      req.onerror = () => no(req.error)
    })
    if (data) return data
  } catch {}
  try {
    const fallback = JSON.parse(localStorage.getItem('entropy-v1-' + name))
    if (fallback) return fallback
  } catch {}
  if (name !== 'autosave' && navigator.storage?.getDirectory) {
    try {
      const dir = await navigator.storage.getDirectory()
      const copy = await dir.getFileHandle('entropy-' + name + '.json')
      return JSON.parse(await (await copy.getFile()).text())
    } catch {}
  }
}
export async function write(state, name = 'autosave') {
  const text = JSON.stringify(state)
  let saved = false
  try {
    const d = await db()
    await new Promise((ok, no) => {
      const tx = d.transaction('cities', 'readwrite')
      tx.objectStore('cities').put(state, name)
      tx.oncomplete = ok
      tx.onerror = () => no(tx.error)
      tx.onabort = () => no(tx.error)
    })
    saved = true
  } catch {
    try {
      localStorage.setItem('entropy-v1-' + name, text)
      saved = true
    } catch {}
  }
  if (name !== 'autosave' && navigator.storage?.getDirectory) {
    try {
      const directory = await navigator.storage.getDirectory()
      const handle = await directory.getFileHandle('entropy-' + name + '.json', { create: true }),
        file = await handle.createWritable()
      await file.write(text)
      await file.close()
      saved = true
    } catch {}
  }
  return saved
}
export function download(blob, name) {
  const el = document.createElement('a')
  el.href = URL.createObjectURL(blob)
  el.download = name
  el.click()
  setTimeout(() => URL.revokeObjectURL(el.href), 20000)
}
