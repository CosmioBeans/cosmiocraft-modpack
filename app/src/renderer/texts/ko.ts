// Every text a player sees, in Korean, as en.ts has them in English.
// Speech level: neutral and technical, impersonal. Statements and errors in 합니다체 (~습니다/~ㅂ니다), instructions
// with -세요, confirmations as ~하시겠습니까?, short states as -됨 or noun labels; headings are labels, not
// questions. "You" is always left out, and so are softeners (직접, 물어보세요, 하면 됩니다). Game terms follow
// Minecraft's ko_kr.json; UI conventions follow Microsoft's Korean style guide (buttons as short nouns: 저장, 취소).
// Particles: after an inserted value, use 에 (the same after any sound), a noun in between ("{version} 버전이",
// "{path} 폴더에"), or a colon; after fixed Latin names, the particle for how the name is said (GitHub에,
// NeoForge를, Java가, Minecraft와, CosmioCraft를). Units sit right after the number: 12MB, 8GB, 50%.
// Glossary (keep later texts consistent with it; the server dashboard's texts use the same words):
//   pack: 팩 (the modpack; short, and the app only ever means this one); mod: 모드; optional mods: 선택 모드
//   extra (one optional mod) and the Extras page: 추가 기능
//   launcher: 런처; product names stay: Minecraft Launcher, SKlauncher
//   install / installer: 설치 / 설치 프로그램; uninstall: 제거; reinstall: 재설치; clean reinstall: 클린 재설치
//   installation (the Minecraft Launcher's entry): 설치 항목; profile (SKlauncher): 프로필; instance: 인스턴스
//   game folder: 게임 폴더; world: 세계 (ko_kr.json); screenshot: 스크린샷
//   game session: 게임 세션; game log excerpt: 게임 로그 발췌
//   key: 키; key layout: 키 배치; not set: 지정되지 않음 (ko_kr.json's word for an unbound key); pack default: 팩 기본값
//   Controls page: 조작 (ko_kr.json "조작"); Video Settings: 비디오 설정; render distance: 렌더 거리
//   crash: 크래시, "크래시가 발생했습니다" (ko_kr.json uses 크래시); crash report: 크래시 보고서
//   memory: 메모리; graphics level: 그래픽 수준 (낮음, 중간, 높음); shaders: 셰이더 (ko_kr.json)
//   server: 서버; online/offline: 온라인/오프라인
//   the server operator: 서버 운영자 (the person who runs the server; Minecraft's operator status is 관리자)
//   release (on GitHub): 릴리스; version: 버전 ("{version} 버전" after a version number)
//   Retry: 다시 시도; Select: 선택; Create report: 보고서 생성; Maintenance (settings section): 유지 관리
//   what the game wrote: 게임 로그
//   UI names inside plain sentences go in [ ]: [도움말], [검사 및 복구], [플레이], [비디오 설정]. Links to pages
//   carry no brackets: the link itself marks them.
import type { Texts, Translation } from './en.ts';

const list = (names: string[]) => new Intl.ListFormat('ko', { type: 'conjunction' }).format(names);
/** Whole megabytes, at least 1: a size the screen can't read shows as 1 MB, never as NaN. */
const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1024 / 1024) || 1);

// Only used in this file's own sentences. All three names end in a vowel sound (런처), so they take 를.
const launcher: Texts['launcher'] = {
  official: 'Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: '런처',
};

export const ko: Translation = {
  languageName: '한국어',
  locale: 'ko',
  startFailed: 'CosmioCraft를 시작할 수 없습니다. 앱을 닫았다가 다시 여세요.',

  nav: {
    label: '페이지',
    home: '홈',
    guide: '팩 가이드',
    screenshots: '스크린샷',
    controls: '조작',
    extras: '추가 기능 및 그래픽',
    performance: '성능',
    settings: '설정',
    help: '도움말',
  },

  problems: {
    'rate-limited':
      'GitHub에서 이 연결의 요청을 잠시 제한하고 있습니다. 나중에 다시 시도하세요. 제한은 1시간 안에 풀립니다.',
    'needs-newer-app':
      '이 팩 버전에는 더 새로운 버전의 앱이 필요합니다. 먼저 앱을 업데이트한 다음 다시 시도하세요.',
    'bad-release':
      'GitHub의 팩 릴리스가 불완전하거나 손상되어 설치할 수 없습니다. 나중에 다시 시도하세요.',
    'cant-tell':
      '앱에서 Minecraft가 실행 중인지 확인할 수 없습니다. 게임을 닫은 다음 닫혔다고 확인하세요.',
    'game-running':
      'Minecraft가 실행 중입니다. 먼저 종료하세요. 게임은 종료될 때 설정을 덮어씁니다.',
    'launcher-running':
      '런처가 실행 중입니다. 먼저 종료하세요. 런처는 종료될 때 설정을 덮어씁니다.',
    busy: '설치 또는 업데이트가 진행 중입니다. 완료될 때까지 기다리세요.',
    'not-installed': '이 게임 폴더에는 팩이 설치되어 있지 않습니다.',
    offline: 'GitHub에 연결할 수 없습니다. 인터넷 연결을 확인하고 다시 시도하세요.',
    damaged: '다운로드한 파일이 여러 번 손상되었습니다. 나중에 다시 시도하세요.',
    'read-only': '게임 폴더를 수정할 수 없습니다. 읽기 전용으로 설정되어 있지 않은지 확인하세요.',
    'disk-full': '디스크가 가득 찼습니다. 공간을 확보한 후 다시 시도하세요.',
    disk: '게임 폴더의 파일을 수정할 수 없습니다. 다시 시도하세요.',
    cancelled: '중지되었습니다. 변경된 내용이 없습니다.',
    'no-minecraft-folder':
      '이 컴퓨터에서 아직 Minecraft를 실행한 적이 없습니다. 런처를 한 번 열어 로그인한 후 다시 시도하세요.',
    'launcher-not-set-up':
      'Minecraft Launcher 초기 설정이 완료되지 않았습니다. 런처를 한 번 열어 로그인하고 닫은 후 다시 시도하세요.',
    'launcher-file':
      '런처의 설치 항목 목록을 읽거나 수정할 수 없습니다. 런처를 종료하고 다시 시도하세요.',
    'missing-requirement':
      '선택한 추가 기능에 다른 추가 기능이 필요합니다. 둘 다 선택하거나 둘 다 선택하지 마세요.',
    'not-enough-space':
      '디스크 공간이 부족하여 팩을 설치할 수 없습니다. 공간을 확보한 후 다시 시도하세요.',
    'java-download':
      'NeoForge 설치 프로그램에 필요한 Java 21을 다운로드할 수 없습니다. 인터넷 연결을 확인하고 다시 시도하세요.',
    neoforge:
      'NeoForge 설치 프로그램이 실패했습니다. 다시 시도하고, 다시 실패하면 [도움말]에서 문제 보고서를 생성하세요.',
    'shared-folder':
      '게임 폴더에 Minecraft 자체 파일도 있어 따로 옮길 수 없습니다. 대신 [도움말]의 [검사 및 복구]를 사용하세요.',
    'reinstall-stuck':
      '재설치에 실패했고, 이전 게임 폴더를 복원할 수 없었습니다. 손실된 데이터는 없습니다. 해당 폴더는 아래 목록에 있습니다.',
    'reinstall-copy-back':
      '팩을 다시 설치했지만 일부 파일을 다시 복사할 수 없었습니다. 해당 파일은 모두 아래 목록의 이전 게임 폴더에 남아 있습니다.',
    unknown:
      '예기치 않은 오류가 발생했습니다. 다시 시도하고, 문제가 계속되면 [도움말]에서 문제 보고서를 생성하세요.',
  },

  sidebar: {
    packVersion: (version) => `팩 ${version}`,
    appVersion: (version) => `앱 ${version}`,
  },

  appUpdate: {
    check: '앱 업데이트 확인',
    checkAgain: '다시 확인',
    checking: '앱 업데이트를 확인하는 중',
    current: '앱이 최신 버전입니다.',
    downloading: (version, percent) => `앱 ${version} 버전 다운로드 중: ${percent}%`,
    downloadingAny: (version) => `앱 ${version} 버전 다운로드 중`,
    failed: {
      offline: '앱 업데이트를 확인하지 못했습니다. GitHub에 연결할 수 없습니다.',
      'rate-limited':
        '앱 업데이트를 확인하지 못했습니다. GitHub에서 요청을 잠시 제한하고 있습니다.',
      damaged: '앱 업데이트 파일이 손상되었습니다. 다음 확인 때 다시 다운로드합니다.',
      disk: '앱 업데이트를 저장하지 못했습니다. 디스크 여유 공간을 확인하세요.',
      unknown: '앱 업데이트에 실패했습니다. 앱이 나중에 다시 시도합니다.',
    },
    limitedUntil: (time) =>
      `앱 업데이트를 확인하지 못했습니다. GitHub에서 ${time}까지 요청을 제한합니다.`,
    ready: (version) => `앱 ${version} 버전을 설치할 수 있습니다.`,
    restart: '다시 시작하여 업데이트',
    out: (version) => `앱 ${version} 버전을 사용할 수 있습니다.`,
    download: '다운로드',
  },

  launcher,
  /** The window's title: the page, then the app. */
  windowTitle: (page) => `${page} - CosmioCraft`,
  jobs: {
    kinds: {
      install: '팩 설치 중',
      update: '팩 업데이트 중',
      repair: '팩 복구 중',
      reinstall: '팩 재설치 중',
      extras: '추가 기능 변경 중',
      uninstall: '팩 제거 중',
      cleanup: '오래된 파일 정리 중',
      settings: '게임 변경 사항 저장 중',
      check: '팩 파일 검사 중',
    },
    withPercent: (name, percent) => `${name}, ${percent}%`,
    closeStops: (job) => `${job}. 지금 앱을 닫으면 작업이 중지됩니다.`,
    closeWaits: (job) => `${job}. 더 이상 중지할 수 없으므로 작업이 끝나면 앱이 닫힙니다.`,
    stopAndClose: '중지하고 닫기',
    closeWhenDone: '끝나면 닫기',
    keepOpen: '앱 열어 두기',
    closing: '작업이 끝나는 대로 앱이 닫힙니다.',
  },
  broken: {
    title: '이 페이지가 작동을 멈췄습니다',
    about: '페이지를 표시하는 중에 문제가 생겼습니다. 앱의 나머지 부분은 계속 작동합니다.',
    home: '홈으로 이동',
    again: '다시 표시',
  },
  gameCheck: {
    closed: 'Minecraft가 닫혀 있습니다',
    retryNow: '지금 다시 변경해 보세요.',
  },
  // Adverbial phrases that go before 중지: "게임이 세계에서 중지되었습니다.", "불러오는 중에 중지됨".
  gamePlace: {
    loading: '불러오는 중에',
    titleScreen: '타이틀 화면이나 메뉴에서',
    joining: '세계에 접속하는 중에',
    joiningServer: (server) => `${server} 서버에 접속하는 중에`,
    inWorld: '세계에서',
    inServer: (server) => `${server} 서버의 세계에서`,
    singleplayer: '싱글플레이 세계에서',
    closed: '정상 종료 후',
  },

  keyNames: {
    notSet: '지정되지 않음',
    words: {
      space: 'Space',
      tab: 'Tab',
      enter: 'Enter',
      escape: 'Esc',
      backspace: 'Backspace',
      insert: 'Insert',
      delete: 'Delete',
      home: 'Home',
      end: 'End',
      'page.up': 'Page Up',
      'page.down': 'Page Down',
      up: '위쪽 방향키',
      down: '아래쪽 방향키',
      left: '왼쪽 방향키',
      right: '오른쪽 방향키',
      'caps.lock': 'Caps Lock',
      'num.lock': 'Num Lock',
      'scroll.lock': 'Scroll Lock',
      'print.screen': 'Print Screen',
      pause: 'Pause',
      menu: 'Menu',
      'left.shift': '왼쪽 Shift',
      'right.shift': '오른쪽 Shift',
      'left.control': '왼쪽 Ctrl',
      'right.control': '오른쪽 Ctrl',
      'left.alt': '왼쪽 Alt',
      'right.alt': '오른쪽 Alt',
      'left.win': '왼쪽 Win/Cmd',
      'right.win': '오른쪽 Win/Cmd',
      'world.1': '세계 1',
      'world.2': '세계 2',
      'keypad.add': '키패드 +',
      'keypad.subtract': '키패드 -',
      'keypad.multiply': '키패드 *',
      'keypad.divide': '키패드 /',
      'keypad.decimal': '키패드 소수점',
      'keypad.enter': '키패드 Enter',
      'keypad.equal': '키패드 =',
    },
    mouse: {
      left: '마우스 왼쪽 버튼',
      right: '마우스 오른쪽 버튼',
      middle: '마우스 가운데 버튼',
      '4': '마우스 4번 버튼 (뒤로)',
      '5': '마우스 5번 버튼 (앞으로)',
      '6': '마우스 6번 버튼',
      '7': '마우스 7번 버튼',
      '8': '마우스 8번 버튼',
    },
    keypad: (key) => `키패드 ${key}`,
    numbered: (n) => `${n}번 키`,
    mouseButton: (n) => `마우스 ${n}번 버튼`,
    modifiers: { alt: 'Alt', control: 'Ctrl', shift: 'Shift' },
  },

  gameActions: {
    names: {
      'key.forward': '앞으로 걷기',
      'key.back': '뒤로 걷기',
      'key.left': '왼쪽으로 걷기',
      'key.right': '오른쪽으로 걷기',
      'key.jump': '점프',
      'key.sneak': '웅크리기',
      'key.sprint': '달리기',
      'key.attack': '공격/파괴',
      'key.use': '아이템 사용/블록 놓기',
      'key.pickItem': '블록 선택',
      'key.inventory': '보관함 열기/닫기',
      'key.drop': '선택한 아이템 떨어뜨리기',
      'key.swapOffhand': '다른 손과 아이템 맞바꾸기',
      'key.chat': '대화 열기',
      'key.command': '명령어 열기',
      'key.playerlist': '플레이어 목록 보기',
      'key.screenshot': '스크린샷 찍기',
      'key.togglePerspective': '시점 전환',
      'key.smoothCamera': '시네마틱 카메라 전환',
      'key.fullscreen': '전체 화면 전환',
      'key.spectatorOutlines': '플레이어 강조 (관전자)',
      'key.advancements': '발전 과제',
      'key.socialInteractions': '사회적 상호 작용 화면',
      'key.saveToolbarActivator': '단축 바 저장',
      'key.loadToolbarActivator': '단축 바 불러오기',
    },
    hotbar: (slot) => `단축 바 슬롯 ${slot}`,
  },

  home: {
    rateLimited:
      'GitHub에서 이 연결의 요청을 잠시 제한하고 있습니다. 더 새로운 팩이 있을 수 있습니다. 앱이 나중에 다시 확인합니다.',
    rateLimitedUntil: (time) =>
      `GitHub에서 ${time}까지 이 연결의 요청을 제한합니다. 더 새로운 팩이 있을 수 있습니다.`,
    needsNewerApp: (version, app) =>
      `CosmioCraft ${version} 버전에는 앱 ${app} 이상이 필요합니다. 먼저 앱을 업데이트하세요. 업데이트가 준비되면 사이드바에 표시됩니다.`,
    needsNewerAppAny: (version) =>
      `CosmioCraft ${version} 버전에는 더 새로운 버전의 앱이 필요합니다. 먼저 앱을 업데이트하세요. 업데이트가 준비되면 사이드바에 표시됩니다.`,
    badRelease: (version) =>
      `CosmioCraft ${version} 버전이 GitHub에 있지만 파일이 불완전하거나 손상되어 아직 설치할 수 없습니다.`,
    badReleaseAny: 'GitHub의 최신 팩 릴리스가 불완전하거나 손상되어 아직 설치할 수 없습니다.',
    cacheDisk:
      '앱의 캐시 폴더에 쓸 수 없어 최신 팩을 읽을 수 없습니다. 디스크 여유 공간을 확인하세요.',
    checking: '팩 확인 중',
    failed: '팩 확인 실패',
    failedLead: '게임 폴더를 읽을 수 없습니다.',
    tryAgain: '다시 시도',
    title: {
      ready: '플레이 준비 완료',
      update: '업데이트 가능',
      'not-installed': '설치되지 않음',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} 버전이 설치되어 있습니다. 플레이하려면 런처에서 CosmioCraft 인스턴스를 시작하세요.`
        : `CosmioCraft ${version} 버전이 설치되어 있습니다. 플레이하려면 ${launcher[name ?? 'official']}를 열고 CosmioCraft를 선택한 후 [플레이]를 누르세요.`,
    updateLead: (installed, latest) =>
      `CosmioCraft ${latest} 버전을 사용할 수 있습니다(설치됨: ${installed}). 서버에서 이전 버전의 팩을 거부할 수 있습니다.`,
    notInstalledLead:
      '팩은 기존 Minecraft 런처에 설치됩니다. 설치에는 몇 분이 걸리며, 기존 세계와 설정은 변경되지 않습니다.',
    setUp: '설정 시작',
    updateNow: '지금 업데이트',
    crashed: '마지막 게임 세션에서 크래시가 발생했습니다.',
    seeWhy: '세부 정보 보기',
    offline: 'GitHub에 연결할 수 없습니다. 더 새로운 팩이 있을 수 있습니다.',
    noRelease: 'GitHub에 아직 팩 릴리스가 없습니다.',
    whatsNew: (version) => `${version} 버전의 변경 사항`,
    allReleases: '모든 릴리스',
    releasePage: '릴리스 페이지',
    noNotes: '이 릴리스에는 변경 사항 설명이 없습니다.',
    serverTitle: '서버가 다른 버전을 사용 중',
    serverLead: (server, installed) =>
      `서버는 CosmioCraft ${server} 버전을, 이 컴퓨터는 ${installed} 버전을 사용합니다. 버전이 다르면 서버가 접속을 거부할 수 있습니다.`,
    versions: { installed: '설치됨', newest: '최신 릴리스', server: '서버' },
    installVersion: (version) => `${version} 설치`,
    serverReason: (version) => `서버는 ${version} 버전을 사용합니다.`,
    serverNotPublished: (version) =>
      `서버가 알린 CosmioCraft ${version} 버전은 공개된 릴리스가 아니므로 아무것도 설치하지 않습니다.`,
    back: (version) => `${version}(으)로 되돌리기`,
    backReason: (version) => `${version}은(는) 마지막 업데이트 전의 버전입니다.`,
    cancel: '취소',
    changes: {
      heading: (from, to) => `${from}에서 ${to}(으)로`,
      added: (names) => `추가되는 모드: ${list(names)}`,
      removed: (names) => `제거되는 모드: ${list(names)}`,
      updated: (names) => `업데이트되는 모드: ${list(names)}`,
      chaptersAdded: (titles) => `새 퀘스트 장: ${list(titles)}`,
      chaptersRemoved: (titles) => `제거되는 퀘스트 장: ${list(titles)}`,
      keysAdded: (labels) => `새 키: ${list(labels)}`,
      more: (n) => `외 ${n}개`,
      none: '모드, 퀘스트 장, 키는 그대로입니다.',
    },
  },

  controls: {
    title: '조작',
    loading: '키 설정 읽는 중',
    failed: '키 설정을 읽을 수 없습니다.',
    tryAgain: '다시 시도',
    notInstalled: '팩에는 자체 키 배치가 포함되어 있습니다. 먼저 [홈]에서 팩을 설치하세요.',
    noPackData:
      'GitHub에서 팩의 키 배치를 다운로드할 수 없습니다. 인터넷 연결을 확인하고 다시 시도하세요.',
    notPlayed: '아직 팩으로 게임을 실행한 적이 없습니다. 아래는 기본 키입니다.',
    allPack: '모든 키가 팩의 배치와 같습니다.',
    yours: (n) => `키 ${n}개가 팩의 배치와 다릅니다.`,
    clashes: (n) => `키 ${n}개가 각각 두 가지 동작에 지정되어 있습니다.`,
    reset: '모든 키를 팩의 배치로 초기화',
    resetQuestion:
      '변경한 키를 포함해 모든 키가 팩의 배치로 돌아갑니다. 현재 설정의 사본은 게임 폴더의 backups 폴더에 저장됩니다.',
    resetConfirm: '키 초기화',
    cancel: '취소',
    resetDone: '키를 팩의 배치로 초기화했습니다. 다음 게임 시작 시 적용됩니다.',
    groups: '키 그룹',
    allGroups: '모든 키',
    find: '키 찾기',
    findHint: '이름 또는 키(예: Alt+J)',
    count: (n) => `키 ${n}개`,
    noMatch: (query) => `“${query}”에 해당하는 키가 없습니다.`,
    notSet: '지정되지 않음',
    packKey: (name) => `팩 기본값: ${name}`,
    usePackKey: '팩 기본값 사용',
    sameKeyAs: (labels) => `같은 키를 사용하는 항목: ${labels.join(', ')}`,
    changeHint: '키를 선택하면 변경할 수 있습니다. 게임이 닫혀 있어야 합니다.',
    changeKey: (label, key) => `${label}: ${key}. 변경`,
    recording: (label) => `${label}: 새 키`,
    pressKey: '키를 누르거나 여기를 클릭',
    noKey: '키 없음',
    keyUnusable: '게임에서 사용할 수 없는 키입니다.',
    keySet: '키를 변경했습니다. 다음 게임 시작 시 적용됩니다.',
  },

  install: {
    removedBackups: {
      windows: (names) => `mods 폴더의 오래된 백업을 휴지통으로 옮겼습니다: ${list(names)}`,
      mac: (names) => `mods 폴더의 오래된 백업을 휴지통으로 옮겼습니다: ${list(names)}`,
      linux: (names) => `mods 폴더의 오래된 백업을 휴지통으로 옮겼습니다: ${list(names)}`,
    },
    preparing: '필요한 변경 사항 확인 중',
    steps: {
      'pack-data': '팩 데이터 다운로드 중',
      checking: '파일 확인 중',
      java: 'Java 21 다운로드 중',
      neoforge: 'NeoForge 설치 중',
      mods: '모드 다운로드 중',
      settings: '키 및 설정 적용 중',
      profile: '런처에 CosmioCraft 추가 중',
      moving: '이전 파일 이동 중',
      removing: '파일 제거 중',
    },
    filesDone: (done, total) => `파일 ${done}/${total}개`,
    bytesDone: (done, total) => `${mb(done)}/${mb(total)}MB`,
    stop: '중지',
    download: (files, bytes) => `다운로드할 파일: ${files}개(${mb(bytes)}MB)`,
    nothingToDownload: '모든 파일이 있습니다.',
    javaToo: 'NeoForge 설치 프로그램에 Java 21이 필요하므로 함께 다운로드합니다(약 50MB).',
    neoForgeToo: 'NeoForge도 런처에 함께 추가됩니다.',
    moveOld: (n) => `이전 팩 파일 ${n}개를 백업 폴더로 옮깁니다.`,
    foreign: (n) =>
      `이 폴더의 다른 모드 파일 ${n}개를 백업 폴더로 옮겨 게임이 팩만 불러오도록 하기`,
    newExtras: '새 선택 모드',
    extras: '선택 모드',
    needs: (names) => `필요한 모드: ${list(names)}`,
    comesWith: (names) => `함께 설치되는 모드: ${list(names)}`,
    noLauncherFolder:
      '이 컴퓨터에서 아직 Minecraft를 실행한 적이 없습니다. 런처를 한 번 열어 로그인한 후 이 화면으로 돌아오세요.',
    launcherNotSetUp:
      'Minecraft Launcher 초기 설정이 완료되지 않았습니다. 런처를 한 번 열어 로그인하고 닫은 후 이 화면으로 돌아오세요.',
    missing: (names) =>
      `${list(names)}에는 다른 선택 모드가 필요합니다. 둘 다 선택하거나 둘 다 선택하지 마세요.`,
    space: (need, free) =>
      `팩을 설치하려면 이 디스크에 ${mb(need)}MB가 필요합니다. 사용 가능한 공간: ${mb(free)}MB`,
    start: {
      install: '설치',
      update: '업데이트',
      repair: '복구',
    },
    cancel: '취소',
    tryAgain: '다시 시도',
    installed: (version) => `CosmioCraft ${version} 버전이 설치되었습니다.`,
    updated: (version) => `CosmioCraft ${version} 버전으로 업데이트되었습니다.`,
    repaired: (n) =>
      n === 0
        ? '모든 팩 파일이 정상입니다. 복구할 항목이 없었습니다.'
        : `없거나 손상된 파일 ${n}개를 복원했습니다.`,
    extrasDone: '저장했습니다. 선택 모드 변경 사항은 다음 게임 시작 시 적용됩니다.',
    theirs: (n) => `팩에 포함되지 않은 모드 ${n}개는 그대로 두었습니다.`,
    check: {
      allMatch: (n, version) => `팩 파일 ${n}개가 모두 CosmioCraft ${version}과(와) 일치합니다.`,
      differ: (n, version) => `CosmioCraft ${version}과(와) 다른 항목 ${n}개:`,
      missing: '없음',
      changed: '변경됨: 손상되었거나 다른 빌드',
      disabled: '꺼짐',
      extra: '팩에 없음',
      neoForgeOther: (found, needed) => `버전 ${found}, 팩에는 ${needed} 필요`,
      neoForgeMissing: (needed) => `버전 ${needed}이(가) 설치되어 있지 않음`,
      more: (n) => `외 ${n}개`,
    },
    movedAdded: (n, folder) =>
      `팩에 포함되지 않은 모드 ${n}개를 게임 폴더의 backups/${folder}(으)로 옮겼습니다.`,
  },

  setup: {
    existing: {
      installed: (version) => `CosmioCraft ${version}이(가) 이 컴퓨터에 이미 설치되어 있습니다.`,
      folder: (folder) => `게임 폴더: ${folder}`,
      launcher: (name) => `런처: ${name}`,
      use: '이 설치 사용',
      orAgain: '앱이 지금 위치 그대로 관리합니다. 다시 설정하려면 아래에서 고르세요.',
      played: '팩을 플레이한 폴더',
      playedNote: '이 중 하나에 설치하면 월드와 설정이 그대로 유지됩니다.',
    },
    instanceLaunchers: {
      prism: 'Prism Launcher',
      curseforge: 'CurseForge',
      modrinth: 'Modrinth App',
      sklauncher4: 'SKlauncher 4',
    },
    loader: {
      right: (version) => `이 인스턴스에는 팩에 필요한 NeoForge ${version}이(가) 있습니다.`,
      missing: (neoForge, minecraft) =>
        `이 인스턴스에는 NeoForge가 없습니다. 먼저 런처에서 Minecraft ${minecraft}용 NeoForge ${neoForge}를 추가하세요.`,
      wrong: (has, neoForge) =>
        `이 인스턴스의 NeoForge는 ${has}이지만 팩에는 NeoForge ${neoForge}가 필요합니다. 먼저 런처에서 바꾸세요.`,
      needs: (neoForge, minecraft) =>
        `인스턴스에는 Minecraft ${minecraft}와 NeoForge ${neoForge}가 필요합니다.`,
      listVersion: (launcher, version) => `${launcher}, NeoForge ${version}`,
      listNone: (launcher) => `${launcher}, NeoForge 없음`,
    },
    steps: { launcher: '런처', server: '서버', install: '설치' },
    stepsLabel: '설정 단계',
    looking: '런처 찾는 중',
    launcherTitle: 'Minecraft 런처',
    launcherLead:
      'CosmioCraft는 기존 런처에 팩을 설치합니다. 로그인과 게임 시작은 계속 해당 런처에서 합니다.',
    launcherLabel: '런처',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: '다른 런처',
    },
    foundAt: (folder) => `발견됨. 게임 폴더: ${folder}`,
    found: '이 컴퓨터에서 발견됨',
    notFound: '이 컴퓨터에 없음',
    otherDetail:
      'Prism, CurseForge, MultiMC 또는 다른 런처: 인스턴스 폴더를 선택하면 CosmioCraft가 해당 폴더에 팩을 설치합니다.',
    noneFound: {
      before: '이 컴퓨터에서 런처를 찾을 수 없습니다. ',
      link: 'minecraft.net',
      after:
        '에서 Minecraft Launcher를 설치한 후 이 화면으로 돌아오거나, 다른 런처의 폴더를 선택하세요.',
    },
    notThere: (name) =>
      `이 컴퓨터에 설치되어 있지 않습니다: ${name}. 먼저 설치하거나 다른 런처를 선택하세요.`,
    ownProfile:
      '팩에는 별도의 프로필 또는 인스턴스가 만들어집니다. 다른 세계, 팩, 설정은 변경되지 않습니다.',
    pickFolder: '인스턴스 폴더 선택',
    pickAnother: '다른 폴더 선택',
    picked: (folder) => `설치 위치: ${folder}`,
    select: '선택',
    instances: '이 컴퓨터에서 찾은 인스턴스',
    folderProblems: {
      'not-found': '폴더가 존재하지 않습니다.',
      'not-a-folder': '경로가 폴더가 아니라 파일입니다.',
      'not-absolute': '전체 폴더 경로가 아닙니다.',
      empty: '선택한 폴더가 없습니다.',
    },
    needFolder: '먼저 인스턴스 폴더를 선택하세요.',
    continue: '계속',
    back: '뒤로',
    serverTitle: '서버',
    serverSet: (address) => `[홈]에 ${address} 서버의 상태가 표시됩니다.`,
    skip: '건너뛰기',
    installTitle: '설치',
    installLead: '선택 모드를 선택한 후 설치하세요. 설치에는 몇 분이 걸립니다.',
    goHome: '홈으로 이동',
  },

  extras: {
    title: '추가 기능 및 그래픽',
    loading: '비디오 설정 읽는 중',
    failed: '비디오 설정을 읽을 수 없습니다.',
    tryAgain: '다시 시도',
    notInstalled: '먼저 [홈]에서 팩을 설치하세요. 그래픽 수준은 설치 후 여기에서 설정합니다.',
    graphics: '그래픽',
    level: '그래픽 수준',
    levels: { low: '낮음', medium: '중간', high: '높음' },
    levelNotes: {
      low: '오래된 노트북용: 짧은 시야, 단순한 나뭇잎, 구름과 그림자 없음.',
      medium: '대부분의 컴퓨터용: 서버의 전체 시야, 안정적인 프레임률.',
      high: '게이밍 컴퓨터용: 먼 시야, 3D 구름, 모든 효과.',
    },
    ownMix:
      '사용자 지정 비디오 설정이 사용 중입니다. 수준을 선택하면 렌더 거리, 나뭇잎, 입자, 그림자, 구름, 조명 설정이 바뀝니다.',
    suits: (level) =>
      `이 컴퓨터 권장 수준: [${level}]. 개별 설정은 게임의 [비디오 설정]에서 계속 조정할 수 있습니다.`,
    apply: '적용',
    undo: '실행 취소',
    saving: '저장 중',
    saved: '저장했습니다. 다음 게임 시작 시 적용됩니다.',
    mods: '선택 모드',
    modsFailed: '선택 모드를 읽을 수 없습니다.',
    modsOffline:
      'GitHub에서 팩의 선택 모드 목록을 다운로드할 수 없습니다. 인터넷 연결을 확인하세요.',
    applyMods: (n) => `변경 사항 ${n}개 적용`,
  },

  settings: {
    title: '설정',
    game: '게임',
    launcher: '런처',
    launcherNames: {
      official: 'Minecraft Launcher, “CosmioCraft” 설치 항목',
      sklauncher: 'SKlauncher, “CosmioCraft” 프로필',
      other: '다른 런처, CosmioCraft 전용 인스턴스',
    },
    noLauncher: '선택되지 않음. 팩을 설치할 때 선택합니다.',
    gameFolder: '게임 폴더',
    noGameFolder: '없음. 팩을 설치하면 만들어집니다.',
    openFolder: '폴더 열기',
    opened: {
      windows: '파일 탐색기에서 열었습니다.',
      mac: 'Finder에서 열었습니다.',
      linux: '파일 관리자에서 열었습니다.',
    },
    memory: '게임 메모리',
    memoryLoading: '런처 설정 읽는 중',
    gb: (gb) => `${gb}GB`,
    memoryRight: (computerGb) => `이 컴퓨터(${computerGb}GB)에서 이 팩에 권장되는 양입니다.`,
    memoryLow: '이 팩에는 너무 적습니다. 게임이 끊기거나 크래시가 발생할 수 있습니다.',
    memoryHigh: '팩에 필요한 양보다 많아 다른 프로그램이 사용할 메모리가 줄어듭니다.',
    memoryElsewhere: (gb, computerGb) =>
      `런처에서 CosmioCraft 인스턴스에 설정하세요. 권장: ${gb}GB(이 컴퓨터: ${computerGb}GB)`,
    memoryNoProfile: '런처에 아직 CosmioCraft 설치 항목이 없습니다. 팩을 설치하면 만들어집니다.',
    save: '저장',
    saving: '저장 중',
    undo: '실행 취소',
    memorySaved: (gb) => `저장했습니다. 다음 시작부터 게임에 ${gb}GB가 할당됩니다.`,
    server: '서버',
    serverAddress: '서버 주소',
    noServer: '설정되지 않음. 주소는 서버 운영자가 제공합니다.',
    change: '변경',
    app: '앱',
    language: '언어',
    version: '버전',
    fix: '유지 관리',
    cleanup: {
      listTitle: '찾은 남은 파일',
      name: '오래된 파일 정리',
      about:
        '이전 설치에서 남은 파일을 찾습니다. 다운로드한 릴리스, 도우미 스크립트, 임시 파일, 이전 PowerShell 메뉴, 불필요한 런처 설치 항목이 대상입니다.',
      look: '찾기',
      looking: '찾는 중',
      nothing: '남은 파일이 없습니다.',
      found: (n) => `남은 항목 ${n}개를 찾았습니다.`,
      kinds: {
        'release-download': '다운로드한 릴리스',
        'helper-script': '도우미 스크립트',
        'temp-files': '임시 파일',
        'old-menu': '이전 PowerShell 메뉴',
        'launcher-profile': '런처 설치 항목',
        'other-game-folder': '다른 게임 폴더',
      },
      worlds: (n) => `세계 ${n}개 포함`,
      folderWarning: '선택한 게임 폴더를 제거하면 안에 있는 세계와 스크린샷도 함께 제거됩니다.',
      move: {
        windows: '선택한 항목을 휴지통으로 이동',
        mac: '선택한 항목을 휴지통으로 이동',
        linux: '선택한 항목을 휴지통으로 이동',
      },
      moving: '제거 중',
      removed: (n) => `항목 ${n}개를 제거했습니다.`,
      failed: (names) =>
        `제거할 수 없는 항목: ${list(names)}. 해당 항목을 사용 중인 프로그램을 닫고 다시 시도하세요.`,
    },
    reinstall: {
      name: '클린 재설치',
      about:
        '[검사 및 복구]로 해결할 수 없는 설치에 사용합니다. 게임 폴더를 따로 옮기고 팩을 새로 설치한 후 세계, 스크린샷, 설정, 키를 복원합니다.',
      notInstalled: '팩이 설치되어 있지 않습니다.',
      sharedFolder:
        '게임 폴더에 Minecraft 자체 파일도 있어 따로 옮길 수 없습니다. 팩 파일은 [도움말]의 [검사 및 복구]로 복구할 수 있습니다.',
      start: '재설치',
      question:
        'CosmioCraft를 처음부터 다시 설치하시겠습니까? 모든 모드를 다시 다운로드하므로 몇 분이 걸립니다. 먼저 Minecraft와 런처를 종료하세요.',
      confirm: '재설치',
      cancel: '취소',
      stop: '중지',
      done: (version) =>
        `CosmioCraft ${version} 버전을 다시 설치했습니다. 세계, 스크린샷, 설정, 키가 복원되었습니다.`,
      checkFirst: '이전 게임 폴더는 보존됩니다. 게임을 한 번 시작해 세계를 확인한 후 제거하세요.',
      oldFolders: (n) => `클린 재설치에서 남은 이전 게임 폴더 ${n}개:`,
      show: '폴더에서 보기',
      remove: {
        windows: '휴지통으로 이동',
        mac: '휴지통으로 이동',
        linux: '휴지통으로 이동',
      },
      removing: '이동 중',
    },
    uninstall: {
      name: 'CosmioCraft 제거',
      about:
        '이 컴퓨터에서 팩의 모드와 런처 설치 항목을 제거합니다. Minecraft, 다른 설치 항목, NeoForge는 그대로 남습니다.',
      notInstalled: '팩이 설치되어 있지 않습니다.',
      start: '제거',
      question:
        'CosmioCraft를 제거하시겠습니까? 세계는 수동으로 삭제하지 않는 한 게임 폴더에 남습니다.',
      setAside: {
        windows: (count) =>
          count === 1
            ? '클린 재설치로 따로 옮겨 둔 폴더도 휴지통으로 이동합니다.'
            : `클린 재설치로 따로 옮겨 둔 폴더 ${String(count)}개도 휴지통으로 이동합니다.`,
        mac: (count) =>
          count === 1
            ? '클린 재설치로 따로 옮겨 둔 폴더도 휴지통으로 이동합니다.'
            : `클린 재설치로 따로 옮겨 둔 폴더 ${String(count)}개도 휴지통으로 이동합니다.`,
        linux: (count) =>
          count === 1
            ? '클린 재설치로 따로 옮겨 둔 폴더도 휴지통으로 이동합니다.'
            : `클린 재설치로 따로 옮겨 둔 폴더 ${String(count)}개도 휴지통으로 이동합니다.`,
      },
      folderToo: {
        windows:
          '게임 폴더 전체도 휴지통으로 이동하기. 세계, 스크린샷, 설정은 먼저 문서 폴더로 옮겨집니다.',
        mac: '게임 폴더 전체도 휴지통으로 이동하기. 세계, 스크린샷, 설정은 먼저 문서 폴더로 옮겨집니다.',
        linux:
          '게임 폴더 전체도 휴지통으로 이동하기. 세계, 스크린샷, 설정은 먼저 문서 폴더로 옮겨집니다.',
      },
      confirm: '제거',
      cancel: '취소',
      working: '제거 중',
      done: 'CosmioCraft를 제거했습니다.',
      worldsStay: '세계는 게임 폴더에 남아 있습니다.',
      keptIn: (path) => `세계, 스크린샷, 설정을 ${path} 폴더로 옮겼습니다.`,
      folderLeft: (path) => `게임 폴더를 제거할 수 없어 ${path}에 남아 있습니다.`,
      modsLeft: (path) => `팩의 모드를 제거할 수 없습니다. 모드는 ${path} 폴더에 남아 있습니다.`,
      setAsideLeft: (paths) =>
        `클린 재설치로 따로 옮겨 둔 폴더를 제거할 수 없어 남아 있습니다: ${paths.join(', ')}.`,
    },
    appData: {
      name: '앱 데이터',
      about:
        '앱을 삭제한 후에도 남는 설정, 다운로드, 성능 측정 결과, 로그입니다. 설치된 팩과 세계에는 영향을 주지 않습니다.',
      start: '삭제',
      question: '앱의 데이터를 삭제하시겠습니까? 앱이 종료됩니다.',
      confirm: '삭제 후 종료',
      cancel: '취소',
      working: '종료 중',
    },
  },

  help: {
    title: '도움말',
    loading: '마지막 게임 세션 읽는 중',
    failed: '마지막 게임 세션을 읽을 수 없습니다.',
    tryAgain: '다시 시도',
    notInstalled: '팩을 설치하면 게임에 크래시가 발생했을 때 이 페이지에 원인이 표시됩니다.',
    neverPlayed:
      '아직 팩으로 게임을 실행한 적이 없습니다. 크래시가 발생하면 이 페이지에 원인이 표시됩니다.',
    normal: '마지막 게임 세션이 정상적으로 종료되었습니다.',
    running: '게임이 실행 중인 것 같습니다.',
    unfinished:
      '마지막 게임 세션이 정상적으로 종료되지 않았습니다. 게임이 멈춰 강제 종료되었거나 컴퓨터가 꺼졌습니다.',
    crashed: '마지막 게임 세션에서 크래시 발생',
    stoppedAt: (place) => `게임이 ${place} 중지되었습니다.`,
    today: (time) => `오늘 ${time}`,
    yesterday: (time) => `어제 ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `Minecraft의 메모리가 부족했습니다. 팩에는 할당된 ${gb}GB보다 많은 메모리가 필요합니다.`,
      outOfMemoryUnknown:
        'Minecraft의 메모리가 부족했습니다. 팩에는 할당된 양보다 많은 메모리가 필요합니다.',
      computerOutOfMemory:
        '게임 실행 중에 컴퓨터의 메모리가 부족했습니다. 플레이하기 전에 웹 브라우저 등 다른 프로그램을 종료하세요.',
      modMissing: (names) =>
        `일부 모드가 없거나, 다른 모드가 허용하지 않는 버전입니다: ${list(names)}`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? 'NeoForge가 모드를 불러오지 못했습니다.'
          : `NeoForge가 다음 모드를 불러오지 못했습니다: ${list(names)}`,
      modFilesHint: '일반적인 원인: 손상된 파일 또는 팩의 버전과 맞지 않는, 수동으로 추가한 모드.',
      wrongJava: (found, needed) =>
        `게임이 Java ${found} 버전으로 실행되었습니다. 팩에는 Java ${needed} 버전이 필요합니다.`,
      wrongJavaUnknown: (needed) =>
        `게임이 호환되지 않는 Java 버전으로 실행되었습니다. 팩에는 Java ${needed} 버전이 필요합니다.`,
      graphicsDriver: '그래픽 드라이버에서 게임 크래시가 발생했습니다.',
      graphicsDriverNamed: (driver) => `그래픽 드라이버(${driver})에서 게임 크래시가 발생했습니다.`,
      modError: (names) =>
        names.length === 0
          ? '모드에서 오류가 발생했습니다.'
          : `다음 모드에서 게임 크래시가 발생했습니다: ${list(names)}`,
      modChangeFailed: (names) =>
        names.length === 0
          ? '모드가 게임 코드를 변경하지 못했습니다. 모드가 팩의 버전과 맞지 않을 때 발생합니다.'
          : `다음 모드가 게임 코드를 변경하지 못했습니다: ${list(names)}. 모드가 팩의 버전과 맞지 않을 때 발생합니다.`,
      unknown: '게임 로그에 원인이 기록되어 있지 않습니다.',
    },
    javaFix: {
      official:
        'Minecraft Launcher에서 CosmioCraft 설치 항목을 편집하고 [추가 옵션]을 열어 [Java 실행 파일] 칸을 비우세요. 그러면 런처가 내장 Java를 사용합니다.',
      sklauncher: 'SKlauncher에서 CosmioCraft 프로필 설정을 열고 Java를 자동으로 설정하세요.',
      other: '런처에서 CosmioCraft 인스턴스가 Java 21을 사용하도록 설정하세요.',
    },
    driverFix: {
      nvidia: 'NVIDIA에서 최신 드라이버를 설치한 후 컴퓨터를 다시 시작하세요.',
      amd: 'AMD에서 최신 드라이버를 설치한 후 컴퓨터를 다시 시작하세요.',
      intel: 'Intel에서 최신 드라이버를 설치한 후 컴퓨터를 다시 시작하세요.',
      apple: '[시스템 설정]에서 최신 macOS 업데이트를 설치하세요.',
    },
    driverFixUnknown:
      '그래픽 카드 제조사 웹사이트에서 최신 드라이버를 설치한 후 컴퓨터를 다시 시작하세요.',
    driverPage: {
      nvidia: 'NVIDIA 드라이버 페이지',
      amd: 'AMD 드라이버 페이지',
      intel: 'Intel 드라이버 페이지',
    },
    memorySuits: (computerGb, gb) =>
      `이 컴퓨터의 메모리는 ${computerGb}GB이며, 게임에 ${gb}GB를 할당할 수 있습니다.`,
    memoryRaised: (gb) => `현재 게임에 ${gb}GB가 할당되어 있으며, 크래시 발생 시보다 많습니다.`,
    memoryAtMost:
      '게임에 이미 이 컴퓨터에서 할당 가능한 최대 메모리가 할당되어 있었습니다. 플레이하기 전에 다른 프로그램을 종료하거나 더 낮은 그래픽 수준을 선택하세요.',
    memoryInLauncher: (gb) => `런처 설정에서 CosmioCraft 인스턴스에 ${gb}GB를 할당하세요.`,
    memoryLess: (gb, computerGb) =>
      `또한 게임이 이 컴퓨터의 메모리 ${computerGb}GB 중 ${gb}GB를 사용하도록 설정되어 있습니다.`,
    giveMemory: (gb) => `게임에 ${gb}GB 할당`,
    memoryDone: (gb) => `저장했습니다. 다음 시작부터 게임에 ${gb}GB가 할당됩니다.`,
    sendReport: '문제가 다시 발생하면 아래에서 문제 보고서를 생성하여 서버 운영자에게 보내세요.',
    showDetails: '게임 로그 발췌 보기',
    hideDetails: '게임 로그 발췌 숨기기',
    from: (file) => `출처: ${file}`,
    tools: '도구',
    repairHint: '아래의 [검사 및 복구]는 없거나 손상된 팩 파일을 복원합니다.',
    rule: {
      jars: '파일',
      moveJars: (n) => (n === 1 ? '백업 폴더로 이동' : `파일 ${n}개를 백업 폴더로 이동`),
      shadersOff: '셰이더 끄기',
      shadersAreOff: '셰이더가 꺼져 있습니다.',
      moved: (n, folder) => `파일 ${n}개를 게임 폴더의 backups/${folder} 폴더로 옮겼습니다.`,
      restored: '팩 파일을 복원했습니다.',
      undo: '실행 취소',
      undone: '변경을 취소했습니다.',
    },
    upload: {
      heading: '로그 업로드',
      about:
        '업로드하기 전에 게임 로그를 정리해 표시합니다. 플레이어 이름, 사용자 폴더, 주소, 토큰, 세션 ID는 제거됩니다.',
      prepare: '로그 정리',
      cleaning: '로그 정리 중',
      none: '아직 게임 로그가 없습니다. 팩으로 게임을 시작한 적이 없습니다.',
      notice:
        '업로드하면 이 텍스트가 외부 서비스인 mclo.gs에 올라가고, 링크를 가진 누구나 열 수 있는 링크가 만들어집니다.',
      preview: (file) => `정리한 로그: ${file}`,
      lines: (n) => `${n}줄.`,
      linesCut: (n) =>
        `${n}줄. 로그가 mclo.gs에 보관되는 길이보다 길어 처음과 끝 부분을 포함했습니다.`,
      send: 'mclo.gs에 업로드',
      sending: '업로드 중',
      cancel: '취소',
      sent: '로그를 업로드했습니다.',
      sentNote: '링크를 열면 mclo.gs에서 로그가 열립니다. 링크를 가진 누구나 읽을 수 있습니다.',
    },
    startTime: {
      last: (seconds, version) => `마지막 시작: ${seconds}초(${version} 버전).`,
      lastNoVersion: (seconds) => `마지막 시작: ${seconds}초.`,
      previous: (seconds, version) => `${version} 버전: ${seconds}초.`,
      none: '시작 시간: 게임 로그에 없음.',
    },
    repair: {
      heading: '검사 및 복구',
      about: '모든 팩 파일과 런처 설치 항목을 검사하고, 없거나 손상된 항목을 복원합니다.',
      check: '파일 검사',
      checking: '파일 검사 중',
      restore: '팩 파일 복원',
      restoreNote:
        '없거나 변경된 파일은 다시 다운로드합니다. 팩에 포함되지 않은 모드는 게임 폴더 안의 백업 폴더로 옮깁니다.',
      neoForgeElsewhere:
        'NeoForge는 런처의 인스턴스 설정에서 선택합니다. 그곳에서 팩에 필요한 버전을 선택하세요.',
    },
    report: {
      heading: '문제 보고서',
      about:
        '로그, 크래시 보고서, 팩 정보를 담은 하나의 파일로, 서버 운영자에게 보내기 위한 것입니다. 로그인 토큰, 사용자 이름, 폴더 이름은 제거됩니다.',
      make: '보고서 생성',
      making: '보고서 생성 중',
      saved: {
        desktop: '바탕 화면에 저장했습니다. 파일 이름:',
        downloads: '다운로드 폴더에 저장했습니다. 파일 이름:',
      },
      show: '폴더에서 보기',
    },
    common: {
      heading: '자주 발생하는 문제',
      wontStart: {
        question: '게임이 시작되지 않음',
        answer:
          '불러오는 중에 크래시가 발생하면 이 페이지에 바로 원인이 표시됩니다. 원인이 표시되지 않으면 위의 [검사 및 복구]로 없거나 손상된 팩 파일을 복원하세요. 문제가 계속되면 문제 보고서를 생성하여 서버 운영자에게 보내세요.',
      },
      cantJoin: {
        question: '서버에 접속할 수 없음',
        answer: [
          { page: 'home', text: '홈' },
          '에 서버 상태와 더 새로운 팩이 있는지가 표시됩니다. 게임에서 모드나 버전이 맞지 않는다는 메시지가 나오면 팩이 오래된 것입니다. 서버가 응답하지 않으면 다시 시작하는 중일 수 있습니다.',
        ],
      },
      slow: {
        question: '프레임률이 낮거나 끊김',
        answer: (gb) => [
          { page: 'performance', text: '성능' },
          '에서 측정하면 프레임률을 제한하는 부분을 알 수 있습니다. ',
          { page: 'extras', text: '추가 기능 및 그래픽' },
          `에서 [낮음] 또는 [중간]을 선택하세요. 게임 메모리가 ${gb}GB보다 적으면 `,
          { page: 'settings', text: '설정' },
          '에서 늘리세요.',
        ],
      },
      crosshair: {
        question: '십자선 옆에 기호가 표시됨',
        answer: (key) =>
          `Quark의 회전 잠금이 켜져 있습니다. 놓는 블록이 모두 같은 방향을 향합니다. ${key} 키로 켜고 끕니다.`,
        noKey: [
          'Quark의 회전 잠금이 켜져 있습니다. 놓는 블록이 모두 같은 방향을 향합니다. 이 기능에는 지정된 키가 없습니다. ',
          { page: 'controls', text: '조작' },
          '에서 이 기능에 팩 기본값을 사용한 후 해당 키를 누르세요.',
        ],
      },
      looks: {
        question: '게임 화면이 달라짐',
        answer: (key) =>
          `${key} 키로 Iris 셰이더를 켜고 끕니다. ${key} 키를 다시 누르면 원래대로 돌아갑니다.`,
      },
    },
  },

  guide: {
    cached: (version) => `앱이 마지막으로 다운로드한 CosmioCraft ${version} 버전의 내용입니다.`,
    title: '팩 가이드',
    loading: '팩 데이터 읽는 중',
    offline:
      'GitHub에서 팩 데이터를 다운로드할 수 없습니다. 인터넷 연결을 확인하고 다시 시도하세요.',
    tryAgain: '다시 시도',
    installed: (version) => `설치된 CosmioCraft ${version} 버전의 내용입니다.`,
    latest: (version) =>
      `최신 릴리스인 CosmioCraft ${version} 버전의 내용입니다. 팩은 아직 설치되지 않았습니다.`,
    view: '보기',
    views: { mods: '모드', chapters: '퀘스트 챕터' },
    mods: '모드',
    modCount: (n) => `모드 ${n}개`,
    libraries: '라이브러리',
    find: '모드 찾기',
    findHint: '이름 또는 추가하는 내용(예: backpack)',
    noMatch: (words) => `“${words}”에 해당하는 모드가 없습니다.`,
    newIn: (version) => `${version} 버전에서 추가됨`,
    otherMods: '기타 모드',
    optional: '선택 모드: [추가 기능 및 그래픽]에서 켜고 끕니다.',
    library: '라이브러리: 다른 모드에 필요하며, 자체적으로 추가하는 내용은 없습니다.',
    shaderPack: '셰이더 팩: 게임 안의 Iris 셰이더 팩 메뉴에서 선택합니다.',
    gunPack: 'Timeless and Classics Zero용 총기 팩: 서버와 모든 게임에 설치됩니다.',
    comesWith: (names) => `[추가 기능 및 그래픽]에서 ${list(names)} 모드와 함께 설치됩니다.`,
    page: '모드 페이지',
    chapters: '퀘스트 챕터',
    chapterCount: (chapters, quests) => `챕터 ${chapters}개, 퀘스트 ${quests}개`,
    questCount: (n) => `퀘스트 ${n}개`,
    bookNote: [
      '퀘스트 북은 게임에서 ',
      { page: 'controls', text: '조작' },
      '에 표시된 키로 엽니다. 퀘스트 진행 상황은 서버에 저장됩니다.',
    ],
    noBook: '이 팩 버전에는 퀘스트 북이 없습니다.',
    ungrouped: '챕터',
    neededBy: (names) => `필요로 하는 모드: ${names.join(', ')}`,
    findQuest: '퀘스트 찾기',
    findQuestHint: '제목 또는 과제(예: Moon)',
    questMatches: (n) => `일치하는 퀘스트 ${n}개`,
    noQuestMatch: (words) => `“${words}”에 해당하는 퀘스트가 없습니다.`,
    questOptional: '선택',
    questRepeatable: '반복 가능',
    questTasks: '과제',
    questAfter: (titles) => `선행 퀘스트: ${titles.map((title) => `“${title}”`).join(', ')}`,
    task: {
      item: (what, count) => (count > 1 ? `획득: ${what} × ${count}` : `획득: ${what}`),
      kill: (what, count) => (count > 1 ? `처치: ${what} × ${count}` : `처치: ${what}`),
      advancement: (what) => `발전 과제: ${what}`,
      structure: (what) => `찾기: ${what}`,
      biome: (what) => `생물 군계 방문: ${what}`,
      dimension: (what) => `이동: ${what}`,
      stat: (what, count) => `통계 ${what}: ${count}`,
      checkmark: (what) => `퀘스트 북에서 체크: ${what}`,
      tick: '퀘스트 북에서 체크',
      other: '가이드에서 설명하지 않는 과제',
    },
  },

  screenshots: {
    title: '스크린샷',
    loading: '스크린샷 읽는 중',
    failed: '스크린샷을 읽을 수 없습니다.',
    tryAgain: '다시 시도',
    notInstalled: '먼저 [홈]에서 팩을 설치하세요. 설치 후 게임의 스크린샷이 여기에 표시됩니다.',
    count: (n) => `${n}장`,
    openFolder: '폴더 열기',
    empty: '아직 스크린샷이 없습니다. 게임에서 F2 키를 누르면 저장됩니다.',
    emptyKey: (key) => `아직 스크린샷이 없습니다. 게임에서 ${key} 키를 누르면 저장됩니다.`,
    picture: (when) => `스크린샷: ${when}`,
    position: (n, total) => `${n}/${total}`,
    previous: '이전',
    next: '다음',
    all: '모든 스크린샷',
    copy: '이미지 복사',
    copied: '클립보드에 복사했습니다.',
    open: '열기',
    show: '폴더에서 보기',
    trash: {
      windows: '휴지통으로 이동',
      mac: '휴지통으로 이동',
      linux: '휴지통으로 이동',
    },
    trashed: {
      windows: '휴지통으로 이동했습니다.',
      mac: '휴지통으로 이동했습니다.',
      linux: '휴지통으로 이동했습니다.',
    },
    unreadable: '이 이미지를 읽을 수 없습니다.',
    megabytes: (amount) => `${amount}MB`,
    kilobytes: (amount) => `${amount}KB`,
    keys: '방향키로 이전 및 다음 이미지로 이동하고, Esc 키로 전체 목록으로 돌아갑니다.',
  },

  performance: {
    title: '성능',
    loading: '게임 정보 읽는 중',
    failed: '성능 측정 결과를 읽을 수 없습니다.',
    tryAgain: '다시 시도',
    notInstalled:
      '먼저 [홈]에서 팩을 설치하세요. 성능 측정은 게임이 실행되는 동안 게임을 기록합니다.',
    lead: '성능 측정은 평소처럼 게임을 플레이하는 동안 프로세서, 그래픽 카드, 메모리를 기록한 후, 프레임률을 제한하는 부분과 도움이 되는 변경 사항을 알려 줍니다.',
    kind: '종류',
    kinds: {
      play: '일반 플레이',
      fixed: '고정 테스트',
    },
    fixedLead:
      '고정 테스트는 게임 안에서 1분 동안 진행됩니다. 프레임률 제한과 수직 동기화 없이 시점이 플레이어 주위를 회전하므로, 설정 변경 전후처럼 같은 장소에서 얻은 결과를 비교할 수 있습니다.',
    fixedRunning:
      '게임이 실행 중입니다. 고정 테스트는 게임 창이 활성화되고 열린 메뉴가 없으면 시작됩니다. 움직이거나, 피해를 입거나, 메뉴를 열면 중단됩니다.',
    fixedWaiting:
      '게임 창을 기다리는 중입니다. 창이 활성화되고 열린 메뉴가 없으면 테스트가 시작됩니다.',
    fixedNote: '게임에서 움직이거나, 피해를 입거나, 메뉴를 열면 테스트가 결과 없이 중단됩니다.',
    length: '측정 시간',
    minutes: (n) => `${n}분`,
    gameRunning:
      '게임이 실행 중입니다. 측정하는 동안 기지, 마을, 전투 등 부하가 큰 곳에서 평소처럼 플레이하세요. 앱이 게임 뒤에 있어도 측정됩니다.',
    gameClosed: '먼저 게임을 시작하세요. 측정은 게임이 실행되는 동안 기록합니다.',
    gameUnknown: '게임이 실행 중인지 확인할 수 없습니다. 실행 중이 아니면 먼저 시작하세요.',
    start: '측정 시작',
    starting: '시작 중',
    problems: {
      'game-not-running':
        '팩으로 게임이 실행되고 있지 않습니다. 게임을 시작한 후 측정을 시작하세요.',
      'cant-measure':
        '이 컴퓨터가 게임의 실행 상태를 보고하지 않아 측정을 기록할 수 없었습니다. 자세한 내용은 앱 로그에 있습니다.',
      'not-installed': '이 게임 폴더에는 팩이 설치되어 있지 않습니다.',
      busy: '이미 측정이 진행 중입니다.',
      'too-short': '30초 분량의 측정값이 모이기 전에 측정이 끝나 결과가 없습니다.',
      'test-needs-mod':
        '실행 중인 게임에 고정 테스트가 없습니다. 고정 테스트는 팩에 포함된 CosmioCraft 모드의 최신 버전에 있습니다. 팩을 업데이트한 후 게임을 다시 시작하세요.',
      'test-stopped':
        '고정 테스트의 결과가 없습니다. 게임 창이 활성화되어 있지 않았거나, 메뉴가 열렸거나, 플레이어가 움직였거나 피해를 입었습니다.',
    },
    recording: '기록 중',
    elapsed: (done, total) => `${done}/${total}`,
    recordingNote:
      '측정이 끝나면 결과가 표시됩니다. 게임을 종료하면 그때까지 기록된 내용으로 측정이 일찍 끝납니다.',
    now: '현재',
    stop: '측정 종료',
    stopping: '종료 중',
    thread: '프로세서(게임에서 가장 바쁜 스레드)',
    graphics: '그래픽 카드',
    gameMemory: '게임 메모리 사용량',
    renderThread: '프로세서(게임의 렌더 스레드)',
    javaHeap: '게임 메모리 사용량(Java 힙)',
    frameRate: '프레임률',
    fps: (fps) => `${fps}FPS`,
    fpsRange: (average, lowest) => `평균 ${average}, 최저 ${lowest}`,
    computerMemory: '컴퓨터 메모리 사용량',
    notRead: '이 컴퓨터에서 보고하지 않음',
    readFailed: '읽을 수 없음',
    graphicsEstimated: '그래픽 카드(게임 프레임으로 추정)',
    diskReads: '디스크에서 다시 읽은 메모리',
    mbPerSecond: (mb) => `${mb}MB/초`,
    clock: '프로세서 속도(정격 속도 대비 비율)',
    waiting: '잠시 후 첫 측정값 표시',
    gb: (amount) => `${amount}GB`,
    gbOf: (used, total) => `${used}/${total}GB`,
    limits: {
      processor: '프로세서로 인해 프레임률이 제한됨',
      graphics: '그래픽 카드로 인해 프레임률이 제한됨',
      'processor-or-graphics': '프로세서 또는 그래픽 카드로 인해 프레임률이 제한됨',
      'computer-memory': '컴퓨터 메모리 부족',
      freezes: '게임이 멈췄음',
      'frame-limit': '게임이 설정에서 허용하는 가장 높은 프레임률에 도달함',
      none: '한계에 도달한 부분 없음',
    },
    why: {
      processor: (share) =>
        `측정 시간의 ${share} 동안 게임에서 가장 바쁜 스레드가 프로세서 코어 하나를 완전히 사용했습니다. 게임이 프로세서를 기다렸습니다.`,
      graphicsAverage: (average) => `그래픽 카드는 평균 ${average} 사용되었습니다.`,
      graphics: (share) =>
        `측정 시간의 ${share} 동안 그래픽 카드 사용률이 90% 이상이었습니다. 게임이 그래픽 카드를 기다렸습니다.`,
      threadAverage: (average) =>
        `게임에서 가장 바쁜 스레드는 프로세서 코어 하나를 평균 ${average} 사용했습니다.`,
      processorOrGraphics: (share) =>
        `측정 시간의 ${share} 동안 게임에서 가장 바쁜 스레드가 프로세서 코어 하나를 완전히 사용했습니다. 이 컴퓨터는 그래픽 카드 사용률을 보고하지 않으며, 그래픽 카드가 바쁠 때도 프로세서 쪽에서는 똑같이 보입니다.`,
      memory: (share) =>
        `측정 시간의 ${share} 동안 컴퓨터에 남은 메모리가 거의 없었습니다. 이때 메모리 내용이 디스크로 옮겨지며, 이로 인해 게임이 끊깁니다.`,
      none: '어떤 부분도 오랫동안 한계에 머물지 않았습니다. 프레임률은 [비디오 설정]의 최대 프레임률 또는 수직 동기화에 따라 정해졌거나, 컴퓨터에 여유가 있었습니다.',
      noneMeasured: '어떤 부분도 오랫동안 한계에 머물지 않았으며, 긴 멈춤도 기록되지 않았습니다.',
      frameLimit: (share, fps) =>
        `측정 시간의 ${share} 동안 게임이 [비디오 설정]에서 최대 프레임률로 설정된 ${fps}FPS로 실행되었습니다.`,
      vsync: (share, fps) =>
        `측정 시간의 ${share} 동안 게임이 디스플레이의 ${fps}FPS로 실행되었습니다. [비디오 설정]의 수직 동기화로 인해 그 이상은 나오지 않습니다.`,
      freezes: (count, total, longest) =>
        count === 1
          ? `화면이 한 번, ${longest}초 동안 멈췄습니다.`
          : `화면이 ${count}번, 총 ${total}초 동안 멈췄으며, 가장 긴 멈춤은 ${longest}초였습니다.`,
      slowest: (low, ms) =>
        `가장 느린 1%의 프레임은 ${low}FPS였고, 가장 느린 프레임은 ${ms}ms가 걸렸습니다.`,
      fixedTest: (average, low) =>
        `고정 테스트의 평균은 ${average}FPS였고, 가장 느린 1%의 프레임은 ${low}FPS였습니다.`,
      fixedBefore: (average, when) =>
        `같은 장소에서 진행한 이전 고정 테스트(${when})의 평균은 ${average}FPS였습니다.`,
      renderProcessor: (share) =>
        `측정 시간의 ${share} 동안 게임의 렌더 스레드가 프로세서 코어 하나를 완전히 사용했습니다. 게임이 프로세서를 기다렸습니다.`,
      renderThreadAverage: (average) =>
        `게임의 렌더 스레드는 프로세서 코어 하나를 평균 ${average} 사용했습니다.`,
      renderProcessorOrGraphics: (share) =>
        `측정 시간의 ${share} 동안 게임의 렌더 스레드가 프로세서 코어 하나를 완전히 사용했습니다. 이 컴퓨터는 그래픽 카드 사용률을 보고하지 않으며, 그래픽 카드가 바쁠 때도 프로세서 쪽에서는 똑같이 보입니다.`,
      frameRate: (average, lowest) =>
        `프레임률은 평균 ${average}FPS였고, 가장 느린 2초 동안은 ${lowest}FPS였습니다.`,
    },
    freezeCauses: {
      memory: '컴퓨터 메모리 부족',
      paused: '컴퓨터 절전 또는 일시 중지',
      'garbage-collection': 'Java 메모리 정리',
      window: '창 시스템',
      'graphics-driver': '그래픽 드라이버',
      waiting: '다른 작업 대기',
      loading: '세계 불러오기',
      game: '게임 코드',
    },
    freezeWhy: {
      memory:
        '컴퓨터에 남은 메모리가 거의 없어 메모리 내용이 디스크로 옮겨졌습니다. 다른 프로그램을 종료하면 게임에 더 많은 메모리가 남습니다.',
      paused:
        '절전 모드로 들어갈 때처럼 컴퓨터 전체가 멈췄습니다. 절전 모드로 들어가는 시점은 시스템의 전원 설정에서 정합니다.',
      'garbage-collection': '이 시간의 대부분은 Java가 게임 메모리를 정리하는 데 사용되었습니다.',
      window:
        '이 시간의 대부분 동안 게임이 창 시스템을 기다렸습니다. 창을 옮기거나 디스플레이가 바뀔 때 나타납니다.',
      'graphics-driver':
        '이 시간의 대부분 동안 게임이 그래픽 드라이버를 기다렸습니다. 그래픽 카드 제조사의 최신 드라이버가 도움이 될 수 있습니다.',
      waiting: '이 시간의 대부분 동안 게임이 자체의 다른 작업을 기다렸습니다.',
      loading: '이 시간의 대부분 동안 게임이 세계를 불러오고 있었습니다.',
      game: '이 시간의 대부분 동안 게임이 자체 코드를 처리하고 있었습니다.',
    },
    freezeMod: (mod) => `처리 중이었을 가능성이 가장 높은 모드: ${mod}.`,
    freezes: '멈춤',
    freezesTotal: (count, seconds) =>
      count === 1 ? `1회, ${seconds}초` : `${count}회, 총 ${seconds}초`,
    noFreezes: '없음',
    freezeLength: (seconds) => `${seconds}초`,
    found: {
      title: '추가로 발견된 항목',
      freezes: (count, total, cause) =>
        count === 1
          ? `${total}초 멈춤 1회, 원인: ${cause}`
          : `멈춤 ${count}회, 총 ${total}초, 주요 원인: ${cause}`,
      slow: (seconds) => `${seconds}초 동안 평소 프레임률보다 크게 낮음, 한계에 도달한 부분 없음`,
      slowPart: (seconds, part) =>
        `${seconds}초 동안 평소 프레임률보다 크게 낮음, 주요 원인: ${part}`,
      slowParts: {
        processor: '프로세서',
        graphics: '그래픽 카드',
        'computer-memory': '컴퓨터 메모리',
        'garbage-collection': 'Java 메모리 정리',
      },
      memoryLeft: (gb) => `컴퓨터의 남은 메모리가 ${gb}GB까지 감소`,
      strongerCard: (used, other) =>
        `게임이 사용하는 그래픽 카드: ${used}. 사용하지 않는 그래픽 카드: ${other}. 프로그램별 그래픽 카드는 시스템의 그래픽 설정에서 정합니다.`,
      battery: '컴퓨터가 배터리로 실행되어 프로세서와 그래픽 카드가 느려짐',
      clock: (percent) => `부하 시 프로세서 속도가 정격의 ${percent}까지 감소: 발열 또는 절전 모드`,
      serverTick: (ms) => `서버 틱이 평균 최대 ${ms}ms: 50ms를 넘으면 세계 자체가 느려짐`,
    },
    fixLevel: {
      low: '[낮음] 그래픽 수준은 렌더 거리를 6청크로 줄이고 구름, 그림자, 부드러운 조명을 끄므로 프레임마다 처리할 작업이 줄어듭니다.',
      medium:
        '[중간] 그래픽 수준은 렌더 거리를 10청크로 줄이고 구름을 평면으로 그리므로 프레임마다 처리할 작업이 줄어듭니다.',
      high: '[높음] 그래픽 수준은 프레임마다 더 많이 그립니다.',
    },
    fixClose: '먼저 게임을 종료하세요. 변경 사항은 다음 게임 시작 시 적용됩니다.',
    alreadyLow:
      '그래픽 수준이 이미 [낮음]입니다. 프로세서나 그래픽 카드를 사용하는 다른 프로그램을 종료하면 게임에 더 많은 자원이 남습니다.',
    shaders: [
      '셰이더가 켜져 있으면 게임에서 끄는 것이 가장 효과적입니다. 해당 키는 ',
      { page: 'controls', text: '조작' },
      '에서 확인할 수 있습니다.',
    ],
    memoryHas: (gameGb, computerGb) =>
      `게임에 이 컴퓨터의 메모리 ${computerGb}GB 중 ${gameGb}GB가 할당되어 있습니다.`,
    memoryLeaves: (gb) => `${gb}GB로 설정하면 시스템과 다른 프로그램에 더 많은 메모리가 남습니다.`,
    memoryFull: (gameGb) =>
      `게임이 할당된 ${gameGb}GB를 거의 모두 사용하여 Java가 메모리를 자주 정리해야 했습니다.`,
    memoryMore: (gb) => `이 컴퓨터에는 ${gb}GB가 적합하며 Java에 더 많은 여유가 생깁니다.`,
    closePrograms: '웹 브라우저 등 다른 프로그램을 종료하면 게임에 더 많은 메모리가 남습니다.',
    apply: (level) => `${level} 적용`,
    giveMemory: (gb) => `게임에 ${gb}GB 할당`,
    applied: '저장했습니다. 다음 게임 시작 시 적용됩니다.',
    newCheck: '새 측정',
    readings: '측정값',
    readingsCount: (minutes, seconds) => `${minutes}, ${seconds}초 간격`,
    lengthSeconds: (minutes, seconds) => `${minutes}분 ${seconds}초`,
    average: (average, peak) => `평균 ${average}, 최대 ${peak}`,
    at: (time, value) => `${time} 시점: ${value}`,
    noFigures: '게임 데이터 없음',
    gaps: {
      'not-focused': '게임이 백그라운드에 있음',
      'screen-open': '메뉴 열림',
      'no-world': '세계 밖',
    },
    saveReport: '보고서 저장',
    saving: '저장 중',
    saved: {
      desktop: '바탕 화면에 저장했습니다. 파일 이름:',
      downloads: '다운로드 폴더에 저장했습니다. 파일 이름:',
    },
    showReport: '폴더에서 보기',
    separator: ', ',
    sentences: (parts) => parts.join(' '),
    foot: (span, facts) => `${span}. ${facts}.`,
    span: (from, to) => `${from} ~ ${to}`,
    pack: (version) => `CosmioCraft ${version}`,
    level: (level) => `그래픽 수준 ${level}`,
    customLevel: '사용자 지정 비디오 설정',
    memoryOf: (gameGb, computerGb) => `메모리 ${computerGb}GB 중 ${gameGb}GB`,
    computerMemoryOnly: (gb) => `메모리 ${gb}GB`,
    threads: (n) => `프로세서 스레드 ${n}개`,
    endedEarly: '일찍 종료됨',
    renderDistance: (chunks) => `렌더 거리 ${chunks}청크`,
    cap: {
      limit: (fps) => `최대 ${fps}FPS`,
      vsync: (fps) => `수직 동기화 ${fps}FPS`,
    },
    noCap: '프레임률 제한 없음',
    shadersOn: '셰이더 켜짐',
    earlier: '이전 측정',
    show: '보기',
    back: '뒤로',
    view: '보기',
    views: { sessions: '게임 세션', check: '성능 측정' },
    sessions: {
      failed: '게임 세션을 읽을 수 없습니다.',
      title: '최근 세션',
      note: '프레임 수치는 게임 창이 활성 상태이고 메뉴가 열려 있지 않은 상태로 세계에 있던 시간만 집계합니다. 메모리는 Java 힙입니다.',
      empty:
        '아직 기록된 게임 세션이 없습니다. 팩의 CosmioCraft 모드가 게임 시작부터 종료까지 각 세션을 기록합니다.',
      columns: {
        session: '세션',
        fps: '평균 FPS',
        low: '1% 최저 FPS',
        slowest: '가장 느린 프레임',
        freezes: '멈춤',
        memory: '최대 메모리',
        join: '접속 시간',
        tick: '서버 틱',
      },
      length: (hours, minutes) =>
        hours === 0 ? (minutes === 0 ? '1분 미만' : `${minutes}분`) : `${hours}시간 ${minutes}분`,
      saveNewest: '최신 세션 저장',
      running: '실행 중',
      stopped: (place) => `${place} 중지됨`,
      stoppedUnknown: '정상 종료되지 않음',
      ms: (ms) => `${ms}ms`,
      seconds: (seconds) => `${seconds}초`,
      gbOf: (used, max) => `${used}/${max}GB`,
      freezes: (count, seconds) => (count === 0 ? '0' : `${count}(${seconds}초)`),
    },
    live: {
      waiting: '게임 로딩이 끝나면 게임의 수치가 표시됩니다.',
      withoutMod:
        '실행 중인 게임이 수치를 보내지 않습니다. 팩의 CosmioCraft 모드 없이 실행되고 있습니다.',
      slowest: (fps, ms) => `${fps}FPS, 가장 느린 프레임 ${ms}ms`,
      ago: (time, value) => `${time} 전: ${value}`,
      noFrames: '집계된 프레임 없음',
      gameMemory: '게임 메모리',
      renderThread: '렌더 스레드',
      ofCore: (percent) => `코어 하나의 ${percent}`,
      processor: '프로세서',
      ofAll: (percent) => `전체 코어의 ${percent}`,
      serverTick: '서버 틱',
      notCounted: {
        'not-focused': '게임 창이 백그라운드에 있는 동안에는 프레임을 집계하지 않습니다.',
        'screen-open': '메뉴나 화면이 열려 있는 동안에는 프레임을 집계하지 않습니다.',
        'no-world': '프레임은 세계 안에서만 집계합니다.',
      },
    },
  },

  server: {
    heading: '서버',
    askAddress: '서버 주소를 입력하세요. 주소는 서버 운영자가 제공합니다.',
    addressLabel: '서버 주소',
    save: '저장',
    cancel: '취소',
    change: '변경',
    checkAgain: '다시 확인',
    checking: '확인 중',
    invalid: '유효한 서버 주소가 아닙니다. 예: play.example.com, 203.0.113.5:25565',
    saveFailed: '주소를 저장할 수 없습니다. 다시 시도하세요.',
    checkFailed: '서버 상태를 확인할 수 없습니다. 다시 시도하세요.',
    online: (n) => (n === 0 ? '온라인, 플레이어 없음' : `온라인, 플레이어 ${n}명`),
    morePlayers: (n) => `외 ${n}명`,
    problem: {
      'not-found': '이 주소로 서버를 찾을 수 없습니다. 오타가 없는지 확인하세요.',
      'no-answer': '응답이 없습니다. 서버가 다시 시작하는 중일 수 있습니다.',
      refused: '오프라인입니다. 호스트에 연결할 수 있지만 서버가 실행되고 있지 않습니다.',
      'bad-reply': '주소에서 응답했지만 Minecraft 서버의 응답이 아닙니다.',
    },
    maintenance: '점검 중입니다. 점검이 끝날 때까지 접속하지 못할 수 있습니다.',
    restart: (when) => `예정된 재시작: ${when}`,
    day: (day) => `월드의 ${day}일째`,
    voice: {
      checking: '음성 채팅: 확인 중',
      failed: '음성 채팅: 설정을 읽을 수 없습니다.',
      notInstalled: '음성 채팅: Simple Voice Chat이 설치되어 있지 않습니다.',
      disabled: '음성 채팅: 설정에서 꺼져 있습니다.',
      connected: '음성 채팅: 마지막 게임 세션에서 연결되었습니다.',
      noAnswer: '음성 채팅: 마지막 게임 세션에서 서버의 응답이 없었습니다.',
      noAnswerHint:
        '대개 서버의 UDP 음성 포트가 닫혀 있다는 뜻입니다. 이 포트는 서버 운영자만 열 수 있습니다.',
      notTried: '음성 채팅: 마지막 게임 세션에서 연결하지 않았습니다.',
      pushToTalk: (key) => `눌러서 말하기: ${key}`,
      noKey: '눌러서 말하기: 지정된 키 없음',
      voiceActivated: '음성 감지로 활성화',
    },
  },
};
