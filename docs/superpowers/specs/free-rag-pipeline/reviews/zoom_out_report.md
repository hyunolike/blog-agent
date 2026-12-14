# Stage 5 — Initial Zoom Out Review

- 날짜: 2026-12-14
- 실행 방식: uninterrupted, native `spawn_agent`, `fork_turns: none`
- 대상: [design_draft.md](../design_draft.md) 전체 1–273행
- 대상 SHA-256: `e61fdbb3777a0176c40bd399d0675be866e067d73231a5b51dc1e39c440aa65a`
- 문맥 목록과 제한: [review_input.json](review_input.json)
- 결과: 두 검토자 모두 완료. Blocker 0, Major 0, Nit 0.

## Skeptical Architect — completed

검토자 `/root/s5_zoom_out`은 Zoom Out 관점에서 Blocker 또는 Major를 발견하지 않았다. 순수 문체 Nit는 보고하지 않았으며 지적 사항 ID는 발급하지 않았다.

목표와 현재 문제를 이해하기에 문맥이 충분하다. 설계는 평가의 재현성과 비교 조건부터 고정한 뒤 검색 엔진과 청킹을 별도로 비교한다. 작은 corpus에 정확 코사인 검색을 유지하고, 기존 추출기와 RRF, 글 선택 정책을 재사용한다. Orama 도입 실패 시 현행 검색을 유지하는 선택도 열어 두었다. Kiwi와 로컬 추론은 기본 운영 의존성과 분리되어 있다.

재사용 검색에서 `lib/retrieval.ts`, `lib/tokenize.ts`, `eval/load.ts`, `lib/prompt.ts`, `ingest/build.ts`, `ingest/chunk.ts`, `ingest/extract.ts`, `lib/pii.ts`, `lib/feedback.ts`, `eval/feedback.ts`를 확인했다. 초안이 이를 새로 중복 구현하겠다고 명시한 부분은 발견하지 못했다.

읽은 기준은 설치된 `agents/zoom_out.md`와 `resources/document_standards/zoom-out-standard.md`다. 대상 문서와 입력 목록, README, package.json, 기존 설계 전체, 기존 구현 계획의 1–89행과 3529–3800행을 읽었다. 입력 목록의 lib 10개, eval 4개, ingest 4개와 workflow 3개도 읽었다. `lib/`, `ingest/`, `eval/`, `.github/workflows/`, `tests/`에서 함수, BM25, tokenizer, manifest, cache, snapshot, replay 관련 코드를 검색했다.

기존 구현 계획의 나머지 인라인 예시, 테스트 본문 전체, 실제 대용량 인덱스, 모델 파일과 설치된 외부 라이브러리 구현은 검토하지 않았다. 빌드와 테스트, 네트워크 호출, 외부 URL 조회 및 파일 변경은 하지 않았다. 외부 사실 주장은 이번 검토에서 독립 검증하지 않았다.

## Inventive Catalyst — completed

검토자 `/root/s5_inventive`의 결과: **No false compromise detected**.

Mode REVIEW 기준 Major 0건, Nit 0건이다. `S5-I*` 지적 사항과 추가 패턴 권고는 없다.

- §1.1과 §5.2는 운영 모델 계약과 무료 평가를 구분하고 저장 답변 재채점과 새 답변 생성을 분리한다.
- §2.3과 §4.1은 검색 엔진 교체와 제품 정책을 분리한다. 운영 Searcher 계약과 v1 인덱스를 유지하며 복구 경로를 둔다.
- §2.1과 §7은 작은 corpus에서 정확 코사인을 유지하고 별도 서버를 실측 뒤 재검토한다.
- §3.3과 §6은 후보 검증, 기존 파일 보존과 완료 manifest를 두고, 경합 뒤 재적용 및 재검증을 한 차례 수행한다.
- §8은 원문 발췌와 로컬 생성 경로를 분리해 외부 모델 비용 제거와 서비스 폐기를 양자택일로 만들지 않는다.

스냅샷과 manifest 관리, Python 평가 환경, 사람 검토 및 선택 로컬 추론에는 저장 공간, 환경 관리, 검토 시간과 장비 운영 비용이 남는다. 문서가 이를 숨겨진 무료성으로 제시하지 않아 추가 패턴을 권고할 근거가 없다.

읽은 기준은 설치된 `agents/inventive_catalyst.md`다. 대상 전체와 SHA-256, 입력 목록, README, package.json, 기존 설계 전체를 확인했다. 기존 구현 계획은 전역 제약, 구조와 관련 기능 절을 읽었으며 모든 인라인 구현 예시의 정독을 주장하지 않는다. 목록의 lib 10개, eval 4개, ingest 4개, workflow 3개를 읽었다. 외부 주장들은 **unverified**다. 파일 변경, 설치, 빌드와 테스트, 외부 URL 조회 및 하위 에이전트 생성은 하지 않았다.

## 해석 범위

이 결과는 전략적 단순성과 모순에 대한 검토다. 후속 문서 이해도, 상세 설계 위험이나 구현 준비도 통과를 뜻하지 않는다. 대화 문맥은 전달하지 않았지만 호스트의 AGENTS.md 자동 주입과 공유 파일시스템의 제외는 검증하지 않았다.
