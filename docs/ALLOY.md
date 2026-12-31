# 외부 서비스 로그를 Grafana Alloy로 보내기

앱 서버에서 Grafana Alloy를 실행해 **한 서비스의 로그**를 공용 Loki로 보냅니다.
앱이 파일에 로그를 쓰면 [파일 입력](#파일-로그)을, Docker가 표준 출력과 오류를 수집하면
[Docker 입력](#docker-표준-출력과-표준-오류)을 선택하세요. 같은 로그에 두 입력을 쓰면 중복 수집됩니다.

[loki-monitoring의 원문](https://github.com/library-gdp/loki-monitoring/blob/main/ALLOY.md)을
[이 저장소의 설정 파일](../.agent/skills/alloy-loki-integration/assets)에 맞춰 정리했습니다.
[중앙 서버](https://github.com/library-gdp/loki-monitoring/blob/main/compose.yaml)를 다시 배포할 필요는 없습니다.
첫 로그가 도착하면 [공용 로그 모니터링 대시보드](https://github.com/library-gdp/loki-monitoring/blob/main/grafana/dashboards/shared-logs.json)에서 새 프로젝트와 서버를 선택할 수 있습니다.

## 1. 전송과 조회에 필요한 정보

| 실행 위치 | 용도 | 준비할 값 |
|---|---|---|
| 앱 서버 | Alloy가 HTTPS로 로그 전송 | 프록시의 전체 전송 주소, 수집 전용 Basic 인증 계정명과 비밀번호 파일 |
| 조회자 PC | [SSH 터널](https://github.com/library-gdp/loki-monitoring/blob/main/README.md#ssh-터널로-grafana-접속)로 Grafana 접속 | 중앙 서버 SSH 접속 정보, Grafana 게시 포트, Grafana 조회 계정(Viewer) |

중앙 관리자는 [외부 프록시](https://github.com/library-gdp/loki-monitoring/blob/main/README.md#외부-프록시-연결)에서 인증된
`POST /loki/api/v1/push`만 Loki로 전달하고 Grafana와 Loki의 조회·관리 API 접근을 차단합니다.
Grafana 관리자 비밀번호와 암호화 키는 중앙 서버에서만 관리합니다.

앱 서버에서 프록시 도메인의 DNS 조회, HTTPS 연결, 인증서 신뢰, 시스템 시각 동기화를 확인하세요.
전송에는 SSH 터널이나 중앙 서버 내부의 Loki 주소가 필요 없습니다.
이 가이드의 중앙 서버는 단일 테넌트이므로 `tenant_id`와 `X-Scope-OrgID`를 생략합니다.

## 2. 앱 서버 환경 변수와 비밀번호

앱 서버에 Alloy 전용 디렉터리를 만들고 `.env`에 아래 **여섯 값을 모두** 채우세요.
[중앙 서버의 환경 변수](https://github.com/library-gdp/loki-monitoring/blob/main/README.md#환경-변수와-비밀값)와
[조회자 PC의 SSH 설정](#내-pc에서-ssh-터널로-조회하기)은 각각 해당 장비에서 관리합니다.

```dotenv
LOKI_PUSH_URL=
PUSH_USER=
LOG_ENVIRONMENT=
LOG_PROJECT=
LOG_SERVICE_NAME=
LOG_HOST=
```

| 필수 변수 | 값 선택 기준 |
|---|---|
| `LOKI_PUSH_URL` | 프록시의 전체 HTTPS URL. 필요하면 포트를 포함하고 `/loki/api/v1/push`로 끝냅니다. 뒤에 슬래시나 쿼리를 붙이지 않습니다. |
| `PUSH_USER` | 프록시에서 발급한 수집 전용 계정명 |
| `LOG_ENVIRONMENT` | `environment` 라벨. 앱이 배포된 환경 |
| `LOG_PROJECT` | `project` 라벨. 조직 내 프로젝트 식별자 |
| `LOG_SERVICE_NAME` | `service_name` 라벨. 프로젝트의 서비스 정의에 명시된 `name` |
| `LOG_HOST` | `host` 라벨. 배포 설정에 정의된 서버별 고유 `host` 식별자. 컨테이너를 교체해도 유지합니다. |

기본값이 환경과 다른 항목만 같은 `.env`에 추가하세요.

| 적용 대상 | 선택 변수 | 기본값 | 용도 |
|---|---|---|---|
| 공통 | `ALLOY_IMAGE` | `grafana/alloy:v1.23.0` | 레지스트리와 태그를 포함한 Alloy 이미지 |
| 공통 | `PUSH_PASSWORD_FILE` | `./secrets/push-password` | 앱 서버에 있는 수집 비밀번호 파일 경로 |
| 파일 | `LOG_DIR` | `./logs` | 앱이 로그를 쓰는 호스트 디렉터리 |
| 파일 | `LOG_FILE` | `app.log` | `LOG_DIR` 안의 파일명 |
| 파일 | `LOG_TAIL_FROM_END` | `true` | 읽기 위치가 없을 때 파일 끝에서 시작합니다. 처음부터 읽으려면 `false`로 설정합니다. |
| Docker | `DOCKER_PROJECT` | `LOG_PROJECT` 값 | 앱의 실제 Compose 프로젝트명 |
| Docker | `DOCKER_SERVICE` | `LOG_SERVICE_NAME` 값 | 앱의 실제 Compose 서비스명 |
| Docker | `DOCKER_SOCKET` | `/var/run/docker.sock` | 호스트의 Docker 소켓 경로 |
| 사설 CA | `LOKI_CA_FILE` | 없음 | [사설 CA 설정](#공통-전송-설정)을 추가할 때 필요한 호스트 인증서 경로 |

비밀 저장소에서 받은 한 줄짜리 수집 비밀번호는 **파일로만** 제공합니다.
기본 경로를 쓴다면 `secrets/` 디렉터리의 권한은 `700`, 파일은 `600`으로 두고 Alloy가 읽을 수 있는지 확인하세요.
배포 도구가 파일을 이미 제공한다면 `PUSH_PASSWORD_FILE`에 그 경로를 지정합니다.
`.env`, 비밀번호 파일과 로그는 Git 추적에서 제외합니다. 공용 Grafana 조회자는 모든 프로젝트의 로그를 볼 수 있으므로 토큰과 개인정보는 기록 전에 마스킹하세요.

## 3. Alloy 실행 환경

`.env` 옆에 [compose.yaml](../.agent/skills/alloy-loki-integration/assets/compose.yaml)을 저장합니다.
기본 구성은 파일 입력입니다. Docker 입력을 선택했다면 [아래 절차](#docker-표준-출력과-표준-오류)에 따라 마운트 한 줄을 교체하세요.

```yaml
services:
  alloy:
    image: ${ALLOY_IMAGE:-grafana/alloy:v1.23.0}
    restart: unless-stopped
    command:
      - run
      - --disable-reporting
      - --storage.path=/var/lib/alloy/data
      - /etc/alloy/config.alloy
    environment:
      LOKI_PUSH_URL: ${LOKI_PUSH_URL:?LOKI_PUSH_URL is required}
      PUSH_USER: ${PUSH_USER:?PUSH_USER is required}
      LOG_ENVIRONMENT: ${LOG_ENVIRONMENT:?LOG_ENVIRONMENT is required}
      LOG_PROJECT: ${LOG_PROJECT:?LOG_PROJECT is required}
      LOG_SERVICE_NAME: ${LOG_SERVICE_NAME:?LOG_SERVICE_NAME is required}
      LOG_HOST: ${LOG_HOST:?LOG_HOST is required}
      LOG_FILE: ${LOG_FILE:-app.log}
      LOG_TAIL_FROM_END: ${LOG_TAIL_FROM_END:-true}
      DOCKER_PROJECT: ${DOCKER_PROJECT:-${LOG_PROJECT}}
      DOCKER_SERVICE: ${DOCKER_SERVICE:-${LOG_SERVICE_NAME}}
    secrets:
      - push-password
    volumes:
      - ./config.alloy:/etc/alloy/config.alloy:ro
      - "${LOG_DIR:-./logs}:/var/log/app:ro"
      - alloy-data:/var/lib/alloy/data

secrets:
  push-password:
    file: ${PUSH_PASSWORD_FILE:-./secrets/push-password}

volumes:
  alloy-data:
```

[Compose 변수 치환](https://docs.docker.com/reference/compose-file/interpolation/)에서 `:?`는 필수 값이 비면 실행을 중단하고 `:-`는 기본값을 적용합니다.
Alloy는 `environment`로 전달된 값만 [`sys.env`](https://grafana.com/docs/alloy/latest/reference/stdlib/sys/)로 읽습니다.
비밀번호는 [Compose secret](https://docs.docker.com/compose/how-tos/use-secrets/)으로 마운트합니다.
`alloy-data`에 마지막으로 읽은 위치가 저장되므로 재배포할 때도 볼륨을 유지하세요.

## 4. 로그 수집과 전송 설정

`config.alloy`에 선택한 **입력 하나**와 [공통 전송 설정](#공통-전송-설정)을 차례로 넣습니다.
이미 Alloy를 운영 중이면 기존 수집 대상과 `forward_to`를 먼저 확인하세요.
기본값은 Compose에서 정하므로 선택한 입력이 읽는 변수의 `environment` 설정도 함께 옮깁니다.

### 파일 로그

[파일 입력 설정](../.agent/skills/alloy-loki-integration/assets/file.alloy)을 사용합니다.
호스트의 `LOG_DIR`가 컨테이너의 `/var/log/app`에 연결됩니다.
[`loki.source.file`](https://grafana.com/docs/alloy/latest/reference/components/loki/loki.source.file/)의
`__path__`는 컨테이너 안의 절대 경로입니다. 일반 텍스트와 한 줄짜리 JSON을 줄바꿈 단위로 전송합니다.

```alloy
loki.source.file "app" {
	targets = [{
		__path__     = "/var/log/app/" + sys.env("LOG_FILE"),
		environment  = sys.env("LOG_ENVIRONMENT"),
		project      = sys.env("LOG_PROJECT"),
		service_name = sys.env("LOG_SERVICE_NAME"),
		host         = sys.env("LOG_HOST"),
	}]
	tail_from_end = sys.env("LOG_TAIL_FROM_END") != "false"
	forward_to    = [loki.relabel.shared.receiver]
}
```

### Docker 표준 출력과 표준 오류

앱의 Compose 디렉터리에서 `docker compose ps --format '{{.Project}} {{.Service}}'`로 프로젝트명과 서비스명을 확인하세요.
현재 셸의 `DOCKER_SERVICE`에 대상 서비스명을 설정한 뒤 해당 서비스의 로그가 보이는지 확인합니다.

```sh
docker compose logs --tail=50 "${DOCKER_SERVICE:?DOCKER_SERVICE is required}"
```

1. 실제 Compose 이름이 라벨과 다르면 Alloy용 `.env`의 `DOCKER_PROJECT`와 `DOCKER_SERVICE`로 검색 조건만 조정하세요. 대시보드에는 `LOG_PROJECT`와 `LOG_SERVICE_NAME`이 표시됩니다.
2. Alloy의 `compose.yaml`에서 `/var/log/app`을 마운트하는 한 줄을 `- "${DOCKER_SOCKET:-/var/run/docker.sock}:/var/run/docker.sock:ro"`로 교체합니다.
   **`:ro`로 마운트해도 [Docker 데몬 제어 권한](https://docs.docker.com/engine/security/#docker-daemon-attack-surface)이 생깁니다.** 소켓 접근이 허용되지 않으면 파일 입력을 사용하세요.
3. `config.alloy`의 입력 부분에 아래 [Docker 입력 설정](../.agent/skills/alloy-loki-integration/assets/docker.alloy)을 넣습니다.

```alloy
discovery.docker "app" {
	host = "unix:///var/run/docker.sock"

	filter {
		name   = "label"
		values = [
			"com.docker.compose.project=" + sys.env("DOCKER_PROJECT"),
			"com.docker.compose.service=" + sys.env("DOCKER_SERVICE"),
		]
	}
}

loki.source.docker "app" {
	host    = "unix:///var/run/docker.sock"
	targets = discovery.docker.app.targets
	labels  = {
		environment  = sys.env("LOG_ENVIRONMENT"),
		project      = sys.env("LOG_PROJECT"),
		service_name = sys.env("LOG_SERVICE_NAME"),
		host         = sys.env("LOG_HOST"),
	}
	forward_to = [loki.relabel.shared.receiver]
}
```

[`discovery.docker`](https://grafana.com/docs/alloy/latest/reference/components/discovery/discovery.docker/)가 두 조건에 맞는 컨테이너를 찾고
[`loki.source.docker`](https://grafana.com/docs/alloy/latest/reference/components/loki/loki.source.docker/)가 로그를 읽습니다.
여러 서비스를 수집할 때는 서비스마다 컴포넌트 이름, 검색 조건과 `service_name`을 구분하고 같은 `loki.relabel.shared.receiver`로 전달하세요.

### 공통 전송 설정

선택한 입력 뒤에 [shared.alloy](../.agent/skills/alloy-loki-integration/assets/shared.alloy)를 붙입니다.
[중앙 Loki 설정](https://github.com/library-gdp/loki-monitoring/blob/main/loki/loki.yaml)은 서비스명을 자동 추론하지 않으며 네 가지 인덱스 라벨만 허용합니다.
[`loki.relabel`](https://grafana.com/docs/alloy/latest/reference/components/loki/loki.relabel/)의 `labelkeep`으로 `filename` 등 추가 라벨을 제거합니다.
요청 ID와 작업 ID는 본문에 남기세요.

```alloy
loki.relabel "shared" {
	rule {
		action = "labelkeep"
		regex  = "environment|project|service_name|host"
	}
	forward_to = [loki.write.shared.receiver]
}

loki.write "shared" {
	endpoint {
		url = sys.env("LOKI_PUSH_URL")

		basic_auth {
			username      = sys.env("PUSH_USER")
			password_file = "/run/secrets/push-password"
		}
	}
}
```

사설 CA가 필요한 경우에만 `LOKI_CA_FILE`을 설정하고 `compose.yaml`의 `services.alloy.volumes`에
`- "${LOKI_CA_FILE:?LOKI_CA_FILE is required}:/etc/alloy/ca.crt:ro"`를 추가합니다.
[`loki.write`](https://grafana.com/docs/alloy/latest/reference/components/loki/loki.write/)의 `endpoint` 안에
`basic_auth`와 같은 깊이로 `tls_config { ca_file = "/etc/alloy/ca.crt" }`를 추가하세요.

## 5. 설정 검사와 실행

앱 서버의 **Alloy 전용 디렉터리**에서 실행하세요. 파일 입력을 선택했다면 `LOG_DIR`에 `LOG_FILE`이 있는지,
Alloy에 읽기 권한이 있는지 확인합니다. 빈 테스트 환경에서는 이 경로에 빈 파일을 먼저 만들어 두세요.

```sh
docker compose config --quiet
docker compose run --rm --no-deps alloy validate /etc/alloy/config.alloy
```

두 검사가 모두 통과하면 Alloy를 실행합니다. 설정 파일, 환경 변수나 비밀번호를 변경할 때도 다시 검사하고 컨테이너를 재생성하세요.

```sh
docker compose up -d --force-recreate alloy
docker compose ps
docker compose logs --tail=100 alloy
```

[`alloy validate`](https://grafana.com/docs/alloy/latest/reference/cli/validate/)는 설정을 검사합니다.
실제 수집 여부는 새 로그를 Grafana에서 찾아 확인하세요.

## 6. Grafana에서 수집 확인

### 앱 서버에서 테스트 로그 남기기

**파일 입력**은 Alloy 로그에서 `start tailing file`과 대상 경로를 확인한 뒤 새 줄을 남깁니다.
아래는 테스트 파일에 한 줄을 추가하는 예입니다. Compose의 `.env`는 셸에 자동으로 로드되지 않으므로
`jq`로 Compose가 해석한 실제 경로를 읽습니다. 운영 환경에서는 앱에 테스트 요청을 보내 로그를 남기세요.

```sh
marker="alloy-check-$(date +%s)"
log_file=$(docker compose config --format json | jq -er '
  .services.alloy |
  (.volumes[] | select(.target == "/var/log/app").source) + "/" + .environment.LOG_FILE
') &&
printf '{"message":"%s"}\n' "$marker" >> "$log_file" &&
printf '%s\n' "$marker"
```

**Docker 입력**은 Alloy 로그에서 `starting tailing container`를 확인한 뒤 앱에 요청을 보내 고유한 요청 ID를 남깁니다.
앱의 Compose 디렉터리에서 [대상 서비스의 로그](#docker-표준-출력과-표준-오류)에 같은 ID가 보이는지 확인하세요.

### 내 PC에서 SSH 터널로 조회하기

**조회자 PC의 셸**에 다음 환경 변수를 설정하세요. 중앙 관리자는 중앙 서버에서 `docker compose port grafana 3000`으로
루프백에 게시된 포트를 확인할 수 있습니다.

| 변수 | 값 |
|---|---|
| `GRAFANA_SSH_TARGET` | 중앙 서버의 SSH 접속 대상(`계정@호스트` 또는 SSH 설정의 별칭) |
| `GRAFANA_REMOTE_PORT` | 중앙 서버에 게시된 Grafana 포트 |
| `GRAFANA_LOCAL_PORT` | PC에서 사용할 빈 포트. 생략하면 `GRAFANA_REMOTE_PORT`와 같은 번호를 사용합니다. |

```sh
: "${GRAFANA_SSH_TARGET:?GRAFANA_SSH_TARGET is required}"
: "${GRAFANA_REMOTE_PORT:?GRAFANA_REMOTE_PORT is required}"
GRAFANA_LOCAL_PORT=${GRAFANA_LOCAL_PORT:-$GRAFANA_REMOTE_PORT}
printf 'http://localhost:%s\n' "$GRAFANA_LOCAL_PORT"
ssh -N -o ExitOnForwardFailure=yes \
  -L "127.0.0.1:${GRAFANA_LOCAL_PORT}:127.0.0.1:${GRAFANA_REMOTE_PORT}" "$GRAFANA_SSH_TARGET"
```

1. 터널을 열어 둔 채 출력된 주소를 브라우저에서 열고 **Grafana 조회 계정**으로 로그인합니다.
2. **Dashboards → Monitoring → 공용 로그 모니터링**에서 최근 15분을 선택하고 새로고침합니다.
3. **environment → project → service_name → host** 순서로 앱의 `LOG_ENVIRONMENT`, `LOG_PROJECT`, `LOG_SERVICE_NAME`, `LOG_HOST` 값을 선택합니다.
4. **본문 검색**에 전체 마커 또는 요청 ID를 대소문자까지 그대로 넣고 **실시간 로그**에서 원문을 확인합니다. 다른 서비스의 고유 ID로 바꾸면 결과가 없어야 합니다.

### Explore에서 LogQL로 조회하기

Explore 권한이 있으면 **앱 서버의 Alloy 디렉터리**에서 `jq`로 네 라벨과 검색어를 넣은 LogQL을 만듭니다.
`marker`에는 앞에서 출력한 문자열 또는 앱의 요청 ID를 지정하세요. 출력된 쿼리를 **Explore → Loki**에 붙여 넣습니다.

```sh
docker compose config --format json | jq -r --arg marker "${marker:?marker is required}" '
  .services.alloy.environment |
  "{environment=\(.LOG_ENVIRONMENT|@json), project=\(.LOG_PROJECT|@json), " +
  "service_name=\(.LOG_SERVICE_NAME|@json), host=\(.LOG_HOST|@json)} |= \($marker|@json)"
'
```

조회 결과의 `detected_level`은 Loki가 감지한 [구조화 메타데이터](https://grafana.com/docs/loki/latest/get-started/labels/structured-metadata/)일 수 있습니다. 인덱스 라벨에 추가할 필요는 없습니다.

## 로그가 보이지 않을 때

앱 원본 로그와 `docker compose logs --tail=100 alloy`를 같은 시각에 대조하세요.
프록시의 `POST /loki/api/v1/push` 응답이 `204`이면 Loki가 전송을 수락한 것입니다.

| 증상 | 확인할 항목 |
|---|---|
| 파일을 읽지 않음 | `LOG_DIR` 마운트, `LOG_FILE` 이름, 읽기 권한과 마지막 줄바꿈을 확인합니다. `LOG_TAIL_FROM_END=true`이면 수집 시작 후 새 줄을 씁니다. |
| Docker 수집 대상이 없음 | 소켓 경로와 접근 권한, `DOCKER_PROJECT`와 `DOCKER_SERVICE`가 실제 Compose 이름과 일치하는지 확인합니다. |
| 로그가 중복됨 | 같은 로그를 읽는 다른 입력이나 중복된 `forward_to`가 있는지, 읽기 위치 볼륨이 바뀌었는지 확인합니다. |
| `x509` 또는 연결 실패 | DNS, 포트, 방화벽, 인증서 이름과 체인, CA 파일 마운트를 확인합니다. |
| `401`, `403`, `404`, `405` | `LOKI_PUSH_URL`, 프록시의 POST 허용 규칙, `PUSH_USER`와 비밀번호 파일을 확인합니다. 전송 주소에 대한 브라우저의 GET 요청은 차단되는 것이 정상입니다. |
| `400` | 네 라벨의 누락·빈 값, 추가 라벨, `loki.relabel` 경유 여부, 서버 시각을 확인합니다. |
| `413`, `429` | 프록시의 요청 크기 제한과 Loki 수집량 제한을 확인합니다. |
| `502` | 중앙 프록시와 Loki가 같은 Docker 네트워크에 있는지, 프록시에서 Loki 서비스명이 현재 컨테이너 IP로 해석되는지 확인합니다. |
| Grafana 접속 실패 | PC의 SSH 터널과 `GRAFANA_LOCAL_PORT`를 확인하고 중앙 서버의 게시 포트가 `GRAFANA_REMOTE_PORT`와 일치하는지 확인합니다. |
| `204` 이후 검색 결과가 없음 | 시간 범위를 넓히고 네 필터를 **All**로 바꾼 뒤 **본문 검색**을 비우고 새로고침합니다. |

### 중앙 서버에서 외부 HTTPS 검증

중앙 관리자는 [loki-monitoring 저장소의 외부 HTTPS 검증 절차](https://github.com/library-gdp/loki-monitoring/blob/main/README.md#외부-https-검증)에 따라
해당 저장소 루트에서 [검증 스크립트](https://github.com/library-gdp/loki-monitoring/blob/main/scripts/smoke-test.sh)를 실행할 수 있습니다.
중앙 서버의 셸에서 `LOKI_PUSH_URL`과 `PUSH_USER`는 앱 서버와 같은 값으로 설정합니다.
`PUSH_PASSWORD_FILE`은 **중앙 서버에 있는** 비밀번호 파일 경로입니다. 이 경로가 빠지면 스크립트가 외부 전송 검사를 건너뜁니다.

```sh
LOKI_PUSH_URL="${LOKI_PUSH_URL:?LOKI_PUSH_URL is required}" \
PUSH_USER="${PUSH_USER:?PUSH_USER is required}" \
PUSH_PASSWORD_FILE="${PUSH_PASSWORD_FILE:?PUSH_PASSWORD_FILE is required}" \
  ./scripts/smoke-test.sh
```
