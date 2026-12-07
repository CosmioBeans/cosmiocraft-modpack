// The dashboard's texts in Korean, as en.js has them in English. i18n.js loads one language file.
// Dates, times, durations and "3시간 전" come from the browser's Intl, in the page's locale.
// Wording: short, neutral and technical, without addressing the reader; labels over sentences. Statements in
// 합니다체, instructions with -세요, confirmations as ~하시겠습니까?, short states as -됨 or nouns.
// Particles: none after an inserted value whose final sound is unknown (a player name, a command, a file). Instead a
// noun comes in between ("${name} 플레이어를", "${command} 명령을", "${folder} 폴더를"), or a colon, or 에/의/에서,
// which are the same after any sound. Units sit right after the number: 3명, 2.5초, 50ms.
// Game terms follow Minecraft's ko_kr.json; the app's terms follow app/src/renderer/texts/ko.ts. UI names inside
// sentences go in [ ], as in the app.
// Glossary: dashboard 대시보드; whitelist 화이트리스트; operator 관리자 (서버 관리자로 임명); ban / unban 차단 /
//   차단 해제; kick 추방; advancement / challenge / goal 발전 과제 / 도전 / 목표; world 세계; chat 대화; mob 몹;
//   backup 백업; pack 팩; mod 모드; update / repair 업데이트 / 복구; Check and repair (the app's tool) 검사 및 복구;
//   installation (launcher) 설치 항목; server folder 서버 폴더; tick 틱; lag 지연; Logbook 일지; Health 상태;
//   machine 머신; clear a password 비밀번호 초기화; party 파티; quest 퀘스트.

const num = (n) => new Intl.NumberFormat('ko').format(n);
const list = (items) => new Intl.ListFormat('ko', { type: 'conjunction' }).format(items);

export default {
  languageName: '한국어',
  /** For numbers, dates and lists, by Intl. */
  locale: 'ko',

  app: {
    title: '서버 대시보드',
    loading: '불러오는 중…',
    unreachable: '대시보드가 응답하지 않습니다. 다시 시작하는 중일 수 있습니다.',
    httpError: (status) => `대시보드가 HTTP ${status} 응답을 반환했습니다.`,
  },

  login: {
    password: '비밀번호',
    signIn: '로그인',
    noPassword: '대시보드 비밀번호가 설정되어 있지 않습니다. 서버의 서버 폴더에서 다음 명령을 실행하세요:',
    noPasswordService: (command) =>
      `시스템 서비스로 설치된 서버에서는 대신 root 권한으로 ${command} 명령을 실행하세요.`,
    reload: '그런 다음 이 페이지를 새로 고치세요.',
  },

  nav: {
    label: '페이지',
    logbook: '일지',
    players: '플레이어',
    console: '콘솔',
    backups: '백업',
    health: '상태',
    attention: (n) => `확인 필요 ${num(n)}건`,
    language: '언어',
    signOut: '로그아웃',
  },

  state: {
    running: '실행 중',
    starting: '시작 중',
    stopping: '중지 중',
    stopped: '중지됨',
    failed: '오류로 중지됨',
    checking: '확인 중…',
    unreachable: '대시보드 응답 없음',
  },

  common: {
    cancel: '취소',
    retry: '다시 시도',
    refresh: '새로 고침',
    viewReport: '보고서 보기',
    hideReport: '보고서 숨기기',
    reasonPlaceholder: '사유(선택)',
    reason: '사유',
    serverReply: '서버 응답',
    times: (n) => `${num(n)}회`,
    attempts: (n) => `${num(n)}회 시도`,
    players: (n) => `플레이어 ${num(n)}명`,
    list,
  },

  dimensions: {
    'minecraft:overworld': '오버월드',
    'minecraft:the_nether': '네더',
    'minecraft:the_end': '엔드',
    'aether:the_aether': 'Aether',
    'deeperdarker:otherside': '이면세계',
  },

  control: {
    start: '시작',
    stop: '중지',
    restart: '다시 시작',
    cancel: '취소',
    confirmStop: '서버를 중지하시겠습니까?',
    confirmRestart: '서버를 다시 시작하시겠습니까?',
    warning: (seconds) => `플레이어에게 대화창으로 ${num(seconds)}초 전에 미리 알립니다.`,
    noStartAgain: '중지한 후에는 대시보드에서 이 서버를 다시 켤 수 없습니다.',
    stoppingIn: (seconds) => `${num(seconds)}초 후 중지`,
    restartingIn: (seconds) => `${num(seconds)}초 후 다시 시작`,
    starting: '시작 중…',
    stopping: '중지 중…',
    restarting: '다시 시작 중…',
    failed: '마지막 시작, 중지 또는 다시 시작 작업 실패:',
    // Sent to the game's chat before a stop or restart. {seconds} is replaced with the number.
    notices: {
      stopSoon: '서버가 {seconds}초 후 중지됩니다.',
      restartSoon: '서버가 {seconds}초 후 다시 시작됩니다.',
      stopCancelled: '서버 중지가 취소되었습니다.',
      restartCancelled: '서버 다시 시작이 취소되었습니다.',
    },
  },

  logbook: {
    title: '일지',
    upSince: (when) => `${when}부터 실행 중`,
    downSince: (when) => `${when}부터 중지 상태`,
    slots: (count, max) => `온라인 플레이어 ${num(count)}/${num(max)}명`,
    backingUp: '백업 중',
    nextBackup: (when) => `다음 백업: ${when}`,

    needs: '확인 필요',
    needsNone: '확인이 필요한 항목이 없습니다.',
    online: '온라인',
    onlineNone: '온라인 플레이어가 없습니다.',
    serverStopped: '서버가 중지된 상태입니다.',
    events: '이벤트',
    chat: '대화',
    eventsNone: '아직 이벤트가 없습니다. 시작, 중지, 참여, 퇴장, 거부된 접속이 여기에 기록됩니다.',
    earlier: '이전 날짜 불러오기',
    noEarlier: '이전 이벤트가 없습니다.',

    // What needs attention: a title, then details.
    refused: {
      whitelist: (name) => `${name} 접속 거부: 화이트리스트에 없음`,
      neoforge: (name) => `${name} 접속 거부: NeoForge 없음`,
      mods: (name) => `${name} 접속 거부: 모드 불일치`,
      version: (name) => `${name} 접속 거부: Minecraft 버전 불일치`,
      banned: (name) => `${name} 접속 거부: 차단됨`,
      verify: (name) => `${name} 접속 거부: 계정 인증 실패`,
      other: (name) => `${name} 접속 거부`,
    },
    from: (address) => `접속 주소: ${address}`,
    neoforgeDetail:
      '게임이 NeoForge 없이 시작되었습니다. 플레이어는 CosmioCraft 설치 항목으로 게임을 시작해야 합니다. 설치 항목이 없으면 CosmioCraft 앱의 [검사 및 복구]로 복원할 수 있습니다.',
    modsDetail: (message) =>
      `클라이언트 메시지: “${message}”. CosmioCraft 앱에서 팩을 업데이트하거나 복구하면 모드가 일치하게 됩니다.`,
    serverMessage: (message) => `서버 메시지: “${message}”`,
    verifyDetail:
      'Mojang 세션 서버가 계정을 인증하지 못했습니다. 세션 서버를 사용할 수 없거나, 오프라인 플레이어가 Microsoft 계정의 이름을 사용하고 있습니다. 이런 플레이어는 오프라인 플레이어로 추가할 수 있습니다.',
    addToWhitelist: (name) => `화이트리스트에 추가: ${name}`,
    unban: '차단 해제',
    down: '서버가 예기치 않게 중지됨',
    downDetail: '대개 크래시나 정전이 원인입니다. 마지막 로그 줄은 [콘솔] 페이지에 있습니다.',
    crash: (when, description) => `${when} 서버 크래시${description ? `: ${description}` : ''}`,
    crashMods: (mods) => `보고서에 언급된 모드: ${list(mods)}`,
    lag: (times, seconds) => `최근 1시간 동안 서버 처리 지연 ${times}, 최대 ${seconds}초`,
    lagDetail: (start, stop) =>
      `지연이 발생하면 블록이 다시 나타나거나 몹이 순간 이동합니다. 원인을 찾으려면 [콘솔] 페이지에서 ${start} 명령을 실행하고, 몇 분 후 ${stop} 명령을 실행하세요.`,
    disk: (free, total) => `디스크 공간 부족: 전체 ${total} 중 ${free} 남음`,
    diskDetail: '세계와 백업이 커질 공간이 필요합니다. 오래된 백업과 크래시 보고서부터 서버 밖으로 옮기세요.',
    backupFailed: '마지막 세계 백업 실패',
    backupOld: (ago) => `최신 세계 백업: ${ago}`,
    backupNone: '세계 백업 없음',
    backupDetail: '서버가 실행되는 동안 대시보드가 일정에 따라 세계를 백업합니다.',
    backUpNow: '지금 백업',
    backupStarted: '백업이 시작되었습니다. 완료되면 [백업] 페이지에 표시됩니다.',
    update: (latest, installed) => `CosmioCraft ${latest} 버전 사용 가능(설치됨: ${installed})`,
    updateDetail: (command) =>
      `${command} 명령으로 서버를 업데이트하세요. 그런 다음 플레이어가 CosmioCraft 앱에서 업데이트합니다. 릴리스 노트는 [상태] 페이지에 있습니다.`,
    rcon: 'RCON 비활성화됨',
    rconDetail: (command) =>
      `콘솔과 플레이어 작업에는 RCON이 필요합니다. 서버의 서버 폴더에서 ${command} 명령을 실행한 후 서버를 다시 시작하세요.`,

    // The events list.
    joined: (name) => `${name} 게임 참여`,
    left: (name) => `${name} 게임 퇴장`,
    leftAfter: (name, duration) => `${name} 게임 퇴장(플레이 시간: ${duration})`,
    advancement: (name, title) => `${name} 발전 과제 달성: ${title}`,
    challenge: (name, title) => `${name} 도전 완료: ${title}`,
    goal: (name, title) => `${name} 목표 달성: ${title}`,
    command: (name, command) => `${name} 명령어 실행: ${command}`,
    refusedEvent: (name, reason) => `${name} 접속 거부: ${reason}`,
    reasons: {
      whitelist: '화이트리스트에 없음',
      neoforge: 'NeoForge 없음',
      mods: '모드 불일치',
      version: 'Minecraft 버전 불일치',
      banned: '차단됨',
      verify: '계정 인증 실패',
    },
    lagEvent: (seconds) => `서버 처리 ${seconds}초 지연`,
    started: '서버 시작됨',
    startedIn: (seconds) => `서버 시작됨(${num(seconds)}초 소요)`,
    stopped: '서버 중지됨',
    stoppedUnexpectedly: '서버가 예기치 않게 중지됨',
    crashed: '서버 크래시 발생',
    scanner: (count, addresses) =>
      `Minecraft 외 접속 ${num(count)}건(인터넷 스캔)${addresses ? `, 접속 주소: ${addresses}` : ''}`,
    andMore: (n) => `그 외 ${num(n)}개`,
    dashboard: {
      added: (name) => `화이트리스트에 추가: ${name}`,
      addedOffline: (name) => `오프라인 계정으로 화이트리스트에 추가: ${name}`,
      removed: (name) => `화이트리스트에서 제거: ${name}`,
      op: (name) => `서버 관리자로 임명: ${name}`,
      deop: (name) => `서버 관리자 해제: ${name}`,
      kick: (name) => `추방: ${name}`,
      ban: (name) => `차단: ${name}`,
      pardon: (name) => `차단 해제: ${name}`,
      passwordCleared: (name) => `비밀번호 초기화: ${name}`,
      backup: (file) => `세계 백업 생성됨: ${file}`,
      backupFailed: (problem) => `세계 백업 실패: ${problem}`,
      started: '대시보드에서 서버 시작',
      stopped: '대시보드에서 서버 중지',
      restarted: '대시보드에서 서버 다시 시작',
    },
  },

  players: {
    title: '플레이어',
    onWhitelist: (n) => `화이트리스트: ${num(n)}명`,
    whitelistOff: '화이트리스트 꺼짐: 주소를 아는 플레이어는 누구나 참여 가능',
    onlineNow: (n) => `온라인: ${num(n)}명`,
    serverStopped: '서버 중지됨',

    add: '화이트리스트에 추가',
    name: '플레이어 이름',
    account: '계정',
    microsoft: 'Microsoft 계정',
    offline: '오프라인(EasyAuth)',
    addButton: '추가',
    nameRule: 'Minecraft 이름은 3자 이상 16자 이하의 영문자, 숫자, 밑줄로 구성됩니다.',
    offlineHint: (register, login) =>
      `오프라인 플레이어는 처음 참여할 때 ${register} 명령으로 비밀번호를 설정하고, 이후에는 ${login} 명령으로 로그인합니다.`,

    whitelist: '화이트리스트',
    whitelistEmpty: '화이트리스트가 비어 있습니다.',
    columns: { name: '이름', status: '상태', played: '플레이 시간', account: '계정', party: '파티' },
    operator: '관리자',
    banned: '차단됨',
    onlineIn: (place) => `온라인(${place})`,
    online: '온라인',
    neverJoined: '참여한 적 없음',
    accountMicrosoft: 'Microsoft',
    accountOffline: '오프라인',

    stats: {
      played: '플레이 시간',
      distance: '이동 거리',
      mobKills: '몹 사냥 횟수',
      playerKills: '플레이어를 죽인 횟수',
      deaths: '죽은 횟수',
    },
    noStats: '아직 통계가 없습니다.',
    position: '위치',
    lastPosition: '마지막 위치',
    ban: '차단',
    banEntry: '차단',
    banReason: (reason) => `사유: ${reason}`,
    banUntil: (until) => `기한: ${until}`,
    kick: '추방',
    makeOperator: '관리자로 임명',
    removeOperator: '관리자 해제',
    unban: '차단 해제',
    clearPassword: '비밀번호 초기화',
    remove: '화이트리스트에서 제거',
    confirmKick: (name) => `${name} 플레이어를 추방하시겠습니까?`,
    confirmBan: (name) => `${name} 플레이어를 차단하시겠습니까?`,
    confirmClear: (name) =>
      `${name} 플레이어의 비밀번호를 초기화하시겠습니까? 다음에 참여할 때 /register 명령으로 새 비밀번호를 설정합니다.`,
    confirmRemove: (name) =>
      `${name} 플레이어를 화이트리스트에서 제거하시겠습니까? 다시 추가할 때까지 참여할 수 없습니다.`,
    clear: '초기화',
    removeConfirm: '제거',
    stoppedNote: '서버가 중지된 동안에는 화이트리스트에서 제거만 할 수 있습니다.',

    done: {
      'whitelist.added': (name) => `${name} 플레이어를 화이트리스트에 추가했습니다.`,
      'whitelist.addedOnStart': (name) =>
        `${name} 플레이어를 화이트리스트에 추가했습니다. 서버가 시작되면 적용됩니다.`,
      'whitelist.addedOffline': (name) =>
        `${name} 플레이어를 오프라인 계정으로 화이트리스트에 추가했습니다. 첫 참여 시: /register <비밀번호> <비밀번호>`,
      'whitelist.addedOfflineMarked': (name) =>
        `${name} 플레이어를 오프라인 계정으로 추가했습니다. 같은 이름의 Microsoft 계정이 있어 EasyAuth에서 이제 이 플레이어를 오프라인으로 처리합니다. 첫 참여 시: /register <비밀번호> <비밀번호>`,
      'whitelist.addedOfflineOnStart': (name) =>
        `${name} 플레이어를 오프라인 계정으로 화이트리스트에 추가했습니다. 서버가 시작되면 적용됩니다.`,
      'whitelist.removed': (name) => `${name} 플레이어를 화이트리스트에서 제거했습니다.`,
      'player.op': (name) => `${name} 플레이어를 서버 관리자로 임명했습니다.`,
      'player.deop': (name) => `${name} 플레이어는 더 이상 서버 관리자가 아닙니다.`,
      'player.kick': (name) => `${name} 플레이어를 추방했습니다.`,
      'player.ban': (name) => `${name} 플레이어를 차단했습니다.`,
      'player.pardon': (name) => `${name} 플레이어의 차단을 해제했습니다.`,
      'player.passwordCleared': (name) =>
        `${name} 플레이어의 비밀번호를 초기화했습니다. 새 비밀번호는 /register 명령으로 설정합니다.`,
    },

    former: '이전 플레이어',
    formerHint: '이 서버에서 플레이한 적이 있지만 지금은 화이트리스트에 없는 플레이어입니다.',
    lastSeen: (ago) => `마지막 접속: ${ago}`,
    addAgain: '다시 추가',

    quests: '퀘스트 진행도',
    questsSize: (quests, chapters) => `챕터 ${num(chapters)}개, 퀘스트 ${num(quests)}개`,
    questsShared: '파티원은 진행도를 공유합니다.',
    noQuestBook: '이 서버에는 퀘스트 북이 없습니다.',
    noQuests: '아직 완료한 퀘스트가 없습니다.',
    solo: '솔로',
    progress: (done, total) => `${num(done)} / ${num(total)}`,
    percentDone: (percent) => `${num(percent)}% 완료`,
    byChapter: '챕터별',
  },

  console: {
    title: '콘솔',
    filters: '표시',
    all: '전체',
    problems: '경고 및 오류',
    chat: '대화',
    find: '필터',
    findLabel: '로그 필터',
    log: '서버 로그',
    lines: (n) => `${num(n)}줄`,
    empty: '로그가 비어 있습니다. 서버가 시작되면 기록됩니다.',
    noMatch: (count, query) => `최근 ${num(count)}줄 중 “${query}” 텍스트를 포함한 줄이 없습니다.`,
    noProblems: '서버 시작 이후 경고나 오류가 없습니다.',
    noChat: '서버 시작 이후 대화가 없습니다.',
    command: '명령어',
    placeholder: '명령어(슬래시 제외)',
    send: '보내기',
    you: '보냄',
    noAnswer: '출력이 없습니다. 많은 명령어는 여기에 아무것도 출력하지 않으며, 결과는 로그에 표시됩니다.',
    confirmStop:
      'stop 명령은 플레이어에게 알리지 않고 서버를 즉시 중지합니다. [일지] 페이지의 [중지]는 플레이어에게 미리 알릴 시간을 둡니다.',
    stopNow: '지금 중지',
    rconOff: (command) =>
      `명령어를 사용하려면 RCON이 필요하지만 비활성화되어 있습니다. 서버의 서버 폴더에서 ${command} 명령을 실행한 후 서버를 다시 시작하세요.`,
    stopped: '서버가 중지된 상태입니다. 명령어는 서버가 실행 중일 때 사용할 수 있습니다.',
  },

  backups: {
    title: '백업',
    backUpNow: '지금 백업',
    backingUp: '백업 중…',
    schedule: (hours, keep) => `서버 실행 중 ${num(hours)}시간마다, 최신 ${num(keep)}개 보관`,
    next: (when) => `다음: ${when}`,
    scheduleOff: (setting, file) => `예약 백업이 꺼져 있습니다(${file}의 ${setting}).`,
    busy: '백업 중입니다. 서버는 계속 실행되며, 복사가 끝날 때까지 저장이 일시 중지됩니다.',
    failed: (problem) => `마지막 백업 실패: ${problem}`,

    world: '세계 백업',
    worldEmpty: '아직 세계 백업이 없습니다.',
    folder: (folder) => `폴더: ${folder}`,
    inServerFolder: '서버 폴더 안',
    columns: { made: '생성 시각', size: '크기', file: '파일', update: '업데이트', folder: '폴더' },
    download: '다운로드',

    updates: '업데이트 백업',
    updatesHint:
      '업데이트할 때마다 업데이트 프로그램이 교체하는 모든 파일을 업데이트 시각을 이름으로 한 폴더에 먼저 저장합니다. 세계는 업데이트 대상이 아닙니다.',
    updatesEmpty: '아직 업데이트가 없습니다.',

    restore: '백업 복원',
    stepStop: '서버 중지: [일지] 페이지의 [중지]를 사용하세요.',
    stepStopService: (command) => `서버 중지: [일지] 페이지의 [중지]를 사용하거나 ${command} 명령을 실행하세요.`,
    stepMove: (command) => `서버 폴더에서 현재 세계를 다른 이름으로 옮기기: ${command}`,
    stepExtract: (command) =>
      `서버 폴더에서 백업 압축 해제: ${command}. 세계, server.properties, 화이트리스트, 관리자, 차단 목록이 복원됩니다.`,
    stepStart: (folder) => `서버를 시작하고 세계를 확인한 후 ${folder} 폴더를 삭제하세요.`,
    checksum: (file) => `각 백업 옆에 ${file} 파일이 있습니다.`,
    checksumWindows: (command) => `다운로드한 사본을 확인하려면 ${command} 명령의 결과와 비교하세요.`,
    checksumUnix: (command) => `확인하려면 백업이 있는 폴더에서 ${command} 명령을 실행하세요.`,
  },

  health: {
    title: '상태',
    keepingUp: (tps, ms) => `${tps} TPS, 틱당 ${ms}`,
    withinBudget: '50ms 한도 이내',
    overBudget: '50ms 한도 초과',
    noTicks: '틱 데이터 없음: 대시보드는 neoforge tps 명령으로 데이터를 읽으며, 이 명령에는 RCON이 필요합니다.',
    stopped: '서버가 중지된 상태입니다. 차트에 지난 24시간이 표시됩니다.',

    dimensions: '차원별 틱 시간',
    columns: {
      dimension: '차원',
      mspt: '틱당 시간',
      tps: 'TPS',
      hour: '시간대',
      peakPlayers: '최대 플레이어 수',
      slowest: '가장 느린 틱',
      source: '출처',
      warnings: '경고',
      errors: '오류',
      latest: '최근',
    },

    day: '지난 24시간',
    noLag: '지난 24시간 동안 지연 없음',
    lagSummary: (times, seconds, when) => `지연 ${times}, 최대 ${seconds}초, 마지막: ${when}`,
    playersChart: '온라인 플레이어',
    tickChart: '틱당 시간',
    budget: '50ms 한도',
    chartEmpty: '아직 샘플이 없습니다. 서버가 실행되는 동안 대시보드가 1분마다 하나씩 기록합니다.',
    chartKeys: '화살표 키로 측정값 사이를 이동합니다.',
    perTick: (ms) => `틱당 ${ms}`,
    hourly: '시간별 표',

    machine: '머신',
    memory: '메모리',
    memoryServer: (used, heap) => (heap ? `서버 ${used}(힙 한도 ${heap})` : `서버 ${used}`),
    memoryMachine: (free, total) => `머신 전체 ${total} 중 ${free} 사용 가능`,
    processor: '프로세서',
    cores: (n) => `${num(n)}코어`,
    cpuServer: (percent) => `서버 ${percent}`,
    cpuMachine: (percent) => `머신 ${percent}`,
    disk: '디스크',
    diskFree: (free, total) => `전체 ${total} 중 ${free} 사용 가능(서버 폴더)`,
    process: '서버 프로세스',
    processStarted: (when) => `시작: ${when}`,
    system: '시스템',

    crashes: '크래시 보고서',
    crashesNone: '크래시 보고서가 없습니다.',
    crashMods: (mods) => `언급된 모드: ${list(mods)}`,

    problems: '출처별 경고 및 오류',
    problemsSince: '마지막 시작 이후',
    problemsNone: '서버 시작 이후 없음.',

    pack: '팩',
    installed: (name, version) => `${name} ${version}`,
    unknownVersion: (name) => `${name}, 버전 알 수 없음`,
    minecraft: (version) => `Minecraft ${version}`,
    neoforge: (version) => `NeoForge ${version}`,
    available: (version, ago) => `${version} 버전을 사용할 수 있습니다${ago ? `(${ago} 릴리스)` : ''}.`,
    updateHow: (command) =>
      `${command} 명령으로 서버를 업데이트하세요. 그런 다음 플레이어가 CosmioCraft 앱에서 업데이트합니다.`,
    notes: '릴리스 노트',
    upToDate: '최신 버전입니다.',
    checkFailed: (problem) => `업데이트 확인 실패: ${problem}`,
  },

  // Errors from the dashboard, by their code. args holds the values named in each.
  problems: {
    io: (a) => a.detail,
    internal: (a) => `내부 오류: ${a.detail}`,
    interrupted: '중단되었습니다.',
    'request.origin': '요청이 대시보드 페이지에서 오지 않았습니다.',
    'request.incomplete': '요청에 이름과 작업이 필요합니다.',
    'request.json': '요청은 JSON 형식이어야 합니다.',
    'request.large': '요청이 너무 큽니다.',
    'request.route': (a) => `알 수 없는 요청: ${a.route}`,
    'login.required': '세션이 만료되었습니다. 다시 로그인하세요.',
    'login.wait': (a) => `실패한 시도가 너무 많습니다. ${a.seconds}초 후 다시 시도하세요.`,
    'login.noPassword': '대시보드 비밀번호가 설정되어 있지 않습니다.',
    'login.wrong': '비밀번호가 올바르지 않습니다.',
    'crash.missing': '크래시 보고서를 찾을 수 없습니다.',
    'backup.missing': '백업을 찾을 수 없습니다.',
    'command.empty': '명령어를 입력하세요.',
    'command.tooLong': '명령어가 RCON 한도인 1446바이트를 초과합니다.',
    'command.failed': (a) => `명령어 실행 실패: ${a.detail}`,
    'rcon.noAnswer': (a) => `RCON 응답 없음: ${a.detail}`,
    'rcon.off': 'server.properties에서 RCON이 비활성화되어 있습니다.',
    'rcon.closed': 'RCON을 사용할 수 없습니다. 서버가 중지되었거나 아직 시작 중입니다.',
    'rcon.password': '서버가 server.properties의 RCON 비밀번호를 거부했습니다.',
    'name.invalid': 'Minecraft 이름은 3자 이상 16자 이하의 영문자, 숫자, 밑줄로 구성됩니다.',
    'account.missing': (a) =>
      `이름이 ${a.name}인 Microsoft 계정이 없습니다. Microsoft 계정이 없는 플레이어를 추가하려면 [오프라인]을 선택하세요.`,
    'lookup.status': (a) => `Mojang 이름 조회에서 HTTP ${a.status} 응답을 반환했습니다. 나중에 다시 시도하세요.`,
    'lookup.unreachable': (a) => `Mojang 이름 조회에 연결할 수 없습니다: ${a.detail}`,
    'easyauth.missing': '서버에 EasyAuth가 설치되어 있지 않습니다.',
    'name.taken': (a) =>
      `같은 이름의 Microsoft 계정이 있습니다: ${a.name}. 오프라인 플레이어로 추가하려면 서버를 시작하세요.`,
    'whitelist.absent': (a) => `${a.name} 플레이어는 화이트리스트에 없습니다.`,
    'whitelist.present': (a) => `${a.name} 플레이어는 이미 화이트리스트에 있습니다.`,
    'server.stopped': '서버가 실행 중이 아닙니다.',
    'action.unknown': '알 수 없는 작업입니다.',
    'file.write': (a) => `${a.file} 파일 쓰기 실패: ${a.detail}`,
    'control.busy': '시작, 중지 또는 다시 시작 작업이 이미 진행 중입니다.',
    'control.running': '서버가 이미 실행 중입니다.',
    'control.noStart':
      '이 서버를 시작하는 방법이 설정되어 있지 않습니다. 시스템 서비스가 없고 cosmiocraft/settings.conf의 START_COMMAND 값이 비어 있습니다.',
    'control.noRestart':
      '이 서버를 다시 시작하는 방법이 설정되어 있지 않습니다. 시스템 서비스가 없고 cosmiocraft/settings.conf의 START_COMMAND 값이 비어 있습니다.',
    'systemd.denied': (a) =>
      `systemd에서 ${a.service} 서비스의 ${a.verb} 작업을 거부했습니다. 설치 프로그램의 polkit 규칙이 이 작업을 허용합니다. 서버 가이드를 참조하세요.`,
    'systemd.failed': (a) => `systemctl ${a.verb} ${a.service} 실패: ${a.detail}`,
    'backup.busy': '백업이 이미 진행 중입니다.',
    'backup.exists': '같은 분에 만든 백업이 이미 있습니다.',
    'backup.notSaved': (a) => `서버가 저장 완료를 확인하지 않았습니다: ${a.detail}`,
    'backup.noWorld': (a) => `이름이 ${a.name}인 세계 폴더가 없습니다.`,
    'github.status': (a) => `GitHub에서 HTTP ${a.status} 응답을 반환했습니다.`,
    'github.unreachable': 'GitHub에 연결할 수 없습니다.',
  },
};
