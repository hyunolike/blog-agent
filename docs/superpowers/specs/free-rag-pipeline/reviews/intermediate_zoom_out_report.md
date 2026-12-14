# Stage 8 — Intermediate Zoom Out Review

- 날짜: 2026-12-14
- 검토자: `/root/s8_zoom_out`, completed.
- 방식: Mode REVIEW, uninterrupted single pass, native spawn_agent, fork_turns none.
- 대상: [design_draft.md](../design_draft.md) 전체 1–273행.
- SHA-256: `e61fdbb3777a0176c40bd399d0675be866e067d73231a5b51dc1e39c440aa65a`.
- 신규 아키텍처 지적: Blocker 0, Major 0, Nit 0. S8-Z ID를 발급하지 않는다.

## 판단

설계는 검색 실패 재현과 변경 효과 분리에 집중한다. 작은 corpus에서 기존 정확 코사인과 RRF, 글 선택 정책을 유지하고 엔진, 청킹, tokenizer와 임베딩을 별도 비교한다. Orama를 채택하지 않고 평가 개선만 남기는 선택도 있다. Kiwi와 로컬 추론은 운영 필수가 아니며 새 서버나 범용 프레임워크를 도입할 근거를 요구한다. Stage 5의 단순성 판단을 뒤집을 근거는 발견하지 못했다.

재사용 검색에서도 중복 구현 요구를 확인하지 못했다. 기존 snapshot은 관리자 검토 질문 보존이고 replay는 모델 스트림 재생이므로 새 평가 실행 스냅샷과 저장 답변 재채점을 대신하지 않는다.

## 기존 미해결 사항

새 아키텍처 지적이 없다는 것이 아래 문제가 해소되었거나 구현 준비가 끝났다는 뜻은 아니다.

| 원시 ID | 수준 | 대상 근거 | 미해결 문제 |
| --- | --- | --- | --- |
| S6-C1 / S7-T1 | Major | §3.2 122행 “저장 Markdown으로 해당 단계를 다시 실행” | HTML 추출기 입력과 Markdown 청커 입력 구분 |
| S6-C2 | Major | §3.3 134행 “loader는 완료된 manifest” | 후보 평가 loader와 운영 v1 loader 경계 |
| S7-D1 | Major | §5.2 182행 “저장된 runId와 questionId” | 당시 근거와 provenance를 포함하는 최초 capture 계약 |
| S7-D2 | Major | §6 201–203행 | corpus 갱신과 엔진 승격 gate 구분 |
| S7-D3 | Major | §5.1 168행 “기본은 이진 정답” | qrels 판정 범위와 미판정 문서 처리 |
| S7-T2 | Nit | §5.1 170행 “6개 또는 8개” | 현재 글 추가 시 최대 7개 또는 9개도 가능 |

이 문제는 입력과 검증 경계의 보완 사항이며 전체 구성을 폐기하거나 플랫폼을 확대할 근거는 아니다. 대상 문서는 검토 중 수정하지 않았고 해시가 일치한다.

## 읽기와 한계

설치된 zoom_out persona와 zoom-out-standard, 대상 전체, 입력 목록, Stage 5/6/7 보고서를 읽었다. README와 package.json, 입력 목록의 lib 10개, eval 4개, ingest 4개와 workflow 3개를 확인했다. 기존 설계는 239–258행, 기존 계획은 1–89행을 읽었으며 두 문서 전체 정독을 주장하지 않는다. lib, ingest, eval, tests와 workflows에서 재사용 후보를 검색했다. 테스트 전체, 실제 인덱스와 외부 라이브러리 구현은 검토하지 않았다. 부모 대화와 외부 URL을 사용하지 않았다. 파일 변경, 설치, 빌드, 테스트 및 하위 에이전트 생성은 하지 않았다.
