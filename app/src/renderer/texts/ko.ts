// Every text a player sees, in Korean, as en.ts has them in English.
// Speech level: polite, as Minecraft's own Korean is. Statements and errors in 합니다체 (~습니다/~ㅂ니다), requests
// and instructions with -세요, confirmations as ~하시겠습니까?. "You" is always left out. Game terms follow
// Minecraft's ko_kr.json; UI conventions follow Microsoft's Korean style guide (buttons as short nouns: 저장, 취소).
// Particles: after an inserted value, use 에 (the same after any sound), a noun in between ("{version} 버전이",
// "{path} 폴더에"), or a colon; after fixed Latin names, the particle for how the name is said (GitHub에,
// NeoForge를, Java가, Minecraft와, CosmioCraft를). Units sit right after the number: 12MB, 8GB, 50%.
// Glossary (keep later texts consistent with it):
//   pack: 팩 (the modpack; short, and the app only ever means this one); mod: 모드; optional mods: 선택 모드
//   extra (one optional mod) and the Extras page: 추가 기능
//   launcher: 런처; product names stay: Minecraft Launcher, SKlauncher
//   install / installer: 설치 / 설치 프로그램; uninstall: 제거; reinstall: 재설치; clean reinstall: 클린 재설치
//   installation (the Minecraft Launcher's entry): 설치 항목; profile (SKlauncher): 프로필; instance: 인스턴스
//   game folder: 게임 폴더; world: 세계 (ko_kr.json); screenshot: 스크린샷
//   key: 키; key layout: 키 배치; not set: 지정되지 않음 (ko_kr.json's word for an unbound key)
//   Controls page: 조작 (ko_kr.json "조작"); Video Settings: 비디오 설정; render distance: 렌더 거리
//   crash: 크래시, "크래시가 발생했습니다" (ko_kr.json uses 크래시); crash report: 크래시 보고서
//   memory: 메모리; graphics level: 그래픽 수준 (낮음, 중간, 높음); shaders: 셰이더 (ko_kr.json)
//   server: 서버; online/offline: 온라인/오프라인; whoever runs the server: 서버 운영자
//   release (on GitHub): 릴리스; version: 버전 ("{version} 버전" after a version number)
//   what the game wrote: 게임 로그
//   UI names inside plain sentences go in [ ]: [도움말], [검사 및 복구], [플레이], [비디오 설정]. Links to pages
//   carry no brackets: the link itself marks them.
import type { Texts } from './en.ts';

const list = (names: string[]) => new Intl.ListFormat('ko', { type: 'conjunction' }).format(names);
/** Whole megabytes, at least 1: a size the screen can't read shows as 1 MB, never as NaN. */
const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1024 / 1024) || 1);

// Only used in this file's own sentences. Both names end in a vowel sound (런처), so they take 를.
const launcher: Texts['launcher'] = {
  official: 'Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: '사용 중인 런처',
};

export const ko: Texts = {
  languageName: '한국어',
  locale: 'ko',
  startFailed: 'CosmioCraft를 시작할 수 없습니다. 닫았다가 다시 여세요.',

  nav: {
    label: '페이지',
    home: '홈',
    controls: '조작',
    extras: '추가 기능 및 그래픽',
    settings: '설정',
    help: '도움말',
  },

  problems: {
    'game-running':
      '먼저 Minecraft를 종료하세요. 게임은 종료될 때 자체 설정을 저장하면서 변경 사항을 덮어씁니다.',
    'launcher-running':
      '먼저 런처를 종료하세요. 런처는 종료될 때 자체 설정을 저장하면서 변경 사항을 덮어씁니다.',
    busy: '진행 중인 설치나 업데이트가 끝날 때까지 기다리세요.',
    'not-installed': '이 게임 폴더에는 팩이 설치되어 있지 않습니다.',
    offline: 'GitHub에 연결할 수 없습니다. 인터넷 연결을 확인하고 다시 시도하세요.',
    damaged: '다운로드한 파일이 계속 손상되어 있습니다. 나중에 다시 시도하세요.',
    'read-only': '게임 폴더를 변경할 수 없습니다. 읽기 전용으로 설정되어 있지 않은지 확인하세요.',
    'disk-full': '디스크가 가득 찼습니다. 공간을 확보한 다음 다시 시도하세요.',
    disk: '게임 폴더의 파일을 변경할 수 없습니다. 다시 시도하세요.',
    cancelled: '중지했습니다. 아무것도 변경되지 않았습니다.',
    'no-minecraft-folder':
      '이 컴퓨터에서 아직 Minecraft를 실행한 적이 없습니다. 런처를 한 번 열어 로그인한 다음 다시 시도하세요.',
    'launcher-not-set-up':
      'Minecraft Launcher 준비가 아직 끝나지 않았습니다. 런처를 한 번 열어 로그인하고 닫은 다음 다시 시도하세요.',
    'launcher-file':
      '런처의 설치 항목 목록을 읽거나 변경할 수 없습니다. 런처를 종료하고 다시 시도하세요.',
    'missing-requirement':
      '선택한 추가 기능에 다른 추가 기능이 필요합니다. 둘 다 선택하거나 둘 다 선택하지 마세요.',
    'not-enough-space':
      '디스크 공간이 부족해서 팩을 설치할 수 없습니다. 공간을 확보한 다음 다시 시도하세요.',
    'java-download':
      'NeoForge 설치 프로그램에 필요한 Java 21을 다운로드할 수 없습니다. 인터넷 연결을 확인하고 다시 시도하세요.',
    neoforge:
      'NeoForge 설치 프로그램이 실패했습니다. 다시 시도하고, 계속 실패하면 [도움말]에서 문제 보고서를 만드세요.',
    'shared-folder':
      '게임 폴더에 Minecraft 자체 파일도 들어 있어서 따로 옮겨 둘 수 없습니다. 대신 [도움말]의 [검사 및 복구]를 사용하세요.',
    'reinstall-stuck':
      '재설치에 실패했고, 이전 게임 폴더를 원래 자리로 되돌리지 못했습니다. 잃어버린 것은 없습니다. 이전 폴더는 아래 목록에 있습니다.',
    'reinstall-copy-back':
      '팩을 새로 설치했지만 일부 파일을 다시 복사하지 못했습니다. 모든 파일은 아래에 있는 이전 게임 폴더에 그대로 있습니다.',
    unknown:
      '문제가 발생했습니다. 다시 시도하고, 계속 발생하면 [도움말]에서 문제 보고서를 만드세요.',
  },

  sidebar: {
    packVersion: (version) => `팩 ${version}`,
    appVersion: (version) => `앱 ${version}`,
  },

  appUpdate: {
    ready: (version) => `앱 ${version} 버전이 준비되었습니다.`,
    restart: '다시 시작하여 업데이트',
    out: (version) => `앱 ${version} 버전이 출시되었습니다.`,
    download: '다운로드',
  },

  launcher,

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
    checking: '팩 확인 중',
    failed: '팩을 확인할 수 없습니다',
    failedLead: '게임 폴더를 읽는 중에 문제가 발생했습니다.',
    tryAgain: '다시 시도',
    title: {
      ready: '플레이 준비 완료',
      update: '먼저 업데이트하세요',
      'not-installed': '아직 설치되지 않음',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} 버전이 설치되어 있습니다. 플레이하려면 사용 중인 런처에서 CosmioCraft 인스턴스를 실행하세요.`
        : `CosmioCraft ${version} 버전이 설치되어 있습니다. 플레이하려면 ${launcher[name ?? 'official']}를 열고 CosmioCraft를 선택한 다음 [플레이]를 누르세요.`,
    updateLead: (installed, latest) =>
      `CosmioCraft ${latest} 버전이 나왔습니다. 지금 설치된 버전은 ${installed} 버전입니다. 서버에서 이전 버전의 팩은 받아 주지 않을 수 있습니다.`,
    notInstalledLead:
      '팩은 이미 사용 중인 런처에 설치됩니다. 몇 분 정도 걸리며, 기존 세계와 설정은 건드리지 않습니다.',
    setUp: '설치 시작',
    updateNow: '지금 업데이트',
    crashed: '마지막 게임에서 크래시가 발생했습니다.',
    seeWhy: '해결 방법 보기',
    offline: 'GitHub에 연결할 수 없습니다. 더 새로운 팩이 나왔을 수 있습니다.',
    noRelease: 'GitHub에 아직 팩 릴리스가 없습니다.',
    whatsNew: (version) => `${version} 버전의 새로운 기능`,
    moreChanges: (n) => `릴리스 페이지에서 변경 사항 ${n}개 더 보기`,
    allReleases: '모든 릴리스',
  },

  controls: {
    title: '조작',
    loading: '키 설정 읽는 중',
    failed: '키 설정을 읽을 수 없습니다.',
    tryAgain: '다시 시도',
    notInstalled: '팩에는 자체 키 배치가 있습니다. 먼저 [홈]에서 팩을 설치하세요.',
    noPackData:
      'GitHub에서 팩의 키 배치를 가져올 수 없습니다. 인터넷 연결을 확인하고 다시 시도하세요.',
    notPlayed: '아직 팩으로 게임을 실행한 적이 없습니다. 게임은 아래 키로 시작합니다.',
    allPack: '모든 키가 팩의 배치 그대로입니다.',
    yours: (n) => `키 ${n}개는 직접 바꾼 키입니다. 나머지는 팩의 배치 그대로입니다.`,
    clashes: (n) => `키 ${n}개가 동시에 두 가지 동작을 합니다.`,
    reset: '모든 키를 팩의 배치로 초기화',
    resetQuestion:
      '직접 바꾼 키를 포함해 모든 키가 팩의 배치로 돌아갑니다. 이전 설정의 사본은 게임 폴더의 백업에 저장됩니다.',
    resetConfirm: '키 설정 초기화',
    cancel: '취소',
    resetDone: '완료했습니다. 다음에 게임을 시작할 때부터 모든 키가 다시 팩의 배치를 따릅니다.',
    groups: '키 그룹',
    allGroups: '모든 키',
    find: '키 찾기',
    findHint: '이름 또는 Alt+J 같은 키',
    count: (n) => `키 ${n}개`,
    noMatch: (query) =>
      `"${query}"에 해당하는 키가 없습니다. "map"이나 "voice"처럼 이름의 일부를 입력해 보세요.`,
    notSet: '지정되지 않음',
    packKey: (name) => `팩의 키: ${name}`,
    usePackKey: '팩의 키 사용',
    sameKeyAs: (labels) => `이 키는 다음에도 사용됩니다: ${labels.join(', ')}`,
  },

  install: {
    preparing: '필요한 작업 확인 중',
    steps: {
      'pack-data': '팩 정보 가져오는 중',
      checking: '파일 확인 중',
      java: 'Java 21 다운로드 중',
      neoforge: 'NeoForge 설치 중',
      mods: '모드 다운로드 중',
      settings: '키와 설정 준비 중',
      profile: '런처에 CosmioCraft 추가 중',
      moving: '이전 파일 옮기는 중',
      removing: '파일 제거 중',
    },
    filesDone: (done, total) => `파일 ${done}/${total}개`,
    bytesDone: (done, total) => `${mb(done)}/${mb(total)}MB`,
    stop: '중지',
    download: (files, bytes) => `파일 ${files}개(${mb(bytes)}MB)를 다운로드합니다.`,
    nothingToDownload: '모든 파일이 이미 있습니다.',
    javaToo:
      'NeoForge 설치 프로그램에 Java 21이 필요하므로 Java 21도 함께 다운로드합니다(약 50MB).',
    neoForgeToo: 'NeoForge도 런처에 함께 설치됩니다.',
    moveOld: (n) => `이전 팩 파일 ${n}개를 백업 폴더로 옮깁니다.`,
    foreign: (n) =>
      `이 폴더에 이미 모드 파일이 ${n}개 있습니다. 게임이 팩만 불러오도록 먼저 백업 폴더로 옮기세요.`,
    newExtras: '팩에 새로운 선택 모드가 있습니다. 추가하시겠습니까?',
    extras: '선택 모드',
    needs: (names) => `필요한 모드: ${list(names)}`,
    noLauncherFolder:
      '이 컴퓨터에서 아직 Minecraft를 실행한 적이 없습니다. 런처를 한 번 열어 로그인한 다음 다시 오세요.',
    launcherNotSetUp:
      'Minecraft Launcher 준비가 아직 끝나지 않았습니다. 런처를 한 번 열어 로그인하고 닫은 다음 다시 오세요.',
    missing: (names) =>
      `${list(names)}에는 다른 선택 모드가 필요합니다. 둘 다 선택하거나 둘 다 선택하지 마세요.`,
    space: (need, free) =>
      `팩을 설치하려면 이 디스크에 ${mb(need)}MB가 필요하고, 남은 공간은 ${mb(free)}MB입니다.`,
    start: {
      install: '설치',
      update: '업데이트',
      repair: '복구',
    },
    cancel: '취소',
    tryAgain: '다시 시도',
    installed: (version) => `CosmioCraft ${version} 버전이 설치되었습니다.`,
    updated: (version) => `CosmioCraft ${version} 버전으로 업데이트했습니다.`,
    repaired: (n) =>
      n === 0
        ? '모든 팩 파일이 이미 정상입니다. 고칠 것이 없었습니다.'
        : `없거나 손상된 파일 ${n}개를 되돌려 놓았습니다.`,
    extrasDone: '저장했습니다. 다음에 게임을 시작할 때 선택 모드가 바뀝니다.',
    theirs: (n) => `직접 추가한 모드 ${n}개는 그대로 두었습니다.`,
  },

  setup: {
    steps: { launcher: '런처', server: '서버', install: '설치' },
    stepsLabel: '설정 단계',
    looking: '런처 찾는 중',
    launcherTitle: 'Minecraft는 어디에서 플레이하세요?',
    launcherLead:
      'CosmioCraft는 이미 사용 중인 런처에 팩을 넣습니다. 로그인하고 [플레이]를 누르는 것은 지금처럼 런처에서 하면 됩니다.',
    launcherLabel: '런처',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: '다른 런처',
    },
    foundAt: (folder) => `찾았습니다. 게임 폴더: ${folder}`,
    found: '이 컴퓨터에 있음',
    notFound: '이 컴퓨터에 없음',
    otherDetail:
      'Prism, CurseForge, MultiMC 등: 인스턴스 폴더를 선택하면 CosmioCraft가 그 폴더에 팩을 넣습니다.',
    noneFound: {
      before: '이 컴퓨터에서 런처를 찾지 못했습니다. ',
      link: 'minecraft.net',
      after: '에서 Minecraft Launcher를 설치한 다음 다시 오거나, 다른 런처의 폴더를 선택하세요.',
    },
    notThere: (name) =>
      `${name}이(가) 이 컴퓨터에 없습니다. 먼저 설치하거나 다른 런처를 선택하세요.`,
    ownProfile:
      '팩에는 별도의 프로필이나 인스턴스가 만들어집니다. 다른 세계, 팩, 설정은 그대로 유지됩니다.',
    pickFolder: '인스턴스 폴더 선택',
    pickAnother: '다른 폴더 선택',
    picked: (folder) => `팩 설치 위치: ${folder}`,
    instances: '또는 이 컴퓨터에서 찾은 인스턴스를 사용하세요:',
    folderProblems: {
      'not-found': '해당 폴더가 없습니다.',
      'not-a-folder': '폴더가 아니라 파일입니다.',
      'not-absolute': '전체 폴더 경로가 아닙니다.',
      empty: '선택한 폴더가 없습니다.',
    },
    needFolder: '먼저 인스턴스 폴더를 선택하세요.',
    continue: '계속',
    back: '뒤로',
    serverTitle: '서버',
    serverSet: (address) => `[홈]에서 ${address} 서버가 온라인인지 확인할 수 있습니다.`,
    skip: '나중에 하기',
    installTitle: '설치',
    installLead: '원하는 선택 모드를 고른 다음 설치하세요. 몇 분 정도 걸립니다.',
    goHome: '홈으로 이동',
  },

  extras: {
    title: '추가 기능 및 그래픽',
    loading: '비디오 설정 읽는 중',
    failed: '비디오 설정을 읽을 수 없습니다.',
    tryAgain: '다시 시도',
    notInstalled:
      '먼저 [홈]에서 팩을 설치하세요. 그런 다음 여기에서 게임 화면을 얼마나 자세히 그릴지 선택할 수 있습니다.',
    graphics: '그래픽',
    level: '그래픽 수준',
    levels: { low: '낮음', medium: '중간', high: '높음' },
    levelNotes: {
      low: '오래된 노트북용: 짧은 시야, 단순한 나뭇잎, 구름과 그림자 없음.',
      medium: '대부분의 컴퓨터용: 서버가 허용하는 시야 전체, 안정적인 프레임률.',
      high: '게이밍 컴퓨터용: 먼 시야, 3D 구름, 모든 효과 켜짐.',
    },
    ownMix:
      '비디오 설정을 직접 조합해 둔 상태입니다. 수준을 선택하면 렌더 거리, 나뭇잎, 입자, 그림자, 구름, 조명 설정이 바뀝니다.',
    suits: (level) =>
      `이 컴퓨터에는 [${level}] 수준이 알맞습니다. 개별 설정은 게임의 [비디오 설정]에서 계속 바꿀 수 있습니다.`,
    apply: '적용',
    undo: '실행 취소',
    saving: '저장 중',
    saved: '저장했습니다. 다음에 게임을 시작할 때 적용됩니다.',
    mods: '선택 모드',
    modsFailed: '선택 모드를 읽을 수 없습니다.',
    modsOffline: 'GitHub에서 팩의 선택 모드 목록을 가져올 수 없습니다. 인터넷 연결을 확인하세요.',
    applyMods: (n) => `변경 사항 ${n}개 적용`,
  },

  settings: {
    title: '설정',
    game: '게임',
    launcher: '런처',
    launcherNames: {
      official: 'Minecraft Launcher, "CosmioCraft" 설치 항목',
      sklauncher: 'SKlauncher, "CosmioCraft" 프로필',
      other: '다른 런처, CosmioCraft 전용 인스턴스',
    },
    noLauncher: '아직 선택하지 않았습니다. 팩을 설치할 때 선택합니다.',
    gameFolder: '게임 폴더',
    noGameFolder: '아직 없습니다. 팩을 설치하면 만들어집니다.',
    openFolder: '폴더 열기',
    opened: {
      windows: '파일 탐색기에서 열었습니다.',
      mac: 'Finder에서 열었습니다.',
      linux: '파일 관리자에서 열었습니다.',
    },
    memory: '게임 메모리',
    memoryLoading: '런처 읽는 중',
    gb: (gb) => `${gb}GB`,
    memoryRight: (computerGb) =>
      `메모리가 ${computerGb}GB인 이 컴퓨터에서 이 팩에 알맞은 양입니다.`,
    memoryLow: '모드 수에 비해 너무 적습니다. 게임이 끊기거나 크래시가 발생할 수 있습니다.',
    memoryHigh: '팩에 필요한 양보다 많아서 컴퓨터의 다른 작업에 쓸 메모리가 줄어듭니다.',
    memoryElsewhere: (gb, computerGb) =>
      `런처에서 CosmioCraft 인스턴스에 설정하세요. 메모리가 ${computerGb}GB인 이 컴퓨터에는 ${gb}GB가 알맞습니다.`,
    memoryNoProfile: '런처에 아직 CosmioCraft 설치 항목이 없습니다. 팩을 설치하면 만들어집니다.',
    save: '저장',
    saving: '저장 중',
    undo: '실행 취소',
    memorySaved: (gb) => `저장했습니다. 다음에 시작할 때부터 게임에 ${gb}GB가 할당됩니다.`,
    server: '서버',
    serverAddress: '서버 주소',
    noServer: '아직 설정하지 않았습니다. 서버 운영자에게 주소를 물어보세요.',
    change: '변경',
    app: '앱',
    language: '언어',
    version: '버전',
    fix: '복구 및 제거',
    cleanup: {
      name: '오래된 파일 정리',
      about:
        '이전 설치에서 남은 항목을 찾습니다. 다운로드한 릴리스, 도우미 스크립트, 임시 파일, 이전 PowerShell 메뉴, 불필요한 런처 설치 항목이 대상입니다.',
      look: '파일 찾기',
      looking: '찾는 중',
      nothing: '남은 항목이 없습니다.',
      found: (n) => `이전 설치에서 남은 항목이 ${n}개 있습니다.`,
      kinds: {
        'release-download': '다운로드한 릴리스',
        'helper-script': '도우미 스크립트',
        'temp-files': '임시 파일',
        'old-menu': '이전 PowerShell 메뉴',
        'launcher-profile': '런처 설치 항목',
        'other-game-folder': '다른 게임 폴더',
      },
      worlds: (n) => `세계 ${n}개 포함`,
      folderWarning: '체크한 게임 폴더는 안에 있는 세계와 스크린샷도 함께 휴지통으로 이동합니다.',
      move: {
        windows: '체크한 항목을 휴지통으로 이동',
        mac: '체크한 항목을 휴지통으로 이동',
        linux: '체크한 항목을 휴지통으로 이동',
      },
      moving: '제거 중',
      removed: (n) => `항목 ${n}개를 제거했습니다.`,
      failed: (names) =>
        `제거할 수 없는 항목: ${list(names)}. 이 항목을 사용 중인 프로그램을 닫고 다시 시도하세요.`,
    },
    reinstall: {
      name: '클린 재설치',
      about:
        '[검사 및 복구]로 고칠 수 없는 설치에 사용합니다. 게임 폴더를 따로 옮겨 두고 팩을 새로 설치한 다음, 세계, 스크린샷, 설정, 키를 다시 가져옵니다.',
      notInstalled: '팩이 설치되어 있지 않아 재설치할 것이 없습니다.',
      sharedFolder:
        '게임 폴더에 Minecraft 자체 파일도 들어 있어서 따로 옮겨 둘 수 없습니다. 팩 파일은 [도움말]의 [검사 및 복구]로 고칠 수 있습니다.',
      start: '재설치',
      question:
        'CosmioCraft를 처음부터 다시 설치하시겠습니까? 모든 모드를 다시 다운로드하므로 몇 분 정도 걸립니다. 먼저 Minecraft와 런처를 종료하세요.',
      confirm: '재설치',
      cancel: '취소',
      stop: '중지',
      done: (version) =>
        `CosmioCraft ${version} 버전을 새로 설치하고 기존 파일을 되돌려 놓았습니다.`,
      checkFirst: '한 번 플레이해서 세계가 모두 있는지 확인할 때까지 이전 게임 폴더는 남겨 둡니다.',
      oldFolders: (n) => `클린 재설치에서 남은 이전 게임 폴더 ${n}개가 아직 있습니다:`,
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
      notInstalled: '팩이 설치되어 있지 않아 제거할 것이 없습니다.',
      start: '제거',
      question:
        'CosmioCraft를 제거하시겠습니까? 세계는 직접 삭제하지 않는 한 게임 폴더에 남아 있습니다.',
      folderToo: {
        windows:
          '게임 폴더 전체도 휴지통으로 보내기. 세계, 스크린샷, 설정은 먼저 문서 폴더로 옮깁니다.',
        mac: '게임 폴더 전체도 휴지통으로 보내기. 세계, 스크린샷, 설정은 먼저 문서 폴더로 옮깁니다.',
        linux:
          '게임 폴더 전체도 휴지통으로 보내기. 세계, 스크린샷, 설정은 먼저 문서 폴더로 옮깁니다.',
      },
      confirm: '제거',
      cancel: '취소',
      working: '제거 중',
      done: 'CosmioCraft를 제거했습니다.',
      worldsStay: '세계는 게임 폴더에 그대로 있습니다.',
      keptIn: (path) => `세계, 스크린샷, 설정은 ${path} 폴더에 있습니다.`,
      folderLeft: (path) => `게임 폴더를 제거하지 못해 ${path}에 그대로 있습니다.`,
      modsLeft: (path) => `팩의 모드를 제거하지 못했습니다. 모드는 ${path} 폴더에 있습니다.`,
    },
  },

  help: {
    title: '도움말',
    loading: '마지막 게임 정보 읽는 중',
    failed: '마지막 게임 정보를 읽을 수 없습니다.',
    tryAgain: '다시 시도',
    notInstalled:
      '팩을 설치하면, 게임에 크래시가 발생했을 때 이 페이지에서 바로 원인을 알려 줍니다.',
    neverPlayed:
      '아직 팩으로 게임을 실행한 적이 없습니다. 크래시가 발생하면 이 페이지에서 원인을 알려 줍니다.',
    normal: '마지막 게임이 정상적으로 종료되었습니다.',
    running: '지금 게임이 실행 중인 것 같습니다.',
    unfinished:
      '마지막 게임이 제대로 종료되지 않았습니다. 게임이 멈춰서 강제로 닫혔거나 컴퓨터가 꺼졌습니다.',
    crashed: '마지막 게임에서 크래시 발생',
    today: (time) => `오늘 ${time}`,
    yesterday: (time) => `어제 ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `Minecraft의 메모리가 부족했습니다. 팩에는 할당된 ${gb}GB보다 많은 메모리가 필요합니다.`,
      outOfMemoryUnknown:
        'Minecraft의 메모리가 부족했습니다. 팩에는 할당된 양보다 많은 메모리가 필요합니다.',
      computerOutOfMemory:
        '게임 실행 중에 컴퓨터의 메모리가 부족해졌습니다. 플레이하기 전에 웹 브라우저 같은 다른 프로그램을 종료하세요.',
      modMissing: (names) =>
        `일부 모드가 없거나, 다른 모드가 허용하지 않는 버전입니다: ${list(names)}`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? 'NeoForge가 모드를 불러오지 못했습니다.'
          : `NeoForge가 다음 모드를 불러오지 못했습니다: ${list(names)}`,
      modFilesHint:
        '손상된 파일이나, 직접 추가했지만 팩의 버전과 맞지 않는 모드 때문에 이런 일이 생깁니다.',
      wrongJava: (found, needed) =>
        `게임이 Java ${found} 버전으로 실행되었지만, 팩에는 Java ${needed} 버전이 필요합니다.`,
      wrongJavaUnknown: (needed) =>
        `게임이 잘못된 Java로 실행되었습니다. 팩에는 Java ${needed} 버전이 필요합니다.`,
      graphicsDriver: '그래픽 드라이버 안에서 게임에 크래시가 발생했습니다.',
      graphicsDriverNamed: (driver) =>
        `그래픽 드라이버(${driver}) 안에서 게임에 크래시가 발생했습니다.`,
      modError: (names) =>
        names.length === 0
          ? '모드에서 오류가 발생했습니다.'
          : `다음 모드에서 게임에 크래시가 발생했습니다: ${list(names)}`,
      modChangeFailed: (names) =>
        names.length === 0
          ? '모드가 게임 코드를 변경하지 못했습니다. 모드가 팩의 버전과 맞지 않을 때 이런 일이 생깁니다.'
          : `다음 모드가 게임 코드를 변경하지 못했습니다: ${list(names)}. 모드가 팩의 버전과 맞지 않을 때 이런 일이 생깁니다.`,
      unknown: '게임 로그에 원인이 나와 있지 않습니다.',
    },
    javaFix: {
      official:
        'Minecraft Launcher에서 CosmioCraft 설치 항목을 편집하고 [추가 옵션]을 열어 [Java 실행 파일] 칸을 비우세요. 그러면 런처가 자체 Java를 사용합니다.',
      sklauncher: 'SKlauncher에서 CosmioCraft 프로필 설정을 열고 Java를 자동으로 되돌리세요.',
      other: '런처에서 CosmioCraft 인스턴스가 Java 21을 사용하도록 설정하세요.',
    },
    driverFix: {
      nvidia: 'NVIDIA에서 최신 드라이버를 설치한 다음 컴퓨터를 다시 시작하세요.',
      amd: 'AMD에서 최신 드라이버를 설치한 다음 컴퓨터를 다시 시작하세요.',
      intel: 'Intel에서 최신 드라이버를 설치한 다음 컴퓨터를 다시 시작하세요.',
      apple: '[시스템 설정]에서 최신 macOS 업데이트를 설치하세요.',
    },
    driverFixUnknown:
      '그래픽 카드 제조사 웹사이트에서 최신 드라이버를 설치한 다음 컴퓨터를 다시 시작하세요.',
    driverPage: {
      nvidia: 'NVIDIA 드라이버 페이지',
      amd: 'AMD 드라이버 페이지',
      intel: 'Intel 드라이버 페이지',
    },
    memorySuits: (computerGb, gb) =>
      `이 컴퓨터의 메모리는 ${computerGb}GB이므로 게임에 ${gb}GB를 할당해도 안전합니다.`,
    memoryRaised: (gb) =>
      `이제 게임에 ${gb}GB가 할당되어 있습니다. 크래시가 발생했을 때보다 많습니다.`,
    memoryAtMost:
      '이미 이 컴퓨터가 내줄 수 있는 만큼 할당되어 있었습니다. 플레이하기 전에 다른 프로그램을 종료하거나 더 낮은 그래픽 수준을 선택하세요.',
    memoryInLauncher: (gb) => `런처 설정에서 CosmioCraft 인스턴스에 ${gb}GB를 할당하세요.`,
    memoryLess: (gb, computerGb) =>
      `또한 게임이 이 컴퓨터의 메모리 ${computerGb}GB 중 ${gb}GB를 사용하도록 설정되어 있습니다.`,
    giveMemory: (gb) => `게임에 ${gb}GB 할당`,
    memoryDone: (gb) => `완료했습니다. 다음에 시작할 때부터 게임에 ${gb}GB가 할당됩니다.`,
    sendReport: '다시 발생하면 아래에서 문제 보고서를 만들어 서버 운영자에게 보내세요.',
    showDetails: '게임 로그 보기',
    hideDetails: '게임 로그 숨기기',
    from: (file) => `출처: ${file}`,
    tools: '도구',
    repairHint: '아래의 [검사 및 복구]는 없거나 손상된 팩 파일을 되돌려 놓습니다.',
    repair: {
      heading: '검사 및 복구',
      about: '모든 팩 파일과 런처 설치 항목을 검사하고, 없거나 손상된 것을 되돌려 놓습니다.',
      start: '검사 및 복구',
    },
    report: {
      heading: '문제 보고서',
      about:
        '로그, 크래시 보고서, 팩 정보를 파일 하나에 담아 서버 운영자에게 보낼 수 있습니다. 로그인 토큰, 사용자 이름, 폴더 이름은 빠집니다.',
      make: '보고서 만들기',
      making: '보고서 만드는 중',
      saved: {
        desktop: '바탕 화면에 저장했습니다. 파일 이름:',
        downloads: '다운로드 폴더에 저장했습니다. 파일 이름:',
      },
      show: '폴더에서 보기',
    },
    common: {
      heading: '자주 발생하는 문제',
      wontStart: {
        question: '게임이 시작되지 않습니다',
        answer:
          '불러오는 중에 크래시가 발생하면 이 페이지에서 바로 원인을 알려 줍니다. 아무 설명이 없으면 위의 [검사 및 복구]를 사용하세요. 없거나 손상된 팩 파일을 되돌려 놓습니다. 그래도 안 되면 문제 보고서를 만들어 서버 운영자에게 보내세요.',
      },
      cantJoin: {
        question: '서버에 접속할 수 없습니다',
        answer: [
          { page: 'home', text: '홈' },
          '에서 서버가 온라인인지, 더 새로운 팩이 나왔는지 확인할 수 있습니다. 게임에서 모드나 버전이 맞지 않는다는 메시지가 나오면 팩이 오래된 것입니다. 서버가 응답하지 않으면 다시 시작하는 중일 수 있습니다.',
        ],
      },
      slow: {
        question: '게임이 느리거나 끊깁니다',
        answer: (gb) => [
          { page: 'extras', text: '추가 기능 및 그래픽' },
          `에서 [낮음] 또는 [중간]을 선택하세요. 게임 메모리가 ${gb}GB보다 적다면 `,
          { page: 'settings', text: '설정' },
          '에서 늘리세요.',
        ],
      },
      crosshair: {
        question: '십자선 옆에 기호가 계속 떠 있습니다',
        answer: (key) =>
          `Quark의 회전 잠금입니다. 켜져 있는 동안에는 놓는 블록이 모두 같은 방향을 향합니다. ${key} 키로 켜고 끌 수 있습니다.`,
        noKey: [
          'Quark의 회전 잠금입니다. 켜져 있는 동안에는 놓는 블록이 모두 같은 방향을 향합니다. 지금은 지정된 키가 없습니다. ',
          { page: 'controls', text: '조작' },
          '에서 이 기능에 팩의 키를 사용하도록 한 다음 그 키를 누르세요.',
        ],
      },
      looks: {
        question: '게임 화면이 갑자기 달라졌습니다',
        answer: (key) =>
          `${key} 키를 누르면 Iris 셰이더가 켜지거나 꺼집니다. 원래대로 돌리려면 ${key} 키를 다시 누르세요.`,
      },
    },
  },

  server: {
    heading: '서버',
    askAddress: '주소를 한 번만 입력하면 됩니다. 서버 운영자에게 주소를 물어보세요.',
    addressLabel: '서버 주소',
    save: '저장',
    cancel: '취소',
    change: '변경',
    checkAgain: '다시 확인',
    checking: '확인 중',
    invalid:
      '서버 주소가 아닙니다. 서버 주소는 play.example.com 또는 203.0.113.5:25565 같은 형식입니다.',
    saveFailed: '주소를 저장할 수 없습니다. 다시 시도하세요.',
    checkFailed: '서버를 확인할 수 없습니다. 다시 시도하세요.',
    online: (n) => (n === 0 ? '온라인, 플레이 중인 사람 없음' : `온라인, ${n}명 플레이 중`),
    morePlayers: (n) => `외 ${n}명`,
    problem: {
      'not-found': '이 주소로는 서버를 찾을 수 없습니다. 오타가 없는지 확인하세요.',
      'no-answer': '응답이 없습니다. 다시 시작하는 중일 수 있습니다.',
      refused: '오프라인입니다. 컴퓨터는 켜져 있지만 서버가 실행되고 있지 않습니다.',
      'bad-reply': '무언가 응답했지만 Minecraft 서버가 아닙니다.',
    },
  },
};
