# Talk Wrapped — 우리 톡방 연말결산

메신저 "대화 내보내기" 파일을 올리면 그 톡방의 1년을 스토리로 돌려보고 카드로 저장하는 웹 서비스. 정적 페이지에 이벤트 횟수만 세는 작은 서버가 붙어 있다.
카카오와 무관한 비공식 서비스다.

결정과 그 이유는 [docs/adr](docs/adr/README.md)에 있다.

## 원칙

- **대화는 브라우저 밖으로 나가지 않는다.** 파싱과 집계는 Web Worker에서 한다. 서버로는 같은 출처의 `/e`에 **정해진 이벤트 이름만** 보내고, 대화에서 나온 값은 어떤 것도 보내지 않는다. LLM과 외부 분석 도구는 쓰지 않는다. CSP가 다른 출처로의 연결을 막고(`connect-src 'self'`), 원문을 쥔 Worker는 같은 출처로도 연결하지 못한다(`connect-src 'none'`). e2e가 업로드 전후 모든 요청의 주소·헤더·본문을 검사한다.
- **대화 글자는 통짜 글꼴 두 개로만 그린다**(`src/fonts.ts`). 랜딩이 쓰는 잘게 쪼갠 글꼴은 글자에 따라 다른 파일을 부르므로, 요청 목록만 봐도 대화에 쓴 글자를 짐작할 수 있다. 통짜 글꼴(약 2.35MB)은 랜딩이 다 뜬 뒤에 미리 받는다. 느린 회선에서는 최대 4초 기다렸다가 기기 글꼴로 먼저 보여 주고 받는 대로 바꾼다.
- 결산이 만들어지면 원문을 쥔 Worker를 바로 끝낸다. 남는 원문은 화면에 보여 줄 "가장 긴 메시지"의 앞부분뿐이고, 이름 가리기를 켜면 그것도 지운다.
- 공유 링크는 **집계 결과만** 주소의 `#` 뒤에 담는다. `#` 뒤는 서버로 전송되지 않는다. 원문 인용은 담지 않는다. 카카오톡 인앱 브라우저의 "다른 브라우저로 열기"는 사이트 주소만 넘기고, 결과를 가져가려면 링크 확인창을 거친다.
- **이름 가리기는 허용 목록으로 막는다.** 단어는 `src/share/plainWords.ts`에 있는 흔한 말만 남긴다. 이름을 골라 지우는 방식은 모르는 이름을 놓친다.
- 저장·공유하는 이미지에는 대화 원문을 넣지 않는다. 화면의 "가장 긴 메시지"만 원문 앞부분을 보여 준다.
- 파일만으로 확정할 수 없는 줄은 조용히 넘기지 않는다. 파서가 `notes`에 세어 결산 전에 알린다.
- 파일과 링크는 남이 만든 것일 수 있다. 보이지 않는 글자·방향 제어 문자는 양쪽에서 같은 규칙(`src/core/text.ts`)으로 지우고, 분석이 90초를 넘기면 멈추고 알린다. 링크의 숫자와 단어는 지어낼 수 있으므로 첫 장에 그렇게 적는다.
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
| `src/core/text.ts` | 파일과 링크에서 읽은 글자의 정리 규칙 |
| `src/fonts.ts` | 대화 글자를 그리는 통짜 글꼴 |
| `src/share` | 공유 링크 인코딩·검증, 이름 가리기 |
| `src/story` | `Report` → 슬라이드 문구, 스토리 플레이어 |
| `src/card` | canvas 결산 카드, 이미지 저장·공유 |
| `src/landing` | 랜딩, 내보내기 안내, 오류 화면 |
| `src/events.ts` | 세는 이벤트의 전체 목록과 전송 |
| `server/counter.ts` | 이벤트 일별 합계(SQLite)와 `/stats`의 인증·CSV·JSON |
| `server/stats.ts` | `/stats` 화면(서버가 그린 HTML·SVG) |
| `Caddyfile` | 보안·캐시 헤더의 단일 원천(`vite preview`도 읽는다) |

공유 링크의 필드 순서를 바꾸면 `src/share/link.ts`의 `VERSION`을 올린다.

## 지원하는 내보내기 형식

카카오는 형식을 문서로 공개하지 않는다. **실제 파일로 확인한 것은 Mac CSV뿐이다.** Windows·Android·iPhone은 공개 저장소에 있는 파일 구조를 대조해 정했으므로 실제 파일과 다를 수 있다(2026-12 기준).

| 기기 | 파일 | 메시지 줄 |
|---|---|---|
| Mac | `.csv` | `2026-04-16 09:45:29,"이름","내용"` (삭제된 메시지는 날짜·이름이 빈 행) |
| Windows | `.txt` | 날짜선 아래 `[이름] [오전 9:45] 내용`, 24시간제 `[이름] [13:45] 내용` |
| Android | `.txt` | `2026년 4월 16일 오전 9:45, 이름 : 내용` |
| iPhone | `.txt`(긴 대화는 여러 개), `.zip` | `2026. 4. 16. 오전 9:45, 이름 : 내용` |

영어 앱의 대응 형식과 구형 Android(`오후 10:50, 2011년 11월 6일, …`)도 읽는다.

## 지표

하루(한국 시간) 합계만 센다. 목록은 `src/events.ts`가 전부이고, 서버는 목록에 없는 본문을 버린다.

| 이벤트 | 세는 때 |
|---|---|
| `visit` | 랜딩이 보일 때. 페이지를 한 번 여는 동안 한 번 |
| `sample_start` | "샘플로 체험하기"를 누를 때 |
| `analyze_done` | 올린 파일의 결산이 처음 나올 때 |
| `story_end` | 스토리를 끝까지 넘길 때(샘플·링크 포함, 다시 보기와 중간에 닫기는 제외) |
| `card_save` | 결산 카드를 저장하거나 공유할 때 |
| `slide_save` | 스토리 한 장을 저장하거나 공유할 때 |
| `link_create` | 공유 링크를 복사할 때(직접 복사할 링크를 보여 준 경우 포함) |
| `link_open` | 공유 링크로 결산이 열릴 때 |

`analyze_done`은 형식(`mac` `windows` `android` `ios`), 인원 구간(`people_2`는 2명 이하, `people_3-9`, `people_10+`), 메시지 수 구간으로도 나눠 세며 서로 조합하지 않는다(`analyze_done:mac`).

- IP, User-Agent, 쿠키, 식별자는 저장하거나 로그에 남기지 않는다. 고유 사용자 수는 알 수 없다. 단, Railway와 Cloudflare 엣지의 접속 기록은 우리가 끌 수 없다. 그래서 이벤트 이름은 주소가 아니라 본문에 담는다.
- DNT·GPC를 켠 브라우저는 보내지 않는다. 실패하면 다시 보내지 않는다.
- 전체 합산 초당 100건까지만 센다. 스크립트로 숫자를 부풀리는 것은 완전히 막을 수 없다.

조회: `https://talkwrapped.com/stats`를 열고 아이디는 아무거나, 비밀번호에 Railway 서비스 `web`의 변수 `STATS_TOKEN` 값을 넣는다. `?format=csv`, `?format=json`은 저장된 것을 전부 준다. `days=7`, `days=30`, `from=2026-12-26&to=2027-01-31`로 기간을 정한다. 변수를 비우면 통계 경로는 404다. 틀린 값에는 1초 늦게 답하고, 맞는 값에는 언제나 바로 답한다. 막아 주는 것은 토큰의 길이이므로 아래처럼 긴 난수를 쓴다.

개발 중 시험한 날은 `.railway/railway.ts`의 `STATS_TEST_DAYS`에 적는다(`2026-12-25,2026-12-26`). 저장된 숫자는 그대로 두고 화면의 합계에서만 뺀다. 화면의 "넣고 보기"나 `test=1`로 넣어 볼 수 있고, CSV·JSON은 `test=0`을 붙일 때만 뺀다. 화면의 내려받기 단추는 보고 있는 화면과 같은 숫자를 준다.

## 배포 (Railway)

루트 `Dockerfile`이 빌드한 파일을 Caddy가 서비스하고, 같은 컨테이너의 카운터가 볼륨 `/data`에 횟수를 쌓는다. Caddy와 카운터는 root가 아닌 `node` 사용자로 돈다(root로 붙는 볼륨의 소유자만 시작할 때 바꾼다). 볼륨은 한 번에 한 컨테이너에만 붙으므로 재배포할 때 잠깐 끊긴다. Railpack 정적 사이트 대신 Dockerfile을 쓰는 이유는 보안 헤더, 해시 에셋 404, 미리 압축한 brotli를 한 파일에서 고정하고 CI에서 같은 컨테이너를 검사하기 위해서다.

```sh
railway link              # 처음이면 railway init --name talk-wrapped 후 railway add --service web
openssl rand -hex 24 | railway variable set STATS_TOKEN --stdin --skip-deploys --service web
railway config plan       # .railway/railway.ts: 서비스 web, 볼륨, 도메인, /healthz 헬스체크
railway config apply
railway domain            # 기본 도메인 발급 (OG 이미지 절대 주소에 쓰이므로 배포보다 먼저)
npm run deploy            # 커밋한 상태이고 그 커밋의 CI 4개가 모두 성공했을 때만 올린다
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

## 알려진 한계

고치지 않기로 한 것이다. 이유는 [ADR 0013](docs/adr/0013-보안-리뷰-대응.md)과 [0014](docs/adr/0014-통계-잠금-대신-지연과-배포-조건.md)에 있다.

- 이벤트 숫자(`/e`)는 스크립트로 부풀리거나, 초당 한도를 채워 다른 사람의 집계를 빠뜨릴 수 있다. 추세만 본다.
- `/stats`는 IP를 쓰지 않아 사람별로 시도 횟수를 막지 못한다. 토큰이 짧으면 안전하지 않다.
- 이미지를 저장하면 그 이미지의 `blob:` 주소가 같은 탭에서 60초 동안 남는다. 일찍 지우면 일부 브라우저에서 저장이 끊긴다.
- 공유 링크는 연 사람의 브라우저 방문 기록에 주소째 남고, 회수할 수 없다.
- Docker 이미지와 GitHub Actions는 다이제스트가 아니라 태그로 가리킨다.
