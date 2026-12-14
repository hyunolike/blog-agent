# 무인 RAG 자동화 구현 계획

기준: c4aee2d43e8d126b8514ab8144bf12710d38d099. 브랜치: feat/rag-automation.
명세: [자동화 설계](automated-design.md). 사용자 `진행`을 구현 승인으로 기록한다.
기존 변경: 구조도 PNG/프롬프트 4개 및 이 기능의 설계·검토 문서가 untracked 상태다. 보존한다.

## 고정한 구현 결정

- 새 패키지 없이 Node.js 22, 기존 Zod와 Upstash SDK, fetch를 사용한다. Orama/AST/Kiwi 도입은 실험 후보이며 이번 자동화의 실행 의존성이 아니다.
- 반복 게이트는 키워드 검색만 실행하고 외부 모델을 import하지 않는다. gold 원문 SHA-256과 각 baseline 결과를 읽기 전용 manifest에 고정한다. 새 corpus에서 기존 known-target 통과가 악화하면 fail, 필요 자료가 없으면 unknown이다.
- 자동 피드백은 개인정보 없는 상태와 해시만 기존 Redis에 저장한다. 원시 데이터나 자동 정답을 공개 Git에 쓰지 않는다. 항목별 영속화 뒤 완료하고 저장 실패는 재실행한다.
- 배포는 Vercel REST API의 준비 deployment, 프로젝트 promotion과 도메인 대조를 사용한다. intent와 직전 정상 deployment는 기존 Redis에 저장한다. Git 자동 배포 우회를 막는 저장소 설정도 함께 반영한다.
- 자동화는 신뢰된 develop workflow만 실행한다. 최초 credential과 repository variable이 없으면 외부 반영을 하지 않는다. 이 세션에서 운영 credential을 복사하거나 실제 배포 정책을 변경하지 않는다.

## 작업

### Task 1: 자동 게이트와 release metadata

- [x] Create lib/rag-gate.ts, eval/auto-gate.ts, eval/manifests/gold-baseline.json.
- [x] Create lib/release-metadata.ts, app/api/release/route.ts; Modify next.config.ts tracing.
- [x] Create tests/auto-gate.test.ts, tests/release-route.test.ts.
- 테스트: 기존 corpus 통과, 변조 gold/벡터/참조 오류 거절, 새 정답 누락 실패, 자료 없음 unknown, 공개 metadata에 secret 없음.
- 검증: npm test -- tests/auto-gate.test.ts tests/release-route.test.ts.

### Task 2: 자동 피드백 처리

- [x] Create lib/feedback-automation.ts, eval/feedback-auto.ts, tests/feedback-automation.test.ts.
- [x] Modify .github/workflows/feedback.yml: gold 커밋 중단, 비공개 자동 분류 및 항목별 저장.
- 테스트: 중복, 마스킹 개인정보, 출처 누락, 데이터에 정답·원문 없음, 저장 실패 후 재처리, TTL.
- 검증: npm test -- tests/feedback-automation.test.ts.

### Task 3: 영속 배포 상태와 복구

- [x] Create lib/release-state.ts, lib/vercel-release.ts, scripts/rag/publish.ts, scripts/rag/reconcile.ts.
- [x] Create tests/release-state.test.ts, tests/vercel-release.test.ts.
- 상태는 promotion_pending 이전 영속화, 실패 시 반영 없음, timeout과 runner 재시작 대조, 연속 2회 pass만 verified, 복구 시도 사건당 1회.
- 검증: npm test -- tests/release-state.test.ts tests/vercel-release.test.ts.

### Task 4: workflow 연결과 검증

- [x] Create .github/workflows/rag-publish.yml, .github/workflows/rag-reconcile.yml, vercel.json.
- [x] Modify .github/workflows/ci.yml, .github/workflows/ingest.yml, ingest/run.ts, package.json, .env.example, README.md.
- [x] Create tests/automation-workflows.test.ts. 모델 키 없는 게이트 실행, Git 자동 배포 차단, 같은 SHA·hash의 준비 배포만 승격, 쓰기 직렬화.
- ingest는 후보를 게이트 검사한 뒤에만 파일 교체/커밋한다. GITHUB_TOKEN push 뒤 CI에 의존하지 않고 명시적으로 publish workflow를 요청한다.
- 검증: 전체 npm test, npm run typecheck, npm run build, 네트워크 없는 게이트 실행 및 독립 브랜치 diff 검토.

## 실행 기록

구현 중 발견한 결정과 실제 검증 결과를 이 절에 기록한다. 전체 구현 완료 전 항목을 완료로 표시하지 않는다.

### 2026-12-14 구현 완료 기록

- Task 1~4의 코드와 워크플로를 구현했다. 설계 전체와 운영 활성화 완료를 뜻하지 않는다.
- 단위/회귀 테스트 30개 파일, 254개 통과. V8 line coverage 65.67%이며 최소 커버리지 통과 기준은 별도로 만들지 않았다.
- npm run typecheck 및 Next production build 통과. 동적 파일 추적으로 전체 프로젝트를 포함하던 경고를 수정했다.
- npm run rag:gate: pass, 36/37 hard known-target 적중, 97.3%. gold와 corpus 원문은 변경하지 않았다.
- actionlint와 git diff --check 통과. 실제 production 빌드의 로컬 HTTP smoke에서 metadata/embed/widget 200, 관리자 미설정 API 404 확인.
- 전체 브랜치 독립 검토 1회 수행. 복구 대기 고착, 준비 배포 정리, 신규 벡터 누락, 관리자 API smoke, 자식 프로세스 격리, 콘텐츠 외 코드 허용 문제를 수정하고 재현 테스트를 추가했다. 독립 재검토는 수행하지 않았다.
- 범위 결정: 설치 소스/의존성/workflow를 codeHash로 동결하고, 로컬 judge가 없는 모든 피드백은 unlabelled 또는 quarantined로 둔다. 약한 신호도 gold로 이동하지 않는다.
- GitHub CI 49226280416에서 실제 Linux network namespace와 모든 검사가 통과했다. Vercel 외부 반영 E2E는 실행하지 않았다. GitHub에 VERCEL_TOKEN과 Redis 쓰기 토큰 및 식별 변수가 없어 비활성 상태다.
- 정상 준비 배포의 실패 기록은 alias와 승격 상태 확인 뒤 비공개 보관하며, 결과를 찾을 수 없는 생성/승격은 임의 재전송하지 않는다.
