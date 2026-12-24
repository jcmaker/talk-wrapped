// 지금 커밋의 CI가 모두 성공했을 때만 Railway에 올린다: npm run deploy
import { execFileSync, spawnSync } from 'node:child_process'

const NEEDED = ['check', 'e2e (mobile)', 'e2e (desktop)', 'e2e (iphone)']
const run = (cmd, ...args) => execFileSync(cmd, args, { encoding: 'utf8' }).trim()
const stop = (why) => {
  console.error(`배포하지 않음: ${why}`)
  process.exit(1)
}

// railway up은 커밋이 아니라 작업 폴더를 올린다. 둘이 다르면 CI가 본 것과 다른 것이 나간다
if (run('git', 'status', '--porcelain')) stop('커밋하지 않은 변경이 있다')
const sha = run('git', 'rev-parse', 'HEAD')
let checks
try {
  // 같은 이름으로 여러 번 돌았으면 GitHub가 마지막 것만 준다(filter=latest)
  checks = JSON.parse(run('gh', 'api', `repos/{owner}/{repo}/commits/${sha}/check-runs?per_page=100&filter=latest`)).check_runs
} catch {
  stop(`${sha.slice(0, 7)}의 CI 결과를 읽지 못했다`)
}
let ok = true
for (const name of NEEDED) {
  const runs = checks.filter((c) => c.name === name)
  const good = runs.length > 0 && runs.every((c) => c.conclusion === 'success')
  ok &&= good
  console.log(`${good ? 'OK  ' : 'FAIL'} ${name}: ${runs.map((c) => c.conclusion ?? c.status).join(', ') || '없음'}`)
}
if (!ok) stop(`${sha.slice(0, 7)}의 CI가 모두 성공하지 않았다`)
if (process.argv.includes('--dry-run')) process.exit()
console.log(`${sha.slice(0, 7)} 배포`)
process.exit(spawnSync('railway', ['up', '--service', 'web', '--ci'], { stdio: 'inherit' }).status ?? 1)
