# Mission Readiness Dashboard (MIL-LOGIX AI)

합성 군수 데이터로 급수 수요, 차량 정비, 탄약 수송, 유류 수급, 에지 동기화 시나리오를 탐색하는 대시보드입니다. 종합 상황판에서 각 시나리오와 이상 탐지 검토 화면으로 이동할 수 있습니다. 원본 지표와 모의 계산의 가정은 [시나리오별 설계 문서](docs/README.md)에 정리했습니다.

## 로컬 실행

Bun 1.4.5에서 검증했습니다. 저장소 루트에서 실행하세요.

```sh
bun install --frozen-lockfile
bun run dev
```

기본 주소는 `http://localhost:5173`입니다. 사이드바에서 테마와 글자 크기를 바꿀 수 있으며 선택은 브라우저에 저장됩니다.

```sh
bun run test
bun run lint
bun run build
bun run start
```

프로덕션 서버는 `.output/server/index.mjs`를 실행합니다. 기본 수신 주소는 `0.0.0.0:5173`이며 `HOST`와 `PORT`로 바꿀 수 있습니다.

## AI 정비 초안 설정

정비 화면에서 초안을 생성하려면 `.env.example`을 `.env`로 복사하고 서버 환경을 설정하세요. 기존 `.env`가 있으면 필요한 항목만 수정하세요.

| 환경 변수 | 용도 |
| --- | --- |
| `AI_BASE_URL` | Chat Completions API의 기본 URL. 기본값은 `http://127.0.0.1:11434/v1` |
| `AI_MODEL` | 연결한 서버가 제공하는 모델 이름 |
| `AI_API_KEY` | 원격 AI 서비스의 접근 키. 루프백 주소에서는 생략 가능 |
| `AI_REASONING_EFFORT` | 모델이 지원할 때만 설정하는 추론 강도 |

`POST /api/maintenance-summary`는 선택 차종의 서버 측 합성 표본으로 초안을 생성합니다. 기본 상태 파일인 `.data/maintenance-ai-guard.sqlite`에는 요청 간격과 서비스 차단 상태를 저장합니다. 배포 시 서버 계정에 이 디렉터리의 쓰기 권한을 부여하고 재시작 후에도 같은 볼륨을 사용하세요. [정비 초안 설계](docs/design-s2-ai-summary.md)

## 3D 모델

원본 차량은 Quaternius의 CC0 모델을 사용합니다. K2·K808·K9는 Blender에서 생성한 정비 검토용 개념 형상입니다. 온프레미스 뷰어는 네 모델을 모두 `public/models/`에서 읽습니다. 모델 출처, 라이선스와 생성 스크립트는 [모델 크레디트](src/assets/models/CREDITS.md)에 기록했습니다.
