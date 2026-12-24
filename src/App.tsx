import Result from './card/Result.tsx'
import { saveSlide } from './card/saveSlide.ts'
import { ErrorScreen } from './landing/ErrorScreen.tsx'
import Landing from './landing/Landing.tsx'
import { Loading } from './landing/Loading.tsx'
import { YearPicker } from './landing/YearPicker.tsx'
import Story from './story/Story.tsx'

// 조립 단계에서 채운다. 지금은 계약이 맞물리는지만 확인한다.
export const parts = { Result, saveSlide, ErrorScreen, Landing, Loading, YearPicker, Story }

export function App() {
  return <Landing onFiles={() => {}} onSample={() => {}} />
}
