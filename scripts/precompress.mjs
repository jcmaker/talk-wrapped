// Caddy file_server의 `precompressed br gzip`이 읽을 .br/.gz를 만든다.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { brotliCompressSync, gzipSync } from 'node:zlib'

const files = readdirSync('dist', { recursive: true }).filter((f) => /\.(html|js|css|svg|json|txt|xml|webmanifest)$/.test(f))
for (const f of files) {
  const path = join('dist', f)
  const raw = readFileSync(path)
  if (raw.length < 512) continue
  writeFileSync(`${path}.br`, brotliCompressSync(raw))
  writeFileSync(`${path}.gz`, gzipSync(raw, { level: 9 }))
}
console.log(`precompressed ${files.length} files`)
