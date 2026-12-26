<a href="https://talkwrapped.com"><img src="design/readme/assets/hero.png" alt="Talk Wrapped. 우리 톡방의 결산 나왔습니다. 톡방 대화 파일 하나로 보는 한 해, 대화는 브라우저 밖으로 안 나갑니다" width="100%"></a>

# Talk Wrapped

카카오톡 대화 파일을 올리면 톡방의 1년을 스토리와 카드로 보여 주는 웹 서비스입니다. 파일은 브라우저 안에서만 읽고, 대화는 서버로 보내지 않습니다.

**[talkwrapped.com](https://talkwrapped.com)** · 파일이 없어도 샘플로 볼 수 있습니다 · [![ci](https://github.com/jcmaker/talk-wrapped/actions/workflows/ci.yml/badge.svg)](https://github.com/jcmaker/talk-wrapped/actions/workflows/ci.yml)

> **English.** Talk Wrapped turns a KakaoTalk chat export into a year-in-review story. The chat is parsed in a Web Worker and never sent to a server; CSP and end-to-end tests enforce this. The server only gets fixed event names, plus a coarse traffic source and device type on a visit, the same traffic source when an analysis finishes, the device type when a file picker is cancelled, whether a finished story came from a file, the sample or a shared link, the file format and coarse people and message ranges when an analysis finishes, or one of four fixed reason names when it fails. Claude agents built it in parallel, and models from two other vendors reviewed it three times (GPT family once, Gemini family twice). Built by [jcmaker](https://github.com/jcmaker), Full-stack & Applied AI Engineer.

<table>
  <tr>
    <td width="36%"><img src="design/readme/assets/story.gif" alt="샘플 톡방의 결산 스토리가 한 장씩 넘어가는 화면" width="100%"></td>
    <td>
      <h3>무엇을 만들었나</h3>
      <p>수다왕, 가장 불탄 날, 2026년의 단어, 단짝, 전원 칭호까지 넘겨 보는 스토리. 끝나면 인스타 스토리 크기의 카드가 나오고, 로그인 없이 링크로 보낼 수 있습니다.</p>
      <h3>무엇이 어려웠나</h3>
      <p>대화를 받지 않으면서 결과를 공유하고 사용량을 세는 일. 본문을 안 보내도 <a href="#1-글꼴-요청이-대화를-흘리고-있었다">글꼴 요청이 대화를 흘린다</a>는 것도 만들고 나서 알았습니다.</p>
      <h3>어떻게 만들었나</h3>
      <p>AI 에이전트들이 나눠 구현하고, 다른 회사의 모델 둘이 <a href="#리뷰-세-번">세 번 리뷰</a>했습니다. 결정은 <a href="docs/adr/README.md">결정 기록(ADR)</a>에 남겼습니다.</p>
      <sub>화면의 톡방과 이름은 지어낸 샘플입니다.</sub>
    </td>
  </tr>
</table>

## 대화가 안 나간다는 것을 직접 확인하기

<img src="design/readme/assets/privacy.png" alt="브라우저 안에서 대화 파일을 Web Worker가 집계해 결산을 만든다. 서버 카운터로는 정해진 이벤트 이름과 파일 형식, 인원·메시지 수 구간, 유입 경로와 기기 구간만 가고, 다른 출처로의 연결은 CSP가 막는다" width="640">

**브라우저에서.** 개발자 도구의 Network 탭을 열고 파일을 올려 보세요. 첫 화면이 다 뜬 뒤라면 `/e`로 가는 요청만 생깁니다. Payload에 적힌 것이 보내는 내용의 전부입니다. 다 뜬 뒤 네트워크를 Offline으로 바꿔도 끝까지 볼 수 있습니다.

**코드에서.**

| 주장 | 볼 곳 |
|---|---|
| 다른 출처로 못 보낸다. 원문을 읽는 Worker는 같은 출처로도 못 보낸다 | [`Caddyfile`](Caddyfile)의 `connect-src` |
| 정해진 이벤트 이름만 보낸다. 방문에는 유입 경로와 기기 구간이, 파일 선택 취소에는 기기 구간이, 끝까지 본 스토리에는 내 파일·샘플·공유 링크 중 하나가 붙는다. 분석을 마쳤을 때는 파일 형식과 인원·메시지 수 구간, 유입 경로가, 실패했을 때는 고정된 원인 이름 넷 중 하나가 붙는다 | [`src/events.ts`](src/events.ts) |
| 유입 경로와 기기는 브라우저 안에서 구간 이름으로 바꾼다. 홍보 주소의 `#from=` 표시와 다른 브라우저로 옮길 때의 `#via=` 표시도 목록에 있는 것만 받고 바로 지운다. 앞 페이지 주소와 User-Agent는 본문에 담지 않는다 | [`src/visit.ts`](src/visit.ts) |
| 서버는 목록에 없는 값을 버리고 하루 합계만 저장한다 | [`server/counter.ts`](server/counter.ts) |
| 위의 것을 CI가 매번 검사한다 | [`e2e/app.spec.ts`](e2e/app.spec.ts), [`e2e/pages.spec.ts`](e2e/pages.spec.ts), [`e2e/privacy.spec.ts`](e2e/privacy.spec.ts) |

대화 내용, 이름, 단어, 정확한 수는 보내지 않습니다. IP, User-Agent, 쿠키는 저장하지 않습니다. 다만 Railway와 Cloudflare의 접속 기록은 이 코드로 끌 수 없습니다.

## 판단

### 1. 글꼴 요청이 대화를 흘리고 있었다

한글 웹 글꼴은 보통 수십 조각으로 나눠 두고 화면에 나온 글자의 조각만 받습니다. 그래서 어떤 조각을 받았는지 보면 대화에 쓴 글자를 짐작할 수 있습니다. 대화 글자는 나누지 않은 글꼴 두 개로만 그리도록 바꿨고, 첫 방문에 받는 글꼴이 약 0.5MB에서 2.8MB로 느는 것을 감수했습니다. 글자가 전혀 다른 두 대화의 요청 목록이 같은지 테스트가 비교합니다. [ADR 0013](docs/adr/0013-보안-리뷰-대응.md)

### 2. 나머지 셋

| 결정 | 버린 것 | 감수한 것 |
|---|---|---|
| 이름 가리기는 흔한 말만 남긴다 [0009](docs/adr/0009-독립-리뷰-이후-프라이버시-강화.md) | 아는 이름을 찾아 지우기. 잘못 읽은 이름을 놓친다 | 그 톡방만의 말도 사라진다 |
| 공유 결과를 주소의 `#` 뒤에 담는다 [0005](docs/adr/0005-로그인-없는-결과-공유-링크.md) | 서버에 저장하고 짧은 링크 만들기 | 미리보기 이미지가 모두 같고, 링크를 회수할 수 없다 |
| 이벤트 횟수만 직접 센다 [0010](docs/adr/0010-사용-지표와-전송-원칙-변경.md) | 외부 분석 도구 | 고유 사용자 수를 모른다 |

### 리뷰 세 번

공용 타입과 보안 헤더를 먼저 고정하고, 에이전트들이 각자 워크트리에서 모듈을 만든 뒤 순서대로 합쳤습니다. 구현은 Claude가 맡고, 리뷰는 구현에 참여하지 않은 다른 회사의 모델에 맡겼습니다. [ADR 0007](docs/adr/0007-병렬-개발과-독립-리뷰.md)

| 리뷰 | 모델 | 찾은 것 | 이어진 변경 |
|---|---|---|---|
| 1. 기능·프라이버시 | Codex (GPT 계열) | 차단 1건(가린 이름이 카드와 링크에 남음), 파서 결함 3건 | [ADR 0009](docs/adr/0009-독립-리뷰-이후-프라이버시-강화.md) |
| 2. 보안·노출 | Antigravity (Gemini 계열) | 중요 6건, 경미 4건 | [ADR 0013](docs/adr/0013-보안-리뷰-대응.md) |
| 3. 재검증 | Antigravity (Gemini 계열) | 새 경미 6건. 판정 "공개 가능" | [PR #2](https://github.com/jcmaker/talk-wrapped/pull/2) |

## 측정

| 항목 | 값 | 조건 |
|---|---|---|
| 테스트 | 단위 257개, 브라우저 37개씩 세 환경 통과 | [CI](https://github.com/jcmaker/talk-wrapped/actions/runs/51688766444), 커밋 `8c928f0`, 배포와 같은 컨테이너 |
| 메시지 10만 개 | 올린 뒤 첫 장까지 1.4–1.9초 | 같은 CI. 합성 대화, 환경마다 1회 |
| Lighthouse | 성능·접근성·권장사항·SEO 모두 100 | 13.9.1, 2026-12-25, talkwrapped.com 첫 화면. 모바일 3회와 데스크톱 1회 |

## 아직 모르는 것

- 실제 파일로 확인한 형식은 Mac CSV뿐입니다. [지원하는 형식](docs/export-formats.md)의 나머지는 공개된 파일 구조를 대조해 만들었습니다. 안 열리면 이슈로 알려 주세요. **대화 파일은 첨부하지 마세요.**
- 실제 휴대폰과 카카오톡 인앱 브라우저에서의 공유는 확인하지 못했습니다.

<details>
<summary><b>개발과 구조</b></summary>

```sh
npm ci
npm run dev
npm run check   # 타입, lint, 단위 테스트, 빌드
npx playwright install chromium webkit && npm run e2e
```

| 경로 | 역할 |
|---|---|
| `src/core` | 파일 읽기, 집계, Worker |
| `src/story`, `src/card` | 스토리 화면, canvas 카드 |
| `src/share` | 공유 링크, 이름 가리기 |
| `server` | 이벤트 카운터와 통계 화면 |
| `docs` | [결정 기록](docs/adr/README.md), [파일 형식](docs/export-formats.md), [운영과 배포](docs/operations.md) |

React 19, TypeScript, Vite, Tailwind · Node, SQLite · Caddy, Docker, Railway

실제 대화 파일은 커밋하지 않습니다. `tests/fixtures`는 전부 합성 데이터입니다.

</details>

---

카카오와 무관한 비공식 서비스입니다. 카카오톡은 주식회사 카카오의 상표입니다.

코드는 [MIT 라이선스](LICENSE)입니다. 서비스 이름, 도메인, 카드 디자인은 라이선스 대상이 아닙니다.
