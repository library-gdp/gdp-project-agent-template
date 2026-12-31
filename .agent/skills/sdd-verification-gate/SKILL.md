---
name: sdd-verification-gate
description: SDD의 일곱 번째 단계로 인수 조건에 따라 통과, 재시도, 최대 iteration 초과 통과를 결정하고 docs-hunter에 반복별 평가를 올린다. sdd-workflow가 호출하거나 사용자가 SDD 검증 게이트만 요청할 때 사용한다.
---

# 7. Verification Gate

Review 결과를 바탕으로 작업 결과를 인수 조건 기준으로 검증하고, 워크플로우를 다음으로 넘길지 판정하라. 이 단계에서는 코드를 고치지 않는다.

먼저 [.agent/skills/sdd-workflow/SKILL.md](../sdd-workflow/SKILL.md)의 공통 규칙을 읽고 같은 `project`, `runId`, `taskName`으로 진행하라. 입력 문서는 해당 작업의 원문 리소스에서 읽는다.

## 입력

- 현재 iteration 번호 N (1~3)
- 이번 N의 `REVIEW.md`와 `TEST_REPORT.md`, `PLAN.md`에 고정된 `ACCEPTANCE_CRITERIA.md`
- N ≥ 2이면 이전 반복의 `EVALUATION.md`

## 판정 기준

다음을 모두 만족하면 **합격**이다.

1. 모든 인수 조건이 "충족"이다. "판단 불가"는 충족으로 보지 않는다.
2. 계획된 모든 인수 테스트가 "통과"다. "차단"은 통과로 보지 않는다.
3. 심각도 "차단"인 발견 사항이 없다.

"권고"와 "참고" 발견 사항은 판정에 영향을 주지 않는다. Report에 후속 과제로 넘긴다.

## 절차

1. `verification_gate` 단계의 시작 시각을 기록하라.
2. 입력 문서를 읽어라. Review의 판정을 그대로 믿지 말고, 판정 근거가 약한 AC는 코드와 테스트 증거를 직접 확인해 판단하라. Review와 다르게 판단했으면 그 이유를 기록하라.
3. 판정 기준으로 합격 여부를 정하고, 다음 중 하나로 결론을 내려라.
   - **통과**: 합격. Report 단계로 넘어간다.
   - **재시도**: 불합격이고 N < 3. iteration N+1을 Implementation부터 시작한다.
   - **최대 iteration 초과 통과**: 불합격이고 N = 3. 더 반복하지 않고 Report 단계로 넘어가며, 미충족 AC를 Report와 PR에 명시한다.
4. **재시도**이면 다음 iteration의 Implementation이 바로 작업할 수 있도록 피드백을 작성하라. 피드백 항목마다 관련 AC·발견 사항 ID, 문제, 원인, 수정 방향, 관련 파일을 적고, 우선순위대로 나열하라. 인수 조건 밖의 작업을 요구하지 마라.
5. 아래 템플릿으로 `EVALUATION.md`를 작성하라. 이전 판정이 있으면 "Iteration 이력" 표를 이어받고 이번 행을 추가하라. 이번 N의 평가, 근거가 된 리뷰와 테스트 링크, 필요하면 이전 평가 링크를 넣어라.
6. `verification_gate` 수행 기록을 붙여라. `upload_workflow_document`에 `directoryPath: ["06.verification_gate", "iteration-N"]`을 지정해 `EVALUATION.md`를 접수하라. 접수 확인 후에만 다음 단계로 진행하라.
7. 사용자에게 문서 링크, 판정 결과, 미충족 AC, 다음 행동(Report 진행 또는 iteration N+1 시작)을 보고하라. `sdd-workflow`에서 호출되었으면 판정에 따라 다음 단계로 진행한다.

## EVALUATION.md 템플릿

```markdown
# EVALUATION — <작업 제목>

## Iteration 이력
| Iteration | 판정 일시 | AC 충족 | 테스트 통과 | 차단 발견 사항 | 결론 |
|---|---|---|---|---|---|
| 1 | <YYYY-MM-DD HH:MM> | 4/5 | 6/7 | 1 | 재시도 |
| 2 | <YYYY-MM-DD HH:MM> | 5/5 | 7/7 | 0 | 통과 |

## Iteration N

- 근거: [리뷰](<리뷰 url>), [테스트](<테스트 url>)
- 판정 일시: <YYYY-MM-DD HH:MM>
- 결론: <통과 / 재시도 / 최대 iteration 초과 통과>

### 검증 결과 요약
<합격·불합격 이유를 두세 문장으로>

### 인수 조건별 판정
| 인수 조건 | 판정 | 근거 | Review 판정과 차이 |
|---|---|---|---|
| AC-01 | 충족 | AT-01 통과, `src/...:42` | 없음 |

### 다음 iteration 피드백 (재시도일 때)
1. **[AC-02 / F-01] <문제 요약>**
   - 문제: ...
   - 원인: ...
   - 수정 방향: ...
   - 관련 파일: `src/...`

### 미충족 사항 (최대 iteration 초과 통과일 때)
| 인수 조건 | 상태 | 남은 문제 |
|---|---|---|
```

## 완료 조건

- 판정 기준에 따라 결론이 하나로 정해졌고 근거가 기록되어 있다.
- 재시도이면 다음 iteration이 바로 착수할 수 있는 피드백이 있다.
- "Iteration 이력" 표에 이번 iteration이 추가되었다.
