import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import './index.css'

// 파일을 받지 않는 화면에 떨어뜨려도 브라우저가 그 파일을 열어 결산을 덮지 않게 한다. 받는 것은 useFilePicker가 한다
for (const type of ['dragover', 'drop'] as const)
  addEventListener(type, (e) => {
    if (e.dataTransfer?.types.includes('Files')) e.preventDefault()
  })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
