# Stage 6 — Comprehension Test

## What this proposes

현행 공개 채팅을 유지하면서 추가 API 비용 없이 실행할 수 있는 검색 및 저장 답변 평가 기반을 만든다. 먼저 같은 문서와 질문으로 현행 검색을 재현한 뒤 Orama, AST 청킹, Kiwi와 로컬 임베딩을 분리해 비교한다. 회귀 실패와 자원 예산을 통과하고 사람이 승인한 후보만 운영에 반영하며, 모든 외부 추론을 없애는 구성은 별도 확장으로 다룬다.

## How the existing system works, per this document

현재 시스템은 티스토리 HTML을 Cheerio와 Turndown으로 추출하고 직접 구현한 청킹, 한국어 바이그램, BM25와 정확 코사인 검색을 사용한다. 검색 결과는 RRF로 결합하고 현재 글 및 글별 다양성 정책을 적용하며, 80개 글의 912개 청크와 2,048차원 벡터를 파일 인덱스에 저장한다. 기존 검색 평가는 질문 유형별 업무 적중 규칙을 사용하고 답변 평가는 출처 ID와 거절 표현을 주로 검사하므로, 표준 검색 성능이나 답변의 근거 충실도를 충분히 설명하지 못한다.

## Material findings

### S6-C1 — Major

- **위치:** §3.2 재수집과 캐시 무효화, 122행.
- **인용:** “추출기나 청킹 규칙이 바뀌면 저장 Markdown으로 해당 단계를 다시 실행한다.”
- **문제:** §2.2에서 추출기는 HTML을 Markdown으로 변환한다. 저장 스냅샷이 출력 Markdown뿐이면 HTML 선택자와 변환 규칙을 바꾼 추출 단계를 재실행할 수 없다. HTML을 재수집할지, 원본도 저장할지 판단할 수 없다.
- **수정:** 청커 변경에는 저장 Markdown, 추출기 변경에는 저장 HTML 또는 명시적 HTML 재수집을 사용하도록 입력을 구분한다. HTML 저장을 선택하면 흐름과 manifest에도 추가한다.

### S6-C2 — Major

- **위치:** §3.3 쓰기와 검증, 134행. 관련 §3.2 120행, F9 50행.
- **인용:** “loader는 완료된 manifest와 모든 해시가 일치하는 실행만 읽는다.”
- **문제:** 후보 평가용 loader와 운영 v1 loader 중 어느 범위인지 명확하지 않다. manifest 없는 기존 인덱스의 읽기와 복구 정책이 없다.
- **수정:** 검증을 적용하는 loader와 산출물 범위를 명시한다. 운영에도 적용하면 기존 manifest 준비와 부재 시 legacy 복구 동작을 적고, 후보 전용이면 그 범위로 문장을 제한한다.

## 실행 증거와 범위

- 검토자: `/root/s6_comprehension`, completed.
- 날짜: 2026-12-14. Mode REVIEW, native `spawn_agent`, `fork_turns: none`.
- [대상](../design_draft.md) 1–273행 전체. FeatureRange 1–235, DetailedRange 236–273.
- 대상 SHA-256: `e61fdbb3777a0176c40bd399d0675be866e067d73231a5b51dc1e39c440aa65a`.
- 위 두 paraphrase는 검토자 출력을 그대로 보존했다.
- 읽은 파일은 설치된 `agents/comprehension.md`와 대상 문서 두 개다. 다른 저장소 파일, 외부 URL 및 문서 표준은 전달하거나 읽지 않았다. 미검토 범위와 파일 변경은 없다.
