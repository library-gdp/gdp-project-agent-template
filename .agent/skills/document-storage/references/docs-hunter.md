# docs-hunter를 문서 저장소로 사용하기

## 프로젝트 확인

프로젝트 이름의 유일한 기준은 **저장소 루트의 [project.json](../../../../project.json)에 있는 최상위 `name`**이다. 이 값을 상수 `PROJECT_NAME`으로 읽는다. 아래 예시는 프로젝트 루트에서 실행하는 Node.js 기준이다.

```js
const { name: PROJECT_NAME } = require("./project.json")
```

1. `PROJECT_NAME`은 비어 있지 않은 문자열이어야 한다. 파일이나 값이 없거나 공백뿐이거나 경로 구분자(`/`, `\`)가 있으면 설정 오류를 알리고 중단한다. 작업 폴더명, Git 원격 주소, 브랜치명으로 이름을 추측하지 않는다.
2. 연결된 docs-hunter MCP의 `docs-hunter://projects` 리소스를 읽는다. `project === PROJECT_NAME`인 항목이 대소문자까지 정확히 하나인지 확인한다. 없거나 여러 개면 조회·업로드를 중단하고 설정된 이름과 접근 권한을 확인하도록 알린다.
3. 모든 도구의 `project` 인자에는 `PROJECT_NAME`을 그대로 전달한다. 일치한 항목의 `projectId`는 응답 검증과 리소스 URI 구성에 사용한다. MCP 연결 설정은 [README의 MCP 처리](../../../../README.md#mcp-처리)를 참고한다.

## 저장

문서 한 건마다 아래에서 유형에 맞는 도구를 한 번 호출한다. `requestId`는 새 문서 또는 새 버전마다 발급하는 UUID다. `node -p "require('node:crypto').randomUUID()"`로 생성할 수 있다.

- `title`에는 문서명, `format`에는 `"markdown"` 또는 `"text"`, `content`에는 비어 있지 않은 원문 전체를 넣는다. 이미지 파일은 전송할 수 없으므로 필요하면 관찰 내용과 공유가 허용된 링크를 본문에 적는다.
- `directoryPath`는 상위 디렉터리부터 나열한 이름 배열이다. 빈 이름, `.`, `..`, 슬래시나 역슬래시가 포함된 요소를 쓰지 않는다. 디렉터리는 접수 시 만들어진다.
- 아래 예시는 MCP 도구에 전달할 인자다. 변수는 확인한 실제 값으로 채운다. `kind`는 응답 필드이므로 보내지 않는다.

### 일반 문서 — `upload_document`

`source.path`는 Git 저장소 루트 기준 상대 경로, `source.revision`은 해당 원문을 가져온 실제 커밋 리비전이다. 리비전과 본문이 일치하는지 확인한다. 아직 커밋하지 않은 변경에 임의의 리비전을 붙이지 않는다.

```js
const documentInput = {
  project: PROJECT_NAME,
  requestId,
  title: "아키텍처",
  format: "markdown",
  content,
  source: { path: "docs/architecture.md", revision }
}
```

프로젝트와 `source.path`가 같으면 `documentId`를 유지한 채 새 버전이 생긴다. `directoryPath`를 생략하면 최초에는 Git 상위 경로를, 이후에는 기존 위치를 유지한다. `runId`와 `taskName`은 보내지 않는다.

### 작업별 문서 — `upload_workflow_document`

- **새 작업**은 시작할 때 한 번만 UUID를 만들어 `runId`로 쓴다. `taskName`에는 호출자가 정한 설명형 작업명만 쓴다. 첫 접수로 작업이 만들어진다. 이후 모든 문서에서 `project`, `runId`, `taskName`을 유지한다. 같은 이름의 새 실행에는 새 `runId`를 쓴다.
- **기존 작업**은 `list_workflow_runs({project: PROJECT_NAME})`에서 `runId`와 `taskName`을 복원한다. 전달받은 ID를 우선한다. 후보가 여러 개면 `lastReceivedAt`과 ID로 구분해 확인한다. 첫 접수 전 중단되어 목록에 없는 경우에는 앞서 발급한 작업 정보를 재사용한다.
- 호출자가 지정한 상대 경로를 디렉터리와 문서명으로 나누어 전달한다. `directoryPath`에 작업명·작업 ID·문서명을 넣지 않는다. 경로를 생략하거나 빈 배열을 보내면 작업 루트에 저장된다. 하위 경로가 지정됐다면 디렉터리 이름을 빠짐없이 전달한다. `source`는 보내지 않는다.

예를 들어 `04.test/iteration-1/TEST_REPORT.md`를 저장할 때는 다음 인자를 쓴다.

```js
const workflowInput = {
  project: PROJECT_NAME,
  runId,
  taskName,
  requestId,
  directoryPath: ["04.test", "iteration-1"],
  title: "TEST_REPORT.md",
  format: "markdown",
  content
}
```

같은 작업 안에서 제목과 경로가 같아도 새 `requestId`마다 별도 문서가 생긴다. 설계 변경처럼 이전 기록을 이어가는 경우 이전 버전의 고정 링크를 새 본문에 남긴다.

### 응답 확인과 재시도

1. 응답의 `projectId`, `kind`(일반은 `source`, 작업별은 `workflow`), 지정한 `directoryPath`를 대조한다. 작업별 문서는 `runId`와 `taskName`도 확인한다. 불일치하면 실제 값과 기대 값을 보고하고 중복 접수하지 않는다.
2. `documentId`, `versionId`, `url`을 호출자에게 돌려준다. `url`은 해당 버전의 고정 링크다. 접수 직후 원문을 읽을 수 있다. HTML이 필요할 때만 `get_render_status({jobId})`로 상태를 확인한다. 렌더링 실패 시 `errorCode`를 보고하며 원문을 다시 접수하지 않는다.
3. 응답이 유실되면 **같은 사용자·도구·`requestId`·입력 전체**로 재시도한다. `REQUEST_CONFLICT`가 발생하거나 원래 입력을 복원할 수 없으면 목록과 원문을 대조한다. 저장 여부가 불확실한 채 새 요청 ID를 만들지 않는다. 권한·연결 오류가 계속되면 실패한 문서와 작업 ID를 보고한다.

## 목록과 원문 조회

| 목적 | 도구와 인자 |
|---|---|
| 일반 문서 | `list_documents({project: PROJECT_NAME, view: "source"})` |
| 한 작업의 전체 문서 | `list_documents({project: PROJECT_NAME, view: "workflow", runId})` |
| 두 유형의 최근 문서 | `list_documents({project: PROJECT_NAME, view: "recent"})` |
| 직계 하위 디렉터리 | `list_directories({project: PROJECT_NAME, directoryPath})`. 작업별 조회에는 `runId`도 추가한다. |

`list_documents`의 `query`는 제목 부분 검색이다. 일반·작업별 목록에서 `directoryPath`를 생략하면 하위 전체, 지정하면 그 위치의 직속 문서만 나온다. `[]`는 루트 직속만 조회한다. `recent`에는 경로와 작업 ID를 보내지 않는다.

목록에서 경로·제목·작업 ID를 대조하고, 같은 경로의 수정본은 `receivedAt`과 변경 이력으로 구분한다. 버전이 지정된 경우에는 그 버전을 그대로 읽는다. 응답의 세 ID를 아래 주소에 대입해 MCP 리소스로 읽는다.

- 원문 — `docs-hunter://projects/{projectId}/documents/{documentId}/versions/{versionId}/raw`
- 렌더링 결과(`ready`) — `docs-hunter://projects/{projectId}/documents/{documentId}/versions/{versionId}/html`
