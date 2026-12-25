// 안내 페이지(/guide)의 유일한 스크립트. 열린 횟수 하나만 센다
import { track } from './events.ts'

track('guide_open')
