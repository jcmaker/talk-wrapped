# 0002. 정적 SPA와 Railway 배포

- 상태: 채택. 정적 파일만 서비스하던 구성에 [0010](0010-사용-지표와-전송-원칙-변경.md)의 카운터가 더해짐. SPA 구성은 [0018](0018-정적-본문과-404.md)에서 일부 바뀜
- 날짜: 2026-12-25
- 결정: 대표님("Railway 배포, SPA, best practice"). 세부 스택은 구현 워커가 선택

## 맥락

[0001](0001-대화는-브라우저-안에서만-처리한다.md)에 따라 분석이 브라우저에서 끝나므로 화면을 내려 주는 정적 배포로 충분했다.

## 결정

- Vite, React, TypeScript, Tailwind로 만든 SPA를 Railway에 배포한다.
- Railway의 기본 빌드 대신 Dockerfile과 Caddy를 쓴다. 헤더·압축·캐시를 저장소에서 고정하고, CI에서 배포와 같은 컨테이너를 검사하기 위해서다.
- Railway 워크스페이스는 개인 워크스페이스("Justin Cho's Projects")를 쓴다.

## 기각한 대안

- **Railway 기본 정적 사이트 빌드**: 위의 고정과 CI 검사를 한 곳에서 하기 어렵다.
- **회사 워크스페이스**: 회사 프로젝트용이라 쓰지 않는다(대표님 확인).

## 결과

- 얻은 것: 보안 헤더가 배포 전에 CI에서 검사된다.
- 감수한 것: Dockerfile과 Caddy 설정을 직접 관리한다.

구현: `Dockerfile`, `Caddyfile`, `.railway/railway.ts`, `.github/workflows/ci.yml`. 배포 절차는 [README](../../README.md).
