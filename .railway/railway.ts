// Railway Infrastructure as Code. 신규 서비스는 railway.json을 쓸 수 없다(2027-01-01 완전 종료).
// 적용: npx railway login 상태에서 `railway config plan` → `railway config apply`
import { defineRailway, project, service } from 'railway/iac'

export default defineRailway(() =>
  project('talk-wrapped', {
    // 빌더는 루트 Dockerfile을 자동으로 쓴다(builder를 적으면 plan에 차이가 계속 남는다). source를 비워 두면 `railway up`이나 대시보드의 GitHub 연결을 건드리지 않는다
    resources: [
      service('web', {
        healthcheck: '/healthz',
        healthcheckTimeout: 60,
        domains: ['talkwrapped.com'],
        env: { VITE_SITE_URL: 'https://talkwrapped.com' }, // 빌드 때 박힌다. 바꾸면 다시 배포한다
      }),
    ],
  }),
)
