import { buildReport, chatInfo } from './aggregate/index.ts'
import { parseFiles } from './parse/index.ts'
import { type OnProgress, type ParsedChat, ParseError, type WorkerRequest, type WorkerResponse } from './types.ts'

// 대화 원문은 이 Worker 메모리에만 있다. 메인 스레드로는 집계 결과만 나간다.
let chat: ParsedChat | null = null
const send = (msg: WorkerResponse) => self.postMessage(msg)
const progress =
  (phase: 'parse' | 'count'): OnProgress =>
  (ratio) =>
    send({ type: 'progress', phase, ratio })

/** 메모리에 통째로 올리므로 상한을 둔다. 텍스트 10만 메시지가 보통 5~10MB다 */
const MAX_BYTES = 500 * 1024 * 1024

async function load(files: File[]): Promise<void> {
  chat = null
  if (files.reduce((n, f) => n + f.size, 0) > MAX_BYTES) throw new ParseError('too-large')
  const raw = []
  for (const [i, f] of files.entries()) {
    send({ type: 'progress', phase: 'read', ratio: i / files.length })
    raw.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })
  }
  chat = parseFiles(raw, progress('parse'))
  send({ type: 'ready', info: chatInfo(chat) })
}

self.addEventListener('message', (e: MessageEvent<WorkerRequest>) => {
  const run = async () => {
    if (e.data.type === 'load') return load(e.data.files)
    const report = chat && buildReport(chat, e.data.year, progress('count'))
    if (!report) throw new ParseError('no-messages')
    send({ type: 'report', report })
  }
  run().catch((err: unknown) => send({ type: 'error', code: err instanceof ParseError ? err.code : 'crash' }))
})
