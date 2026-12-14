# 무인 RAG 자동화 1차 구현 보고서

2026-12-14. 기준 develop `c4aee2d43e8d126b8514ab8144bf12710d38d099`, 구현 브랜치 `feat/rag-automation`.

## 결과

콘텐츠 갱신의 자동 평가, 비공개 피드백 분류, 준비 배포와 승격, 중단 후 대조 및 복구 코드를 구현했다. 반복 운영에서 사람 승인 단계를 호출하지 않는다. 이 보고서는 전체 RAG 개선 설계나 운영 활성화가 완료됐다는 뜻이 아니다.

운영 반영은 하지 않았다. GitHub 설정을 이름만 조회한 결과 기존 Secret은 `NVIDIA_API_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_READONLY_TOKEN`뿐이었다. 배포에 필요한 `VERCEL_TOKEN`과 Redis 쓰기 토큰, 프로젝트 식별 Variable 및 `RAG_AUTOMATION_ENABLED`는 없다. 비밀값은 조회하거나 복사하지 않았다. 저장소는 공개이고 기본 브랜치는 develop이다.

## 구현한 동작

| 영역 | 동작 | 실행 위치 |
| --- | --- | --- |
| 고정 평가 | gold 원문 지문과 질문별 적중/순위를 고정. 기준 변경, 벡터 손상, 신규 벡터 누락, 정답 글 삭제는 실패 | `lib/rag-gate.ts`, `eval/auto-gate.ts` |
| 자동 반영 범위 | 실행 소스, 의존성, workflow 설치 지문 고정. 콘텐츠 외 변경 및 모델/차원 변경은 unknown | `lib/release-policy.ts`, `eval/manifests/gold-baseline.json` |
| 반복 비용 | 모델 API import/호출 없음. 로컬 Node 연결 차단, Linux CI에서는 자식까지 상속되는 network namespace | `scripts/rag/offline.cjs`, CI/publish/ingest workflow |
| 피드백 | 개인정보 의심은 격리, 나머지는 unlabelled 신호로 저장. 정답 자동 확정 없음. 원문 대신 해시와 상태만 Redis 저장 | `lib/feedback-automation.ts`, `eval/feedback-auto.ts` |
| 수집 | 후보가 게이트를 통과한 뒤에만 index 파일 교체. 검증 후 커밋과 명시적 publish dispatch | `ingest/run.ts`, `ingest.yml` |
| 배포 | 현재 develop SHA와 파일 지문 확인. production 환경의 준비 빌드를 두 번 smoke하고 같은 ID를 승격 | `scripts/rag/publish.ts`, `lib/vercel-release.ts` |
| 복구 | intent를 API 호출 전에 저장. 재시작 시 alias 대조. 연속 성공 두 번만 정상 확정. 복구 시도는 영속화 후 사건당 한 번 | `lib/release-state.ts`, `scripts/rag/reconcile.ts` |
| 권한/상태 | 공개 metadata에는 다섯 필드만 노출. 관리자 비로그인 401 또는 기능 비활성 404 검사. 같은 writer 그룹과 Redis 잠금 | `app/api/release/route.ts`, `scripts/rag/runtime.ts` |

현재 corpus 80개 글, 912개 청크와 gold 53문항은 변경하지 않았다. 키워드 hard 평가 대상 37문항 중 36문항이 적중해 97.3%이며, 새 후보에서는 질문별 알려진 정답 순위도 악화할 수 없다. 이는 불완전 qrels에 대한 known-target 평가다.

## 최종 검토에서 보완한 내용

독립 검토자 한 명이 브랜치 전체를 검토했다. 다음 사항을 수정하고 재현 테스트를 추가했다. 수정 뒤 독립 재검토를 받았다고 주장하지 않는다.

1. 이전 배포가 일시적으로 응답하지 않을 때 복구 관측을 영구 중단하던 조건을 제거했다. 복구 대상이 회복되면 다시 확인하고 한 번만 요청한다.
2. 생성 ID가 확인된 준비 배포 실패는 alias와 승격 상태를 대조한 뒤 비공개 종료 기록을 저장하고 다음 후보를 허용한다. 생성 결과 자체가 불명확하면 재생성하지 않는다.
3. 모든 벡터를 비워도 키워드 평가만 통과하던 조건을 차단했다. 기존에 명시적으로 거부된 텍스트 해시만 예외다.
4. 관리자 API 노출을 smoke 실패로 처리하고 실제 개인정보 마스커의 한국어 토큰도 인식한다.
5. Node 내부 패치만으로 자식 프로세스까지 차단한다고 해석하지 않는다. GitHub Linux 실행에는 `sudo unshare --net`을 적용했다.
6. 일부 검색 파일만 비교하던 범위를 실행 코드와 의존성, workflow 전체 설치 지문으로 넓혔다.

## 검증

최종 명령과 수치는 아래 실행 계획의 기록을 함께 확인한다.

- 단위/회귀 테스트 30개 파일, 254개 통과. V8 line coverage 65.67%.
- TypeScript 검사와 Next.js production 빌드.
- `npm run rag:gate`: 네트워크 차단 상태에서 pass, 적중률 97.3%.
- `actionlint .github/workflows/*.yml`, `git diff --check`.
- 로컬 production 서버: `/api/release` 200, `/embed` 200, `/widget.js` 200, 관리자 미설정 `/api/admin/reviews` 404.
- release route 추적 산출물에 index, gold, 설정 소스 포함. 환경파일 포함 없음. 전체 프로젝트가 추적되던 첫 빌드 경고를 수정했다.

[GitHub Ubuntu CI](https://github.com/hyunolike/blog-agent/actions/runs/49226280416)에서도 커버리지, 키워드 평가, 커널 network namespace의 고정 게이트, 타입 검사와 빌드가 모두 통과했다. 실제 Vercel 생성/승격/복구는 실행하지 않았다. 외부 API 동작은 모의 adapter와 장애 상태 전이 테스트로 검증한 범위다. 운영 토큰을 설정한 뒤 실제 환경에서 최초 end-to-end 확인이 필요하다.

## 운영 전제와 남은 범위

설정 이름과 활성화 순서는 [README](../../../../README.md#github-자동-수집)에 있다. `vercel.json`은 Git 자동 배포를 끄므로 준비되지 않은 상태에서 이 변경만 병합하면 다음 push부터 운영 자동 반영이 멈춘다. 현재 서비스는 유지된다. 이 변경은 활성화 설정과 함께 적용해야 한다.

최초 기존 배포에 release metadata가 없으면 404만 legacy로 인정하고 기존 공개 화면을 두 번 확인해 복구 대상으로 보존한다. 정상 AI 답변을 검증했다고 간주하지 않는다. 외부 alias 변경과 결과를 찾지 못한 생성은 자동화를 보류한다. 이러한 예외를 해결하기 위해 불명확한 외부 mutation을 반복하지 않는다.

원문 snapshot producer, 질문 벡터 캐시와 하이브리드 replay, 답변 factuality 평가, Orama/AST/Kiwi 실험 및 지연시간/RSS 성능 게이트는 이번 구현에 포함되지 않는다. 콘텐츠 자동 반영의 현재 게이트는 키워드 known-target 회귀와 데이터 무결성으로 한정한다. 기존 운영 검색은 BM25와 exact cosine, RRF를 유지한다. 새 유료 구독을 추가하지 않았으며 신규 임베딩과 운영 모델 호출, 호스팅의 사용량은 기존 제공자 한도를 따른다.

참고: [Vercel staged production 승격](https://vercel.com/docs/deployments/promoting-a-deployment), [Git 배포 설정](https://vercel.com/docs/project-configuration/git-configuration), [GitHub concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency), [GITHUB_TOKEN 후속 workflow 제한](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow).
