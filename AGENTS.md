# AGENTS.md

이 저장소에서 작업하는 모든 코딩 에이전트(Claude Code, Codex, OpenCode 등)에 공통으로 적용되는 규칙.

## Commit · PR 규칙

- Turn이 끝날 때 Commit 가능한 변경사항이 있거나 Commit이 생겼다면, Commit → Push → PR 생성까지 수행한다.
- 사용자가 명시적으로 "PR을 생성하지 말라", "push하지 말라", "commit하지 말라"고 지시한 경우에만 해당 단계(및 그 이후 단계)를 수행하지 않는다.

## PR UI 검증

- [pr-screenshot-inclusion 스킬](.agent/skills/pr-screenshot-inclusion/SKILL.md)의 push 전 절차를 따라 작업 브랜치의 열린 PR을 확인한다. 기존 PR을 갱신할 때는 push 직전 대상 원격 브랜치의 HEAD SHA를 기록한다.
- 새 PR을 연 직후에는 PR base와 HEAD 사이의 전체 diff를, 기존 PR에 push한 직후에는 기록한 원격 HEAD와 현재 PR HEAD 사이의 diff를 프로젝트의 [UI 경로 설정](.agent/pr-ui-review.json)에 대조한다.
- 대상 경로가 바뀌었으면 스킬의 UI 검증과 게시 절차를 수행한다. PR 전체 diff에서 변경 시나리오를 정하고, 주요 흐름을 포함해 합성 데이터로 실제 브라우저나 모바일 앱의 검증 환경에서 확인한다. 검증한 SHA, 결과, 스크린샷을 GitHub Comment Review에 게시한다. 최신 리뷰를 확인한 뒤 이 자동화가 작성한 이전 리뷰에만 최신 리뷰 링크를 달고 본문을 접는다.

## Git / 설정 Guardrail

- 보호 브랜치(`.agent/guardrails/protected-branches`에 나열된 브랜치)에 직접 push하지 않는다.
  작업 브랜치에 push하고 PR을 연다.
- PR은 어느 브랜치든 merge하지 않는다. merge는 사람이 한다.
- `git commit --amend`와 force push(`-f`, `--force`, `--force-with-lease`, `+refspec`)를 쓰지 않는다.
- setting 파일(`.claude/settings*.json`, `.agent/guardrails/`, `.agent/hooks/`,
  `script/generate-guardrails.sh`)은 수정하거나 실행하지 않는다. 읽기는 허용한다.
- 위 항목 외의 commit·push(`.agent/` 이하 포함)는 허용한다.

Claude Code에서는 `script/generate-guardrails.sh`가 생성하는 permission deny rule과
`.agent/hooks/`의 guard 훅(`branch-guard.mjs`, `setting-file-guard.mjs`)이 이를 강제한다.
Codex·opencode에서는 보호 브랜치 push와 PR merge만 permission rule로 강제된다.
