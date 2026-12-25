# 운영

지표를 보고 배포하는 방법과 알려진 한계. 결정의 이유는 [adr](adr/README.md)에 있다.

## 지표

하루(한국 시간) 합계만 센다. 목록은 `src/events.ts`가 전부이고, 서버는 목록에 없는 본문을 버린다. 대화 내용, 이름, 단어, 정확한 수는 보내지 않는다.

| 이벤트 | 세는 때 |
|---|---|
| `visit` | 랜딩이 보일 때. 페이지를 한 번 여는 동안 한 번. 유입 경로와 기기 구간이 붙는다 |
| `guide_open` | 안내 페이지(`/guide`)를 열 때 |
| `pick_cancel` | 파일 선택 창을 열었다가 고르지 않고 닫을 때. 기기 구간이 붙는다 |
| `sample_start` | "샘플로 체험하기"를 누를 때 |
| `analyze_done` | 올린 파일의 결산이 처음 나올 때 |
| `analyze_fail` | 올린 파일의 결산을 끝내지 못할 때 |
| `story_end` | 스토리를 끝까지 넘길 때(다시 보기와 중간에 닫기는 제외). `file`(올린 파일), `sample`(샘플), `link`(공유 링크)로도 나눠 센다 |
| `card_save` | 결산 카드를 저장하거나 공유할 때 |
| `slide_save` | 스토리 한 장을 저장하거나 공유할 때 |
| `link_create` | 공유 링크를 복사할 때(직접 복사할 링크를 보여 준 경우 포함) |
| `link_open` | 공유 링크로 결산이 열릴 때. 이 사람이 첫 화면으로 가면 `visit`도 더하지만 구간은 붙지 않는다 |

`analyze_done`은 형식(`mac` `windows` `android` `ios`), 인원 구간(`people_2`는 2명 이하, `people_3-9`, `people_10+`), 메시지 수 구간으로도 나눠 세며 서로 조합하지 않는다(`analyze_done:mac`). 그 페이지를 연 유입 경로도 따로 더한다(`analyze_done:from_geeknews`). 유입 구간이 없는 방문에서 분석한 것은 `analyze_done:from_none`이다. `analyze_fail`은 원인을 `format`(모르는 형식), `file`(비었거나 섞이거나 깨진 파일), `limit`(크기·시간 초과), `crash`(예외)로만 나눈다.

`visit`은 두 가지로도 나눠 세며 서로 조합하지 않는다. 가르는 법과 이유는 [ADR 0021](adr/0021-유입-경로와-기기-집계.md)에 있다.

- 유입 경로: `from_direct`(직접 입력, 또는 앞 페이지를 알 수 없음), `from_messenger`, `from_messenger_pc`(톡방 주소를 PC에서 엶), `from_instagram`, `from_threads`, `from_search`, `from_blog`, `from_geeknews`, `from_disquiet`, `from_github`, `from_other`
- 기기: `device_android`, `device_iphone`(iPad 포함), `device_pc`, `device_other`. `pick_cancel`에도 붙는다.

공유 링크로 들어왔거나 안내 페이지에서 옮겨 온 방문, 앱 안에서 다른 브라우저로 넘어온 방문, 새로고침이나 뒤로 가기로 다시 연 방문에는 구간이 없다. 그래서 구간의 합은 `visit`보다 작다. 앞 페이지를 넘기지 않는 앱과 사이트가 많으므로 채널별 수는 최솟값으로 읽고, `from_direct`를 "주소를 직접 친 사람"으로 읽지 않는다. `pick_cancel`은 Chrome 113, Firefox 91, Safari 16.4부터 센다.

채널별 전환은 `analyze_done:from_… ÷ visit:from_…`이다. 앱 안에서 우리 안내의 “다른 브라우저로 열기”나 “주소 복사”로 옮겨 가면 주소의 `#via=…`로 유입 경로가 이어진다. 이때 옮겨 간 쪽의 방문은 `visit` 합계에만 더하고 구간은 붙이지 않는다. 앱 자체의 메뉴로 옮기거나 안내 페이지에 다녀온 뒤의 분석은 이어지지 않으므로 실제보다 낮을 수 있다. `#via=`는 홍보 주소에 쓰지 않는다. 방문이 채널로 세어지지 않는다.

완주율은 `story_end:file ÷ analyze_done`이다. `/stats`가 나눠 센 첫 온전한 날(2026-12-26)부터 계산한다. `story_end` 합계에는 샘플과 공유 링크가 들어 있으므로 분석과 견주지 않는다.

### 홍보 주소

글을 올릴 때 아래 주소를 그대로 복사해 쓴다. 표시는 열리자마자 주소창에서 사라진다. 목록에 없는 표시는 무시된다.

| 올리는 곳 | 주소 | 구간 |
|---|---|---|
| 지인 톡방 | `https://talkwrapped.com/#from=talk` | `from_messenger` |
| PC 메신저 | 지인 톡방과 같은 주소. PC에서 열면 저절로 나뉜다 | `from_messenger_pc` |
| 인스타 스토리·프로필 | `https://talkwrapped.com/#from=instagram` | `from_instagram` |
| Threads | `https://talkwrapped.com/#from=threads` | `from_threads` |
| GeekNews | `https://talkwrapped.com/#from=geeknews` | `from_geeknews` |
| 디스콰이엇 | `https://talkwrapped.com/#from=disquiet` | `from_disquiet` |
| 블로그 | `https://talkwrapped.com/#from=blog` | `from_blog` |
| README(GitHub) | `https://talkwrapped.com/#from=github` | `from_github` |

채널을 늘리려면 `src/visit.ts`의 `TAGS`, `src/events.ts`의 `SOURCES`, `server/stats.ts`의 이름, 이 표와 ADR 0021, 개인정보 처리 안내를 함께 고친다.

### 원칙

- 유입 경로와 기기는 브라우저 안에서 구간 이름으로 바꾼다. 앞 페이지의 주소·검색어, User-Agent 원문, 목록에 없는 표시는 본문에 담지 않는다.
- IP, User-Agent, 쿠키, 식별자는 저장하거나 로그에 남기지 않는다. 고유 사용자 수는 알 수 없다. 단, Railway와 Cloudflare 엣지의 접속 기록은 우리가 끌 수 없다. 그래서 이벤트 이름은 주소가 아니라 본문에 담는다.
- DNT·GPC를 켠 브라우저는 보내지 않는다. 실패하면 다시 보내지 않는다.
- 전체 합산 초당 100건까지만 센다. 스크립트로 숫자를 부풀리는 것은 완전히 막을 수 없다.

조회: `https://talkwrapped.com/stats`를 열고 아이디는 아무거나, 비밀번호에 Railway 서비스 `web`의 변수 `STATS_TOKEN` 값을 넣는다. `?format=csv`, `?format=json`은 저장된 것을 전부 준다. 변수를 비우면 통계 경로는 404다. 틀린 값에는 1초 늦게 답하고, 맞는 값에는 언제나 바로 답한다. 막아 주는 것은 토큰의 길이이므로 아래처럼 긴 난수를 쓴다.

개발 중 시험한 날은 `.railway/railway.ts`의 `STATS_TEST_DAYS`에 적는다(`2026-12-25,2026-12-26`). 숫자는 그대로 보이고 그 날짜에 "테스트 포함"이 붙는다. 주소에 `test=0`을 붙이면 화면·CSV·JSON 모두 그 날짜를 뺀다. `days=7`이나 `days=30`을 붙이면 오늘을 포함한 그 기간만 본다.

화면 맨 위의 요약은 저장된 합계에 고정된 규칙을 적용한 것이다. 분모가 20보다 작으면 비율을 적지 않는다. 계산법은 [ADR 0022](adr/0022-통계-요약.md)에 있다.

그 아래 숫자와 막대는 고른 기간 전체를 센다. 나눠 센 숫자는 고른 기간이 2026-12-26보다 앞서면 그 자리에 "2026-12-26부터"라고 적히며, 적히지 않은 숫자와 바로 견주지 않는다. 일별 막대의 빗금은 테스트 날짜, 점선은 아직 끝나지 않은 오늘이다. 단계별 횟수는 같은 사람을 따라간 것이 아니다. 증감은 직전 기간이 온전하고 20회 이상이며 테스트 날짜가 끼지 않을 때만 나온다. 날짜별 숫자는 맨 아래 "일별 표"를 펼친다. 화면을 이렇게 둔 이유는 [ADR 0023](adr/0023-통계-화면의-막대와-기간-기준.md)에 있다.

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

고치지 않기로 한 것이다. 이유는 [ADR 0013](adr/0013-보안-리뷰-대응.md)과 [0014](adr/0014-통계-잠금-대신-지연과-배포-조건.md)에 있다.

- 이벤트 숫자(`/e`)는 스크립트로 부풀리거나, 초당 한도를 채워 다른 사람의 집계를 빠뜨릴 수 있다. 추세만 본다.
- `/stats`는 IP를 쓰지 않아 사람별로 시도 횟수를 막지 못한다. 토큰이 짧으면 안전하지 않다.
- 이미지를 저장하면 그 이미지의 `blob:` 주소가 같은 탭에서 60초 동안 남는다. 일찍 지우면 일부 브라우저에서 저장이 끊긴다.
- 공유 링크는 연 사람의 브라우저 방문 기록에 주소째 남고, 회수할 수 없다.
- Docker 이미지와 GitHub Actions는 다이제스트가 아니라 태그로 가리킨다.
