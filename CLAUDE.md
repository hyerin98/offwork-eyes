# OffWork Eyes

퇴근 시간까지 남은 시간을 말풍선으로 보여주는 눈알 캐릭터 데스크톱 위젯입니다.
Electron 앱이며 Windows와 macOS에 배포합니다. 사용자는 회사 동료들입니다(Mac 사용자는 2명).

- 저장소: https://github.com/hyerin98/offwork-eyes (public)
- 배포: 태그 `vX.Y.Z`를 푸시하면 GitHub Actions(`.github/workflows/build.yml`)가 빌드하고 Release를 만듭니다.
- 사용자용 링크: https://github.com/hyerin98/offwork-eyes/releases/latest

## 작업 규칙 (사용자 요청)

- 기능을 바꾼 뒤에는 **사용자가 직접 확인하고 "푸시해"라고 말한 다음에** 커밋·푸시·Release를 진행합니다.
- 사용자가 직접 확인하겠다고 하면, 설치된 앱을 대신 종료하거나 다시 실행하지 않습니다.
- 커밋 메시지는 `commit-convention` 스킬 형식(`<type>(<scope>): 한국어 제목`)을 따르고, 변경을 기능 단위로 나눕니다.
- 새 버전을 낼 때는 `npm version X.Y.Z --no-git-tag-version` → 버전 커밋 → `git tag vX.Y.Z` → `git push origin main vX.Y.Z` 순서입니다. 태그와 `package.json` 버전이 다르면 빌드가 실패합니다.

## 구조

| 파일 | 역할 |
|---|---|
| `src/main.js` | 메인 프로세스: 투명 위젯 창, 커서 추적(적응형 폴링), 클릭 통과, 드래그/클릭 구분(클릭 대상은 렌더러가 판단), 1회 안내 가이드(`GUIDE` 번호와 `guideSeen` 비교), 설정 패널 창, 트레이 메뉴, 스포이드 오버레이, 설정 검증(`sanitize`) |
| `src/renderer.js`, `index.html`, `style.css` | 위젯: 픽셀 말풍선(갈무리 글꼴, `src/assets/fonts`) 카운트다운(분이 바뀔 때만 갱신), 눈동자 추적, 깜빡임, 퇴근 시 웃는 눈. 말풍선 스타일 설정 `bubbleStyle`: `classic`(기본값, 픽셀 말풍선) / `battery`(같은 말풍선 + 픽셀 번개 + 10칸 퇴근 배터리, 1칸=1시간, 마지막 1시간은 10번째 칸이 깜빡임). 말풍선 글꼴 `bubbleFont`: `pixel`(기본값) / `system`. 캐릭터 모션 `motion`(기본 켜짐): 30~60초마다 10종 중 하나를 무작위로(같은 것 연속 없음) 한 번 재생, 캐릭터를 클릭해도 무작위 모션(재생 중이면 끊고 바로 다음 모션), 2초 안에 5번 클릭하면 어지러움(`dizzy`), 말풍선으로 설정을 한 번 열기 전까지(`bubbleLearned`)는 캐릭터 클릭 때 "설정은 말풍선을 눌러요"를 10분에 한 번 보여 줌, 정각마다 점프. 말풍선을 클릭하면 설정 패널을 엽니다. 모션 눈: `#root.faces`일 때 키프레임 타이밍에 맞춰 `shapes.js`가 그려 둔 레이어로 바뀝니다(퇴근 후 `^ ^` 상태에서는 꺼짐). 말풍선 안내(`setNotice`): 업데이트 가이드와 연타 반응 문구가 카운트다운 자리에 페이드로 나오고, 그동안 배터리는 숨깁니다. 모션은 `#root.m-<이름>` 클래스로 거는 1회성 CSS 애니메이션이고, `animationend`를 놓쳐도 2.6초 뒤 정리됩니다. 효과음 `sfx`(기본 켜짐): 모션마다 키프레임에 맞춘 "슬라임 뽁" 소리. 정각 알림음 `hourlyChime`(기본 켜짐): 같은 스타일의 "뽁뽁뽁 띵동댕", 퇴근 시각에는 팡파르. 소리는 WebAudio로 합성하고(음량 `SFX_GAIN`), 말소리만 `src/assets/sounds/talk-*.wav` 4개(0.1초 음절)를 이어 붙입니다, AudioContext 하나를 함께 쓰다가 마지막 소리가 끝나면 닫습니다. 화면 잠금/절전 중(`sleep` IPC)에는 모션과 소리를 멈춥니다. 위젯 창 너비 264px는 `main.js`의 `BASE`와 맞춰야 합니다 |
| `src/lines.js` | 캐릭터가 하는 말(`window.Lines`). 끄는 옵션은 없습니다. 고른 표정에 맞는 문구 `faces`(키는 `shapes.js`와 같음)에서 30~60초마다(`FACE_GAP`) 한 줄을 골라 10초 동안 말풍선 안내(`flashNotice`)로 보여 주고, 패널에서 표정을 고르면(이미 고른 표정을 다시 눌러도) 바로 말합니다. 기본 표정(`circle`)은 그날 요일 문구 `weekdays`(0=일요일)도 함께 씁니다. 목록마다 한 바퀴 돌기 전에는 같은 줄을 다시 고르지 않습니다. 문구가 뜰 때 효과음이 켜져 있으면 동물의 숲처럼 웅얼거리는 말소리(`babble`)가 납니다: 글자마다 음절 클립 하나(최대 14개), 띄어쓰기에서 잠깐 쉬고, 클립과 음높이를 조금씩 무작위로 바꾸며, 마지막 음절은 물음표로 끝나면 `up`, 아니면 `down`입니다. 한 줄은 15자 안쪽(말풍선 너비). 개발 중에는 `OWE_TALK_TEST=1`로 8초마다 말하게 할 수 있습니다 |
| `src/shapes.js` | 표정 12종(`window.Eyes`). 눈꺼풀은 SVG mask, 눈꺼풀 선은 각 눈 흰자로 clip. 키 목록은 `main.js`의 `SHAPES`와 맞춰야 합니다. `motionFaces` 옵션(위젯만 사용)은 모션 눈 레이어를 함께 그립니다: 눈동자만 바꾸는 `.pf-*`(콩알·초롱·★·@@, 고정 크기, 표정의 원래 눈동자와 같으면 `alt`)와 눈을 감는 `.cf-*`(`> <`·`^ ^`·ㅠㅠ, 장식은 유지) |
| `src/panel.*` | 설정 패널: 퇴근 시간, 몸/눈동자 색상(5색 팔레트 + 색상 선택기 + 스포이드 + HEX), 표정, 말풍선 스타일·글꼴, 캐릭터 모션, 효과음, 정각 알림음, 크기, 항상 위, 자동 실행, 업데이트 안내, 현재 버전, "개발자에게 한마디" 피드백 화면(작성 → 전송 중 → 완료/실패, 초안은 localStorage에 보관). 색은 회사 키컬러(`:root` 토큰), 제목·버튼·말풍선은 갈무리 글꼴 |
| `src/feedback.js` | 피드백을 구글 폼(`formResponse`)으로 전송. 질문 entry id는 폼과 맞춰야 합니다. 응답은 개발자의 구글 시트에 쌓이고 메일 알림이 옵니다. `OWE_FAKE_FEEDBACK=ok`/`fail`로 전송 없이 화면을 확인할 수 있습니다 |
| `src/eyedropper.*` | Windows용 전체 화면 스포이드. 패널이 열려 있는 동안 창을 미리 만들어 두고, 투명하게 먼저 띄운 뒤 화면을 캡처합니다 |
| `src/updater.js` | 업데이트: Windows 설치형은 electron-updater, Mac은 GitHub API로 확인한 뒤 CPU에 맞는 zip을 `userData/update`에 미리 받아 풀어 두고, 재시작을 누르면 앱이 종료된 다음 스크립트가 번들을 교체하고 다시 엽니다(제자리 교체가 안 되면 `install-mac.sh`), Portable은 다운로드 페이지 열기. 시작 15초 후·1시간마다 확인, 화면 잠금/절전 중에는 멈춤 |
| `src/store.js` | `%APPDATA%/OffWork Eyes/settings.json` 저장. 예전 키(`color`) 변환 포함 |
| `install-mac.sh` | Mac 설치·업데이트 스크립트. CPU에 맞는 zip(`-mac-arm64`/`-mac-x64`, 없으면 예전 `-mac.zip`)을 받습니다. curl로 받으면 quarantine이 붙지 않아 "손상" 경고 없이 열립니다. Mac zip은 아키텍처별, dmg는 universal입니다 |
| `scripts/make-icons.js` | 의존성 없이 아이콘 PNG 생성(`npm run icons`) |

## 알아 둘 점

- 코드 서명이 없습니다. Windows는 SmartScreen에서 "추가 정보 → 실행", Mac은 터미널 설치 명령을 안내합니다. Mac ad-hoc 서명은 빌드에서 검증합니다.
- 배포 파일 이름에 공백을 쓰면 안 됩니다(`OffWork-Eyes-*`). GitHub가 공백을 점으로 바꿔서 `latest.yml`과 이름이 어긋나고 자동 업데이트가 실패합니다.
- 리소스 최적화가 중요합니다: GPU 가속 끔, 반복 애니메이션은 퇴근 전 1시간의 배터리 충전 깜빡임 하나뿐(캐릭터 모션은 모두 1회성), 커서 폴링은 움직일 때만 30fps, 패널·스포이드 창은 필요할 때만 생성.
- "항상 위에 표시"를 켠 사용자만 30초마다, 그리고 잠금 해제·모니터 변경·패널/스포이드 닫기 때 위젯을 다시 맨 위로 올립니다(Windows가 가끔 뒤로 밀기 때문). 네트워크는 쓰지 않습니다.
- 로컬에서 Windows 설치 파일을 빌드할 때 경로가 길면 NSIS가 실패합니다. 짧은 경로(예: `D:\personal\offwork-eyes`)에서 빌드하거나 `subst`로 임시 드라이브를 연결합니다.
- `npm ci` 뒤에 Electron 실행 파일이 내려받아지지 않을 수 있습니다(npm의 allowScripts). 그럴 때는 `node node_modules/electron/install.js`를 실행합니다.
- PowerShell 5의 `Get-Content`/`Set-Content`는 UTF-8 한글을 깨뜨립니다. 파일 수정은 편집 도구나 Node로 합니다.
- Windows 검색에서 "offwork"를 입력하면 바탕화면의 예전 Setup 파일도 함께 나옵니다. 설치 파일을 실행하면 그 버전으로 되돌아가므로, 사용자에게는 "앱"으로 표시된 항목을 실행하라고 안내합니다.
- 이 PC에서는 git 자격 증명이 Terminal 패널 쪽에만 있어서, 푸시는 Terminal 탭에서 실행합니다.

- 위젯이 화면을 돌아다니는 기능은 두 번 만들었다가 뺐습니다. 커서 따라오기는 멀티 모니터에서 어색했고, 좌우로 걷고 점프하는 "산책하기"는 정신없어 보였습니다. 창을 옮길 때는 `setPosition` 대신 크기를 넣은 `setBounds`를 써야 150% 배율에서 창이 커지지 않습니다.

## 다음에 해 볼 만한 것

- 출근 시각 자동 추정(그날 처음 켜진 시각 + 근무 시간), 요일별 퇴근 시간, 오늘만 바꾸기
- 주말 숨기기, 점심시간 카운트다운
- 알림음 종류 고르기, 시간대별 모션(출근 직후 졸기, 퇴근 직전 들썩이기)
