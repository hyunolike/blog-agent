# 사람 검토 없이 운영하는 무료 RAG 개선 설계

- 날짜: 2026-12-14
- 변경 근거: 사용자가 사람 검토 단계를 제거하고 자동화하기를 요청했다.
- 상태: 자동화 설계 초안. 운영 코드와 workflow를 변경하거나 배포하지 않았다.
- 기준 코드: `c4aee2d43e8d126b8514ab8144bf12710d38d099`.
- 이전 설계: [검토 당시 원문](design_draft.md). 이 문서가 충돌하는 정책을 대체한다.
- 기존 검토: [통합 보고서](reviews/consolidated_review_report.md). 이전의 구현 준비 미충족 판정을 새 설계 통과로 바꾸지 않는다.
- 구조도: [사람 검토 없는 3D 구조도](../../../images/free-rag-architecture-automated-3d.png).
- 변경 검토: [자동화 부분 독립 검토와 조치](reviews/automation-review.md). 수정 사항의 재검토는 아직 실행하지 않았다.

## 1. 확정한 방향

운영 중인 사람 검토와 승인 대기를 자동 검증으로 대체한다. 사용자가 매일 정답 글을 고르거나 배포 승인 버튼을 누를 필요가 없다. 반영 전에 실패하거나 판단할 자료가 부족하면 현재 정상 버전을 유지한다. 반영 결과가 불명확하면 영속화한 실행 의도와 실제 도메인을 대조해 자동 재검증 또는 복구한다. 외부 장애와 작업 중단 시 즉시 복구를 보장하지는 않는다. 불확실한 항목은 사람 승인 대기 대신 해당 실행의 보류 또는 복구 상태로 기록한다.

무료의 범위는 이전과 같이 **새 구독료와 반복 평가 중 외부 모델 호출 0회**다. 기존 공개 채팅의 모델 호출은 별개다. 자동화가 로컬 GPU, 새 추론 서버나 외부 judge를 필요로 하게 만들지 않는다.

자동 반영 대상은 검증된 코드로 만든 문서 인덱스와 사전에 등록된 검색 설정이다. 이 과정에서 AI가 임의로 운영 코드를 작성하거나 권한, 배포 정책과 회귀 기준을 바꾸지 않는다. 프롬프트와 생성 모델의 자동 교체는 새 답변 평가가 필요하므로 기본 자동화 대상에 포함하지 않는다.

## 2. 구성

```mermaid
flowchart LR
    S[예약 실행] --> C[수집과 고정 스냅샷]
    C --> I[후보 인덱스 생성]
    I --> V[형식과 해시 검증]
    V --> E[기준 버전과 같은 조건으로 평가]
    E --> G{자동 게이트}
    G -->|pass| D[프로덕션 환경으로 비공개 준비 배포]
    G -->|fail / unknown| Q[자동 보류 · 기존 버전 유지]
    D --> H[비용 없는 smoke 검사]
    H -->|pass| P[동일 deployment 자동 승격]
    H -->|fail / unknown| Q
    P --> O[짧은 사후 확인]
    O -->|이상| R[직전 정상 deployment 복구]
    O -->|정상| L[정상 버전 기록]
    F[사용자 피드백] --> X[중복 제거와 자동 분류]
    X --> W[비공개 실험 데이터]
    W -. 참고만 .-> E
    B[기존 검증 회귀셋 · 읽기 전용] --> E
```

본문 추출에는 Cheerio와 Turndown을 유지하고, AST 청킹 후보는 remark, 검색 후보는 현행 BM25와 Orama를 사용한다. 정확 코사인과 RRF, 현재 글과 글 다양성 정책을 재사용한다. ir-measures는 검색 지표, Promptfoo는 저장 답변의 규칙 검사를 담당한다. Kiwi는 오프라인 실험 후보이며 운영 필수 의존성이 아니다.

이들은 도입 설계다. 현재 운영에서 remark, Orama와 새 평가 게이트가 실행 중이라는 뜻은 아니다.

## 3. 사람 검토를 대체하는 정책

| 이전 단계 | 새 자동 처리 | 실패하거나 판단이 부족할 때 |
| --- | --- | --- |
| 관리자 화면에서 👎 검토 | 예약 작업이 개인정보 의심, 중복, corpus 연결 가능 여부를 분류 | 격리 후 종료. 승인 대기 없음 |
| 사람이 새 expectedPostIds 확정 | 기존 검증셋은 고정. 새 자동 라벨은 weak 데이터로 분리 | gold 정답셋으로 승격하지 않음 |
| 사람이 검색 후보 채택 | 고정된 회귀·성능·무결성 기준으로 pass/fail 결정 | 기존 검색 유지 |
| 사람이 배포 승인 | 단계별 게이트 성공 시 같은 준비 deployment를 자동 승격 | 준비 배포는 서비스 도메인에 연결하지 않음 |
| 사람이 배포 문제 확인 | 제한된 자동 smoke 검사와 버전 확인 | 직전 정상 deployment로 자동 복구 |

여기서 gold는 이미 검증된 고정 회귀 기준이고 weak는 자동으로 추정한 실험 자료다. 자동 라벨을 충분한 근거 없이 gold로 바꾸는 경로는 만들지 않는다. 기존에 사람이 만든 기준을 재사용하는 것은 앞으로의 운영에 사람 검토를 요구하는 단계가 아니다.

## 4. 검증 데이터가 스스로 오염되지 않게 한다

### 4.1 고정 회귀셋

현재 `eval/questions.jsonl`의 53문항을 초기 회귀 기준으로 고정한다. 실제 구현 때 입력 해시와 문항 ID 목록을 manifest로 기록한다. 행 수만으로 동일성을 판정하지 않는다. 자동 workflow의 쓰기 허용 목록에서 이 파일과 기준 manifest를 제외한다.

이 목록은 모든 관련 글을 전수 판정한 자료가 아니다. 업무 HitRate와 알려진 정답의 순위 회귀를 확인하는 데 사용하며, 전체 관련 글 Recall이나 실제 사용자 품질의 완전한 증명으로 취급하지 않는다. 불완전 qrels로 계산한 nDCG 등은 `known_targets_only`로 표시하고 품질 향상을 단정하는 근거로 사용하지 않는다.

새 글이 생기면 평가셋을 자동으로 덮어쓰는 대신 같은 고정 질문을 새 corpus에서 baseline 검색과 후보 검색 모두에 실행한다. 원시 사용자 피드백과 후보 검색 결과는 이 정답 목록을 변경할 수 없다.

### 4.2 자동 피드백 데이터

운영 원시 질문과 답변은 기존 비공개 저장소에서 TTL 안에 처리한다. 공개 저장소에 새 사용자 질문이나 답변을 자동 커밋하지 않는다. 정규식 마스킹만으로 이름과 회사명 등 모든 개인정보를 제거할 수 있다고 가정하지 않는다.

예약 작업은 다음 상태 중 하나로 종료한다.

| 상태 | 조건 | 결과 |
| --- | --- | --- |
| `duplicate` | 동일 마스킹 질의와 문맥 해시가 이미 있음 | 재추가하지 않음 |
| `unlabelled` | 새 피드백이며 근거를 확정할 정보가 없음 | 실패 빈도 통계에 반영, 정답으로 사용하지 않음 |
| `weak_labelled` | 저장 근거 또는 선택 로컬 분석으로 후보 글을 제안할 수 있음 | 비공개 실험 결과에만 사용 |
| `quarantined` | 개인정보 의심, 출처 누락, 입력 오염 또는 버전 불일치 | 공개 출력과 승격 점수에서 제외 |

현재 답변이 인용한 글이나 사용자가 👎를 누른 답의 출처를 자동으로 올바른 정답이라고 취급하지 않는다. 로컬 judge가 없으면 unlabelled로 처리한다. 다른 유료 judge를 자동 호출하지 않는다. 로컬 judge가 있어도 그 일치만으로 gold를 갱신하지 않는다.

원시 자료는 기존 피드백 보관 기간 안에서만 비공개 저장한다. 기본 설계는 공개 Actions artifact에 이를 싣지 않으며, 피드백 읽기 작업은 쓰기 권한 없는 토큰을 사용한다. cursor와 배포 상태 저장은 신뢰된 별도 작업에서 기존 비공개 Redis의 별도 key namespace에 쓰고 전용 secret을 사용한다. 읽기 전용 토큰으로 상태를 저장할 수 있다고 가정하지 않는다. 신뢰하지 않는 PR에는 상태 쓰기와 배포 credential을 전달하지 않는다. 로그에는 집계 수와 익명 해시만 기록한다. 관리자 화면은 선택적인 상태 조회로 남길 수 있지만 어떤 승인 버튼도 처리의 필수 조건이 아니다.

## 5. 변경 종류별 자동 게이트

모든 게이트는 `pass`, `fail`, `unknown`을 구분한다. 자동 승격은 필수 게이트가 모두 pass인 경우에만 허용한다. skipped, not_run, timeout과 입력 누락은 pass가 아니다. 평가 자료가 없으면 unknown으로 보류하며 API에서 자동 보충하지 않는다.

| 변경 종류 | 필수 검사 | 자동으로 바꾸지 않는 것 |
| --- | --- | --- |
| 새 글과 본문 수정 | 인덱스 검증, 기존 정답 글 존재, 같은 corpus에서 현행 backend의 keyword 회귀, 요청 예산, 모델 벡터 일관성 | gold 기준과 backend 선택 |
| 사전 등록 backend 설정 | 같은 corpus의 legacy/후보 비교, 고정 회귀셋에서 새 실패 0, 알려진 정답의 MRR 하락 없음, 원시/최종 순위 계약, 자원 예산 | 프롬프트·생성 모델·의존성·운영 코드 |
| 청킹 설정 | 원문 snapshot 고정, 코드·표·제목 보존, 전체 새 벡터 입력 완전성, keyword 및 hybrid 회귀 | 모델과 차원 혼합 금지 |
| 사용자 피드백 추가 | 중복과 개인정보 의심 검사, 실제 저장 맥락과 해시 검증 | gold 및 공개 Git 입력 |
| 프롬프트·생성 모델·코드 변경 | 기본 자동화 미지원으로 종료 | 자동 작성·병합·배포하지 않음 |

사전 등록 설정은 검토된 코드가 이해하는 열거형 후보다. 자동 작업이 임의의 코드를 생성하거나 수정해서 후보를 추가하지 않는다. 새 backend 구현과 최초 workflow 설치는 개발 작업이며 이 문서는 그 작업을 완료했다고 주장하지 않는다.

일상 콘텐츠 갱신의 keyword 검사에서는 기존 CI와 같은 paraphrase 제외 기준 적중률 90% 이상, 고정 기준 대비 새 실패 0을 모두 요구한다. hybrid 비교는 동결 snapshot과 질문 벡터가 완비된 backend 및 청킹 변경에 필수다. 일상 갱신의 통과가 새로운 hybrid 품질을 검증한 것으로 표시되지 않게 한다.

기존 정답 글이 삭제되거나 본문 변경으로 고정 기준을 충족하지 못하면 자동으로 정답을 바꾸지 않고 보류한다. 이렇게 하면 사람 없이도 종료되지만 최신 글 반영이 지연될 수 있다. 보류 사유는 자동 집계하고 다음 예약 실행은 같은 고정 정책으로 다시 시도한다. 반복 실패를 통과로 완화하지 않는다.

## 6. 입력 준비와 재현

무료 반복 평가에는 모델 API를 새로 부르지 않고 저장 자료를 사용한다. 원본 HTML과 변환 Markdown을 따로 저장해 추출기 변경은 HTML, 청커 변경은 Markdown에서 재실행한다. 최초 snapshot은 배포에 포함된 공개 corpus와 이미 존재하는 검증 결과에서 입증 가능한 범위만 가져온다.

질문 벡터와 당시 답변 근거가 현재 산출물에 없는 경우, 현재 인덱스로 과거 근거를 추정해 채우지 않는다. source provenance가 없는 결과는 `provenance_missing`이다. 신규 캡처는 기존 정상 요청에서 동결한 입력과 출력 또는 선택 로컬 실행으로 준비하는 별도 producer가 필요하다. 이 경로를 구현하기 전에는 해당 모드를 자동 승격 조건에서 성공으로 취급하지 않는다.

후보 평가 loader에는 완료 manifest와 파일 무결성 검증을 적용한다. 현행 운영 v1 loader는 최초 전환에서 계속 지원하고, 후보 manifest 부재 때문에 기존 정상 배포가 깨지지 않게 한다. 파일 손상과 참조 불일치는 fail, 현재 설정과 다른 온전한 과거 실행은 historical replay로 구분한다.

설치·모델 다운로드와 평가 실행은 분리한다. 평가 프로세스와 자식 프로세스의 외부 통신이 실제로 차단되는 격리 환경에서 정상 평가 성공 및 의도적인 외부 연결 실패를 검증해야 한다. 환경변수를 비우는 것만으로 네트워크 격리가 되었다고 보지 않는다.

## 7. 자동 배포와 복구

### 7.1 사전 준비

현재 Vercel Git 자동 배포를 그대로 둔 채 게이트 뒤에 자동 승격을 추가하면 검사를 통과하기 전에 서비스가 바뀔 수 있다. 구현 시 먼저 운영의 자동 도메인 연결을 제어하고, 준비 deployment가 검사 전 프로덕션 도메인을 받지 않는 것을 확인해야 한다. 이 전제의 검증과 프로젝트 설정 변경은 아직 수행하지 않았다.

정상 배포 기록은 `deploymentId`, `gitSha`, `corpusSha256`, `searchConfigSha256`, `goldSha256`, `gatePolicyVersion`, `gateResultSha256`를 함께 저장한다. backend는 런타임 환경변수만으로 바뀌지 않고 배포에 고정된 설정 해시와 연결한다. 동일 corpus와 엔진 설정으로 검사한 실행만 승격할 수 있다.

### 7.2 상태 전이

`prepared → validated → evaluated → staged → smoke_passed → promotion_pending → promoted → verified`가 정상 경로다. 승격 호출 전의 실패는 `held`, 승격 호출 이후 결과 불명확은 `reconciling`, 복구 성공은 `rolled_back`, 확인된 복구 실패는 `rollback_failed`로 기록한다. 복구 호출의 응답까지 불명확하면 `rollback_pending`으로 남겨 다음 자동 대조가 확인한다. 사람 승인 대기 상태는 없다.

승격 API를 호출하기 전에 실행 ID, 후보 deployment ID, 직전 정상 deployment ID, 모든 평가 해시와 `promotion_pending` 상태를 기존 비공개 상태 저장소에 영속화한다. 저장 실패 시 승격 호출을 하지 않는다. 응답 timeout을 승격 실패로 단정하지 않고 실제 도메인의 대상 ID를 읽는다. 후보가 연결됐으면 사후 검사, 직전 정상 버전이면 held, 다른 버전이거나 읽지 못하면 reconciling으로 처리한다.

모든 새 반영 작업은 미완료 intent와 실제 도메인의 대조를 먼저 수행한다. 별도 `rag-reconcile` 예약 작업도 15분 주기로 같은 대조를 수행한다. 예약 시각은 서비스의 실행 지연 영향을 받으므로 즉시 복구 SLA가 아니다. 미완료 상태가 있으면 새 후보를 승격하지 않는다. runner 종료와 승격 직후 timeout을 재현하는 검사에서 다음 실행이 미검증 후보를 정상 기록으로 간주하지 않아야 한다.

- 유일한 반영 작업은 공통 concurrency group `blog-agent-production-publish` 안에서 실행하고 `cancel-in-progress: false`를 사용한다. 순서가 보장된 영구 큐로 간주하지 않는다.
- 잠금 획득 뒤 최신 develop과 배포 기록을 읽는다. corpus/정책/정답 해시 중 하나라도 바뀌면 기존 평가 결과를 버리고 한 차례 재생성·재검증한다. 다시 바뀌면 보류한다.
- 한 실행에서 후보는 하나만 승격한다. 실패한 후보를 모델 호출로 자동 수리하거나 지표 기준을 낮추지 않는다.
- 프로덕션 환경 변수로 준비 배포를 생성하되 도메인을 붙이지 않는다. smoke가 pass면 그 deployment ID를 그대로 승격한다. Preview를 새로 빌드해 다른 결과를 승격했다고 주장하지 않는다.
- Git에 커밋한 뒤 생길 별도 push CI에 기대지 않는다. `GITHUB_TOKEN`의 push가 후속 workflow를 시작하지 않을 수 있으므로 동일 작업에서 필수 검사를 완료한다.

### 7.3 smoke와 복구의 범위

smoke는 embed 및 widget의 HTTP 200, 비로그인 관리자 API의 401, 읽기 전용 release metadata의 SHA와 인덱스·설정 해시를 확인한다. release metadata에는 키와 사용자 데이터를 넣지 않는다. 모델 API를 호출하지 않으므로 smoke 통과를 실제 새 생성 답변의 품질 통과라고 부르지 않는다.

승격 직후 같은 검사를 최대 3회, 각 요청 제한 5초, 최대 60초 안에서 실행한다. 연속 2회 모든 필수 검사가 pass인 경우에만 verified와 마지막 정상 기록을 갱신한다. unknown은 성공으로 세지 않는다. 연속 2회 필수 검사 실패 또는 3회 안에 연속 2회 pass를 얻지 못하면 직전 정상 deployment로 한 차례 복구하고 그 버전의 해시와 공개 응답을 다시 확인한다. 따라서 fail→pass→fail, pass→fail→pass와 pass→unknown→pass는 정상으로 기록하지 않는다. 이상 판정은 배포 ID를 바꾸지 않은 기존 외부 모델 서비스 장애와 구분한다. 실패한 deployment는 자동 재승격하지 않고 다음 후보 생성까지 차단한다.

외부 접속 장애로 candidate와 이전 배포를 구분할 수 없으면 서비스에 도달했다고 단정하지 않고 reconciling으로 기록한다. 자동 대조는 실제 대상과 intent를 확인하고 검증하지 못한 후보가 연결돼 있으면 위 사후 검사 또는 이전 정상 버전으로의 복구를 수행한다. 복구 호출 전 시도 횟수와 대상 ID를 영속화하고 사건당 변경 호출 1회 한도를 실행 재시작으로 초기화하지 않는다. 복구 결과가 불명확하면 rollback_pending에서 읽기 대조를 반복하되 변경 호출을 무한 재시도하지 않는다. 확인된 실패는 rollback_failed로 기록한다. 기존 deployment를 자동 삭제하지 않는다.

자동화는 장애를 완전히 감지하지 못한다. 이 설계의 즉시 복구 범위는 구조적 HTTP 응답과 버전·인덱스 무결성이며, 의미가 잘못된 답변 전체를 즉시 알아내는 것은 아니다.

## 8. 자원과 무인 운영 한도

- 반복 평가 외부 모델 호출: 0. 무료 한도 소진 시 유료 제공자로 전환하지 않는다.
- 자동 후보: 실행당 1개. 경합 재생성 1회, 복구 1회. 전체 작업 timeout 15분을 초기 목표로 사용한다.
- 기존 제안 자원 예산인 warm p95 50ms, 최초 로드 1초, RSS 증가 128 MiB와 baseline 대비 p95 25% 이내를 자동 gate 후보로 유지한다. 실측 전 목표이며 달성 기록이 아니다.
- 주기 작업이 취소되거나 순서를 놓치면 다음 실행은 미완료 배포 intent를 먼저 대조한 뒤 마지막 정상 manifest와 비공개 피드백 cursor를 읽는다. 모든 입력에 idempotency key를 붙인다. 피드백 처리 완료와 배포 gate 결과를 분리하고, 각 입력의 terminal 분류와 필요한 집계가 영속화된 경우에만 cursor를 완료한다. 저장 실패는 미완료로 남겨 재처리한다. 관측한 입력이 원시 TTL 만료로 사라지면 성공 대신 expired 집계로 기록한다.
- 모델에 의한 의미 판정은 선택 실험이다. 모델이 없거나 결과가 다르면 보류하며 운영은 계속 기존 경로를 사용한다. 무인 운영을 위해 로컬 장비의 상시 기동을 전제하지 않는다.

## 9. 구현 변경 범위

아래는 설계 변경의 작업 범위다. 아직 실행 명령, 고정 버전과 직렬화 스키마까지 완성된 구현 명세는 아니며 이전 A01~A10 중 관련 과제를 이어서 해결해야 한다.

| 구분 | 변경 대상과 목적 |
| --- | --- |
| Modify | `eval/feedback.ts`, `.github/workflows/feedback.yml`: 관리자 승인 export 의존을 제거하고 집계·비공개 분류·idempotent cursor로 전환. gold 자동 커밋 중단 |
| Modify | `lib/feedback.ts`, `lib/feedback-deps.ts`, `lib/chat-handler.ts`: 자동 처리 상태, TTL과 출처 snapshot capture 계약. 공개 관리자 API의 권한을 넓히지 않음 |
| Create | `eval/auto-gate.ts`, `eval/capture-run.ts`, `eval/release-state.ts`: pass/fail/unknown, 불완전 입력 거절, 배포 기록 계약 |
| Create | `.github/workflows/rag-publish.yml`, `.github/workflows/rag-reconcile.yml`, `scripts/rag/stage-release.ts`, `scripts/rag/verify-release.ts`, `scripts/rag/rollback-release.ts`, `scripts/rag/reconcile-release.ts`: 같은 해시 후보의 준비·검사·승격·복구와 미완료 intent 대조 |
| Create | `app/api/release/route.ts`: 민감정보 없는 배포·corpus·검색 설정 식별 정보, 읽기 전용 |
| Modify | `.github/workflows/ingest.yml`, `.github/workflows/ci.yml`, `ingest/run.ts`, `lib/index-store.ts`, `lib/env.ts`, `app/api/chat/route.ts`: 게이트·설정 해시·운영 v1 호환·현행 자동 배포 경로 조정 |
| Create | `tests/auto-gate.test.ts`, `tests/feedback-automation.test.ts`, `tests/release-state.test.ts`, `tests/release-route.test.ts`: 세 상태, 독립 기준 보호, 비공개 데이터, 배포 상태 전이와 롤백 |
| Modify | `package.json`, `package-lock.json`, `.env.example`, `README.md`: 고정 도구와 실행 진입점, 최초 설정, 무인 운영 범위 설명 |
| No automatic write | `eval/questions.jsonl`, 고정 gold manifest, gate 정책 및 실행 코드. 자동 데이터 작업이 자신의 통과 기준을 수정하지 않음 |

이전 설계의 Orama와 AST 도입 파일은 그대로 재사용한다. 패키지 설치, index/manifest 입력 스키마, offline 격리 도구, producer와 gate 명령은 이전 구현 준비 검토의 미해결 과제이며 삭제된 사람 승인 단계를 대신해 자동으로 해결됐다고 표시하지 않는다.

## 10. 검증할 시나리오

1. 후보가 모든 필수 검사를 통과하면 승인 입력 없이 staged부터 verified까지 한 번 진행한다.
2. unknown, skipped 또는 누락 snapshot은 held로 끝나고 현재 도메인과 gold 파일은 바뀌지 않는다.
3. 임의의 👎와 조작된 expectedPostIds로 gold 해시 또는 pass 기준을 바꿀 수 없다. weak 점수가 좋아도 hard gate 실패를 뒤집지 못한다.
4. 개인정보 의심 자료는 비공개 quarantine에 남고 공개 커밋·로그·artifact에 노출되지 않는다.
5. gold 글 삭제, 차원 불일치, 파일 변조와 stale corpus는 push 또는 승격 전에 실패한다.
6. 평가한 후보와 stage deployment의 SHA 또는 검색 설정 해시가 다르면 승격하지 않는다.
7. 준비 배포 전에는 프로덕션 도메인이 바뀌지 않고 Git push로 별도 배포가 우회 실행되지 않는다.
8. 동시 ingest/feedback/publish, pending 취소와 재실행에서 동일 피드백의 중복 처리·유실 및 오래된 후보 승격이 없다.
9. 승격 후 연속 2회 pass일 때만 정상으로 기록한다. 혼합 결과, unknown과 기준 미충족은 한 차례 복구하고 실패 상태를 유지한다.
10. 네트워크가 차단된 정상 회귀 평가가 성공하고 외부 연결을 시도하는 평가 provider 및 자식 프로세스는 실패한다.
11. 승격 API timeout과 runner 종료 뒤 다음 실행이 미완료 intent와 실제 도메인을 대조한다. 이미 반영된 후보를 held만 기록하고 방치하거나, 미검증 상태를 정상 기록으로 덮어쓰지 않는다.
12. 분류 결과 저장 실패 시 피드백 cursor가 전진하지 않으며, 재처리와 TTL 만료를 중복 성공으로 계산하지 않는다.

## 11. 판단의 한계와 대안

완전 자동화가 모든 답변의 사실성을 보증하지는 않는다. 현재 고정 기준이 놓치는 질문은 남는다. 이를 사람 승인으로 돌려놓는 대신 자동 반영의 범위를 검사 가능한 콘텐츠와 사전 등록 검색 설정으로 한정하고, 확실하지 않으면 기존 버전을 유지한다.

새 자동 라벨을 즉시 gold로 쓰는 대안은 데이터 오염과 자기평가 위험 때문에 채택하지 않는다. LLM 하나의 점수만으로 통과시키는 방식도 기본안에서 제외한다. 여러 로컬 모델의 합의는 선택 실험으로 남지만 객관적 정답의 대체물이 아니다.

이 설계는 운영의 반복 승인 단계를 제거한다. 설치와 제공자 계정 설정이 자동 완료됐다는 뜻이나, 현재 저장소가 이미 자동 반영하고 있다는 뜻은 아니다. 이번 변경으로 외부 앱의 실제 배포 정책을 바꾸거나 배포를 실행하지 않았다.

## 12. 공식 참조

- [GitHub concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency): 실행 직렬화와 pending 취소를 다루며 영구 큐를 대신하지 않는다.
- [workflow triggering](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow): GITHUB_TOKEN push 이후 별도 CI를 전제하지 않는다.
- [Vercel promotion](https://vercel.com/docs/deployments/promoting-a-deployment): 준비 deployment를 검증한 뒤 승격하는 방식. 실제 프로젝트의 권한과 도메인 설정은 구현 시 확인해야 한다.
