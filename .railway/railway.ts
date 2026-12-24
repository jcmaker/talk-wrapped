// Railway Infrastructure as Code. 신규 서비스는 railway.json을 쓸 수 없다(2027-01-01 완전 종료).
// 적용: npx railway login 상태에서 `railway config plan` → `railway config apply`
import { defineRailway, preserve, project, service, volume } from 'railway/iac'

export default defineRailway(() => {
  const counts = volume('counts', { region: 'iad', sizeMB: 5000 }) // 이벤트 횟수 SQLite
  return project('talk-wrapped', {
    // 빌더는 루트 Dockerfile을 자동으로 쓴다(builder를 적으면 plan에 차이가 계속 남는다). source를 비워 두면 `railway up`이나 대시보드의 GitHub 연결을 건드리지 않는다
    resources: [
      counts,
      service('web', {
        healthcheck: '/healthz',
        healthcheckTimeout: 60,
        domains: ['talkwrapped.com', 'www.talkwrapped.com'],
        volumeMounts: { '/data': counts },
        env: {
          VITE_SITE_URL: 'https://talkwrapped.com', // 빌드 때 박힌다. 바꾸면 다시 배포한다
          STATS_TEST_DAYS: '2026-12-25', // 통계 화면의 합계에서 빼는 날짜. 쉼표로 여러 개. 저장된 숫자는 그대로다
          STATS_TOKEN: preserve(), // /stats 비밀번호. 값은 Railway 변수에만 둔다
        },
      }),
    ],
  })
})
