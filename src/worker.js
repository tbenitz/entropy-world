import { createMap } from './map.js'
// A cloned map shares references between lots, building index and landmark entries.
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ world: createMap(data) })
  } catch (e) {
    self.postMessage({ error: e.message })
  }
}
