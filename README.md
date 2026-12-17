# 띵엘체류기 Distribution

띵엘체류기 런처(Helios 기반)가 쓰는 배포 저장소입니다. GitHub Pages로 서빙합니다.

- `distribution.json` — Helios 규격 배포 목록 (런처가 시작할 때 받음)
- `files/mods/required/` — 우리 모드(chanframework-client, chan-dialogue-client, WebGUI). 생성기가 로컬 빌드에서 복사
- `repo/versions/` — Fabric 로더 프로필
- `files/mods/bundled/` — 받아서 함께 배포하는 외부 모드(재배포 허용분). 지금: NR-Donation(라이선스상 런처 형태 배포 허용, 수정 금지), jcef78-override(우리 빈 자리 모드: NR 안의 옛 jcef 78.1이 Rinku와 충돌해 게임이 꺼지는 걸 막음. 원본 tools/jcef-shim/)
- Fabric API·Simple Voice Chat·Rinku는 원본 주소(Fabric maven·Modrinth)에서 바로 받음

## 갱신

모드를 빌드한 뒤:

```powershell
node tools/generate-distribution.mjs
```

```powershell
git add -A ; git commit -m "배포 갱신" ; git push
```

환경변수: `BASE_URL`(배포 주소, 기본 `https://inin7674.github.io/ttingel-distribution`), `SERVER_ADDRESS`(런처가 바로 접속할 주소, 기본 `ddingel.mcv.kr:25565`).
모드 목록·버전은 `tools/generate-distribution.mjs` 위쪽 설정에서 바꿉니다.
