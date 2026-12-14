# Stage 7 — Critic Review

- 날짜: 2026-12-14
- 방식: uninterrupted single pass. 세 검토자 모두 native spawn_agent, fork_turns none.
- 대상: [design_draft.md](../design_draft.md) FeatureRange 1–235행, 나머지는 정의 확인용.
- 대상 SHA-256: e61fdbb3777a0176c40bd399d0675be866e067d73231a5b51dc1e39c440aa65a.
- 문맥: [review_input.json](review_input.json). 이전 검토 보고서와 부모 대화는 전달하지 않았다.
- 원시 결과: Blocker 0, Major 4, Nit 1. 중복(S7-T1과 S6-C1)은 통합 보고서에서 병합한다.
- 모든 결과는 구현이나 성능 실증이 아닌 문서 검토다.

## Design Critic — completed

### S7-D1 — Major — 무료 회귀 입력의 최초 확보 경로가 없다

- 위치: §5.2 답변 평가의 세 경로, 182행: “저장된 runId와 questionId로 답변 및 당시 출처를 읽는다.” 관련 §5.1 172행.
- 현행 eval/retrieval.ts는 질문 벡터를 메모리에서만 사용한다. eval/answers.ts의 저장 행에는 답변과 citedPosts가 있지만 당시 출처 블록, corpus/prompt 해시와 질문 벡터가 없다. 운영 ResponseContext도 chunk ID와 짧은 promptVersion을 저장하므로 청크 변경 뒤 원래 근거를 확정할 수 없다.
- 필수 회귀가 계속 not_run이 되거나 누락 provenance를 사후 생성해 재현성이 있는 것처럼 보일 수 있다. 현재 인덱스로 옛 근거를 보충하면 §5.2 184행의 금지 조건과 충돌한다.
- 최초 capture 계약을 정해 동결 corpus, 질문 벡터, 실제 입력 메시지, 출처 본문, 모델 설정과 해시를 함께 저장한다. 허용 실행 방식과 비용 경계, 최소 fixture 범위를 정한다. 증명할 수 없는 과거 결과는 provenance_missing으로 제외한다.

### S7-D2 — Major — corpus 변경 시 승격 차단과 일일 수집의 관계가 불명확하다

- 위치: §6 자동 수집, 피드백과 공개 데이터, 201행 “현재 운영 corpus가 바뀌어 캐시가 맞지 않으면 … 승격 검사를 막는다.” 203행 “형식, 기존 평가 문항의 참조와 keyword 회귀를 검사한 뒤에만 data/index.json을 커밋한다.”
- 201행을 자동 수집에도 적용하면 새 글만 추가돼도 승인 snapshot과 해시가 달라 수집이 막힌다. 203행의 keyword만으로 배포하면 §5.3 필수 입력 완전성 조건을 우회할 수 있다. 변경 종류별 gate와 새 snapshot 승인 절차가 없다. 기존 새 글 하루 내 반영 요구에도 영향을 준다.
- 엔진 승격과 일상 corpus 갱신의 검사 정책을 분리한다. 후자가 keyword gate면 조건과 한계를 명시하고, hybrid 필수면 새 corpus에서 legacy/후보를 함께 평가할 snapshot 준비와 보류 해제 절차를 정한다.

### S7-D3 — Major — qrels의 판정 범위가 없다

- 위치: §5.1 데이터와 결과 형식, 168행 “기본은 이진 정답”; §5.3 승격 조건, 192행 “Recall@10, nDCG@10과 MRR@10이 같은 baseline보다 낮지 않아야 한다.”
- 기존 expectedPostIds는 업무 HitRate용 기대 글 목록이며 모든 관련 글을 판정한 목록이 아니다. 그대로 qrels에 옮기면 새로 찾은 미판정 관련 글을 비관련으로 다룰 수 있고 후보의 nDCG/MRR이 불리해진다.
- 회귀용 기대 글과 성능 비교용 qrels를 분리한다. 최종 질문에 대해 전체 글 검수 또는 baseline/후보 top-k의 익명 pooling 판정, 미판정 처리 및 coverage 기록을 정한다. 해당 범위에서만 성능을 주장한다.

읽기: design_critic.md, feature-spec-standard.md, review_input.json, 대상 전체, README, 기존 설계의 목적·수집·검색·보안·평가·개인정보/피드백 관련 절, 기존 계획의 전역 제약·인덱스·평가 관련 부분. 입력 목록의 package, retrieval, tokenize, index-store, types, env, provider, prompt, pii, eval4개, ingest4개, workflow3개. chat-handler는 검색/피드백 경로, feedback은 계약과 저장/내보내기 부분을 확인했다. 기존 명세·계획 전체와 피드백 후반은 전수 검토하지 않았다. 빌드·실험·외부 URL 확인 없음. 외부 사실 주장은 unverified.

## Structural — completed

구조 검토 결과: 통과. 보고할 중대 결함 없음.
문제·목표 §1, 비목표 §1.4, 아키텍처 §2–4, 위험과 완화 §3·5·6·8, 대안 §7은 제공 표준의 요구 내용을 충족한다. 특정 영문 제목은 요구되지 않는다. H1/H2/H3 계층, 표 열 수와 구분행, Mermaid 펜스, 목록과 인라인 코드가 유효하며 상대 링크 2개는 존재한다.
읽기: structural.md, feature-spec-standard.md, review_input.json, 대상 전체(구조 범위1–235, 나머지236–273은 맥락). 링크 대상 내용과 외부 URL은 읽지 않았고 존재 여부만 확인했다. 구조 검토 범위 미완료 없음.

## Style — completed

S7-T1 — Major — §3.2 재수집과 캐시 무효화 122행
인용: “추출기나 청킹 규칙이 바뀌면 저장 Markdown으로 해당 단계를 다시 실행한다.”
CALIBRATE: HTML 추출기와 Markdown 청커의 입력을 혼동한다. ingest/build.ts는 extractPost(fetchHtml(...))로 Markdown을 만든다. 이미 추출된 Markdown으로 HTML 선택자와 제거 규칙 변경을 재현할 수 없다. 청킹은 저장 Markdown, 추출기는 저장 HTML을 사용하고 HTML 부재 시 재수집해 새 corpus로 기록한다고 구분할 것.

S7-T2 — Nit — §5.1 데이터와 결과 형식 170행
인용: “최종 사용자 근거가 6개 또는 8개인 정책”
CALIBRATE: lib/retrieval.ts는 유효 currentPostId에서 limit+=1이므로 최대7/9도 가능하다. 기본6/목록8 + 현재 글1 추가로 명시할 것.

읽기: style.md, review_input.json, 대상 전체(지적은1–235), eval/answers.ts, eval/retrieval.ts, ingest/run.ts, ingest/build.ts, ingest/chunk.ts, lib/retrieval.ts, lib/types.ts, .github/workflows/ingest.yml. 이전 보고서와 외부 URL은 읽지 않았다. 빌드·성능·외부 라이브러리 실증 없음.
