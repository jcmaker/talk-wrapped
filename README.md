# Talk Wrapped — 우리 톡방 연말결산

메신저 "대화 내보내기" 파일을 올리면 그 톡방의 1년을 스토리로 돌려보고 카드로 저장하는 정적 웹 서비스.
카카오와 무관한 비공식 서비스다.

## 원칙

- **대화는 브라우저 밖으로 나가지 않는다.** 백엔드·DB·LLM·분석 도구가 없다. 파싱과 집계는 Web Worker에서 하고, CSP(`connect-src 'none'`, `form-action 'none'`)로 전송 통로를 막는다. e2e가 업로드 후 요청 내용을 검사한다.
- 공유 링크는 **집계 결과만** 주소의 `#` 뒤에 담는다. `#` 뒤는 서버로 전송되지 않는다. 원문 인용은 담지 않는다.
- **이름 가리기는 허용 목록으로 막는다.** 단어는 `src/share/plainWords.ts`에 있는 흔한 말만 남긴다. 이름을 골라 지우는 방식은 모르는 이름을 놓친다.
- 저장·공유하는 이미지에는 대화 원문을 넣지 않는다. 화면의 "가장 긴 메시지"만 원문 앞부분을 보여 준다.
- 파일만으로 확정할 수 없는 줄은 조용히 넘기지 않는다. 파서가 `notes`에 세어 결산 전에 알린다.
- 실제 대화 파일은 커밋하지 않는다. `tests/fixtures`는 전부 합성 데이터다.

## 개발

```sh
npm ci
npm run dev
npm run check   # 타입 검사 + lint + 단위 테스트 + 프로덕션 빌드
npx playwright install chromium webkit
npm run e2e     # 프로덕션 빌드를 preview로 띄워 검사
E2E_BASE_URL=https://주소 npm run e2e   # 이미 떠 있는 서버 검사
```

## 구조

| 경로 | 역할 |
|---|---|
| `src/core/types.ts` | 모듈 경계 계약(메시지, 리포트, 슬라이드, Worker 프로토콜) |
| `src/core/parse` | 내보내기 파일 → `ParsedChat` |
| `src/core/aggregate` | `ParsedChat` → `Report` |
| `src/share` | 공유 링크 인코딩·검증, 이름 가리기 |
| `src/story` | `Report` → 슬라이드 문구, 스토리 플레이어 |
| `src/card` | canvas 결산 카드, 이미지 저장·공유 |
| `src/landing` | 랜딩, 내보내기 안내, 오류 화면 |
| `Caddyfile` | 보안·캐시 헤더의 단일 원천(`vite preview`도 읽는다) |

공유 링크의 필드 순서를 바꾸면 `src/share/link.ts`의 `VERSION`을 올린다.

## 지원하는 내보내기 형식

카카오는 형식을 문서로 공개하지 않는다. 공개된 파서와 파일 구조를 대조해 확정했다(2026-12 기준).

| 기기 | 파일 | 메시지 줄 |
|---|---|---|
| Mac | `.csv` | `2026-04-16 09:45:29,"이름","내용"` (삭제된 메시지는 날짜·이름이 빈 행) |
| Windows | `.txt` | 날짜선 아래 `[이름] [오전 9:45] 내용`, 24시간제 `[이름] [13:45] 내용` |
| Android | `.txt` | `2026년 4월 16일 오전 9:45, 이름 : 내용` |
| iPhone | `.txt`(긴 대화는 여러 개), `.zip` | `2026. 4. 16. 오전 9:45, 이름 : 내용` |

영어 앱의 대응 형식과 구형 Android(`오후 10:50, 2011년 11월 6일, …`)도 읽는다.

## 배포 (Railway)

루트 `Dockerfile`이 빌드한 파일을 Caddy가 서비스한다. Railpack 정적 사이트 대신 Dockerfile을 쓰는 이유는 보안 헤더, 해시 에셋 404, 미리 압축한 brotli를 한 파일에서 고정하고 CI에서 같은 컨테이너를 검사하기 위해서다.

```sh
railway link              # 처음이면 railway init --name talk-wrapped 후 railway add --service web
railway config plan       # .railway/railway.ts: 서비스 web, /healthz 헬스체크
railway config apply
railway domain            # 기본 도메인 발급 (OG 이미지 절대 주소에 쓰이므로 배포보다 먼저)
railway up
node scripts/check-server.mjs https://발급된-도메인
```

GitHub 연동으로 배포하려면 대시보드에서 서비스에 저장소의 `main`을 연결한다. 추가 설정은 없다.

### 기준 주소

빌드 값 `VITE_SITE_URL` 하나로 바꾼다. 빌드 때 박히므로 바꾸면 다시 배포한다.

| | 비움(기본) | 값을 줌 |
|---|---|---|
| canonical, `og:url`, 카드 워터마크 | `https://talkwrapped.com` | 그 주소 |
| 공유 링크 | 지금 열린 주소 | 그 주소 |
| `og:image` | Railway가 발급한 도메인 | 그 주소 |

운영은 `.railway/railway.ts`에서 `VITE_SITE_URL=https://talkwrapped.com`을 준다. 그래서 Railway 기본 도메인에서 만든 공유 링크도 `talkwrapped.com`을 가리킨다.
