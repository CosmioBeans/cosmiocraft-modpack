// The dashboard's texts in Simplified Chinese, as en.js has them in English. i18n.js loads one language file.
// Dates, times, durations and "3 小时前" come from the browser's Intl, in the page's locale.
// Wording: short, neutral and technical, without addressing the reader; labels over sentences.
// Punctuation is full-width (，。：（）“”), with a half-width space between Chinese and Latin words or numbers.
// Game terms follow Minecraft's zh_cn.json; the app's terms follow app/src/renderer/texts/zh-Hans.ts.
// Glossary: dashboard 管理面板; whitelist 白名单; operator 管理员; ban / unban 封禁 / 解封; kick 踢出;
//   advancement / challenge / goal 进度 / 挑战 / 目标; world 世界; backup 备份; pack 整合包; mod 模组;
//   update / repair 更新 / 修复; Check and repair (the app's tool) 检查并修复; installation (launcher) 启动配置;
//   server folder 服务器文件夹; tick 刻; lag 卡顿; Logbook 运行记录; Health 运行状况; party 队伍; quest 任务.

const num = (n) => new Intl.NumberFormat('zh-Hans').format(n);
/** "A、B 和 C": Intl's list, with a space between 和 and an item in Latin script, as in "1.2.3.4 和另外 2 个". */
const list = (items) => {
  const parts = new Intl.ListFormat('zh-Hans', { type: 'conjunction' }).formatToParts(items);
  return parts
    .map((part, i) => {
      if (part.type !== 'literal' || part.value !== '和') return part.value;
      const before = /[\x21-\x7e]$/.test(parts[i - 1]?.value ?? '') ? ' ' : '';
      const after = /^[\x21-\x7e]/.test(parts[i + 1]?.value ?? '') ? ' ' : '';
      return `${before}和${after}`;
    })
    .join('');
};

export default {
  languageName: '简体中文',
  /** For numbers, dates and lists, by Intl. */
  locale: 'zh-Hans',

  app: {
    title: '服务器管理面板',
    loading: '正在加载…',
    unreachable: '管理面板无响应，可能正在重启。',
    httpError: (status) => `管理面板返回了 HTTP ${status}。`,
  },

  login: {
    password: '密码',
    signIn: '登录',
    noPassword: '未设置管理面板密码。在服务器上的服务器文件夹中运行：',
    noPasswordService: (command) => `如果服务器以系统服务方式安装，改为以 root 身份运行 ${command}。`,
    reload: '然后刷新此页面。',
  },

  nav: {
    label: '页面',
    logbook: '运行记录',
    players: '玩家',
    console: '控制台',
    backups: '备份',
    health: '运行状况',
    attention: (n) => `${num(n)} 项需要处理`,
    language: '语言',
    signOut: '退出登录',
  },

  state: {
    running: '运行中',
    starting: '正在启动',
    stopping: '正在停止',
    stopped: '已停止',
    failed: '出错后停止',
    checking: '正在检查…',
    unreachable: '管理面板无响应',
  },

  common: {
    cancel: '取消',
    retry: '重试',
    refresh: '刷新',
    viewReport: '查看报告',
    hideReport: '隐藏报告',
    reasonPlaceholder: '原因（可选）',
    reason: '原因',
    serverReply: '服务器回复',
    times: (n) => `${num(n)} 次`,
    attempts: (n) => `尝试 ${num(n)} 次`,
    players: (n) => `${num(n)} 名玩家`,
    list,
  },

  dimensions: {
    'minecraft:overworld': '主世界',
    'minecraft:the_nether': '下界',
    'minecraft:the_end': '末地',
    'aether:the_aether': '天境',
    'deeperdarker:otherside': '幽冥',
  },

  control: {
    start: '启动',
    stop: '停止',
    restart: '重启',
    cancel: '取消',
    confirmStop: '停止服务器？',
    confirmRestart: '重启服务器？',
    warning: (seconds) => `聊天栏会提前 ${num(seconds)} 秒通知玩家。`,
    noStartAgain: '停止后，管理面板无法再次启动此服务器。',
    stoppingIn: (seconds) => `${num(seconds)} 秒后停止`,
    restartingIn: (seconds) => `${num(seconds)} 秒后重启`,
    starting: '正在启动…',
    stopping: '正在停止…',
    restarting: '正在重启…',
    failed: '上次启动、停止或重启失败：',
    // Sent to the game's chat before a stop or restart. {seconds} is replaced with the number.
    notices: {
      stopSoon: '服务器将在 {seconds} 秒后停止。',
      restartSoon: '服务器将在 {seconds} 秒后重启。',
      stopCancelled: '服务器停止已取消。',
      restartCancelled: '服务器重启已取消。',
    },
  },

  logbook: {
    title: '运行记录',
    upSince: (when) => `自 ${when} 起运行`,
    downSince: (when) => `自 ${when} 起停止`,
    slots: (count, max) => `在线玩家 ${num(count)}/${num(max)}`,
    backingUp: '正在备份',
    nextBackup: (when) => `下次备份：${when}`,

    needs: '需要处理',
    needsNone: '没有需要处理的事项。',
    online: '在线',
    onlineNone: '没有玩家在线。',
    serverStopped: '服务器已停止。',
    events: '事件',
    chat: '聊天',
    eventsNone: '暂无事件。启动、停止、玩家加入和退出以及被拒绝的连接都记录在这里。',
    earlier: '加载更早的日期',
    noEarlier: '没有更早的事件。',

    // What needs attention: a title, then details.
    refused: {
      whitelist: (name) => `${name} 被拒绝加入：不在白名单中`,
      neoforge: (name) => `${name} 被拒绝加入：缺少 NeoForge`,
      mods: (name) => `${name} 被拒绝加入：模组不匹配`,
      version: (name) => `${name} 被拒绝加入：Minecraft 版本不匹配`,
      banned: (name) => `${name} 被拒绝加入：已被封禁`,
      verify: (name) => `${name} 被拒绝加入：账户未通过验证`,
      other: (name) => `${name} 被拒绝加入`,
    },
    from: (address) => `来自 ${address}。`,
    neoforgeDetail:
      '游戏启动时未加载 NeoForge。玩家需要使用 CosmioCraft 启动配置启动游戏；启动配置缺失时，可用 CosmioCraft 应用中的“检查并修复”恢复。',
    modsDetail: (message) =>
      `客户端消息：“${message}”。在 CosmioCraft 应用中更新或修复整合包，即可使模组一致。`,
    serverMessage: (message) => `服务器消息：“${message}”`,
    verifyDetail:
      'Mojang 会话服务器未能验证该账户：可能是会话服务器不可用，也可能是离线玩家使用了某个 Microsoft 账户的名称。这类玩家可以作为离线玩家添加。',
    addToWhitelist: (name) => `将 ${name} 加入白名单`,
    unban: '解封',
    down: '服务器意外停止',
    downDetail: '通常是崩溃或断电所致。最后几行日志在“控制台”页面。',
    crash: (when, description) => `${when} 服务器崩溃${description ? `：${description}` : ''}`,
    crashMods: (mods) => `报告中提到的模组：${list(mods)}。`,
    lag: (times, seconds) => `过去 1 小时内服务器卡顿 ${times}，最长 ${seconds} 秒`,
    lagDetail: (start, stop) =>
      `卡顿时，被破坏的方块会重新出现，生物会瞬移。要查找原因，在“控制台”页面运行 ${start}，几分钟后再运行 ${stop}。`,
    disk: (free, total) => `磁盘空间不足：可用 ${free}，共 ${total}`,
    diskDetail: '世界及其备份需要预留增长空间。可优先将旧备份和崩溃报告移出服务器。',
    backupFailed: '上次世界备份失败',
    backupOld: (ago) => `最新的世界备份时间：${ago}`,
    backupNone: '尚无世界备份',
    backupDetail: '服务器运行期间，管理面板会按计划备份世界。',
    backUpNow: '立即备份',
    backupStarted: '备份已开始。完成后会显示在“备份”页面。',
    update: (latest, installed) => `CosmioCraft ${latest} 已发布（已安装：${installed}）`,
    updateDetail: (command) =>
      `用 ${command} 更新服务器，然后玩家在 CosmioCraft 应用中更新。更新内容在“运行状况”页面。`,
    rcon: 'RCON 已禁用',
    rconDetail: (command) =>
      `控制台和玩家操作需要 RCON。在服务器上的服务器文件夹中运行 ${command}，然后重启服务器。`,

    // The events list.
    joined: (name) => `${name} 加入了游戏`,
    left: (name) => `${name} 退出了游戏`,
    leftAfter: (name, duration) => `${name} 退出了游戏（在线 ${duration}）`,
    advancement: (name, title) => `${name} 取得了进度“${title}”`,
    challenge: (name, title) => `${name} 完成了挑战“${title}”`,
    goal: (name, title) => `${name} 达成了目标“${title}”`,
    command: (name, command) => `${name} 执行了 ${command}`,
    refusedEvent: (name, reason) => `${name} 被拒绝加入：${reason}`,
    reasons: {
      whitelist: '不在白名单中',
      neoforge: '缺少 NeoForge',
      mods: '模组不匹配',
      version: 'Minecraft 版本不匹配',
      banned: '已被封禁',
      verify: '账户未通过验证',
    },
    lagEvent: (seconds) => `服务器卡顿 ${seconds} 秒`,
    started: '服务器已启动',
    startedIn: (seconds) => `服务器已启动，用时 ${num(seconds)} 秒`,
    stopped: '服务器已停止',
    stoppedUnexpectedly: '服务器意外停止',
    crashed: '服务器崩溃',
    scanner: (count, addresses) =>
      `${num(count)} 个非 Minecraft 连接${addresses ? `，来自 ${addresses}` : ''}（互联网扫描）`,
    andMore: (n) => `另外 ${num(n)} 个`,
    dashboard: {
      added: (name) => `已将 ${name} 加入白名单`,
      addedOffline: (name) => `已将 ${name} 作为离线玩家加入白名单`,
      removed: (name) => `已将 ${name} 移出白名单`,
      op: (name) => `已将 ${name} 设为服务器管理员`,
      deop: (name) => `已撤销 ${name} 的管理员权限`,
      kick: (name) => `已踢出 ${name}`,
      ban: (name) => `已封禁 ${name}`,
      pardon: (name) => `已解封 ${name}`,
      passwordCleared: (name) => `已清除 ${name} 的密码`,
      backup: (file) => `已创建世界备份：${file}`,
      backupFailed: (problem) => `世界备份失败：${problem}`,
      started: '已从管理面板启动服务器',
      stopped: '已从管理面板停止服务器',
      restarted: '已从管理面板重启服务器',
    },
  },

  players: {
    title: '玩家',
    onWhitelist: (n) => `白名单：${num(n)} 名玩家`,
    whitelistOff: '白名单已关闭：任何知道地址的玩家都可以加入',
    onlineNow: (n) => `在线：${num(n)} 名玩家`,
    serverStopped: '服务器已停止',

    add: '加入白名单',
    name: '玩家名',
    account: '账户',
    microsoft: 'Microsoft 账户',
    offline: '离线（EasyAuth）',
    addButton: '添加',
    nameRule: 'Minecraft 名称由 3 到 16 个字母、数字或下划线组成。',
    offlineHint: (register, login) =>
      `离线玩家首次加入时用 ${register} 设置密码，之后用 ${login} 登录。`,

    whitelist: '白名单',
    whitelistEmpty: '白名单为空。',
    columns: { name: '名称', status: '状态', played: '游戏时长', account: '账户', party: '队伍' },
    operator: '管理员',
    banned: '已封禁',
    onlineIn: (place) => `在线（${place}）`,
    online: '在线',
    neverJoined: '从未加入',
    accountMicrosoft: 'Microsoft',
    accountOffline: '离线',

    stats: {
      played: '游戏时长',
      distance: '移动距离',
      mobKills: '生物击杀数',
      playerKills: '玩家击杀数',
      deaths: '死亡次数',
    },
    noStats: '暂无统计信息。',
    position: '位置',
    lastPosition: '最后位置',
    ban: '封禁',
    banEntry: '封禁',
    banReason: (reason) => `原因：${reason}`,
    banUntil: (until) => `到期：${until}`,
    kick: '踢出',
    makeOperator: '设为管理员',
    removeOperator: '撤销管理员',
    unban: '解封',
    clearPassword: '清除密码',
    remove: '移出白名单',
    confirmKick: (name) => `踢出 ${name}？`,
    confirmBan: (name) => `封禁 ${name}？`,
    confirmClear: (name) => `清除 ${name} 的密码？该玩家下次加入时需用 /register 设置新密码。`,
    confirmRemove: (name) => `将 ${name} 移出白名单？重新加入白名单之前，该玩家无法加入服务器。`,
    clear: '清除',
    removeConfirm: '移出',
    stoppedNote: '服务器停止时，只能将玩家移出白名单。',

    done: {
      'whitelist.added': (name) => `已将 ${name} 加入白名单。`,
      'whitelist.addedOnStart': (name) => `已将 ${name} 加入白名单。服务器启动后生效。`,
      'whitelist.addedOffline': (name) =>
        `已将 ${name} 作为离线玩家加入白名单。首次加入：/register <密码> <密码>。`,
      'whitelist.addedOfflineMarked': (name) =>
        `已将 ${name} 添加为离线玩家。由于存在同名的 Microsoft 账户，EasyAuth 现在将该玩家视为离线玩家。首次加入：/register <密码> <密码>。`,
      'whitelist.addedOfflineOnStart': (name) =>
        `已将 ${name} 作为离线玩家加入白名单。服务器启动后生效。`,
      'whitelist.removed': (name) => `已将 ${name} 移出白名单。`,
      'player.op': (name) => `已将 ${name} 设为服务器管理员。`,
      'player.deop': (name) => `${name} 不再是服务器管理员。`,
      'player.kick': (name) => `已踢出 ${name}。`,
      'player.ban': (name) => `已封禁 ${name}。`,
      'player.pardon': (name) => `已解封 ${name}。`,
      'player.passwordCleared': (name) => `已清除 ${name} 的密码。该玩家需用 /register 设置新密码。`,
    },

    former: '以前的玩家',
    formerHint: '曾在此服务器上游玩，已不在白名单中。',
    lastSeen: (ago) => `最后在线：${ago}`,
    addAgain: '重新添加',

    quests: '任务进度',
    questsSize: (quests, chapters) => `${num(chapters)} 个章节，共 ${num(quests)} 个任务`,
    questsShared: '队伍成员共享进度。',
    noQuestBook: '此服务器没有任务书。',
    noQuests: '尚未完成任何任务。',
    solo: '单人',
    progress: (done, total) => `${num(done)} / ${num(total)}`,
    percentDone: (percent) => `已完成 ${num(percent)}%`,
    byChapter: '按章节',
  },

  console: {
    title: '控制台',
    filters: '显示',
    all: '全部',
    problems: '警告和错误',
    chat: '聊天',
    find: '筛选',
    findLabel: '筛选日志',
    log: '服务器日志',
    lines: (n) => `${num(n)} 行`,
    empty: '日志为空。服务器启动后开始记录。',
    noMatch: (count, query) => `最近 ${num(count)} 行中没有包含“${query}”的行。`,
    noProblems: '服务器启动以来没有警告或错误。',
    noChat: '服务器启动以来没有聊天消息。',
    command: '命令',
    placeholder: '命令，不带斜杠',
    send: '发送',
    you: '已发送',
    noAnswer: '无输出。许多命令不会在此输出内容，其效果显示在日志中。',
    confirmStop:
      'stop 会立即关闭服务器，不会提前通知玩家。“运行记录”页面上的“停止”会给玩家留出提醒时间。',
    stopNow: '立即停止',
    rconOff: (command) => `命令需要 RCON，但 RCON 已禁用。在服务器上的服务器文件夹中运行 ${command}，然后重启服务器。`,
    stopped: '服务器已停止。服务器运行时才能使用命令。',
  },

  backups: {
    title: '备份',
    backUpNow: '立即备份',
    backingUp: '正在备份…',
    schedule: (hours, keep) => `服务器运行期间每 ${num(hours)} 小时备份一次，保留最新的 ${num(keep)} 个`,
    next: (when) => `下次：${when}`,
    scheduleOff: (setting, file) => `定时备份已关闭（${file} 中的 ${setting}）。`,
    busy: '正在备份。服务器继续运行；复制完成前暂停保存。',
    failed: (problem) => `上次备份失败：${problem}`,

    world: '世界备份',
    worldEmpty: '尚无世界备份。',
    folder: (folder) => `文件夹：${folder}`,
    inServerFolder: '位于服务器文件夹中',
    columns: { made: '创建时间', size: '大小', file: '文件', update: '更新', folder: '文件夹' },
    download: '下载',

    updates: '更新备份',
    updatesHint: '每次更新前，更新程序会把要替换的所有文件保存到以更新时间命名的文件夹中。更新从不涉及世界。',
    updatesEmpty: '尚无更新。',

    restore: '恢复备份',
    stepStop: '停止服务器：使用“运行记录”页面上的“停止”。',
    stepStopService: (command) => `停止服务器：使用“运行记录”页面上的“停止”，或运行 ${command}。`,
    stepMove: (command) => `在服务器文件夹中，将当前世界移开：${command}`,
    stepExtract: (command) =>
      `在服务器文件夹中解压备份：${command}。这会恢复世界、server.properties、白名单、管理员和封禁列表。`,
    stepStart: (folder) => `启动服务器并检查世界，然后删除 ${folder}。`,
    checksum: (file) => `每个备份旁边都有一个 ${file} 文件。`,
    checksumWindows: (command) => `要验证下载的副本，将其与 ${command} 的结果比较。`,
    checksumUnix: (command) => `要验证备份，在其所在文件夹中运行 ${command}。`,
  },

  health: {
    title: '运行状况',
    keepingUp: (tps, ms) => `${tps} TPS，每刻 ${ms}`,
    withinBudget: '未超过 50 毫秒上限',
    overBudget: '超过 50 毫秒上限',
    noTicks: '没有每刻耗时数据：管理面板通过 neoforge tps 读取该数据，这需要 RCON。',
    stopped: '服务器已停止。图表显示过去 24 小时的数据。',

    dimensions: '各维度每刻耗时',
    columns: {
      dimension: '维度',
      mspt: '每刻耗时',
      tps: 'TPS',
      hour: '时段',
      peakPlayers: '在线峰值',
      slowest: '最慢一刻',
      source: '来源',
      warnings: '警告',
      errors: '错误',
      latest: '最近一次',
    },

    day: '过去 24 小时',
    noLag: '过去 24 小时内没有卡顿',
    lagSummary: (times, seconds, when) => `卡顿 ${times}，最长 ${seconds} 秒，最近一次：${when}`,
    playersChart: '在线玩家',
    tickChart: '每刻耗时',
    budget: '50 毫秒上限',
    chartEmpty: '暂无采样。服务器运行期间，管理面板每分钟记录一次。',
    chartKeys: '使用方向键浏览各个读数。',
    perTick: (ms) => `每刻 ${ms}`,
    hourly: '每小时数据表',

    machine: '主机',
    memory: '内存',
    memoryServer: (used, heap) => (heap ? `服务器 ${used}（堆上限 ${heap}）` : `服务器 ${used}`),
    memoryMachine: (free, total) => `主机可用 ${free}，共 ${total}`,
    processor: '处理器',
    cores: (n) => `${num(n)} 核`,
    cpuServer: (percent) => `服务器 ${percent}`,
    cpuMachine: (percent) => `主机 ${percent}`,
    disk: '磁盘',
    diskFree: (free, total) => `可用 ${free}，共 ${total}（服务器文件夹）`,
    process: '服务器进程',
    processStarted: (when) => `启动于 ${when}`,
    system: '系统',

    crashes: '崩溃报告',
    crashesNone: '没有崩溃报告。',
    crashMods: (mods) => `涉及的模组：${list(mods)}`,

    problems: '按来源统计的警告和错误',
    problemsSince: '自上次启动以来',
    problemsNone: '服务器启动以来没有。',

    pack: '整合包',
    installed: (name, version) => `${name} ${version}`,
    unknownVersion: (name) => `${name}，版本未知`,
    minecraft: (version) => `Minecraft ${version}`,
    neoforge: (version) => `NeoForge ${version}`,
    available: (version, ago) => `${version} 已发布${ago ? `（${ago}）` : ''}。`,
    updateHow: (command) => `用 ${command} 更新服务器，然后玩家在 CosmioCraft 应用中更新。`,
    notes: '更新内容',
    upToDate: '已是最新版本。',
    checkFailed: (problem) => `检查更新失败：${problem}`,
  },

  // Errors from the dashboard, by their code. args holds the values named in each.
  problems: {
    io: (a) => a.detail,
    internal: (a) => `内部错误：${a.detail}`,
    interrupted: '已中断。',
    'request.origin': '请求并非来自管理面板页面。',
    'request.incomplete': '请求需要包含名称和操作。',
    'request.json': '请求必须为 JSON 格式。',
    'request.large': '请求过大。',
    'request.route': (a) => `未知请求：${a.route}`,
    'login.required': '会话已过期，需要重新登录。',
    'login.wait': (a) => `失败次数过多。${a.seconds} 秒后可重试。`,
    'login.noPassword': '未设置管理面板密码。',
    'login.wrong': '密码错误。',
    'crash.missing': '未找到崩溃报告。',
    'backup.missing': '未找到备份。',
    'command.empty': '未输入命令。',
    'command.tooLong': '命令超过了 RCON 的 1446 字节上限。',
    'command.failed': (a) => `命令执行失败：${a.detail}`,
    'rcon.noAnswer': (a) => `RCON 无响应：${a.detail}`,
    'rcon.off': 'server.properties 中已禁用 RCON。',
    'rcon.closed': 'RCON 不可用：服务器已停止或仍在启动中。',
    'rcon.password': '服务器拒绝了 server.properties 中的 RCON 密码。',
    'name.invalid': 'Minecraft 名称由 3 到 16 个字母、数字或下划线组成。',
    'account.missing': (a) => `没有名为 ${a.name} 的 Microsoft 账户。要添加没有 Microsoft 账户的玩家，选择“离线”。`,
    'lookup.status': (a) => `Mojang 名称查询返回了 HTTP ${a.status}。可稍后重试。`,
    'lookup.unreachable': (a) => `无法连接 Mojang 名称查询服务：${a.detail}`,
    'easyauth.missing': '服务器上未安装 EasyAuth。',
    'name.taken': (a) => `${a.name} 也是某个 Microsoft 账户的名称。启动服务器后才能将其作为离线玩家添加。`,
    'whitelist.absent': (a) => `${a.name} 不在白名单中。`,
    'whitelist.present': (a) => `${a.name} 已在白名单中。`,
    'server.stopped': '服务器未运行。',
    'action.unknown': '未知操作。',
    'file.write': (a) => `写入 ${a.file} 失败：${a.detail}`,
    'control.busy': '已有启动、停止或重启操作正在进行。',
    'control.running': '服务器已在运行。',
    'control.noStart':
      '未配置此服务器的启动方式：没有系统服务，且 cosmiocraft/settings.conf 中的 START_COMMAND 为空。',
    'control.noRestart':
      '未配置此服务器的再次启动方式：没有系统服务，且 cosmiocraft/settings.conf 中的 START_COMMAND 为空。',
    'systemd.denied': (a) => `systemd 拒绝了对 ${a.service} 执行 ${a.verb}。安装程序的 polkit 规则允许此操作，详见服务器指南。`,
    'systemd.failed': (a) => `systemctl ${a.verb} ${a.service} 失败：${a.detail}`,
    'backup.busy': '已有备份正在进行。',
    'backup.exists': '同一分钟内的备份已存在。',
    'backup.notSaved': (a) => `服务器未确认保存：${a.detail}`,
    'backup.noWorld': (a) => `没有名为 ${a.name} 的世界文件夹。`,
    'github.status': (a) => `GitHub 返回了 HTTP ${a.status}。`,
    'github.unreachable': '无法连接 GitHub。',
  },
};
