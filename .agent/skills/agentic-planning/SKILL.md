---
name: agentic-planning
description: agentic-workflow의 4단계(Planning). 승인된 ARCHITECTURE_PROPOSAL.md와 GOALS.md를 바탕으로 작업을 phase 단위로 쪼개 단계적 수행 계획을 세우고, phase마다 구현 서브에이전트에게 줄 작업 지시와 검증 서브에이전트가 쓸 합격 기준을 runs/<작업 디렉토리>/03.planning/PLAN.md에 작성한다. agentic-workflow가 호출하거나, 사용자가 phase 계획 단계만 따로 요청할 때 사용한다.
---

# 4. Planning

승인된 제안을 어떻게 실현할지 **phase 단위로** 계획하라. 각 phase는 Work Loop에서 구현 서브에이전트가 한 번에 수행하고 검증 서브에이전트가 한 번에 판정하는 단위이므로, **그 두 에이전트가 필요로 하는 것이 phase 정의 안에 모두 들어 있어야 한다.** 이 단계에서는 코드를 수정하지 않는다.

공통 규칙은 `agentic-workflow` 스킬을 따른다.

## 입력

- `$TASK_DIR/00.requirement/REQUIREMENTS.md`
- `$TASK_DIR/01.goal/GOALS.md`
- `$TASK_DIR/02.architecture_proposal/ARCHITECTURE_PROPOSAL.md` (승인된 것)

## Phase 나누기 기준

phase 하나는 다음을 모두 만족해야 한다.

1. **독립적으로 검증 가능**: phase가 끝난 시점에 확인할 수 있는 합격 기준이 있다. 다음 phase를 기다려야 확인되는 기준은 그 phase의 것이 아니다.
2. **코드베이스가 깨지지 않은 상태로 끝남**: phase 종료 시점에 빌드·타입체크가 통과해야 한다. 통과할 수 없는 중간 상태로 phase를 끊지 마라.
3. **한 서브에이전트가 한 번에 끝낼 수 있는 크기**: 변경 파일이 과도하게 많거나 성격이 다른 작업이 섞이면 나눠라. 반대로 한 줄짜리 변경을 별도 phase로 쪼개지도 마라.
4. **선행 관계가 번호 순서와 일치**: phase N은 phase 1..N-1만 전제한다. 뒤 phase를 전제하지 마라.

phase를 나눌 때는 기능 수직 단면(한 기능이 끝까지 동작)을 우선하고, 그것이 불가능할 때만 계층 수평 단면(모델 → 서비스 → API)으로 나눠라. 가능하면 `GOALS.md`의 완료 조건 하나 이상이 각 phase에서 **새로 충족되게** 배치하라.

## 절차

1. `$TASK_DIR/03.planning/`을 만들고 타임라인을 기록하라.
   ```bash
   mkdir -p "$TASK_DIR/03.planning"
   node .agent/skills/sdd-workflow/scripts/timeline.mjs mark "$TASK_DIR" planning - start
   ```

2. 입력 문서를 읽어라. `ARCHITECTURE_PROPOSAL.md`의 승인 상태가 "대기"면 Planning을 시작하지 말고 `agentic-architecture`의 승인 절차를 먼저 끝내라.

3. **phase 분할**: 위 기준으로 전체 작업을 phase로 나누고 수행 순서대로 번호를 붙여라.

4. **phase 정의 작성**: phase마다 다음을 모두 적어라. 이 내용이 그대로 구현·검증 서브에이전트의 지시문이 된다.
   - **목적**: 이 phase가 끝나면 무엇이 되어 있는가 (한두 문장).
   - **대상**: 변경할 파일·모듈 경로. `ARCHITECTURE_PROPOSAL.md`의 변경 목록과 일치해야 한다.
   - **작업 내용**: 구현자가 무엇을 해야 하는지. 구현 방법을 지나치게 규정하지 말고, 제안 문서의 결정을 따르라고 가리켜라.
   - **참조 문서**: 구현 서브에이전트가 읽어야 할 문서와 그 안의 절 번호.
   - **합격 기준**: 이 phase가 끝났다고 판정할 조건. **검증 서브에이전트가 구현 맥락 없이 이것만 보고 판정할 수 있어야 한다.** 각 기준에 확인 명령이나 관찰 절차와 기대 결과를 적어라.
   - **이번 phase에서 충족되는 완료 조건**: `G-xx` 목록. 없으면 "없음 (준비 작업)".
   - **선행 phase**: 번호 목록 또는 "없음".
   - **하지 않을 것**: 이 phase에서 건드리면 안 되는 범위. 구현 서브에이전트가 범위를 넘지 않게 막는 용도다.

5. **완료 조건 추적**: 모든 `G-xx`가 하나 이상의 phase에서 충족되는지 표로 확인하라. 모든 phase의 합격 기준을 만족하면 모든 완료 조건이 충족되어야 한다. 빠진 것이 있으면 phase를 추가하거나 합격 기준을 보강하라.

6. **위험과 대응**: phase별로 막힐 수 있는 지점과 대응을 적어라. 특히 외부 의존(네트워크, 서비스 기동, 자격증명)이 필요한 phase를 표시하라.

7. `$TASK_DIR/03.planning/PLAN.md`를 아래 템플릿으로 작성하라.

8. 타임라인을 기록하라.
   ```bash
   node .agent/skills/sdd-workflow/scripts/timeline.mjs mark "$TASK_DIR" planning - end
   ```

9. 사용자에게 산출물 경로, phase 수, phase별 한 줄 요약과 충족되는 `G-xx`를 보고하라.

## PLAN.md 템플릿

````markdown
# PLAN — <작업 제목>

- 작성: <YYYY-MM-DD HH:MM>
- 완료 조건: [GOALS.md](../01.goal/GOALS.md)
- 아키텍처 제안: [ARCHITECTURE_PROPOSAL.md](../02.architecture_proposal/ARCHITECTURE_PROPOSAL.md)
- Phase 수: <n>

## Phase 개요
| Phase | 이름 | 목적 | 충족 G-xx | 선행 |
|---|---|---|---|---|
| 1 | ... | ... | G-01 | 없음 |
| 2 | ... | ... | G-02, G-03 | 1 |

## Phase 1 — <이름>

- **목적**: ...
- **대상**: `src/...`, `src/...`
- **작업 내용**:
  1. ...
  2. ...
- **참조 문서**: `ARCHITECTURE_PROPOSAL.md` 3.1·3.4절, `GOALS.md` G-01
- **합격 기준**:
  | # | 기준 | 확인 방법 | 기대 결과 |
  |---|---|---|---|
  | 1-1 | ... | `npm run build` | 종료 코드 0 |
  | 1-2 | ... | 1. `<조작>` 2. `<관찰>` | ... |
- **이번 phase에서 충족되는 완료 조건**: G-01
- **선행 phase**: 없음
- **하지 않을 것**: <건드리면 안 되는 범위>

## Phase 2 — <이름>
...

## 완료 조건 추적
| 완료 조건 | 충족 Phase |
|---|---|
| G-01 | 1 |
| G-02 | 2, 3 |

## 위험과 대응
| Phase | 위험 | 대응 | 외부 의존 |
|---|---|---|---|
````

## 완료 조건

- 모든 `G-xx`가 하나 이상의 phase에서 충족되도록 배치되어 있다.
- phase마다 합격 기준에 확인 방법과 기대 결과가 있고, 구현 맥락 없이 판정할 수 있다.
- phase 순서가 선행 관계와 일치하고, 각 phase 종료 시점에 코드베이스가 깨지지 않는다.
- phase마다 "하지 않을 것"이 적혀 있어 구현 범위가 제한된다.
