// Every text a player sees, in Simplified Chinese, as en.ts has them in English.
// Style: polite and plain, 你 only where a pronoun is needed (most sentences drop it), 请 at most once per sentence.
// Game terms follow Minecraft's zh_cn.json; UI conventions follow Microsoft's Simplified Chinese style guide.
// Punctuation is full-width (，。；、：？（）) as in Minecraft's zh_cn.json, with a half-width space between Chinese
// and Latin words or numbers ("安装 NeoForge", "3 个文件", "12 MB").
// Glossary (keep later texts consistent with it):
//   pack: 整合包 (the modpack; never 包 alone, which reads as a resource pack)
//   mod: 模组 (the Chinese community's word, also NeoForge's); optional mods, the "extras": 可选模组
//   launcher: 启动器 (Minecraft Launcher and SKlauncher stay in Latin script)
//   installation (in the Minecraft Launcher): 启动配置; profile (SKlauncher): 配置; instance (Prism, MultiMC): 实例
//   game folder: 游戏文件夹; the backups folder keeps its real name: backups 文件夹
//   world: 世界; server: 服务器; server address: 服务器地址; screenshot: 截图 (all Minecraft's)
//   key: 按键 (键 in short phrases); not set: 未指定 (Minecraft's word for an unbound key)
//   Controls page: 按键控制 (Minecraft's name for its own Controls screen)
//   Video Settings: 视频设置; render distance: 渲染距离 (Minecraft)
//   graphics level: 画质 (低/中/高), the app's own preset; Minecraft's 图像品质 is a single game option
//   crash: 崩溃; memory: 内存; computer: 电脑; shaders: 光影 (what players call them)
//   install / update / repair / uninstall / reinstall: 安装 / 更新 / 修复 / 卸载 / 重新安装
//   Check and repair: 检查并修复; Clean reinstall: 全新重装; Problem report: 问题报告
//   whoever runs the server: 服主 (players' own word for the server's owner)
//   Try again (button): 重试; Play (the launcher's button): 开始游戏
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
  other: '你的启动器',
};

export const zhHans: Texts = {
  languageName: '简体中文',
  locale: 'zh-Hans',
  startFailed: 'CosmioCraft 无法启动。请关闭后重新打开。',

  nav: {
    label: '页面',
    home: '主页',
    controls: '按键控制',
    extras: '可选模组与画质',
    settings: '设置',
    help: '帮助',
  },

  problems: {
    'game-running': '请先关闭 Minecraft。游戏关闭时会写入自己的设置，覆盖这里的任何更改。',
    'launcher-running': '请先关闭启动器。启动器关闭时会写入自己的设置，覆盖这里的任何更改。',
    busy: '请等正在进行的安装或更新完成。',
    'not-installed': '这个游戏文件夹里没有安装整合包。',
    offline: '无法连接到 GitHub。请检查网络连接，然后重试。',
    damaged: '有个文件每次下载都是损坏的。请稍后重试。',
    'read-only': '游戏文件夹无法更改。请检查它是否设为了只读。',
    'disk-full': '磁盘已满。请清理出一些空间，然后重试。',
    disk: '游戏文件夹里有个文件无法更改。请重试。',
    cancelled: '已停止。没有做任何更改。',
    'no-minecraft-folder': '这台电脑上还没有启动过 Minecraft。请打开一次启动器并登录，然后重试。',
    'launcher-not-set-up':
      'Minecraft Launcher 还没有完成初始设置。请打开它一次，登录后关闭，然后重试。',
    'launcher-file': '无法读取或更改启动器的启动配置列表。请关闭启动器，然后重试。',
    'missing-requirement': '你选的一个可选模组还需要另一个。两个都选，或者都不选。',
    'not-enough-space': '磁盘空间不够安装整合包。请清理出一些空间，然后重试。',
    'java-download': '无法下载 NeoForge 安装程序需要的 Java 21。请检查网络连接，然后重试。',
    neoforge: 'NeoForge 安装程序运行失败。请重试；如果一直这样，在“帮助”页生成一份问题报告。',
    'shared-folder':
      '游戏文件夹里还有 Minecraft 自己的文件，所以不能整个移开。请改用“帮助”页的“检查并修复”。',
    'reinstall-stuck':
      '重新安装失败，旧的游戏文件夹也没能放回原处。不过什么都没有丢，它就在下面的列表里。',
    'reinstall-copy-back':
      '整合包已全新安装，但你的部分文件没能复制回来。它们都还在下面列出的旧游戏文件夹里。',
    unknown: '出了点问题。请重试；如果一直这样，在“帮助”页生成一份问题报告。',
  },

  sidebar: {
    packVersion: (version) => `整合包 ${version}`,
    appVersion: (version) => `应用 ${version}`,
  },

  appUpdate: {
    ready: (version) => `应用 ${version} 已就绪。`,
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
    failed: '无法检查整合包',
    failedLead: '读取游戏文件夹时出了问题。',
    tryAgain: '重试',
    title: {
      ready: '可以开始游戏了',
      update: '请先更新',
      'not-installed': '尚未安装',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} 已安装。在你的启动器里启动它的实例，就可以开始游戏了。`
        : `CosmioCraft ${version} 已安装。打开 ${launcher[name ?? 'official']}，选择 CosmioCraft，再按“开始游戏”就可以玩了。`,
    updateLead: (installed, latest) =>
      `CosmioCraft ${latest} 已发布，你装的是 ${installed}。服务器可能不接受旧版整合包。`,
    notInstalledLead:
      '整合包会装进你已经在用的启动器。只需要几分钟，你自己的世界和设置都不会被改动。',
    setUp: '开始安装',
    updateNow: '立即更新',
    crashed: '上次游戏崩溃了。',
    seeWhy: '查看解决办法',
    offline: '无法连接到 GitHub，不确定有没有更新的整合包。',
    noRelease: 'GitHub 上还没有发布整合包。',
    whatsNew: (version) => `${version} 更新内容`,
    moreChanges: (n) => `发布页面上还有 ${n} 项更改`,
    allReleases: '所有版本',
  },

  controls: {
    title: '按键控制',
    loading: '正在读取按键',
    failed: '无法读取按键。',
    tryAgain: '重试',
    notInstalled: '整合包自带一套按键布局。请先在“主页”安装整合包。',
    noPackData: '无法从 GitHub 获取整合包的按键布局。请检查网络连接，然后重试。',
    notPlayed: '游戏还没有用这个整合包启动过。下面是它第一次启动时的按键。',
    allPack: '所有按键都是整合包的设置。',
    yours: (n) => `有 ${n} 个按键是你自己改的，其余都是整合包的设置。`,
    clashes: (n) => `有 ${n} 个按键同时绑定了两个操作。`,
    reset: '将所有按键重置为整合包布局',
    resetQuestion:
      '所有按键都会恢复为整合包的布局，包括你改过的。旧设置会先复制一份，存到游戏文件夹的 backups 文件夹里。',
    resetConfirm: '重置按键',
    cancel: '取消',
    resetDone: '完成。从下次启动游戏开始，所有按键都会恢复为整合包的设置。',
    groups: '按键分组',
    allGroups: '所有按键',
    find: '查找按键',
    findHint: '名称，或者像 Alt+J 这样的按键',
    count: (n) => `${n} 个按键`,
    noMatch: (query) => `没有与“${query}”匹配的按键。试试名称的一部分，比如“map”或“voice”。`,
    notSet: '未指定',
    packKey: (name) => `整合包设定的按键是 ${name}。`,
    usePackKey: '改用整合包的按键',
    sameKeyAs: (labels) => `与${quoted(labels)}共用同一个键。`,
  },

  install: {
    preparing: '正在检查需要做什么',
    steps: {
      'pack-data': '正在获取整合包',
      checking: '正在检查文件',
      java: '正在下载 Java 21',
      neoforge: '正在安装 NeoForge',
      mods: '正在下载模组',
      settings: '正在设置按键和选项',
      profile: '正在把 CosmioCraft 添加到启动器',
      moving: '正在移开旧文件',
      removing: '正在移除文件',
    },
    filesDone: (done, total) => `${done}/${total} 个文件`,
    bytesDone: (done, total) => `${mb(done)}/${mb(total)} MB`,
    stop: '停止',
    download: (files, bytes) => `需要下载 ${files} 个文件，共 ${mb(bytes)} MB。`,
    nothingToDownload: '所有文件都已经下载好了。',
    javaToo: 'NeoForge 安装程序需要 Java 21，所以也会下载它，大约 50 MB。',
    neoForgeToo: 'NeoForge 也会一起装进启动器。',
    moveOld: (n) => `${n} 个旧的整合包文件会移到备份文件夹。`,
    foreign: (n) =>
      n === 1
        ? '这个文件夹里已经有 1 个模组文件。先把它移到备份文件夹，这样游戏只会加载整合包。'
        : `这个文件夹里已经有 ${n} 个模组文件。先把它们移到备份文件夹，这样游戏只会加载整合包。`,
    newExtras: '整合包有新的可选模组。要添加吗？',
    extras: '可选模组',
    needs: (names) => `需要 ${list(names)}。`,
    noLauncherFolder: '这台电脑上还没有启动过 Minecraft。请打开一次启动器并登录，然后再回来。',
    launcherNotSetUp:
      'Minecraft Launcher 还没有完成初始设置。请打开它一次，登录后关闭，然后再回来。',
    missing: (names) => `${list(names)} 还需要另一个可选模组。两个都选，或者都不选。`,
    space: (need, free) =>
      `整合包需要这个磁盘上的 ${mb(need)} MB 空间，现在只有 ${mb(free)} MB 可用。`,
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
      n === 0 ? '整合包的所有文件都没有问题，不需要修复。' : `已恢复 ${n} 个缺失或损坏的文件。`,
    extrasDone: '已保存。可选模组的更改会在下次启动游戏时生效。',
    theirs: (n) => `你自己添加的 ${n} 个模组已保留在原处。`,
  },

  setup: {
    steps: { launcher: '你的启动器', server: '服务器', install: '安装' },
    stepsLabel: '设置步骤',
    looking: '正在查找启动器',
    launcherTitle: '你用哪个启动器玩 Minecraft？',
    launcherLead:
      'CosmioCraft 会把整合包装进你已经在用的启动器。登录和按“开始游戏”还是在启动器里进行。',
    launcherLabel: '启动器',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: '其他启动器',
    },
    foundAt: (folder) => `已找到。游戏文件夹：${folder}`,
    found: '已在这台电脑上找到',
    notFound: '这台电脑上没有',
    otherDetail:
      'Prism、CurseForge、MultiMC 或其他启动器：选择它的实例文件夹，CosmioCraft 会把整合包装进去。',
    noneFound: {
      before: '这台电脑上没有找到启动器。从 ',
      link: 'minecraft.net',
      after: ' 安装 Minecraft Launcher 后再回来，或者选择其他启动器的文件夹。',
    },
    notThere: (name) => `这台电脑上没有 ${name}。请先安装它，或者选择其他启动器。`,
    ownProfile: '整合包会有单独的启动配置或实例。你的其他世界、整合包和设置都保持不变。',
    pickFolder: '选择实例文件夹',
    pickAnother: '选择其他文件夹',
    picked: (folder) => `整合包将装进 ${folder}`,
    instances: '或者使用这台电脑上找到的实例：',
    folderProblems: {
      'not-found': '这个文件夹不存在。',
      'not-a-folder': '这是一个文件，不是文件夹。',
      'not-absolute': '这不是完整的文件夹路径。',
      empty: '没有选择文件夹。',
    },
    needFolder: '请先选择实例文件夹。',
    continue: '继续',
    back: '返回',
    serverTitle: '服务器',
    serverSet: (address) => `“主页”会显示 ${address} 是否在线。`,
    skip: '暂时跳过',
    installTitle: '安装',
    installLead: '选好想要的可选模组，然后安装。需要几分钟。',
    goHome: '前往主页',
  },

  extras: {
    title: '可选模组与画质',
    loading: '正在读取视频设置',
    failed: '无法读取视频设置。',
    tryAgain: '重试',
    notInstalled: '请先在“主页”安装整合包，然后再来这里选择画质。',
    graphics: '画质',
    level: '画质等级',
    levels: { low: '低', medium: '中', high: '高' },
    levelNotes: {
      low: '适合较旧的笔记本电脑：视野较近，树叶简化，没有云和阴影。',
      medium: '适合大多数电脑：能看到服务器提供的全部视野，帧率稳定。',
      high: '适合游戏电脑：视野很远，3D 云，所有特效全开。',
    },
    ownMix:
      '你的视频设置是自己调过的。选择一个画质等级会替换渲染距离、树叶、粒子效果、阴影、云和光照的设置。',
    suits: (level) => `这台电脑适合“${level}”画质。各项设置仍然可以在游戏的“视频设置”里单独调整。`,
    apply: '应用',
    undo: '撤销',
    saving: '正在保存',
    saved: '已保存。下次启动游戏时生效。',
    mods: '可选模组',
    modsFailed: '无法读取可选模组。',
    modsOffline: '无法从 GitHub 获取整合包的可选模组列表。请检查网络连接。',
    applyMods: (n) => `应用 ${n} 项更改`,
  },

  settings: {
    title: '设置',
    game: '游戏',
    launcher: '启动器',
    launcherNames: {
      official: 'Minecraft Launcher，启动配置“CosmioCraft”',
      sklauncher: 'SKlauncher，配置“CosmioCraft”',
      other: '其他启动器，使用单独的 CosmioCraft 实例',
    },
    noLauncher: '还没有选择。安装整合包时会询问。',
    gameFolder: '游戏文件夹',
    noGameFolder: '还没有。安装整合包时会创建。',
    openFolder: '打开文件夹',
    opened: {
      windows: '已在文件资源管理器中打开。',
      mac: '已在 Finder 中打开。',
      linux: '已在文件管理器中打开。',
    },
    memory: '游戏内存',
    memoryLoading: '正在读取启动器',
    gb: (gb) => `${gb} GB`,
    memoryRight: (computerGb) => `这台电脑有 ${computerGb} GB 内存，这个大小正适合整合包。`,
    memoryLow: '对这么多模组来说太少了：游戏可能会卡顿或崩溃。',
    memoryHigh: '超过了整合包的需要，留给电脑上其他程序的内存会变少。',
    memoryElsewhere: (gb, computerGb) =>
      `请在你的启动器里为 CosmioCraft 实例设置。这台电脑有 ${computerGb} GB 内存，适合分配 ${gb} GB。`,
    memoryNoProfile: '启动器里还没有 CosmioCraft 启动配置。安装整合包时会创建。',
    save: '保存',
    saving: '正在保存',
    undo: '撤销',
    memorySaved: (gb) => `已保存。从下次启动开始，游戏将使用 ${gb} GB。`,
    server: '服务器',
    serverAddress: '服务器地址',
    noServer: '还没有设置。服主可以告诉你地址。',
    change: '更改',
    app: '应用',
    language: '语言',
    version: '版本',
    fix: '修复或移除',
    cleanup: {
      name: '清理旧文件',
      about:
        '查找以前安装时留下的东西：下载过的发布文件、辅助脚本、临时文件、旧的 PowerShell 菜单，以及启动器里多余的启动配置。',
      look: '查找文件',
      looking: '正在查找',
      nothing: '没有找到遗留的东西。',
      found: (n) => `以前的安装留下了 ${n} 项内容。`,
      kinds: {
        'release-download': '下载过的发布文件',
        'helper-script': '辅助脚本',
        'temp-files': '临时文件',
        'old-menu': '旧的 PowerShell 菜单',
        'launcher-profile': '启动配置',
        'other-game-folder': '另一个游戏文件夹',
      },
      worlds: (n) => `包含 ${n} 个世界`,
      folderWarning: '勾选的游戏文件夹会连同里面的世界和截图一起移除。',
      move: {
        windows: '将勾选项移到回收站',
        mac: '将勾选项移到废纸篓',
        linux: '将勾选项移到废纸篓',
      },
      moving: '正在移除',
      removed: (n) => `已移除 ${n} 项。`,
      failed: (names) => `无法移除 ${list(names)}。请关闭正在使用它的程序，然后重试。`,
    },
    reinstall: {
      name: '全新重装',
      about:
        '“检查并修复”也解决不了问题时使用。游戏文件夹会先移到一旁，整合包重新安装，然后你的世界、截图、设置和按键都会放回来。',
      notInstalled: '整合包还没有安装，不需要重新安装。',
      sharedFolder:
        '游戏文件夹里还有 Minecraft 自己的文件，所以不能整个移开。“帮助”页的“检查并修复”可以修复整合包的文件。',
      start: '重新安装',
      question:
        '要从头重新安装 CosmioCraft 吗？所有模组都会重新下载，需要几分钟。请先关闭 Minecraft 和启动器。',
      confirm: '重新安装',
      cancel: '取消',
      stop: '停止',
      done: (version) => `CosmioCraft ${version} 已全新安装，你的文件也都放回来了。`,
      checkFirst: '在你玩过一次、确认世界都还在之前，旧的游戏文件夹会一直保留。',
      oldFolders: (n) => `全新重装留下的 ${n} 个旧游戏文件夹还在这里：`,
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
        '从这台电脑上移除整合包，包括它的模组和启动器里的启动配置。Minecraft、你的其他启动配置和 NeoForge 都会保留。',
      notInstalled: '整合包还没有安装，不需要卸载。',
      start: '卸载',
      question: '要卸载 CosmioCraft 吗？除非你自己删除，否则你的世界会留在游戏文件夹里。',
      folderToo: {
        windows: '同时把整个游戏文件夹移到回收站。你的世界、截图和设置会先移到“文档”文件夹。',
        mac: '同时把整个游戏文件夹移到废纸篓。你的世界、截图和设置会先移到“文档”文件夹。',
        linux: '同时把整个游戏文件夹移到废纸篓。你的世界、截图和设置会先移到“文档”文件夹。',
      },
      confirm: '卸载',
      cancel: '取消',
      working: '正在卸载',
      done: 'CosmioCraft 已卸载。',
      worldsStay: '你的世界还在游戏文件夹里。',
      keptIn: (path) => `你的世界、截图和设置保存在 ${path}。`,
      folderLeft: (path) => `游戏文件夹没能移除，仍在 ${path}。`,
      modsLeft: (path) => `整合包的模组没能移除，它们在 ${path}。`,
    },
  },

  help: {
    title: '帮助',
    loading: '正在读取上次游戏的记录',
    failed: '无法读取上次游戏的记录。',
    tryAgain: '重试',
    notInstalled: '安装整合包后，如果游戏崩溃，这个页面会马上说明原因。',
    neverPlayed: '游戏还没有用这个整合包启动过。如果崩溃，这个页面会说明原因。',
    normal: '上次游戏正常关闭。',
    running: '游戏好像正在运行。',
    unfinished: '上次游戏没有正常关闭：可能是卡住后被关掉了，也可能是电脑关机了。',
    crashed: '上次游戏崩溃了',
    today: (time) => `今天 ${time}`,
    yesterday: (time) => `昨天 ${time}`,
    cause: {
      outOfMemory: (gb) => `Minecraft 内存不足：整合包需要的内存超过了分配的 ${gb} GB。`,
      outOfMemoryUnknown: 'Minecraft 内存不足：整合包需要更多内存。',
      computerOutOfMemory: '游戏运行时，这台电脑的内存用完了。玩之前请关闭其他程序，比如浏览器。',
      modMissing: (names) => `有些模组缺失，或者版本不被其他模组接受：${list(names)}。`,
      modLoadingFailed: (names) =>
        names.length === 0 ? 'NeoForge 无法加载模组。' : `NeoForge 无法加载 ${list(names)}。`,
      modFilesHint: '文件损坏，或者手动添加的模组和整合包的版本不匹配，都会导致这种情况。',
      wrongJava: (found, needed) => `游戏是用 Java ${found} 启动的，但整合包需要 Java ${needed}。`,
      wrongJavaUnknown: (needed) => `游戏启动时用错了 Java 版本。整合包需要 Java ${needed}。`,
      graphicsDriver: '游戏在显卡驱动里崩溃了。',
      graphicsDriverNamed: (driver) => `游戏在显卡驱动（${driver}）里崩溃了。`,
      modError: (names) =>
        names.length === 0 ? '某个模组出错了。' : `游戏在 ${list(names)} 中崩溃了。`,
      modChangeFailed: (names) =>
        names.length === 0
          ? '某个模组无法修改游戏代码。模组和整合包的版本不匹配时会这样。'
          : `${list(names)} 无法修改游戏代码。模组和整合包的版本不匹配时会这样。`,
      unknown: '游戏日志里没有写明原因。',
    },
    javaFix: {
      official:
        '在 Minecraft Launcher 中编辑“CosmioCraft”启动配置，打开“更多选项”，清空“Java 可执行文件”一栏，让启动器使用自带的 Java。',
      sklauncher: '在 SKlauncher 中打开“CosmioCraft”配置的设置，把 Java 改回自动。',
      other: '在你的启动器里，把 CosmioCraft 实例设为使用 Java 21。',
    },
    driverFix: {
      nvidia: '从 NVIDIA 安装最新的驱动，然后重启电脑。',
      amd: '从 AMD 安装最新的驱动，然后重启电脑。',
      intel: '从 Intel 安装最新的驱动，然后重启电脑。',
      apple: '在“系统设置”中安装最新的 macOS 更新。',
    },
    driverFixUnknown: '从显卡厂商的网站安装最新的显卡驱动，然后重启电脑。',
    driverPage: {
      nvidia: 'NVIDIA 驱动下载页面',
      amd: 'AMD 驱动下载页面',
      intel: 'Intel 驱动下载页面',
    },
    memorySuits: (computerGb, gb) =>
      `这台电脑有 ${computerGb} GB 内存，可以放心给游戏分配 ${gb} GB。`,
    memoryRaised: (gb) => `游戏现在有 ${gb} GB 内存，比崩溃时更多。`,
    memoryAtMost:
      '游戏已经用到了这台电脑能分出的最多内存。玩之前请关闭其他程序，或者选择更低的画质等级。',
    memoryInLauncher: (gb) => `在启动器的设置里，为 CosmioCraft 实例分配 ${gb} GB。`,
    memoryLess: (gb, computerGb) =>
      `另外，游戏设为占用这台电脑 ${computerGb} GB 内存中的 ${gb} GB。`,
    giveMemory: (gb) => `给游戏分配 ${gb} GB`,
    memoryDone: (gb) => `完成。从下次启动开始，游戏将使用 ${gb} GB。`,
    sendReport: '如果再次发生，请在下方生成问题报告，发给服主。',
    showDetails: '显示游戏日志',
    hideDetails: '隐藏游戏日志',
    from: (file) => `来自 ${file}`,
    tools: '工具',
    repairHint: '下方的“检查并修复”会恢复缺失或损坏的整合包文件。',
    repair: {
      heading: '检查并修复',
      about: '检查每个整合包文件和启动器里的启动配置，恢复缺失或损坏的部分。',
      start: '检查并修复',
    },
    report: {
      heading: '问题报告',
      about:
        '一个包含日志、崩溃报告和整合包信息的文件，用来发给服主。你的登录令牌、用户名和文件夹名称都会被去掉。',
      make: '生成报告',
      making: '正在生成报告',
      saved: {
        desktop: '已保存到桌面，文件名为',
        downloads: '已保存到“下载”文件夹，文件名为',
      },
      show: '在文件夹中显示',
    },
    common: {
      heading: '常见问题',
      wontStart: {
        question: '游戏无法启动',
        answer:
          '如果游戏在加载时崩溃，这个页面会马上说明原因。如果没有任何说明，请使用上方的“检查并修复”：它会恢复缺失或损坏的整合包文件。如果还是不行，就生成一份问题报告，发给服主。',
      },
      cantJoin: {
        question: '我进不了服务器',
        answer: [
          '“',
          { page: 'home', text: '主页' },
          '”会显示服务器是否在线，以及有没有更新的整合包。如果游戏里提示模组或版本不匹配，说明你的整合包过时了。如果服务器没有响应，它可能正在重启。',
        ],
      },
      slow: {
        question: '游戏很慢或者卡顿',
        answer: (gb) => [
          '在“',
          { page: 'extras', text: '可选模组与画质' },
          `”页选择“低”或“中”。如果游戏的内存不到 ${gb} GB，在“`,
          { page: 'settings', text: '设置' },
          '”里多分配一些。',
        ],
      },
      crosshair: {
        question: '准星旁边一直有个图标',
        answer: (key) =>
          `这是 Quark 的旋转锁定：开启时，你放置的每个方块都朝同一个方向。按 ${key} 可以开关它。`,
        noKey: [
          '这是 Quark 的旋转锁定：开启时，你放置的每个方块都朝同一个方向。它现在没有绑定按键。在“',
          { page: 'controls', text: '按键控制' },
          '”里为它改用整合包的按键，然后按那个键。',
        ],
      },
      looks: {
        question: '游戏画面突然变样了',
        answer: (key) => `${key} 用来开关 Iris 光影。再按一次 ${key} 就能切换回来。`,
      },
    },
  },

  server: {
    heading: '服务器',
    askAddress: '服务器地址只需要输入一次。服主可以告诉你地址。',
    addressLabel: '服务器地址',
    save: '保存',
    cancel: '取消',
    change: '更改',
    checkAgain: '重新检测',
    checking: '正在检测',
    invalid: '这不是服务器地址。服务器地址类似 play.example.com 或 203.0.113.5:25565。',
    saveFailed: '无法保存地址。请重试。',
    checkFailed: '无法检测服务器。请重试。',
    online: (n) => (n === 0 ? '在线，没有人在玩' : `在线，${n} 人在玩`),
    morePlayers: (n) => `还有 ${n} 人`,
    problem: {
      'not-found': '这个地址找不到服务器。请检查有没有拼写错误。',
      'no-answer': '没有响应。服务器可能正在重启。',
      refused: '离线。服务器所在的电脑能连上，但服务器没有运行。',
      'bad-reply': '有响应，但不是 Minecraft 服务器。',
    },
  },
};
