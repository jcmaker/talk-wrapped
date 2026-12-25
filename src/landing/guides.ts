import type { Device } from './inApp.ts'

/**
 * 기기별 내보내기 절차. 카카오 고객센터 도움말 "대화 내용을 저장하고 싶어요"에 적힌 메뉴 이름을 그대로 쓴다(2026-12-25 확인).
 * https://cs.kakao.com/helps_html/1073209354?locale=ko
 * 홈에도 나오는 글이므로 메신저 이름을 적지 않는다(docs/adr/0017).
 */
export const GUIDES: { id: Device; label: string; steps: string[]; note: string }[] = [
  {
    id: 'android',
    label: 'Android',
    steps: ['채팅방 메뉴(≡) → 설정(톱니바퀴)', '대화내용 내보내기 → ‘텍스트만 보내기’', '내 메일로 보낸 뒤, 첨부 파일을 이 기기에 저장'],
    note: '보낼 앱을 고르는 화면에 파일 앱이나 드라이브가 보이면 거기에 바로 저장해도 됩니다.',
  },
  {
    id: 'iphone',
    label: 'iPhone',
    steps: ['채팅방 메뉴(≡) → 설정(톱니바퀴)', '대화내용 내보내기 → ‘텍스트 메시지만 보내기’', '내 메일로 보낸 뒤, 첨부 파일을 이 기기에 저장'],
    note: '공유 화면에 ‘파일에 저장’이 보이면 그걸로 바로 저장해도 됩니다. 파일이 여러 개면 모두 고르고, zip이면 풀지 말고 그대로 올려 주세요.',
  },
  {
    id: 'windows',
    label: 'PC',
    steps: ['채팅방 메뉴(≡) → 대화 내용', '대화 내보내기', '저장된 .txt 파일 확인'],
    note: 'Windows 기준입니다. 채팅방에서 Ctrl+S를 눌러도 됩니다.',
  },
  {
    id: 'mac',
    label: 'Mac',
    steps: ['채팅방 메뉴(≡) → 채팅방 설정', '대화 내용 관리 → 대화 내용 저장', '텍스트 파일로 저장'],
    note: '.csv 파일로 저장되어도 그대로 올리면 됩니다. 엑셀로 열어 다시 저장하면 날짜가 깨질 수 있어요.',
  },
]
