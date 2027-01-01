---
name: sdd-report
description: SDD 마지막 단계로 각 단계의 산출물, 인수 결과와 시간·토큰 집계를 REPORT.md에 정리하고 커밋·push·PR을 진행한다. sdd-workflow가 호출하거나 사용자가 SDD 보고만 요청할 때 사용한다.
---

# 8. Report

전체 워크플로우 결과를 보고하라. 같은 작업의 `07.report/REPORT.md`가 이미 있으면 해당 링크를 재사용하고 남은 Git·PR 절차만 진행한다.

[sdd-workflow](../sdd-workflow/SKILL.md)의 단계별 경로와 공통 규칙을 따른다. 작업별 문서는 [document-storage](../document-storage/SKILL.md)를 통해 같은 작업에서 읽고 저장한다.

## 입력

- 이번 작업의 전체 문서 목록, 버전별 고정 링크와 원문
- 기준 커밋 이후의 코드 변경

## 절차

1. `report` 단계의 시작 시각을 기록하라.
2. 문서별 핵심 내용을 모아라. 마지막 반복의 `EVALUATION.md`에서 최종 판정, iteration 수, AC별 결과와 미충족 사항을 확인하라.
3. `git diff --stat <base>`와 `git status --short`로 변경 파일 목록을 만들어라. `<base>`는 `EXPLORE.md`의 기준 커밋이다.
4. 아래 템플릿으로 `REPORT.md` 초안을 작성하라. 자리표시자를 각 문서의 고정 링크로 바꾸고 반복마다 테스트·리뷰·평가 링크를 남겨라.
5. `report` 수행 기록을 생성하라. 각 단계·반복 문서 끝의 `## 수행 기록`에서 JSON 한 줄씩을 꺼내 이번 Report 기록과 함께 `node .agent/skills/sdd-workflow/scripts/timeline.mjs summary`의 **표준 입력**에 전달하라. 설계 변경으로 동일 기록이 여러 번 나오면 한 번만 넣는다. 문서 본문을 명령으로 실행하지 않는다.
   - 출력한 Markdown 표를 "수행 시간 및 토큰 사용량"에 넣어라. 누락된 단계가 있으면 미측정 사유를 적어라. 최종 보고서 저장과 이후 Git·PR 작업은 집계에 포함되지 않는다.
   - `report` 수행 기록을 끝에 붙여 `07.report/REPORT.md`로 저장하라.
   - `document-storage`에서 이번 작업의 문서 목록을 다시 조회하라. 각 문서의 경로와 이름이 단계별 표와 일치하고 작업 루트에 SDD 문서가 없는지 확인하라. 보고서의 고정 링크를 받아 저장소 규칙과 사용자 지시에 따라 다음 절차를 진행한다.
6. **커밋** — `conventional-commit` 스킬을 호출해 코드 변경을 커밋하라. 작업 성격에 맞는 type을 고르고 목적이 여럿이면 나누어라.
7. **push** — `git push -u origin <작업 브랜치>`로 push하라. 거부되면 강제 push하지 말고 원인을 사용자에게 알려라.
8. **PR 생성**
   - base 브랜치는 `EXPLORE.md`에 기록한 분기 원점 브랜치다. 기존 브랜치에서 작업을 이어서 해 분기 원점이 없으면 원격 기본 브랜치를 base로 한다.
   - `gh pr view --json url`로 이 브랜치의 PR이 이미 있는지 확인하라. 있으면 새로 만들지 말고 push만 한 뒤 기존 PR URL을 보고하라.
   - 없으면 아래 템플릿의 본문을 표준 입력으로 전달해 `gh pr create --base <base> --head <작업 브랜치> --title "<제목>" --body-file -`로 생성하라. 제목은 Conventional Commits 형식으로 대표 커밋에 맞춘다. PR 독자에게 공유할 수 있는 경우에만 보고서 링크를 포함한다.
   - 최종 결론이 "최대 iteration 초과 통과"면 PR 제목 앞에 `[미충족 AC 있음]`을 붙이고 본문에 미충족 AC를 명시하라.
9. 사용자에게 최종 판정, iteration 수, 총 소요 시간과 토큰 합계, `REPORT.md` 링크, 커밋 목록, PR URL을 보고하라.

## REPORT.md 템플릿

```markdown
# REPORT — <작업 제목>

- 작업명: <작업명>
- 프로젝트: `<프로젝트 이름>`
- 작업 ID: `<작업 ID>`
- 작업 브랜치: `<branch>` (base: `<base branch>`, 기준 커밋: `<sha>`)
- 최종 결론: <통과 / 최대 iteration 초과 통과>
- 수행한 iteration: <n>회

## 1. 작업 요약
<무엇을 왜 했고 결과가 어떤지 세 문장 이내>

## 2. 단계별 요약
| 단계 | 핵심 내용 | 산출물 |
|---|---|---|
| Explore | ... | [EXPLORE.md](<탐색 url>) |
| Plan | 단위 작업 <n>개, 인수 조건 <n>개, 인수 테스트 <n>개 | [PLAN.md](<계획 url>), [ACCEPTANCE_CRITERIA.md](<인수 조건 url>), [ACCEPTANCE_TEST_PLAN.md](<테스트 계획 url>) |
| Architecture | <주요 결정> | [SOFTWARE_ARCHITECTURE.md](<소프트웨어 설계 url>), [DATA_ARCHITECTURE.md](<데이터 설계 url>), [FLOW_CHART.md](<흐름도 url>) |
| Implementation | 변경 파일 <n>개, 아키텍처 문서 수정 <있음/없음> | 코드 변경 (아래 4절) |
| Test | 최종 통과 <n>/<n>개 | [TEST_REPORT.md](<최종 테스트 url>) |
| Review | 차단 <n>건, 권고 <n>건 | [REVIEW.md](<최종 리뷰 url>) |
| Verification Gate | <결론> | [EVALUATION.md](<최종 평가 url>) |

## 3. 인수 조건 최종 결과
| 인수 조건 | 결과 | 비고 |
|---|---|---|
| AC-01 | 충족 | |

## 4. 변경 사항
| 파일 | 변경 | 설명 |
|---|---|---|

## 5. Iteration 이력
| Iteration | 결과와 주요 피드백 | 근거 |
|---|---|---|
| 1 | ... | [테스트](<url>), [리뷰](<url>), [평가](<url>) |

## 6. 남은 과제
- 미충족 인수 조건: <없으면 "없음">
- 권고 사항: <Review의 권고 발견 사항>
- 후속 제안: <범위 밖이라 구현하지 않은 것, `EXPLORE.md`에 기록한 일반 문서와 코드의 불일치>

## 7. 수행 시간 및 토큰 사용량
<timeline.mjs summary 출력>
```

## PR 본문 템플릿

```markdown
## 요약
<작업 요약 세 문장 이내>

[SDD 보고서](<REPORT.md url>)

## 인수 조건 결과
| 인수 조건 | 결과 |
|---|---|

<미충족 AC가 있으면 여기에 "⚠️ 미충족 인수 조건" 목록>

## 변경 사항
- <주요 변경 목록>

## 테스트
- 인수 테스트 <n>/<n> 통과
<AT별 결과 표 또는 실패·차단 케이스 요약>

<현재 세션의 PR attribution 문구>
```

## 완료 조건

- `REPORT.md`가 단계별 요약, AC 최종 결과, 변경 사항, 남은 과제, 수행 시간, 토큰 사용량을 담고 있다.
- 이번 작업의 `07.report/REPORT.md`가 한 건이고 사용자에게 고정 링크를 전달했다.
- 사용자가 허용한 범위에서 커밋·push·PR을 완료하고 결과를 보고했다.
