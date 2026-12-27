import { createRequire } from 'node:module'
import { resolve, dirname } from 'node:path'
const three = dirname(createRequire(import.meta.url).resolve('three'))
import { readFileSync as read, readdirSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'
const assets = {}
for (let file of readdirSync('assets').filter((n) => n.endsWith('.glb'))) {
  const b = read('assets/' + file)
  const gltf = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)))
  if (gltf.asset.generator !== 'bob') throw Error('Unrecognized GLB ' + file)
  assets[file.slice(0, -4)] = gzipSync(b, { level: 9 }).toString('base64')
}
const worker = await build({
  entryPoints: ['src/worker.js'],
  write: false,
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'chrome113',
})
const bundle = await build({
  entryPoints: ['src/main.js'],
  write: false,
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'chrome113',
  legalComments: 'none',
  define: {
    __MAP_WORKER__: JSON.stringify(worker.outputFiles[0].text),
    __ASSETS__: JSON.stringify(assets),
  },
})
const page = read('src/shell.html', 'utf8')
  .replace('/*styles*/', () => read('src/main.css', 'utf8'))
  .replace('/*application*/', () => bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
writeFileSync(
  'index.html',
  page + '\n<!-- Three.js\n' + read(resolve(three, '../LICENSE'), 'utf8') + '-->\n',
)
console.log('Standalone page', page.length, 'characters')
