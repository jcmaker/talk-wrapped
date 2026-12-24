// 성능 측정용 합성 대화(Windows txt)를 만든다. 사용: node scripts/make-big.mjs 100000 /tmp/big.txt
import { writeFileSync } from 'node:fs'

const [n = '100000', out = '/tmp/big.txt'] = process.argv.slice(2)
let seed = 42
const rnd = (max) => (seed = (seed * 48271) % 2147483647) % max
const names = ['가온', '나래', '다솜', '라온', '마루', '바다', '새벽', '아라']
const words = '점심 회의 맥주 등산 고양이 주말 영화 커피 버스 택배 운동 야근 여행 사진 치킨 산책 날씨 감기 생일 기차 떡볶이 책 노래 게임 청소 빨래 월급 휴가 면접 이사'.split(' ')
const tails = ['먹자', '어때?', '가자!', '했어 ㅋㅋㅋㅋ', '때문에 힘들다 ㅠㅠ', '좋다', '언제야?', '진짜 최고였어', '보냈어', '생각나네 ㅎㅎ']
const total = Number(n)
const lines = ['성능시험방 님과 카카오톡 대화', '저장한 날짜 : 2026-12-20 10:00:00', '']
const start = Date.UTC(2026, 0, 1)
const step = (353 * 86_400_000) / total
let day = ''
for (let i = 0; i < total; i++) {
  const d = new Date(start + i * step)
  const key = d.toISOString().slice(0, 10)
  if (key !== day) {
    day = key
    lines.push(`--------------- ${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${'일월화수목금토'[d.getUTCDay()]}요일 ---------------`)
  }
  const h = d.getUTCHours()
  const time = `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, '0')}`
  const body = rnd(20) === 0 ? ['사진', '이모티콘', '동영상', 'https://example.com/a'][rnd(4)] : Array.from({ length: 1 + rnd(6) }, () => words[rnd(words.length)]).join(' ') + ' ' + tails[rnd(tails.length)]
  lines.push(`[${names[Math.min(rnd(8), rnd(8))]}] [${time}] ${body}`)
}
writeFileSync(out, lines.join('\r\n'))
