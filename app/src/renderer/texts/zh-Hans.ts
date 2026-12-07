// Every text a player sees, in Simplified Chinese, as en.ts has them in English.
// Style: neutral and technical, impersonal: no 你 and no 请. Instructions are plain imperatives ("检查网络连接后重试");
// a bare "Retry." becomes "可重试". Labels over sentences; headings are labels, not questions.
// Game terms follow Minecraft's zh_cn.json; UI conventions follow Microsoft's Simplified Chinese style guide.
// Punctuation is full-width (，。；、：？（）) as in Minecraft's zh_cn.json, with a half-width space between Chinese
// and Latin words or numbers ("安装 NeoForge", "3 个文件", "12 MB").
// Glossary (keep later texts consistent with it; the server dashboard's texts use the same words):
//   pack: 整合包 (the modpack; never 包 alone, which reads as a resource pack)
//   mod: 模组 (the Chinese community's word, also NeoForge's); optional mods, the "extras": 可选模组
//   launcher: 启动器 (Minecraft Launcher and SKlauncher stay in Latin script)
//   installation (in the Minecraft Launcher): 启动配置; profile (SKlauncher): 配置; instance (Prism, MultiMC): 实例
//   game folder: 游戏文件夹; the backups folder keeps its real name: backups 文件夹
//   world: 世界; server: 服务器; server address: 服务器地址; screenshot: 截图 (all Minecraft's)
//   game session: 游戏会话; game log excerpt: 游戏日志摘录
//   key: 按键 (键 in short phrases); key bindings: 按键绑定; not set: 未指定 (Minecraft's word for an unbound key)
//   pack default (key): 整合包默认按键
//   Controls page: 按键控制 (Minecraft's name for its own Controls screen)
//   Video Settings: 视频设置; render distance: 渲染距离 (Minecraft)
//   graphics level: 画质 (低/中/高), the app's own preset; Minecraft's 图像品质 is a single game option
//   crash: 崩溃; memory: 内存; computer: 电脑; shaders: 光影 (what players call them)
//   install / update / repair / uninstall / reinstall: 安装 / 更新 / 修复 / 卸载 / 重新安装
//   Check and repair: 检查并修复; Clean reinstall: 全新重装; Problem report: 问题报告; Create report: 创建报告
//   Maintenance (settings section): 维护
//   the server operator: 服务器管理员 (the person who runs the server)
//   Retry (button): 重试; Select: 选择; Play (the launcher's button): 开始游戏
//   Names of pages, buttons and sections inside a sentence go in “”, exactly as the page or button says:
//   在“帮助”页使用“检查并修复”.
import type { Texts } from './en.ts';

/** "A、B 和 C": Intl's list, with a space around 和 since the names are mod names in Latin script. */
const list = (names: string[]) =>
  new Intl.ListFormat('zh-Hans', { type: 'conjunction' })
    .formatToParts(names)
    .map((part) => (part.type === 'literal' && part.value === '和' ? ' 和 ' : part.value))
    .join('');
/** Whole megabytes, at least 1: a size the screen can't read shows as 1 MB, never as NaN. */
const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1024 / 1024) || 1);
/** Names of things in the game or the app, quoted as a sentence quotes them. */
const quoted = (names: string[]) => names.map((name) => `“${name}”`).join('、');

const launcher: Texts['launcher'] = {
  official: 'Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: '启动器',
};

export const zhHans: Texts = {
  languageName: '简体中文',
  locale: 'zh-Hans',
  startFailed: 'CosmioCraft 无法启动。关闭应用后重新打开。',

  nav: {
    label: '页面',
    home: '主页',
    controls: '按键控制',
    extras: '可选模组与画质',
    settings: '设置',
    help: '帮助',
  },

  problems: {
    'game-running': 'Minecraft 正在运行。先关闭游戏：游戏关闭时会覆盖自身设置。',
    'launcher-running': '启动器正在运行。先关闭启动器：启动器关闭时会覆盖自身设置。',
    busy: '安装或更新正在进行，需等待其完成。',
    'not-installed': '此游戏文件夹中未安装整合包。',
    offline: '无法连接 GitHub。检查网络连接后重试。',
    damaged: '下载的文件多次损坏。稍后重试。',
    'read-only': '游戏文件夹无法修改。检查其是否设为只读。',
    'disk-full': '磁盘已满。释放部分空间后重试。',
    disk: '游戏文件夹中的某个文件无法修改，可重试。',
    cancelled: '已停止。未做任何更改。',
    'no-minecraft-folder': '此电脑上尚未启动过 Minecraft。打开一次启动器并登录，然后重试。',
    'launcher-not-set-up': 'Minecraft Launcher 尚未完成初始设置。打开一次、登录后关闭，然后重试。',
    'launcher-file': '无法读取或修改启动器的启动配置列表。关闭启动器后重试。',
    'missing-requirement': '所选的一个可选模组依赖另一个可选模组。两个都选，或都不选。',
    'not-enough-space': '磁盘空间不足，无法安装整合包。释放部分空间后重试。',
    'java-download': '无法下载 NeoForge 安装程序所需的 Java 21。检查网络连接后重试。',
    neoforge: 'NeoForge 安装程序运行失败。重试；如果再次失败，在“帮助”页创建问题报告。',
    'shared-folder':
      '游戏文件夹中还包含 Minecraft 自身的文件，无法整体移开。改用“帮助”页的“检查并修复”。',
    'reinstall-stuck': '重新安装失败，原游戏文件夹也未能恢复。数据没有丢失：该文件夹列在下方。',
    'reinstall-copy-back':
      '整合包已重新安装，但部分文件未能复制回来。这些文件全部保留在下方列出的原游戏文件夹中。',
    unknown: '发生意外错误。重试；如果问题仍然存在，在“帮助”页创建问题报告。',
  },

  sidebar: {
    packVersion: (version) => `整合包 ${version}`,
    appVersion: (version) => `应用 ${version}`,
  },

  appUpdate: {
    ready: (version) => `应用 ${version} 已可安装。`,
    restart: '重启以更新',
    out: (version) => `应用 ${version} 已发布。`,
    download: '下载',
  },

  launcher,

  keyNames: {
    notSet: '未指定',
    words: {
      space: '空格',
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
      up: '上方向键',
      down: '下方向键',
      left: '左方向键',
      right: '右方向键',
      'caps.lock': 'Caps Lock',
      'num.lock': 'Num Lock',
      'scroll.lock': 'Scroll Lock',
      'print.screen': 'Print Screen',
      pause: 'Pause',
      menu: '菜单',
      'left.shift': '左 Shift',
      'right.shift': '右 Shift',
      'left.control': '左 Ctrl',
      'right.control': '右 Ctrl',
      'left.alt': '左 Alt',
      'right.alt': '右 Alt',
      // The Windows key, which is Command on a Mac and Super on Linux.
      'left.win': '左 Win/Cmd',
      'right.win': '右 Win/Cmd',
      // Minecraft's zh_cn.json leaves these two in English too.
      'world.1': 'World 1',
      'world.2': 'World 2',
      'keypad.add': '小键盘 +',
      'keypad.subtract': '小键盘 -',
      'keypad.multiply': '小键盘 *',
      'keypad.divide': '小键盘 /',
      'keypad.decimal': '小键盘 .',
      'keypad.enter': '小键盘 Enter',
      'keypad.equal': '小键盘 =',
    },
    mouse: {
      left: '左键',
      right: '右键',
      middle: '中键',
      '4': '鼠标按键 4（后退）',
      '5': '鼠标按键 5（前进）',
      '6': '鼠标按键 6',
      '7': '鼠标按键 7',
      '8': '鼠标按键 8',
    },
    keypad: (key) => `小键盘 ${key}`,
    numbered: (n) => `按键 ${n}`,
    mouseButton: (n) => `鼠标按键 ${n}`,
    modifiers: { alt: 'Alt', control: 'Ctrl', shift: 'Shift' },
  },

  gameActions: {
    names: {
      'key.forward': '向前移动',
      'key.back': '向后移动',
      'key.left': '向左移动',
      'key.right': '向右移动',
      'key.jump': '跳跃',
      'key.sneak': '潜行',
      'key.sprint': '疾跑',
      'key.attack': '攻击/摧毁',
      'key.use': '使用物品/放置方块',
      'key.pickItem': '选取方块',
      'key.inventory': '开启/关闭物品栏',
      'key.drop': '丢弃所选物品',
      'key.swapOffhand': '与副手交换物品',
      'key.chat': '打开聊天栏',
      'key.command': '输入命令',
      'key.playerlist': '显示玩家列表',
      'key.screenshot': '截图',
      'key.togglePerspective': '切换视角',
      'key.smoothCamera': '切换电影视角',
      'key.fullscreen': '切换全屏显示',
      'key.spectatorOutlines': '高亮玩家',
      'key.advancements': '进度',
      'key.socialInteractions': '社交屏幕',
      'key.saveToolbarActivator': '保存快捷栏',
      'key.loadToolbarActivator': '加载快捷栏',
    },
    hotbar: (slot) => `快捷栏 ${slot}`,
  },

  home: {
    checking: '正在检查整合包',
    failed: '整合包检查失败',
    failedLead: '无法读取游戏文件夹。',
    tryAgain: '重试',
    title: {
      ready: '可以开始游戏',
      update: '有可用更新',
      'not-installed': '未安装',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} 已安装。要开始游戏，在启动器中启动其实例。`
        : `CosmioCraft ${version} 已安装。要开始游戏，打开 ${launcher[name ?? 'official']}，选择 CosmioCraft，然后按“开始游戏”。`,
    updateLead: (installed, latest) =>
      `CosmioCraft ${latest} 已发布（已安装：${installed}）。服务器可能拒绝旧版整合包。`,
    notInstalledLead:
      '整合包安装到现有的 Minecraft 启动器中。安装需要几分钟；现有的世界和设置不受影响。',
    setUp: '开始设置',
    updateNow: '立即更新',
    crashed: '上次游戏会话崩溃。',
    seeWhy: '查看详情',
    offline: '无法连接 GitHub；可能有更新的整合包。',
    noRelease: 'GitHub 上尚无整合包发布版本。',
    whatsNew: (version) => `${version} 中的更改`,
    moreChanges: (n) => `发布页面上还有 ${n} 项更改`,
    allReleases: '所有版本',
  },

  controls: {
    title: '按键控制',
    loading: '正在读取按键绑定',
    failed: '无法读取按键绑定。',
    tryAgain: '重试',
    notInstalled: '整合包自带按键布局。先在“主页”安装整合包。',
    noPackData: '无法从 GitHub 下载整合包的按键布局。检查网络连接后重试。',
    notPlayed: '尚未用此整合包启动过游戏。以下为默认按键。',
    allPack: '所有按键与整合包布局一致。',
    yours: (n) => `${n} 个按键与整合包布局不同。`,
    clashes: (n) => `${n} 个按键同时绑定了两个操作。`,
    reset: '将所有按键重置为整合包布局',
    resetQuestion:
      '所有按键将恢复为整合包布局，包括已更改的按键。当前设置的副本会保存到游戏文件夹的 backups 文件夹中。',
    resetConfirm: '重置按键',
    cancel: '取消',
    resetDone: '按键已重置为整合包布局。下次启动游戏时生效。',
    groups: '按键分组',
    allGroups: '所有按键',
    find: '查找按键',
    findHint: '名称或按键，例如 Alt+J',
    count: (n) => `${n} 个按键`,
    noMatch: (query) => `没有与“${query}”匹配的按键。`,
    notSet: '未指定',
    packKey: (name) => `整合包默认：${name}。`,
    usePackKey: '使用整合包默认按键',
    sameKeyAs: (labels) => `与${quoted(labels)}使用同一按键。`,
  },

  install: {
    preparing: '正在检查所需更改',
    steps: {
      'pack-data': '正在下载整合包数据',
      checking: '正在检查文件',
      java: '正在下载 Java 21',
      neoforge: '正在安装 NeoForge',
      mods: '正在下载模组',
      settings: '正在应用按键和设置',
      profile: '正在将 CosmioCraft 添加到启动器',
      moving: '正在移动旧文件',
      removing: '正在移除文件',
    },
    filesDone: (done, total) => `${done}/${total} 个文件`,
    bytesDone: (done, total) => `${mb(done)}/${mb(total)} MB`,
    stop: '停止',
    download: (files, bytes) => `需下载 ${files} 个文件（${mb(bytes)} MB）。`,
    nothingToDownload: '所有文件均已存在。',
    javaToo: 'NeoForge 安装程序需要 Java 21，也会一并下载（约 50 MB）。',
    neoForgeToo: 'NeoForge 也会一并添加到启动器。',
    moveOld: (n) => `${n} 个旧的整合包文件将移到备份文件夹。`,
    foreign: (n) => `将此文件夹中另外 ${n} 个模组文件移到备份文件夹，使游戏只加载整合包。`,
    newExtras: '新的可选模组',
    extras: '可选模组',
    needs: (names) => `需要 ${list(names)}。`,
    noLauncherFolder: '此电脑上尚未启动过 Minecraft。打开一次启动器并登录，然后返回此处。',
    launcherNotSetUp: 'Minecraft Launcher 尚未完成初始设置。打开一次、登录后关闭，然后返回此处。',
    missing: (names) => `${list(names)} 依赖另一个可选模组。两个都选，或都不选。`,
    space: (need, free) => `整合包需要此磁盘上 ${mb(need)} MB 的空间；可用空间为 ${mb(free)} MB。`,
    start: {
      install: '安装',
      update: '更新',
      repair: '修复',
    },
    cancel: '取消',
    tryAgain: '重试',
    installed: (version) => `CosmioCraft ${version} 已安装。`,
    updated: (version) => `已更新到 CosmioCraft ${version}。`,
    repaired: (n) =>
      n === 0 ? '所有整合包文件均完好，无需修复。' : `已恢复 ${n} 个缺失或损坏的文件。`,
    extrasDone: '已保存。可选模组的更改在下次启动游戏时生效。',
    theirs: (n) => `${n} 个不属于整合包的模组保留在原处。`,
  },

  setup: {
    steps: { launcher: '启动器', server: '服务器', install: '安装' },
    stepsLabel: '设置步骤',
    looking: '正在查找启动器',
    launcherTitle: 'Minecraft 启动器',
    launcherLead: 'CosmioCraft 将整合包安装到现有的启动器中。登录和启动游戏仍在该启动器中进行。',
    launcherLabel: '启动器',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: '其他启动器',
    },
    foundAt: (folder) => `已找到。游戏文件夹：${folder}`,
    found: '已在此电脑上找到',
    notFound: '未在此电脑上找到',
    otherDetail:
      'Prism、CurseForge、MultiMC 或其他启动器：选择其实例文件夹，CosmioCraft 会将整合包安装到该文件夹。',
    noneFound: {
      before: '此电脑上未找到启动器。从 ',
      link: 'minecraft.net',
      after: ' 安装 Minecraft Launcher 后返回此处，或选择其他启动器的文件夹。',
    },
    notThere: (name) => `此电脑上未安装 ${name}。先安装，或选择其他启动器。`,
    ownProfile: '整合包使用单独的启动配置或实例。其他世界、整合包和设置保持不变。',
    pickFolder: '选择实例文件夹',
    pickAnother: '选择其他文件夹',
    picked: (folder) => `安装位置：${folder}`,
    instances: '在此电脑上找到的实例：',
    folderProblems: {
      'not-found': '该文件夹不存在。',
      'not-a-folder': '该路径是文件，不是文件夹。',
      'not-absolute': '该路径不是完整的文件夹路径。',
      empty: '未选择文件夹。',
    },
    needFolder: '先选择实例文件夹。',
    continue: '继续',
    back: '返回',
    serverTitle: '服务器',
    serverSet: (address) => `“主页”会显示 ${address} 的状态。`,
    skip: '跳过',
    installTitle: '安装',
    installLead: '选择可选模组，然后安装。安装需要几分钟。',
    goHome: '前往主页',
  },

  extras: {
    title: '可选模组与画质',
    loading: '正在读取视频设置',
    failed: '无法读取视频设置。',
    tryAgain: '重试',
    notInstalled: '先在“主页”安装整合包。之后可在此设置画质等级。',
    graphics: '画质',
    level: '画质等级',
    levels: { low: '低', medium: '中', high: '高' },
    levelNotes: {
      low: '适合较旧的笔记本电脑：视野较近，树叶简化，没有云和阴影。',
      medium: '适合大多数电脑：服务器的完整视野，帧率稳定。',
      high: '适合游戏电脑：视野很远，3D 云，所有特效。',
    },
    ownMix:
      '当前使用自定义视频设置。选择画质等级会替换渲染距离、树叶、粒子效果、阴影、云和光照设置。',
    suits: (level) => `此电脑的推荐画质：“${level}”。各项设置仍可在游戏的“视频设置”中单独调整。`,
    apply: '应用',
    undo: '撤销',
    saving: '正在保存',
    saved: '已保存。下次启动游戏时生效。',
    mods: '可选模组',
    modsFailed: '无法读取可选模组。',
    modsOffline: '无法从 GitHub 下载整合包的可选模组列表。检查网络连接。',
    applyMods: (n) => `应用 ${n} 项更改`,
  },

  settings: {
    title: '设置',
    game: '游戏',
    launcher: '启动器',
    launcherNames: {
      official: 'Minecraft Launcher，启动配置“CosmioCraft”',
      sklauncher: 'SKlauncher，配置“CosmioCraft”',
      other: '其他启动器，使用专用的 CosmioCraft 实例',
    },
    noLauncher: '未选择。安装整合包时会询问。',
    gameFolder: '游戏文件夹',
    noGameFolder: '无。安装整合包时会创建。',
    openFolder: '打开文件夹',
    opened: {
      windows: '已在文件资源管理器中打开。',
      mac: '已在 Finder 中打开。',
      linux: '已在文件管理器中打开。',
    },
    memory: '游戏内存',
    memoryLoading: '正在读取启动器设置',
    gb: (gb) => `${gb} GB`,
    memoryRight: (computerGb) => `此电脑上此整合包的推荐值（已安装 ${computerGb} GB 内存）。`,
    memoryLow: '对此整合包来说太少：游戏可能卡顿或崩溃。',
    memoryHigh: '超出整合包的需要；留给其他程序的内存会减少。',
    memoryElsewhere: (gb, computerGb) =>
      `在启动器中为 CosmioCraft 实例设置。推荐：${gb} GB（此电脑有 ${computerGb} GB）。`,
    memoryNoProfile: '启动器中尚无 CosmioCraft 启动配置。安装整合包时会创建。',
    save: '保存',
    saving: '正在保存',
    undo: '撤销',
    memorySaved: (gb) => `已保存。游戏从下次启动起使用 ${gb} GB。`,
    server: '服务器',
    serverAddress: '服务器地址',
    noServer: '未设置。地址由服务器管理员提供。',
    change: '更改',
    app: '应用',
    language: '语言',
    version: '版本',
    fix: '维护',
    cleanup: {
      name: '清理旧文件',
      about:
        '查找以前安装留下的文件：下载过的发布文件、辅助脚本、临时文件、旧的 PowerShell 菜单，以及启动器中多余的启动配置。',
      look: '查找',
      looking: '正在查找',
      nothing: '未找到遗留文件。',
      found: (n) => `找到 ${n} 项遗留内容。`,
      kinds: {
        'release-download': '下载过的发布文件',
        'helper-script': '辅助脚本',
        'temp-files': '临时文件',
        'old-menu': '旧的 PowerShell 菜单',
        'launcher-profile': '启动器中的启动配置',
        'other-game-folder': '其他游戏文件夹',
      },
      worlds: (n) => `包含 ${n} 个世界`,
      folderWarning: '移除所选游戏文件夹时，其中的世界和截图也会一并移除。',
      move: {
        windows: '将所选项移到回收站',
        mac: '将所选项移到废纸篓',
        linux: '将所选项移到废纸篓',
      },
      moving: '正在移除',
      removed: (n) => `已移除 ${n} 项。`,
      failed: (names) => `无法移除 ${list(names)}。关闭正在使用它的程序后重试。`,
    },
    reinstall: {
      name: '全新重装',
      about:
        '用于“检查并修复”无法修复的安装。游戏文件夹会先移开，整合包重新安装，然后恢复世界、截图、设置和按键。',
      notInstalled: '整合包未安装。',
      sharedFolder:
        '游戏文件夹中还包含 Minecraft 自身的文件，无法整体移开。“帮助”页的“检查并修复”可修复整合包文件。',
      start: '重新安装',
      question:
        '从头重新安装 CosmioCraft？所有模组会重新下载，需要几分钟。先关闭 Minecraft 和启动器。',
      confirm: '重新安装',
      cancel: '取消',
      stop: '停止',
      done: (version) => `CosmioCraft ${version} 已重新安装；世界、截图、设置和按键均已恢复。`,
      checkFirst: '原游戏文件夹会保留。启动一次游戏并检查世界后，再将其移除。',
      oldFolders: (n) => `全新重装留下的 ${n} 个原游戏文件夹仍然存在：`,
      show: '在文件夹中显示',
      remove: {
        windows: '移到回收站',
        mac: '移到废纸篓',
        linux: '移到废纸篓',
      },
      removing: '正在移动',
    },
    uninstall: {
      name: '卸载 CosmioCraft',
      about:
        '从此电脑上移除整合包：其模组和启动器中的启动配置。Minecraft、其他启动配置和 NeoForge 保留。',
      notInstalled: '整合包未安装。',
      start: '卸载',
      question: '卸载 CosmioCraft？除非手动删除，世界会保留在游戏文件夹中。',
      folderToo: {
        windows: '同时将整个游戏文件夹移到回收站。世界、截图和设置会先移到“文档”文件夹。',
        mac: '同时将整个游戏文件夹移到废纸篓。世界、截图和设置会先移到“文档”文件夹。',
        linux: '同时将整个游戏文件夹移到废纸篓。世界、截图和设置会先移到“文档”文件夹。',
      },
      confirm: '卸载',
      cancel: '取消',
      working: '正在卸载',
      done: 'CosmioCraft 已卸载。',
      worldsStay: '世界保留在游戏文件夹中。',
      keptIn: (path) => `世界、截图和设置已移到 ${path}。`,
      folderLeft: (path) => `游戏文件夹无法移除，仍位于 ${path}。`,
      modsLeft: (path) => `整合包的模组无法移除，仍位于 ${path}。`,
    },
  },

  help: {
    title: '帮助',
    loading: '正在读取上次游戏会话',
    failed: '无法读取上次游戏会话。',
    tryAgain: '重试',
    notInstalled: '安装整合包后，此页面会显示游戏崩溃的原因。',
    neverPlayed: '尚未用此整合包启动过游戏。此页面会显示崩溃的原因。',
    normal: '上次游戏会话正常结束。',
    running: '游戏似乎正在运行。',
    unfinished: '上次游戏会话未正常关闭：游戏卡住后被强制结束，或电脑已关机。',
    crashed: '上次游戏会话崩溃',
    today: (time) => `今天 ${time}`,
    yesterday: (time) => `昨天 ${time}`,
    cause: {
      outOfMemory: (gb) => `Minecraft 内存不足：整合包需要的内存超过分配的 ${gb} GB。`,
      outOfMemoryUnknown: 'Minecraft 内存不足：整合包需要的内存超过分配量。',
      computerOutOfMemory: '游戏运行时电脑内存不足。游戏前关闭其他程序，例如网页浏览器。',
      modMissing: (names) => `模组缺失，或其版本被其他模组拒绝：${list(names)}。`,
      modLoadingFailed: (names) =>
        names.length === 0 ? 'NeoForge 无法加载模组。' : `NeoForge 无法加载 ${list(names)}。`,
      modFilesHint: '常见原因：文件损坏，或手动添加的模组与整合包的版本不匹配。',
      wrongJava: (found, needed) => `游戏使用 Java ${found} 启动；整合包需要 Java ${needed}。`,
      wrongJavaUnknown: (needed) => `游戏使用了不兼容的 Java 版本启动。整合包需要 Java ${needed}。`,
      graphicsDriver: '游戏在显卡驱动中崩溃。',
      graphicsDriverNamed: (driver) => `游戏在显卡驱动（${driver}）中崩溃。`,
      modError: (names) =>
        names.length === 0 ? '某个模组出错。' : `游戏在 ${list(names)} 中崩溃。`,
      modChangeFailed: (names) =>
        names.length === 0
          ? '某个模组无法修改游戏代码。模组与整合包的版本不匹配时会出现这种情况。'
          : `${list(names)} 无法修改游戏代码。模组与整合包的版本不匹配时会出现这种情况。`,
      unknown: '游戏日志中未写明原因。',
    },
    javaFix: {
      official:
        '在 Minecraft Launcher 中编辑“CosmioCraft”启动配置，打开“更多选项”，清空“Java 可执行文件”一栏，使启动器使用自带的 Java。',
      sklauncher: '在 SKlauncher 中打开“CosmioCraft”配置的设置，将 Java 设为自动。',
      other: '在启动器中将 CosmioCraft 实例设为使用 Java 21。',
    },
    driverFix: {
      nvidia: '从 NVIDIA 安装最新驱动，然后重启电脑。',
      amd: '从 AMD 安装最新驱动，然后重启电脑。',
      intel: '从 Intel 安装最新驱动，然后重启电脑。',
      apple: '从“系统设置”安装最新的 macOS 更新。',
    },
    driverFixUnknown: '从显卡厂商网站安装最新的显卡驱动，然后重启电脑。',
    driverPage: {
      nvidia: 'NVIDIA 驱动下载页面',
      amd: 'AMD 驱动下载页面',
      intel: 'Intel 驱动下载页面',
    },
    memorySuits: (computerGb, gb) => `此电脑有 ${computerGb} GB 内存；游戏可使用 ${gb} GB。`,
    memoryRaised: (gb) => `游戏现在有 ${gb} GB 内存，多于崩溃时。`,
    memoryAtMost: '游戏已使用此电脑可分出的最大内存。游戏前关闭其他程序，或选择更低的画质等级。',
    memoryInLauncher: (gb) => `在启动器设置中为 CosmioCraft 实例分配 ${gb} GB。`,
    memoryLess: (gb, computerGb) => `另外，游戏设为使用此电脑 ${computerGb} GB 内存中的 ${gb} GB。`,
    giveMemory: (gb) => `为游戏分配 ${gb} GB`,
    memoryDone: (gb) => `已保存。游戏从下次启动起使用 ${gb} GB。`,
    sendReport: '如果问题再次出现，在下方创建问题报告并发送给服务器管理员。',
    showDetails: '显示游戏日志摘录',
    hideDetails: '隐藏游戏日志摘录',
    from: (file) => `来自 ${file}`,
    tools: '工具',
    repairHint: '下方的“检查并修复”会恢复缺失或损坏的整合包文件。',
    repair: {
      heading: '检查并修复',
      about: '校验每个整合包文件和启动器中的启动配置，并恢复缺失或损坏的内容。',
      start: '检查并修复',
    },
    report: {
      heading: '问题报告',
      about:
        '包含日志、崩溃报告和整合包信息的单个文件，用于发送给服务器管理员。登录令牌、用户名和文件夹名称会被移除。',
      make: '创建报告',
      making: '正在创建报告',
      saved: {
        desktop: '已保存到桌面，文件名：',
        downloads: '已保存到“下载”文件夹，文件名：',
      },
      show: '在文件夹中显示',
    },
    common: {
      heading: '常见问题',
      wontStart: {
        question: '游戏无法启动',
        answer:
          '加载时发生的崩溃会在此页面上立即说明原因。如果没有说明，使用上方的“检查并修复”恢复缺失或损坏的整合包文件。如果问题仍然存在，创建问题报告并发送给服务器管理员。',
      },
      cantJoin: {
        question: '无法加入服务器',
        answer: [
          '“',
          { page: 'home', text: '主页' },
          '”显示服务器状态，以及是否有更新的整合包。游戏内提示模组或版本不匹配，表示整合包已过时。服务器无响应时，可能正在重启。',
        ],
      },
      slow: {
        question: '帧率低或卡顿',
        answer: (gb) => [
          '在“',
          { page: 'extras', text: '可选模组与画质' },
          `”中选择“低”或“中”。如果游戏内存少于 ${gb} GB，在“`,
          { page: 'settings', text: '设置' },
          '”中增加。',
        ],
      },
      crosshair: {
        question: '准星旁边有图标',
        answer: (key) =>
          `Quark 的旋转锁定已开启：放置的每个方块都朝同一方向。${key} 用于开关此功能。`,
        noKey: [
          'Quark 的旋转锁定已开启：放置的每个方块都朝同一方向。此功能未绑定按键。在“',
          { page: 'controls', text: '按键控制' },
          '”中为其使用整合包默认按键，然后按该按键。',
        ],
      },
      looks: {
        question: '游戏画面发生变化',
        answer: (key) => `${key} 用于开关 Iris 光影。再按一次 ${key} 可切换回来。`,
      },
    },
  },

  server: {
    heading: '服务器',
    askAddress: '输入服务器地址。地址由服务器管理员提供。',
    addressLabel: '服务器地址',
    save: '保存',
    cancel: '取消',
    change: '更改',
    checkAgain: '重新检测',
    checking: '正在检测',
    invalid: '不是有效的服务器地址。示例：play.example.com、203.0.113.5:25565。',
    saveFailed: '无法保存地址，可重试。',
    checkFailed: '无法检测服务器状态，可重试。',
    online: (n) => (n === 0 ? '在线，没有玩家' : `在线，${n} 名玩家`),
    morePlayers: (n) => `还有 ${n} 名`,
    problem: {
      'not-found': '此地址没有对应的服务器。检查是否有拼写错误。',
      'no-answer': '无响应。服务器可能正在重启。',
      refused: '离线。主机可以访问，但服务器未运行。',
      'bad-reply': '该地址有响应，但不是 Minecraft 服务器。',
    },
  },
};
