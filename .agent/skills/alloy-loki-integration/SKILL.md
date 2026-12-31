---
name: alloy-loki-integration
description: >-
  앱 서버의 파일 로그나 Docker Compose 서비스의 표준 출력·오류를 Grafana Alloy로 공용 Loki에
  연동할 때 사용한다. 연동 가이드 작성, 기존 Alloy 설정에 수집 대상 추가, Grafana에서 수집 확인,
  로그 누락·중복 및 전송 오류 진단을 지원한다.
---

# Grafana Alloy로 공용 Loki에 로그 보내기

[Grafana Alloy 연동 가이드](../../../docs/ALLOY.md)에 따라
앱 서버의 Alloy에서 외부 HTTPS 프록시를 거쳐 중앙 Loki로 로그를 보낸다. 중앙 서버는 재배포할 필요가 없다.
가이드만 요청받으면 대상 프로젝트에 맞춘 `compose.yaml`, `config.alloy`, 환경 변수 예시와 확인 절차를 제시한다.
서버 변경과 테스트 로그 전송은 요청 범위에 포함될 때만 실행한다.

## 1. 서비스와 입력 방식 결정

앱의 로깅 설정, Compose 파일, 배포 스크립트와 기존 Alloy의 수집 대상·`forward_to`를 먼저 확인한다.
프로젝트의 서비스 정의와 배포 설정에서 대상 서비스의 `name`과 배포 대상 서버의 `host` 식별자를 확인한다.
**`LOG_SERVICE_NAME`과 `LOG_HOST`는 임의로 정하지 않는다.** 확인할 수 없는 값은 예시나 추정값으로 채우지 말고 사용자에게 확인한다.
같은 로그에 **입력 하나만** 선택한다. 기존 Alloy가 있으면 다른 수집 경로와 읽기 위치를 보존하면서 필요한 블록만 합친다.
확인하지 못한 경로와 접속 주소는 예시임을 표시한다.

### 파일 로그

호스트에서 읽을 수 있는 한 줄 텍스트나 JSON 로그에 [file.alloy](assets/file.alloy)를 쓴다.

- `LOG_DIR`에 호스트 로그 디렉터리, `LOG_FILE`에 그 안의 파일명을 지정한다. [compose.yaml](assets/compose.yaml)이 `LOG_DIR`를 컨테이너의 `/var/log/app`에 마운트한다.
- 저장된 위치가 없으면 파일 끝에서 시작한다. 과거 로그까지 필요하면 최초 실행 전에 `LOG_TAIL_FROM_END=false`를 설정한다.

### Docker 표준 출력과 표준 오류

앱의 Compose 디렉터리에서 [대상 서비스의 로그](../../../docs/ALLOY.md#docker-표준-출력과-표준-오류)가 보이고
[Docker 데몬 접근](https://docs.docker.com/engine/security/#docker-daemon-attack-surface)이 허용될 때 [docker.alloy](assets/docker.alloy)를 쓴다.

1. `docker compose ps --format '{{.Project}} {{.Service}}'`로 앱의 Compose 프로젝트명과 서비스명을 확인한다.
2. Compose 이름이 `LOG_PROJECT` 또는 `LOG_SERVICE_NAME`과 다르면 라벨 값은 유지하고 `DOCKER_PROJECT`와 `DOCKER_SERVICE`로 검색 조건만 바꾼다.
   여러 서비스는 컴포넌트 이름, 검색 조건과 `service_name`을 각각 지정한다.
3. Alloy의 Compose에서 `/var/log/app` 마운트를 `- "${DOCKER_SOCKET:-/var/run/docker.sock}:/var/run/docker.sock:ro"`로 교체한다.
   **`:ro`로 마운트해도 Docker API 제어 권한이 생긴다.** 소켓 접근이 허용되지 않으면 파일 방식을 쓴다.

## 2. 앱 서버의 Alloy 전용 디렉터리 구성

신규 구성은 빈 디렉터리에서 시작한다. `ALLOY_ASSETS_DIR`에 이 스킬의 `assets/` 절대 경로를 지정한다.
선택한 입력 하나와 [shared.alloy](assets/shared.alloy)를 합쳐 `config.alloy`를 만든다. Docker 입력이면 위에서 설명한 대로 마운트를 교체한다.

```sh
assets="${ALLOY_ASSETS_DIR:?ALLOY_ASSETS_DIR is required}"
input=file  # Docker 표준 출력이면 docker
cp "$assets/compose.yaml" compose.yaml
cat "$assets/$input.alloy" "$assets/shared.alloy" > config.alloy
```

앱 서버용 `.env`의 여섯 필수 항목은 배포 환경에서 확인한 값으로 채운다.
경로·검색 조건·이미지 등 [선택 변수](../../../docs/ALLOY.md#2-앱-서버-환경-변수와-비밀번호)는 기본값과 다를 때만 추가한다.

```dotenv
LOKI_PUSH_URL=
PUSH_USER=
LOG_ENVIRONMENT=
LOG_PROJECT=
LOG_SERVICE_NAME=
LOG_HOST=
```

### 전송 주소와 인증

- `LOKI_PUSH_URL`에는 프록시가 허용하는 `POST /loki/api/v1/push`의 전체 HTTPS 주소를 쓴다.
  포트가 필요하면 도메인 뒤에 넣고 끝에 슬래시나 쿼리를 붙이지 않는다. DNS, HTTPS 연결, 인증서 신뢰와 서버 시각을 확인한다.
- 중앙 서버의 내부 주소와 Docker 네트워크, SSH 터널은 전송에 쓰지 않는다.
  단일 테넌트이므로 `tenant_id`와 `X-Scope-OrgID`를 생략한다.
- 사설 CA가 필요하면 [공통 전송 설정](../../../docs/ALLOY.md#공통-전송-설정)에 따라 `LOKI_CA_FILE`을 마운트하고 `loki.write`의 `endpoint` 안에
  `basic_auth`와 같은 깊이로 `tls_config { ca_file = "/etc/alloy/ca.crt" }`를 추가한다.

`PUSH_USER`는 프록시 수집 전용 Basic 인증 계정이다. `PUSH_PASSWORD_FILE`에는 비밀 저장소에서 받은 한 줄짜리 비밀번호 파일의 경로만 지정한다.
비밀번호를 채팅·환경 변수·커밋에 넣지 않는다. `.env`, 비밀번호 파일, 로그는 Git 추적에서 제외한다.

[Compose secret](https://docs.docker.com/compose/how-tos/use-secrets/)으로 마운트한 `/run/secrets/push-password`를 Alloy가 읽을 수 있는지 확인한다.

### 네 가지 필수 인덱스 라벨

| 환경 변수 | 라벨 | 값 선택 기준 |
|---|---|---|
| `LOG_ENVIRONMENT` | `environment` | 운영·스테이징 등 배포 환경 |
| `LOG_PROJECT` | `project` | 조직 내 프로젝트를 구분하는 이름 |
| `LOG_SERVICE_NAME` | `service_name` | 프로젝트에서 정의한 대상 서비스의 `name`을 그대로 사용 |
| `LOG_HOST` | `host` | 프로젝트에서 정의한 서버별 고유 `host` 식별자를 컨테이너 교체 후에도 유지 |

선택한 `loki.source.file` 또는 `loki.source.docker`의 `forward_to`를 `loki.relabel.shared.receiver`로 지정한다.
`loki.relabel`에서 `labelkeep`으로 `filename` 등 추가 라벨을 제거한 뒤 `loki.write.shared.receiver`로 보낸다.
요청·작업 ID는 본문에 둔다.
공용 조회자는 모든 프로젝트 로그를 볼 수 있으므로 토큰·개인정보는 기록 전에 마스킹한다.

## 3. 설정 검사와 적용

Alloy 디렉터리에서 검사한다. 파일 방식은 `LOG_DIR` 안의 `LOG_FILE`과 읽기 권한을 확인한다.

```sh
docker compose config --quiet
docker compose run --rm --no-deps alloy validate /etc/alloy/config.alloy
```

두 검사를 통과한 뒤 Alloy를 배포한다. 설정·환경 변수·비밀번호 변경 시에도 다시 검사하고 컨테이너를 재생성한다.
읽기 위치를 저장하는 `alloy-data` 볼륨은 유지한다.

```sh
docker compose up -d --force-recreate alloy
docker compose ps
docker compose logs --tail=100 alloy
```

## 4. 새 로그로 전송과 조회 확인

**파일**은 Alloy 로그에서 `start tailing file`과 대상 경로를 확인한 뒤 [테스트 로그](../../../docs/ALLOY.md#앱-서버에서-테스트-로그-남기기)를 새 줄에 남긴다.

**Docker**는 `starting tailing container`를 확인한 뒤 앱에 요청해 고유한 요청 ID를 남긴다. 앱의 Compose 디렉터리에서 대상 서비스 로그에 같은 ID가 보이는지 확인한다.

**조회자 PC**에서 `GRAFANA_SSH_TARGET`, `GRAFANA_REMOTE_PORT`와 필요 시 `GRAFANA_LOCAL_PORT`를 설정하고 [SSH 터널](../../../docs/ALLOY.md#내-pc에서-ssh-터널로-조회하기)을 열어 둔다.

1. 터널의 로컬 주소에서 Grafana 조회 계정(Viewer)으로 로그인한다. **Dashboards → Monitoring → 공용 로그 모니터링**에서 시간 범위를 최근 15분으로 설정하고 새로고침한다.
2. **environment → project → service_name → host** 순서로 실제 값을 선택한다. **본문 검색**에 전체 마커나 요청 ID를 대소문자까지 맞춰 넣고 **실시간 로그**에서 원문을 확인한다. 다른 서비스의 고유 ID는 같은 필터에서 보이지 않아야 한다.
3. Explore 권한이 있으면 [실제 라벨과 마커로 만든 LogQL](../../../docs/ALLOY.md#explore에서-logql로-조회하기)로 **Explore → Loki**에서도 확인한다.

조회 결과의 `detected_level`은 Loki가 감지한 구조화 메타데이터일 수 있다. 인덱스 라벨에 추가하지 않는다.

결과에는 선택한 입력과 경로, 변경 파일, 검사 결과, 실제 조회 여부를 구분해 적는다.
`validate`는 설정 검사이고 프록시의 `204`는 전송 수락이다. 대상 라벨로 새 마커나 요청 ID를 찾았을 때만 수집이 확인됐다고 보고한다.

## 로그가 보이지 않을 때

앱 원본 로그와 Alloy 로그를 같은 시각에 대조하고, 확인 가능한 경우 프록시의 POST 응답을 본다.

| 증상 | 확인할 곳 |
|---|---|
| 파일을 읽지 않음 | 마운트·읽기 권한, 파일 경로·마지막 줄바꿈·수집 시작 시각 |
| 컨테이너를 찾지 못함 | Docker 소켓 경로·권한과 Compose 필터 두 값 |
| 중복 수집 | 같은 로그를 읽는 다른 입력, 중복 `forward_to`, 읽기 위치 볼륨 변경 |
| 연결 실패·`x509` | DNS, 포트·방화벽, 인증서 이름·체인, 컨테이너의 CA 경로 |
| `401`·`403`·`404`·`405` | 전송 주소, POST 허용 규칙, 수집 계정과 비밀번호 파일. 브라우저의 GET 차단은 정상 |
| `400` | 비어 있거나 추가된 라벨, `loki.relabel` 경유 여부, 서버 시각 |
| `413`·`429` | 프록시 요청 크기와 Loki 수집량 제한 |
| `502` | 중앙 프록시와 Loki의 Docker 네트워크 연결 및 Loki 서비스명 해석 |
| Grafana 접속 실패 | PC의 터널과 로컬 포트, 중앙 서버의 Grafana 게시 포트가 `GRAFANA_REMOTE_PORT`와 일치하는지 확인 |
| `204` 이후 결과 없음 | 시간 범위를 넓히고 네 필터를 **All**로 설정한 뒤 **본문 검색**을 비우고 새로고침 |

중앙 서버 측 점검이 필요하면 관리자에게 [외부 HTTPS 검증](https://github.com/library-gdp/loki-monitoring/blob/main/README.md#외부-https-검증)을 안내한다.
중앙 서버의 `scripts/smoke-test.sh`는 `PUSH_PASSWORD_FILE`에 해당 서버의 수집 비밀번호 파일 경로를 지정해야 외부 전송까지 검사한다.
