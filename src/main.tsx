import { StrictMode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import './index.css'
import { takeTag } from './visit.ts'

// 파일을 받지 않는 화면에 떨어뜨려도 브라우저가 그 파일을 열어 결산을 덮지 않게 한다. 받는 것은 useFilePicker가 한다
for (const type of ['dragover', 'drop'] as const)
  addEventListener(type, (e) => {
    if (e.dataTransfer?.types.includes('Files')) e.preventDefault()
  })

takeTag()
const root = document.getElementById('root')!
// 빌드 때 넣어 둔 첫 화면(src/prerender.tsx)이 공유받은 결산보다 먼저 보이지 않게 한다
if (location.hash.startsWith('#r=')) root.replaceChildren()
// 첫 칠보다 먼저 끝내야 정적 화면과 앱 화면이 두 번 칠해지지 않는다
flushSync(() =>
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
)
