// Helios(띵엘체류기 런처) 규격 distribution.json 생성기 — Fabric 용
//
// 하는 일:
//  1. Fabric 메타에서 로더 프로필(version.json)을 받아 repo/versions/ 에 저장
//  2. 프로필의 라이브러리를 Library 서브모듈로 (업스트림 maven URL 그대로)
//  3. 우리 모드(로컬 빌드 jar)를 files/mods/required/ 로 복사해 자체 호스팅
//  4. 외부 모드(Fabric API·보이스챗·Rinku)는 원본 CDN URL 로 배포
//
// 실행: node tools/generate-distribution.mjs
//   BASE_URL: 배포 주소 (기본 GitHub Pages. 로컬 시험은 http://127.0.0.1:8090)
//   SERVER_ADDRESS: 런처가 바로 접속할 주소 (기본 ddingel.mcv.kr:25565)
// 이후 저장소를 push 하면 GitHub Pages 로 배포됨.

import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// ===== 설정 =====
const MINECRAFT_VERSION = '1.21.11'
const FABRIC_LOADER = '0.19.5'
const PAGES_BASE = process.env.BASE_URL || 'https://inin7674.github.io/ttingel-distribution'
const SERVER = {
    id: 'ttingel',
    name: '띵엘체류기',
    description: '띵엘체류기 공식 모드팩',
    icon: '',
    version: '1.0.0',
    address: process.env.SERVER_ADDRESS || 'ddingel.mcv.kr:25565', // 실서버 Velocity 주소(호스팅 도메인)
    autoconnect: true,
}
const JAVA_OPTIONS = {
    supported: '>=21',
    suggestedMajor: 21,
    ram: { recommended: 4096, minimum: 3072 },
}
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const modRoot = path.resolve(repoRoot, '..')
// 우리 모드: 로컬 빌드 결과를 복사해 자체 호스팅 (빌드 후 이 스크립트를 다시 돌리면 갱신)
const LOCAL_MODS = [
    'chan-project/chanframework-client/build/libs/chanframework-client-0.1.1.jar',
    'chan-project/chan-dialogue-client/build/libs/chan-dialogue-client-0.2.26.jar',
    'webgui-fork/webgui/versions/1.21.11-fabric/build/libs/webgui-fabric-1.8.1+mc1.21.11.jar',
]
// 외부 모드: 원본 주소에서 바로 받게 한다 (재배포하지 않음)
const EXTERNAL_MODS = [
    'https://maven.fabricmc.net/net/fabricmc/fabric-api/fabric-api/0.141.6+1.21.11/fabric-api-0.141.6+1.21.11.jar',
    'https://cdn.modrinth.com/data/9eGKb6K1/versions/uaXPjKjo/voicechat-fabric-1.21.11-2.6.28.jar', // 보이스챗 (서버 2.6.27과 호환)
    'https://cdn.modrinth.com/data/bQhBuv7x/versions/Jka5IbZi/rinku_fabric_3.0.4_MC_1.21.11.jar', // WebGUI 화면(CEF)
    'https://cdn.modrinth.com/data/pZ2wrerK/versions/MihTQKr8/emotecraft-fabric-for-MC1.21.11-3.2.0-b.build.176.jar', // 감정표현
    'https://cdn.modrinth.com/data/ha1mEyJS/versions/u2wJ7Ums/PlayerAnimationLibFabric-1.1.13%2Bmc.1.21.11.jar', // 감정표현에 필요
    'https://cdn.modrinth.com/data/lfHFW1mp/versions/6Np0S5K2/journeymap-fabric-1.21.11-6.0.0.jar', // 미니맵
    'https://cdn.modrinth.com/data/AANobbMI/versions/YDluZZCl/sodium-fabric-0.8.15%2Bmc1.21.11.jar', // 최적화 (Iris에 필요)
    'https://cdn.modrinth.com/data/YL57xq9U/versions/ka9PDlsN/iris-fabric-1.10.8%2Bmc1.21.11.jar', // 쉐이더 켜기
    'https://cdn.modrinth.com/data/qyulnpBL/versions/XvMKTtl3/koreanpatch-fabric-1.9.7%2Bmc1.21.11.jar', // 한글 채팅 입력
]
// 리소스팩·쉐이더: 원본 주소, 받는 폴더
const EXTERNAL_PACKS = [
    ['https://cdn.modrinth.com/data/ftExzRDs/versions/5NZj5xwi/MoreVisibleOres.zip', 'resourcepacks'], // 광석 잘 보이게
    ['https://cdn.modrinth.com/data/R6NEzAwj/versions/6R8q1g3h/ComplementaryUnbound_r5.10.1.zip', 'shaderpacks'], // 쉐이더
]
// ================

const cacheDir = path.join(os.tmpdir(), 'ttingel-distribution-cache')
const md5 = f => createHash('md5').update(fs.readFileSync(f)).digest('hex')
const sizeOf = f => fs.statSync(f).size
const fileOf = url => decodeURIComponent(url.split('/').pop())

async function download(url, dest) {
    if (fs.existsSync(dest)) return dest
    console.log('download:', url)
    const res = await fetch(url)
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()))
    return dest
}

// 'group:artifact:version' → maven 상대 경로
function mavenPath(name) {
    const [group, artifact, version] = name.split(':')
    return `${group.replace(/\./g, '/')}/${artifact}/${version}/${artifact}-${version}.jar`
}

async function libraryModule(lib) {
    const rel = mavenPath(lib.name)
    const url = lib.url.replace(/\/?$/, '/') + rel
    const local = await download(url, path.join(cacheDir, 'lib', ...rel.split('/')))
    return { id: lib.name, name: lib.name.split(':').slice(1).join(' '), type: 'Library', artifact: { size: sizeOf(local), MD5: md5(local), url } }
}

function modModule(local, url, dir = 'mods') {
    const fileName = path.basename(local)
    return { id: fileName.replace(/\.jar$/, '').toLowerCase(), name: fileName, type: 'File', artifact: { size: sizeOf(local), MD5: md5(local), path: `${dir}/${fileName}`, url } }
}

async function main() {
    // --- Fabric 로더 프로필 ---
    const profileUrl = `https://meta.fabricmc.net/v2/versions/loader/${MINECRAFT_VERSION}/${FABRIC_LOADER}/profile/json`
    const res = await fetch(profileUrl)
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${profileUrl}`)
    const profile = await res.json()
    const versionId = profile.id
    const manifestDest = path.join(repoRoot, 'repo', 'versions', versionId, `${versionId}.json`)
    fs.mkdirSync(path.dirname(manifestDest), { recursive: true })
    fs.writeFileSync(manifestDest, JSON.stringify(profile, null, 2) + '\n')

    const loaderLib = profile.libraries.find(l => l.name.startsWith('net.fabricmc:fabric-loader:'))
    const loader = await libraryModule(loaderLib)
    const fabric = {
        ...loader,
        name: `Fabric Loader ${FABRIC_LOADER}`,
        type: 'Fabric',
        subModules: [
            {
                id: versionId,
                name: 'Fabric Version Manifest',
                type: 'VersionManifest',
                artifact: { size: sizeOf(manifestDest), MD5: md5(manifestDest), url: `${PAGES_BASE}/repo/versions/${versionId}/${versionId}.json` },
            },
            ...await Promise.all(profile.libraries.filter(l => l !== loaderLib).map(libraryModule)),
        ],
    }

    // --- 모드 ---
    const requiredDir = path.join(repoRoot, 'files', 'mods', 'required')
    fs.rmSync(requiredDir, { recursive: true, force: true }) // 빠진 모드는 배포에서도 빠지게
    fs.mkdirSync(requiredDir, { recursive: true })
    const mods = []
    for (const rel of LOCAL_MODS) {
        const src = path.join(modRoot, ...rel.split('/'))
        if (!fs.existsSync(src)) throw new Error(`모드 빌드 파일이 없습니다: ${rel}`)
        const dest = path.join(requiredDir, path.basename(src))
        fs.copyFileSync(src, dest)
        mods.push(modModule(dest, `${PAGES_BASE}/files/mods/required/${encodeURIComponent(path.basename(src))}`))
    }
    // 받아 둔 외부 jar(재배포 허용분)는 files/mods/bundled/ 에 넣어 두면 그대로 자체 호스팅
    const bundledDir = path.join(repoRoot, 'files', 'mods', 'bundled')
    for (const f of fs.existsSync(bundledDir) ? fs.readdirSync(bundledDir).filter(f => f.endsWith('.jar')) : []) {
        mods.push(modModule(path.join(bundledDir, f), `${PAGES_BASE}/files/mods/bundled/${encodeURIComponent(f)}`))
    }
    for (const url of EXTERNAL_MODS) {
        mods.push(modModule(await download(url, path.join(cacheDir, 'mods', fileOf(url))), url))
    }

    for (const [url, dir] of EXTERNAL_PACKS) {
        mods.push({ ...modModule(await download(url, path.join(cacheDir, dir, fileOf(url))), url, dir), id: fileOf(url).toLowerCase() })
    }

    const distribution = {
        version: '1.0.0',
        servers: [{ ...SERVER, minecraftVersion: MINECRAFT_VERSION, mainServer: true, javaOptions: JAVA_OPTIONS, modules: [fabric, ...mods] }],
    }
    const out = path.join(repoRoot, 'distribution.json')
    fs.writeFileSync(out, JSON.stringify(distribution, null, 2) + '\n')
    console.log(`\nwrote ${out}`)
    console.log(`modules: Fabric ${FABRIC_LOADER} (+${fabric.subModules.length} submodules), ${mods.length} mods`)
}

main().catch(err => { console.error(err); process.exit(1) })
