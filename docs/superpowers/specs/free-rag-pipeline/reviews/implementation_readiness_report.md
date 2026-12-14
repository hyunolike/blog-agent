# Stage 9 — Implementation Readiness Test

- 날짜: 2026-12-14
- 방식: uninterrupted single pass. 세 검토자 모두 native spawn_agent, fork_turns none.
- 대상: [design_draft.md](../design_draft.md) DetailedRange236–273행. 선행 절은 계약과 정의 확인용.
- 대상 SHA-256: e61fdbb3777a0176c40bd399d0675be866e067d73231a5b51dc1e39c440aa65a.
- 문맥: [review_input.json](review_input.json). 이전 보고서와 부모 대화, 외부 URL은 전달하지 않았다.
- 원시 결과: Blocker0, Major12, Nit0. 세 검토자 completed.
- 판정: 구현 준비 미충족. 중복은 통합 보고서에서 병합하며 수정은 수행하지 않는다.

## Implementation Readiness — completed

판정: 구현 준비 미충족. 목표와 주요 동작 계약은 있지만 §9만으로는 입력 형식, 라이브러리 설정, 실행 경계와 배포 절차를 추가 설계해야 한다.

### S9-R1 — Major — 저장 입력을 만드는 작업이 없다
- 대상: §9 단계1–3, 242–244행 “기준선 고정”, “저장 답변과 당시 출처를 재생”.
- §5.1–5.2의 요구 정보를 처음 확보해 승인 snapshot으로 만드는 명령, producer, 경로와 완료 조건이 없다. 현재 eval/retrieval.ts는 질문 벡터를 저장하지 않고 eval/answers.ts에도 당시 근거, runId와 전체 해시가 없다. 피드백도 근거 본문 대신 ID를 저장한다.
- 준비 단계에 기존 인덱스 벡터 추출, 질문 벡터 준비, 답변과 당시 근거 동결, 공개 fixture 검수 및 필수 누락 시 API 호출 없이 실패하는 assertion을 지정한다.

### S9-R2 — Major — 직렬화와 해시 계약이 부족하다
- 대상: §9 단계1·3·5, 242·244·246행 “eval/manifests/baseline.json”, “일치하지 않는 run 해시는 실패”, “새 ingest/manifest.ts”.
- 필드 이름과 완료 원칙은 있으나 실제 JSON 스키마, 필수 여부, 파일 참조, 해시 대상 바이트/canonicalization, 완료 상태 표현이 없다. 과거 설정과의 차이 및 파일 손상을 구분하지 않으면 이전 실행 재채점을 막을 수 있다.
- baseline, 후보 manifest, 질문 벡터와 답변 replay의 타입·예시, 처리표, 종료 코드와 테스트 기대값을 고정한다.

### S9-R3 — Major — 검색 adapter와 진단 API의 설계가 남는다
- 대상: §9 단계1·4, 242·245행 “원시/최종 순위를 구분”, “기존 API를 유지하는 adapter”.
- 현행 Searcher.search는 mode 없이 최종 결과만 반환한다. 원시/top-10 API와 필요한 단계1의 lib/retrieval.ts 변경이 없다. Orama schema/tokenizer, stemming/stopword/prefix/typo 값과 score 변환도 정해지지 않았다.
- 평가용 진단 API와 공개 동기 계약, 반환 타입, Orama 옵션 및 초기화를 확정한다. mode 경로, 라벨 미전달, 동점 순서, 운영 결과 보존 assertion을 지정한다.

### S9-R4 — Major — 의존성과 쓰기 허용 목록이 확정되지 않았다
- 대상: §9 단계2–8, 243–249행, §11 263행 “lockfile”, “eval/fixtures/”, “실제 고정 버전…설치 전 다시 대조”.
- 패키지 버전, Python runtime과 도구, lockfile 이름이 없다. npm manifest는 단계4에만 있어 단계3 Promptfoo와 단계5 AST 의존성의 범위가 불명확하다. 작성 fixture/테스트가 디렉터리뿐이다.
- 고정 버전, 설치/잠금 명령과 경로, runtime/dev 분류 및 파일 단위 허용 목록을 확정한다.

### S9-R5 — Major — 오프라인 실행 강제 수단이 없다
- 대상: §9 단계2·3·6, 243·244·247행 “네트워크 차단 실행”, “egress 차단 검증”.
- telemetry/update 설정만으로 평가 프로세스와 자식 프로세스의 연결을 막지 못한다. 지원 환경, 격리 명령과 검증 파일이 없다. 현재 CI도 일반 Node 실행에 키를 비우는 방식이다.
- 설치와 준비 뒤 적용하는 로컬/CI 격리 방법을 정한다. 외부 연결 부정 fixture가 실패하고 정상 평가가 같은 격리 환경에서 성공하는 검증을 지정한다.

### S9-R6 — Major — 커밋 gate와 복구 절차가 실행 가능한 수준이 아니다
- 대상: §9 단계6·8 및 253행 “커밋 직전 검사 검증”, “사람 승인 후에만 기본 엔진 변경”, “같은 SHA와 활성 backend를 확인”.
- workflow별 필수 명령·입력, 비교 결과 판정 형식, 공통 concurrency 값, 재검증 후 커밋 파일 집합이 없다. continue-on-error를 대체할 gate와 복구 SHA 기록/설정 변경/재배포/확인 순서도 정해지지 않았다.
- gate 명령과 종료 코드를 고정하고 invalid index, stale cache, 새 회귀 실패와 push 경합에서 push 없음과 기존 파일 보존을 검사한다. 승인 기록, 복구 명령과 확인 시나리오를 추가한다.

읽기: implementation_readiness persona와 standard, review_input.json, 대상1–273행 전체, 입력 목록의 README/package와 lib/eval/ingest 및 workflow3개. 기존 설계/계획 관련 검색·인덱스·평가·배포 절. 이전 보고서/외부 URL을 읽지 않았고 쓰기·설치·빌드·테스트 없음. 별도 로컬 추론 운영은 결함에서 제외했다.

## Codebase Details — completed

현재 동작을 잘못 단정한 Blocker는 발견하지 못했다. 다음 Major5건을 보고한다.

### S9-B1 — Major — 변경 종류와 정확한 파일 경계가 미확정이다
- 대상: §9 242–249행 “새 eval/python/pyproject.toml, lockfile”, “assertions.ts, promptfooconfig.yaml”, “이 문서, 기존 설계의 관련 절”.
- Create/Modify/Delete가 일관되지 않고 lockfile과 일부 파일의 상대 경로가 없다. eval/fixtures/와 eval/python/tests/는 작성 입력인데 디렉터리만 제시된다.
- 각 파일에 작업 종류와 완전한 상대 경로를 붙이고 fixture와 테스트까지 열거한다. 제안 파일의 부재 자체는 결함이 아니다.

### S9-B2 — Major — 단계1에서 원시 순위를 얻을 API와 변경 경계가 없다
- 대상: §9 242행 “원시/최종 순위를 구분해 보존”.
- lib/retrieval.ts:23–25의 search는 최종 배열만 반환한다. 내부 BM25/vector(56–93), 융합 순위(102–108)는 지역 상태이며 반환 전에 현재 글·다양성 정책이 적용된다. eval/retrieval.ts:32–39도 최종 결과만 받는다.
- 그런데 단계1에 lib/retrieval.ts 변경이 없고 단계4에만 있다. 단계1에 진단 API와 해당 파일 변경을 넣고 기존 계산을 공유하게 한다.

### S9-B3 — Major — 답변 재생 입력 producer가 빠졌다
- 대상: §9 244행 “저장 답변과 당시 출처를 재생. 일치하지 않는 run 해시는 실패”.
- eval/answers.ts:22–34,55–63은 실제 모델 호출이고 출처 블록은36–42에서 메모리에만 구성된다. 저장행89에는 당시 출처 본문과 runId 및 해시가 없다. lib/chat-handler.ts:142–152의 피드백 저장도 ID와 짧은 버전뿐이다.
- eval/answers.ts를 수정할지 별도 exporter를 만들지 결정해 작업 목록에 넣는다. 완전 snapshot 스키마/생성과 불완전 기존 결과 거절 조건을 정한다.

### S9-B4 — Major — backend 설정 전달과 캐시 계약이 없다
- 대상: §9 245행 “기존 API를 유지하는 adapter와 legacy 기본 플래그”.
- app/api/chat/route.ts:17–23은 env를 읽지만 loadIndex에는 전달하지 않는다. lib/index-store.ts:6–13이 실제 검색기를 만들고 전역 캐시한다. eval/retrieval.ts:28, eval/answers.ts:26은 loader 없이 직접 생성한다.
- 단계4에 loader가 없고 단계5에 있다. backend를 인자로 전달할지 환경에서 읽을지, 캐시와 평가 후보 선택을 어떻게 분리할지 확정하고 모든 생성/호출 파일을 단계4에 포함한다. 평가가 운영 env 때문에 다른 backend를 실행하지 않는 검사도 필요하다.

### S9-B5 — Major — 의존성 설치와 단계 순서가 맞지 않는다
- 대상: §9 243–246·251행 “1~3의 평가 기반을 먼저 완성한 뒤 4와 5를 각각 별도 변경으로 검증”.
- Promptfoo는 현재 package.json에 없지만 단계3이 사용하고 npm manifest는 단계4에만 있다. 단계5의 unified/remark-parse도 직접 선언되어 있지 않으며 그 단계에 manifest 변경이 없다.
- 최초 사용 단계에 각 고정 버전과 설치 위치/명령 및 manifest/lockfile 변경을 배정한다. tsconfig의 전체 TS include 때문에 단계별 타입 검사와 빌드도 검증한다.

읽기: codebase_details persona, implementation-readiness-standard, review_input.json, 대상 전체. 실제 package.json, lib/index-store·provider·env·retrieval·types·tokenize·vector·chat-handler·prompt·pii, app/api/chat/route.ts, eval4개, ingest/build·run·chunk·extract·sitemap, workflow3개, .gitignore, Vitest/TS설정. 생성자/loader/provider/build 호출 검색. README1–200행. lib/llm.ts와 feedback.ts는 일부 출력만 확인했다. 기존 장문 설계/계획, 단순 단위 테스트와 외부 URL은 읽지 않았다. 쓰기·설치·빌드·테스트 없음.

## Style — completed

### S9-T1 — Major — run 해시 실패 조건이 불명확하다

- 위치: §9 단계별 작업과 검증 계획, 244행.
- 인용: “저장 답변과 당시 출처를 재생. 일치하지 않는 run 해시는 실패.”
- run 해시의 대상과 비교 기준이 없어 실패 조건을 구현하거나 검증할 수 없다. 저장 파일 무결성과 현재 설정과의 차이를 구분해야 한다. 후자를 뜻하면 §5.2의 이전 실행 재채점 경로를 막을 수 있다.
- 저장 manifest와 답변/출처 파일의 무결성 불일치는 실패, 현재 modelId/promptHash/corpusHash/sourcesHash 차이는 이전 실행 재채점으로 표시하도록 구분한다.

읽음: style persona, 대상236–273행, review_input.json. 앞 절은 해시 처리와 평가 용어 정의에만 사용. 기존 보고서, 외부 URL과 구현 파일은 열지 않았다. 쓰기·빌드·실행 검증 없음. 새 경로는 제안으로 취급. 추가 방어적 단서 지적 없음.
