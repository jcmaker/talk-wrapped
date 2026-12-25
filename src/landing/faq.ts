interface Item { q: string; a: string; source?: true }

export const SOURCE_URL = 'https://github.com/jcmaker/talk-wrapped'
export const SOURCE_NOTE = '코드로 직접 확인할 수 있습니다.'
/** 화면에 보이는 답 전체. source가 있으면 저장소 링크가 뒤에 붙는다 */
export const answer = ({ a, source }: Item) => (source ? `${a} ${SOURCE_NOTE}` : a)

/** 홈의 자주 묻는 질문. 화면(Landing)과 구조화 데이터(prerender)가 같은 글을 쓴다 */
export const FAQ: Item[] = [
  {
    q: '대화가 서버로 가나요?',
    a: '아니요. 파일을 읽고 세는 일은 모두 이 브라우저 안에서 합니다. 서버는 방문이나 분석 완료 같은 정해진 이름의 횟수만 세고, 방문과 분석 완료에는 유입 경로나 기기 종류, 파일 형식과 크기를 구간으로만 붙입니다. 대화 내용·이름·파일은 받지 않습니다.',
    source: true,
  },
  {
    q: 'AI에 대화를 올리나요?',
    a: '아니요. AI 모델을 쓰지 않습니다. 메시지 수, 시간, 단어를 정해진 규칙으로 세기만 하고, 외부 분석 도구도 붙이지 않았습니다.',
  },
  {
    q: '어떤 파일을 넣나요?',
    a: '메신저의 ‘대화 내보내기’로 만든 .txt나 .csv 파일, 또는 그것이 든 .zip 파일입니다. Android, iPhone, Windows, Mac에서 내보낸 파일을 읽습니다.',
  },
  {
    q: '가입이나 앱 설치가 필요한가요?',
    a: '아니요. 무료이고 로그인도 없습니다. 파일이 없어도 샘플로 먼저 볼 수 있습니다.',
  },
  {
    q: '결과를 공유하면 무엇이 보이나요?',
    a: '이름, 숫자 통계, 자주 쓴 단어, 칭호가 보입니다. 대화 원문은 담기지 않고, 이름은 가리고 보낼 수 있습니다. 링크를 가진 사람은 누구나 볼 수 있으니 톡방 사람들의 동의를 받고 공유해 주세요.',
  },
]
