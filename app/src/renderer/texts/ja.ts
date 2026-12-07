// Every text a player sees, in Japanese, as en.ts has them in English.
// Style: です/ます, plain and polite like Minecraft's ja_jp.json, no keigo, no あなた, one ください per sentence at
// most. Game terms follow Minecraft's ja_jp.json; UI conventions follow Microsoft's Japanese style guide.
// Punctuation is full-width (。、：？（）／) as in Minecraft's ja_jp.json, with a half-width space between Japanese
// and Latin words or numbers ("Java 21 を", "Mod パック", "3 個", "12 MB"). Long vowels: サーバー, フォルダー,
// コンピューター, but メモリ as Windows writes it.
// Glossary (keep later texts consistent with it):
//   pack: Mod パック (the modpack; パック alone would read as a resource pack)
//   mod: Mod (as Minecraft's ja_jp.json writes it); optional mods, the "extras": 追加 Mod
//   launcher: ランチャー (Minecraft Launcher and SKlauncher stay in Latin script)
//   installation (in the Minecraft Launcher): 起動構成 (the launcher's own Japanese word);
//   profile (SKlauncher): プロファイル; instance (Prism, MultiMC): インスタンス
//   game folder: ゲームフォルダー; the backups folder keeps its real name: backups フォルダー
//   world: ワールド; server: サーバー; server address: サーバーアドレス; screenshot: スクリーンショット (Minecraft)
//   key: キー; not set: 未割り当て (Minecraft's word for an unbound key)
//   Controls page: 操作設定 (Minecraft's name for its own Controls screen)
//   Video Settings: ビデオ設定; render distance: 描画距離 (Minecraft)
//   graphics level: 画質 (低/中/高), the app's own preset; Minecraft's グラフィックス is a single game option
//   crash: クラッシュ; memory: メモリ; computer: コンピューター; shaders: シェーダー
//   install / update / repair / uninstall / reinstall: インストール / アップデート / 修復 / アンインストール / 再インストール
//   Check and repair: チェックと修復; Clean reinstall: クリーン再インストール; Problem report: 問題レポート
//   whoever runs the server: サーバーの管理者; sign in: サインイン (Microsoft's word)
//   Try again (button): 再試行; Stop: 中止; Play (the launcher's button): プレイ
//   Counters: キー、ファイル、Mod、フォルダー、ワールドは 個; changes and found items 件; players 人.
//   Names of pages, buttons and sections inside a sentence go in 「」, exactly as the page or button says:
//   「ヘルプ」の「チェックと修復」.
import type { Texts } from './en.ts';

const list = (names: string[]) => new Intl.ListFormat('ja', { type: 'conjunction' }).format(names);
/** Whole megabytes, at least 1: a size the screen can't read shows as 1 MB, never as NaN. */
const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1024 / 1024) || 1);
/** Names of things in the game or the app, quoted as a sentence quotes them. */
const quoted = (names: string[]) => names.map((name) => `「${name}」`).join('、');

const launcher: Texts['launcher'] = {
  official: 'Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: 'ランチャー',
};

export const ja: Texts = {
  languageName: '日本語',
  locale: 'ja',
  startFailed: 'CosmioCraft を起動できませんでした。いったん閉じて、もう一度開いてください。',

  nav: {
    label: 'ページ',
    home: 'ホーム',
    controls: '操作設定',
    extras: '追加 Mod と画質',
    settings: '設定',
    help: 'ヘルプ',
  },

  problems: {
    'game-running':
      '先に Minecraft を閉じてください。ゲームは終了するときに自分の設定を書き込むため、ここでの変更が上書きされます。',
    'launcher-running':
      '先にランチャーを閉じてください。ランチャーは終了するときに自分の設定を書き込むため、ここでの変更が上書きされます。',
    busy: '実行中のインストールまたはアップデートが終わるまで待ってください。',
    'not-installed': 'このゲームフォルダーには Mod パックがインストールされていません。',
    offline:
      'GitHub に接続できませんでした。インターネット接続を確認して、もう一度試してください。',
    damaged:
      'ダウンロードしたファイルが何度も壊れていました。しばらくしてから、もう一度試してください。',
    'read-only': 'ゲームフォルダーを変更できません。読み取り専用になっていないか確認してください。',
    'disk-full': 'ディスクがいっぱいです。空き容量を増やして、もう一度試してください。',
    disk: 'ゲームフォルダー内のファイルを変更できませんでした。もう一度試してください。',
    cancelled: '中止しました。何も変更していません。',
    'no-minecraft-folder':
      'このコンピューターでは、まだ Minecraft が起動されていません。ランチャーを一度開いてサインインしてから、もう一度試してください。',
    'launcher-not-set-up':
      'Minecraft Launcher の初期設定がまだ終わっていません。一度開いてサインインし、閉じてから、もう一度試してください。',
    'launcher-file':
      'ランチャーの起動構成の一覧を読み込めないか、変更できませんでした。ランチャーを閉じて、もう一度試してください。',
    'missing-requirement':
      '選んだ追加 Mod には、別の追加 Mod も必要です。両方選ぶか、どちらも選ばないでください。',
    'not-enough-space':
      'ディスクの空き容量が足りないため、Mod パックを入れられません。空き容量を増やして、もう一度試してください。',
    'java-download':
      'NeoForge のインストーラーに必要な Java 21 をダウンロードできませんでした。インターネット接続を確認して、もう一度試してください。',
    neoforge:
      'NeoForge のインストーラーが失敗しました。もう一度試して、それでも失敗する場合は「ヘルプ」で問題レポートを作成してください。',
    'shared-folder':
      'ゲームフォルダーには Minecraft 自体のファイルも入っているため、別の場所に移せません。代わりに「ヘルプ」の「チェックと修復」を使ってください。',
    'reinstall-stuck':
      '再インストールに失敗し、古いゲームフォルダーを元の場所に戻せませんでした。何も失われていません。下の一覧にあります。',
    'reinstall-copy-back':
      'Mod パックは新しくインストールされましたが、一部のファイルを元に戻せませんでした。すべて、下の一覧にある古いゲームフォルダーに残っています。',
    unknown:
      '問題が発生しました。もう一度試して、それでも失敗する場合は「ヘルプ」で問題レポートを作成してください。',
  },

  sidebar: {
    packVersion: (version) => `Mod パック ${version}`,
    appVersion: (version) => `アプリ ${version}`,
  },

  appUpdate: {
    ready: (version) => `アプリ ${version} の準備ができました。`,
    restart: '再起動してアップデート',
    out: (version) => `アプリ ${version} が公開されました。`,
    download: 'ダウンロード',
  },

  launcher,

  keyNames: {
    notSet: '未割り当て',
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
      up: '上方向キー',
      down: '下方向キー',
      left: '左方向キー',
      right: '右方向キー',
      'caps.lock': 'Caps Lock',
      'num.lock': 'Num Lock',
      'scroll.lock': 'Scroll Lock',
      'print.screen': 'Print Screen',
      pause: 'Pause',
      menu: 'メニュー',
      'left.shift': '左 Shift',
      'right.shift': '右 Shift',
      'left.control': '左 Ctrl',
      'right.control': '右 Ctrl',
      'left.alt': '左 Alt',
      'right.alt': '右 Alt',
      // The Windows key, which is Command on a Mac and Super on Linux.
      'left.win': '左 Win/Cmd',
      'right.win': '右 Win/Cmd',
      // Keys some keyboards have beyond a US one; the game calls them this too.
      'world.1': 'ワールド 1',
      'world.2': 'ワールド 2',
      'keypad.add': 'キーパッド +',
      'keypad.subtract': 'キーパッド -',
      'keypad.multiply': 'キーパッド *',
      'keypad.divide': 'キーパッド /',
      'keypad.decimal': 'キーパッド 小数点',
      'keypad.enter': 'キーパッド Enter',
      'keypad.equal': 'キーパッド =',
    },
    mouse: {
      left: '左ボタン',
      right: '右ボタン',
      middle: '中央ボタン',
      '4': 'ボタン 4（戻る）',
      '5': 'ボタン 5（進む）',
      '6': 'ボタン 6',
      '7': 'ボタン 7',
      '8': 'ボタン 8',
    },
    keypad: (key) => `キーパッド ${key}`,
    numbered: (n) => `キー ${n}`,
    mouseButton: (n) => `ボタン ${n}`,
    modifiers: { alt: 'Alt', control: 'Ctrl', shift: 'Shift' },
  },

  gameActions: {
    names: {
      'key.forward': '前進',
      'key.back': '後退',
      'key.left': '左',
      'key.right': '右',
      'key.jump': 'ジャンプ',
      'key.sneak': 'スニーク',
      'key.sprint': 'ダッシュ',
      'key.attack': '攻撃する／壊す',
      'key.use': 'アイテムの使用／ブロックの設置',
      'key.pickItem': 'ブロック選択',
      'key.inventory': 'インベントリの開閉',
      'key.drop': 'アイテムを捨てる',
      'key.swapOffhand': 'アイテムをオフハンドと交換',
      'key.chat': 'チャットを開く',
      'key.command': 'コマンドラインを開く',
      'key.playerlist': 'プレイヤーリストの表示',
      'key.screenshot': 'スクリーンショットの撮影',
      'key.togglePerspective': '視点の切り替え',
      'key.smoothCamera': '滑らかなカメラ動作の切り替え',
      'key.fullscreen': 'フルスクリーンの切り替え',
      'key.spectatorOutlines': 'プレイヤーの強調表示',
      'key.advancements': '進捗',
      'key.socialInteractions': '社交設定画面',
      'key.saveToolbarActivator': 'ホットバーの保存',
      'key.loadToolbarActivator': 'ホットバーの読み込み',
    },
    hotbar: (slot) => `ホットバースロット ${slot}`,
  },

  home: {
    checking: 'Mod パックを確認中',
    failed: 'Mod パックを確認できませんでした',
    failedLead: 'ゲームフォルダーの読み込み中に問題が発生しました。',
    tryAgain: '再試行',
    title: {
      ready: '準備完了',
      update: 'アップデートが必要',
      'not-installed': '未インストール',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} はインストール済みです。ランチャーで CosmioCraft のインスタンスを起動すると遊べます。`
        : `CosmioCraft ${version} はインストール済みです。${launcher[name ?? 'official']} を開いて CosmioCraft を選び、「プレイ」を押すと遊べます。`,
    updateLead: (installed, latest) =>
      `CosmioCraft ${latest} が公開されています。インストール済みのバージョンは ${installed} です。古い Mod パックでは、サーバーに入れないことがあります。`,
    notInstalledLead:
      'Mod パックは、いつも使っているランチャーに入ります。数分かかりますが、今あるワールドや設定はそのままです。',
    setUp: 'セットアップ',
    updateNow: '今すぐアップデート',
    crashed: '前回のゲームはクラッシュしました。',
    seeWhy: '対処法を見る',
    offline: 'GitHub に接続できなかったため、新しい Mod パックが出ている可能性があります。',
    noRelease: 'GitHub には、まだ Mod パックのリリースがありません。',
    whatsNew: (version) => `${version} の変更点`,
    moreChanges: (n) => `ほか ${n} 件の変更をリリースページで見る`,
    allReleases: 'すべてのリリース',
  },

  controls: {
    title: '操作設定',
    loading: 'キーを読み込み中',
    failed: 'キーを読み込めませんでした。',
    tryAgain: '再試行',
    notInstalled:
      'Mod パックには専用のキー配置があります。先に「ホーム」からインストールしてください。',
    noPackData:
      'Mod パックのキー配置を GitHub から取得できませんでした。インターネット接続を確認して、もう一度試してください。',
    notPlayed: 'まだ Mod パックでゲームを起動していません。以下は最初に起動したときのキーです。',
    allPack: 'すべてのキーが Mod パックの設定です。',
    yours: (n) => `自分で変えたキーが ${n} 個あります。残りは Mod パックの設定です。`,
    clashes: (n) => `${n} 個のキーに、2 つの操作が割り当てられています。`,
    reset: 'すべてのキーを Mod パックの配置にリセット',
    resetQuestion:
      '変更したキーも含めて、すべてのキーが Mod パックの配置に戻ります。今の設定のコピーは、ゲームフォルダー内の backups フォルダーに保存されます。',
    resetConfirm: 'キーをリセット',
    cancel: 'キャンセル',
    resetDone:
      '完了しました。次にゲームを起動したときから、すべてのキーが Mod パックの配置に戻ります。',
    groups: 'キーのグループ',
    allGroups: 'すべてのキー',
    find: 'キーを検索',
    findHint: '名前、または Alt+J のようなキー',
    count: (n) => `キー ${n} 個`,
    noMatch: (query) =>
      `「${query}」に一致するキーはありません。「map」や「voice」のように、名前の一部で探してみてください。`,
    notSet: '未割り当て',
    packKey: (name) => `Mod パックのキーは ${name} です。`,
    usePackKey: 'Mod パックのキーを使う',
    sameKeyAs: (labels) => `${quoted(labels)}と同じキーです。`,
  },

  install: {
    preparing: '必要な作業を確認中',
    steps: {
      'pack-data': 'Mod パックを取得中',
      checking: 'ファイルを確認中',
      java: 'Java 21 をダウンロード中',
      neoforge: 'NeoForge をインストール中',
      mods: 'Mod をダウンロード中',
      settings: 'キーと設定を準備中',
      profile: 'CosmioCraft をランチャーに追加中',
      moving: '古いファイルを移動中',
      removing: 'ファイルを削除中',
    },
    filesDone: (done, total) => `${done}/${total} ファイル`,
    bytesDone: (done, total) => `${mb(done)}/${mb(total)} MB`,
    stop: '中止',
    download: (files, bytes) => `${files} 個のファイル（${mb(bytes)} MB）をダウンロードします。`,
    nothingToDownload: 'すべてのファイルがそろっています。',
    javaToo:
      'NeoForge のインストーラーには Java 21 が必要なため、これもダウンロードします（約 50 MB）。',
    neoForgeToo: 'NeoForge もランチャーにインストールします。',
    moveOld: (n) => `古い Mod パックのファイル ${n} 個を、バックアップフォルダーに移動します。`,
    foreign: (n) =>
      `このフォルダーには、すでに Mod ファイルが ${n} 個あります。ゲームが Mod パックだけを読み込むように、先にバックアップフォルダーへ移動してください。`,
    newExtras: 'Mod パックに新しい追加 Mod があります。入れますか？',
    extras: '追加 Mod',
    needs: (names) => `${list(names)} が必要です。`,
    noLauncherFolder:
      'このコンピューターでは、まだ Minecraft が起動されていません。ランチャーを一度開いてサインインしてから、ここに戻ってください。',
    launcherNotSetUp:
      'Minecraft Launcher の初期設定がまだ終わっていません。一度開いてサインインし、閉じてから、ここに戻ってください。',
    missing: (names) =>
      `${list(names)} には、別の追加 Mod も必要です。両方選ぶか、どちらも選ばないでください。`,
    space: (need, free) =>
      `Mod パックには、このディスクに ${mb(need)} MB の空き容量が必要です。今の空き容量は ${mb(free)} MB です。`,
    start: {
      install: 'インストール',
      update: 'アップデート',
      repair: '修復',
    },
    cancel: 'キャンセル',
    tryAgain: '再試行',
    installed: (version) => `CosmioCraft ${version} をインストールしました。`,
    updated: (version) => `CosmioCraft ${version} にアップデートしました。`,
    repaired: (n) =>
      n === 0
        ? 'Mod パックのファイルはすべて正常でした。修復するものはありません。'
        : `見つからないファイルや壊れたファイルを ${n} 個、元に戻しました。`,
    extrasDone: '保存しました。追加 Mod の変更は、次にゲームを起動したときに反映されます。',
    theirs: (n) => `自分で入れた Mod ${n} 個は、そのまま残しました。`,
  },

  setup: {
    steps: { launcher: 'ランチャー', server: 'サーバー', install: 'インストール' },
    stepsLabel: 'セットアップの手順',
    looking: 'ランチャーを検索中',
    launcherTitle: 'どのランチャーで Minecraft を遊んでいますか？',
    launcherLead:
      'CosmioCraft は、いつも使っているランチャーに Mod パックを入れます。サインインと「プレイ」は、これまでどおりランチャーで行います。',
    launcherLabel: 'ランチャー',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'その他のランチャー',
    },
    foundAt: (folder) => `見つかりました。ゲームフォルダー：${folder}`,
    found: 'このコンピューターにあります',
    notFound: 'このコンピューターにはありません',
    otherDetail:
      'Prism、CurseForge、MultiMC など：インスタンスのフォルダーを選ぶと、CosmioCraft がそこに Mod パックを入れます。',
    noneFound: {
      before: 'このコンピューターにランチャーが見つかりませんでした。',
      link: 'minecraft.net',
      after:
        ' から Minecraft Launcher をインストールして、ここに戻ってください。別のランチャーのフォルダーを選ぶこともできます。',
    },
    notThere: (name) =>
      `${name} はこのコンピューターにありません。先にインストールするか、別のランチャーを選んでください。`,
    ownProfile:
      'Mod パックには専用の起動構成かインスタンスが作られます。ほかのワールド、パック、設定はそのままです。',
    pickFolder: 'インスタンスのフォルダーを選択',
    pickAnother: '別のフォルダーを選択',
    picked: (folder) => `Mod パックは ${folder} に入ります`,
    instances: 'または、このコンピューターで見つかったインスタンスを使います：',
    folderProblems: {
      'not-found': 'そのフォルダーはありません。',
      'not-a-folder': 'それはフォルダーではなく、ファイルです。',
      'not-absolute': 'フォルダーの完全なパスではありません。',
      empty: 'フォルダーが選ばれていません。',
    },
    needFolder: '先にインスタンスのフォルダーを選んでください。',
    continue: '次へ',
    back: '戻る',
    serverTitle: 'サーバー',
    serverSet: (address) => `${address} がオンラインかどうかは「ホーム」に表示されます。`,
    skip: '今はスキップ',
    installTitle: 'インストール',
    installLead: '入れたい追加 Mod を選んで、インストールしてください。数分かかります。',
    goHome: 'ホームへ',
  },

  extras: {
    title: '追加 Mod と画質',
    loading: 'ビデオ設定を読み込み中',
    failed: 'ビデオ設定を読み込めませんでした。',
    tryAgain: '再試行',
    notInstalled:
      '先に「ホーム」から Mod パックをインストールしてください。そのあと、ここで画質を選べます。',
    graphics: '画質',
    level: '画質レベル',
    levels: { low: '低', medium: '中', high: '高' },
    levelNotes: {
      low: '古いノートパソコン向け：描画距離は短め、葉はシンプル、雲と影はなし。',
      medium: '多くのコンピューター向け：サーバーの描画範囲をすべて表示し、フレームレートも安定。',
      high: 'ゲーミング PC 向け：遠くまで描画し、3D の雲とすべての効果をオン。',
    },
    ownMix:
      'ビデオ設定は自分で調整した状態です。画質レベルを選ぶと、描画距離、葉、パーティクル、影、雲、ライティングの設定が置き換わります。',
    suits: (level) =>
      `このコンピューターには「${level}」が合っています。個々の設定は、ゲームの「ビデオ設定」で変更できます。`,
    apply: '適用',
    undo: '元に戻す',
    saving: '保存中',
    saved: '保存しました。次にゲームを起動したときに反映されます。',
    mods: '追加 Mod',
    modsFailed: '追加 Mod を読み込めませんでした。',
    modsOffline:
      'Mod パックの追加 Mod の一覧を GitHub から取得できませんでした。インターネット接続を確認してください。',
    applyMods: (n) => `${n} 件の変更を適用`,
  },

  settings: {
    title: '設定',
    game: 'ゲーム',
    launcher: 'ランチャー',
    launcherNames: {
      official: 'Minecraft Launcher、起動構成「CosmioCraft」',
      sklauncher: 'SKlauncher、プロファイル「CosmioCraft」',
      other: 'その他のランチャー、CosmioCraft 専用のインスタンス',
    },
    noLauncher: 'まだ選ばれていません。Mod パックをインストールするときに選びます。',
    gameFolder: 'ゲームフォルダー',
    noGameFolder: 'まだありません。Mod パックをインストールすると作成されます。',
    openFolder: 'フォルダーを開く',
    opened: {
      windows: 'エクスプローラーで開きました。',
      mac: 'Finder で開きました。',
      linux: 'ファイルマネージャーで開きました。',
    },
    memory: 'ゲームのメモリ',
    memoryLoading: 'ランチャーを読み込み中',
    gb: (gb) => `${gb} GB`,
    memoryRight: (computerGb) =>
      `この Mod パックとこのコンピューター（${computerGb} GB）に合った量です。`,
    memoryLow:
      'これだけ多くの Mod には少なすぎます。ゲームがカクついたり、クラッシュしたりすることがあります。',
    memoryHigh:
      'Mod パックに必要な量より多く、コンピューターのほかの処理に使えるメモリが減ります。',
    memoryElsewhere: (gb, computerGb) =>
      `ランチャーで、CosmioCraft のインスタンスに設定してください。このコンピューター（${computerGb} GB）には ${gb} GB が合っています。`,
    memoryNoProfile:
      'ランチャーには、まだ CosmioCraft の起動構成がありません。Mod パックをインストールすると作成されます。',
    save: '保存',
    saving: '保存中',
    undo: '元に戻す',
    memorySaved: (gb) => `保存しました。次の起動から、ゲームは ${gb} GB を使います。`,
    server: 'サーバー',
    serverAddress: 'サーバーアドレス',
    noServer: 'まだ設定されていません。アドレスはサーバーの管理者に聞いてください。',
    change: '変更',
    app: 'アプリ',
    language: '言語',
    version: 'バージョン',
    fix: '修復と削除',
    cleanup: {
      name: '古いファイルの整理',
      about:
        '以前のインストールで残ったものを探します。対象は、ダウンロードしたリリース、補助スクリプト、一時ファイル、古い PowerShell メニュー、余分なランチャーの起動構成です。',
      look: 'ファイルを探す',
      looking: '検索中',
      nothing: '残っているものはありませんでした。',
      found: (n) => `以前のインストールで残ったものが ${n} 件あります。`,
      kinds: {
        'release-download': 'ダウンロードしたリリース',
        'helper-script': '補助スクリプト',
        'temp-files': '一時ファイル',
        'old-menu': '古い PowerShell メニュー',
        'launcher-profile': 'ランチャーの起動構成',
        'other-game-folder': '別のゲームフォルダー',
      },
      worlds: (n) => `ワールド ${n} 個を含む`,
      folderWarning:
        'チェックを入れたゲームフォルダーは、中のワールドやスクリーンショットも一緒に削除されます。',
      move: {
        windows: 'チェックした項目をごみ箱へ移動',
        mac: 'チェックした項目をゴミ箱へ移動',
        linux: 'チェックした項目をゴミ箱へ移動',
      },
      moving: '削除中',
      removed: (n) => `${n} 件を削除しました。`,
      failed: (names) =>
        `${list(names)} を削除できませんでした。使用中のプログラムを閉じて、もう一度試してください。`,
    },
    reinstall: {
      name: 'クリーン再インストール',
      about:
        '「チェックと修復」で直らないときに使います。ゲームフォルダーをいったん別の場所に移し、Mod パックを新しく入れてから、ワールド、スクリーンショット、設定、キーを戻します。',
      notInstalled:
        'Mod パックがインストールされていないため、再インストールするものはありません。',
      sharedFolder:
        'ゲームフォルダーには Minecraft 自体のファイルも入っているため、別の場所に移せません。Mod パックのファイルは「ヘルプ」の「チェックと修復」で直せます。',
      start: '再インストール',
      question:
        'すべての Mod をもう一度ダウンロードするため、数分かかります。先に Minecraft とランチャーを閉じてください。CosmioCraft を最初から再インストールしますか？',
      confirm: '再インストール',
      cancel: 'キャンセル',
      stop: '中止',
      done: (version) =>
        `CosmioCraft ${version} を新しくインストールし、ワールドや設定も元に戻しました。`,
      checkFirst:
        '一度プレイして、ワールドがすべてそろっていることを確認するまで、古いゲームフォルダーは残しておきます。',
      oldFolders: (n) => `クリーン再インストールで残った古いゲームフォルダーが ${n} 個あります：`,
      show: 'フォルダーで表示',
      remove: {
        windows: 'ごみ箱へ移動',
        mac: 'ゴミ箱へ移動',
        linux: 'ゴミ箱へ移動',
      },
      removing: '移動中',
    },
    uninstall: {
      name: 'CosmioCraft のアンインストール',
      about:
        'このコンピューターから Mod パックを取り除きます。対象は Mod パックの Mod と、ランチャーの起動構成です。Minecraft、ほかの起動構成、NeoForge は残ります。',
      notInstalled:
        'Mod パックがインストールされていないため、アンインストールするものはありません。',
      start: 'アンインストール',
      question:
        'ワールドは、自分で削除しない限りゲームフォルダーに残ります。CosmioCraft をアンインストールしますか？',
      folderToo: {
        windows:
          'ゲームフォルダー全体もごみ箱へ移動します。ワールド、スクリーンショット、設定は、先に「ドキュメント」へ移します。',
        mac: 'ゲームフォルダー全体もゴミ箱へ移動します。ワールド、スクリーンショット、設定は、先に「ドキュメント」へ移します。',
        linux:
          'ゲームフォルダー全体もゴミ箱へ移動します。ワールド、スクリーンショット、設定は、先に「ドキュメント」へ移します。',
      },
      confirm: 'アンインストール',
      cancel: 'キャンセル',
      working: 'アンインストール中',
      done: 'CosmioCraft をアンインストールしました。',
      worldsStay: 'ワールドはゲームフォルダーに残っています。',
      keptIn: (path) => `ワールド、スクリーンショット、設定は ${path} にあります。`,
      folderLeft: (path) => `ゲームフォルダーを削除できなかったため、${path} に残っています。`,
      modsLeft: (path) => `Mod パックの Mod を削除できませんでした。${path} にあります。`,
    },
  },

  help: {
    title: 'ヘルプ',
    loading: '前回のゲームの記録を読み込み中',
    failed: '前回のゲームの記録を読み込めませんでした。',
    tryAgain: '再試行',
    notInstalled:
      'Mod パックをインストールすると、ゲームがクラッシュしたとき、このページですぐに理由を説明します。',
    neverPlayed:
      'まだ Mod パックでゲームを起動していません。クラッシュした場合は、このページで理由を説明します。',
    normal: '前回のゲームは正常に終了しました。',
    running: 'ゲームは今、実行中のようです。',
    unfinished:
      '前回のゲームは正しく終了しませんでした。フリーズして強制終了されたか、コンピューターの電源が切れたようです。',
    crashed: '前回のゲームはクラッシュしました',
    today: (time) => `今日 ${time}`,
    yesterday: (time) => `昨日 ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `Minecraft のメモリが足りなくなりました。Mod パックには、割り当てられた ${gb} GB より多くのメモリが必要です。`,
      outOfMemoryUnknown:
        'Minecraft のメモリが足りなくなりました。Mod パックには、もっと多くのメモリが必要です。',
      computerOutOfMemory:
        'ゲームの実行中に、このコンピューターのメモリが足りなくなりました。プレイする前に、Web ブラウザーなどほかのプログラムを閉じてください。',
      modMissing: (names) =>
        `見つからない Mod か、ほかの Mod が受け付けないバージョンの Mod があります：${list(names)}。`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? 'NeoForge が Mod を読み込めませんでした。'
          : `NeoForge が ${list(names)} を読み込めませんでした。`,
      modFilesHint:
        '壊れたファイルや、手動で追加した Mod が Mod パックのバージョンに合わないと、こうなります。',
      wrongJava: (found, needed) =>
        `ゲームは Java ${found} で起動しましたが、Mod パックには Java ${needed} が必要です。`,
      wrongJavaUnknown: (needed) =>
        `ゲームが違うバージョンの Java で起動しました。Mod パックには Java ${needed} が必要です。`,
      graphicsDriver: 'グラフィックドライバーの中でゲームがクラッシュしました。',
      graphicsDriverNamed: (driver) =>
        `グラフィックドライバー（${driver}）の中でゲームがクラッシュしました。`,
      modError: (names) =>
        names.length === 0
          ? 'Mod でエラーが発生しました。'
          : `${list(names)} でゲームがクラッシュしました。`,
      modChangeFailed: (names) =>
        names.length === 0
          ? 'Mod がゲームのコードを変更できませんでした。Mod が Mod パックのバージョンに合わないときに起こります。'
          : `${list(names)} がゲームのコードを変更できませんでした。Mod が Mod パックのバージョンに合わないときに起こります。`,
      unknown: 'ゲームのログには、理由が書かれていません。',
    },
    javaFix: {
      official:
        'Minecraft Launcher で「CosmioCraft」の起動構成を編集し、「その他のオプション」を開いて「Java 実行ファイル」の欄を空にしてください。ランチャー付属の Java が使われるようになります。',
      sklauncher:
        'SKlauncher で「CosmioCraft」プロファイルの設定を開き、Java を自動に戻してください。',
      other: 'CosmioCraft のインスタンスで Java 21 を使うように、ランチャーを設定してください。',
    },
    driverFix: {
      nvidia: 'NVIDIA から最新のドライバーをインストールして、コンピューターを再起動してください。',
      amd: 'AMD から最新のドライバーをインストールして、コンピューターを再起動してください。',
      intel: 'Intel から最新のドライバーをインストールして、コンピューターを再起動してください。',
      apple: '「システム設定」から最新の macOS アップデートをインストールしてください。',
    },
    driverFixUnknown:
      'グラフィックカードのメーカーの Web サイトから最新のドライバーをインストールして、コンピューターを再起動してください。',
    driverPage: {
      nvidia: 'NVIDIA のドライバーページ',
      amd: 'AMD のドライバーページ',
      intel: 'Intel のドライバーページ',
    },
    memorySuits: (computerGb, gb) =>
      `このコンピューターには ${computerGb} GB あるので、ゲームに ${gb} GB を割り当てても大丈夫です。`,
    memoryRaised: (gb) => `ゲームのメモリは今 ${gb} GB で、クラッシュしたときより増えています。`,
    memoryAtMost:
      'ゲームには、すでにこのコンピューターで割り当てられる最大量のメモリがありました。プレイする前にほかのプログラムを閉じるか、画質レベルを下げてください。',
    memoryInLauncher: (gb) =>
      `ランチャーの設定で、CosmioCraft のインスタンスに ${gb} GB を割り当ててください。`,
    memoryLess: (gb, computerGb) =>
      `また、ゲームは、このコンピューターの ${computerGb} GB のうち ${gb} GB を使う設定になっています。`,
    giveMemory: (gb) => `ゲームに ${gb} GB を割り当て`,
    memoryDone: (gb) => `完了しました。次の起動から、ゲームは ${gb} GB を使います。`,
    sendReport: 'また起きた場合は、下で問題レポートを作成して、サーバーの管理者に送ってください。',
    showDetails: 'ゲームのログを表示',
    hideDetails: 'ゲームのログを非表示',
    from: (file) => `${file} より`,
    tools: 'ツール',
    repairHint:
      'Mod パックのファイルが見つからないときや壊れているときは、下の「チェックと修復」で元に戻せます。',
    repair: {
      heading: 'チェックと修復',
      about:
        'Mod パックのすべてのファイルとランチャーの起動構成をチェックし、見つからないものや壊れているものを元に戻します。',
      start: 'チェックと修復',
    },
    report: {
      heading: '問題レポート',
      about:
        'ログ、クラッシュレポート、Mod パックの情報をまとめた 1 つのファイルで、サーバーの管理者に送るためのものです。サインイン用のトークン、ユーザー名、フォルダー名は取り除かれます。',
      make: 'レポートを作成',
      making: 'レポートを作成中',
      saved: {
        desktop: 'デスクトップに保存しました。ファイル名：',
        downloads: '「ダウンロード」フォルダーに保存しました。ファイル名：',
      },
      show: 'フォルダーで表示',
    },
    common: {
      heading: 'よくある問題',
      wontStart: {
        question: 'ゲームが起動しない',
        answer:
          '読み込み中にクラッシュした場合は、このページですぐに理由を説明します。何も説明がない場合は、上の「チェックと修復」を使ってください。見つからない、または壊れた Mod パックのファイルを元に戻します。それでも直らない場合は、問題レポートを作成して、サーバーの管理者に送ってください。',
      },
      cantJoin: {
        question: 'サーバーに入れない',
        answer: [
          '「',
          { page: 'home', text: 'ホーム' },
          '」には、サーバーがオンラインかどうかと、新しい Mod パックが出ているかどうかが表示されます。ゲーム内で Mod やバージョンが合わないというメッセージが出た場合は、Mod パックが古くなっています。サーバーが応答しない場合は、再起動中かもしれません。',
        ],
      },
      slow: {
        question: '動作が重い、カクつく',
        answer: (gb) => [
          '「',
          { page: 'extras', text: '追加 Mod と画質' },
          `」で「低」か「中」を選んでください。ゲームのメモリが ${gb} GB 未満なら、「`,
          { page: 'settings', text: '設定' },
          '」で増やしてください。',
        ],
      },
      crosshair: {
        question: 'クロスヘアの横に記号が出たままになる',
        answer: (key) =>
          `Quark の回転ロックです。オンの間は、置くブロックがすべて同じ向きになります。${key} でオン／オフを切り替えます。`,
        noKey: [
          'Quark の回転ロックです。オンの間は、置くブロックがすべて同じ向きになります。今はキーが割り当てられていません。「',
          { page: 'controls', text: '操作設定' },
          '」で Mod パックのキーを使うように設定してから、そのキーを押してください。',
        ],
      },
      looks: {
        question: 'ゲームの見た目が急に変わった',
        answer: (key) =>
          `${key} で Iris のシェーダーのオン／オフが切り替わります。もう一度 ${key} を押すと元に戻ります。`,
      },
    },
  },

  server: {
    heading: 'サーバー',
    askAddress:
      'サーバーアドレスは一度入力するだけです。アドレスはサーバーの管理者に聞いてください。',
    addressLabel: 'サーバーアドレス',
    save: '保存',
    cancel: 'キャンセル',
    change: '変更',
    checkAgain: '再確認',
    checking: '確認中',
    invalid:
      'サーバーアドレスではありません。play.example.com や 203.0.113.5:25565 のような形になります。',
    saveFailed: 'アドレスを保存できませんでした。もう一度試してください。',
    checkFailed: 'サーバーを確認できませんでした。もう一度試してください。',
    online: (n) =>
      n === 0 ? 'オンライン、プレイ中の人はいません' : `オンライン、${n} 人がプレイ中`,
    morePlayers: (n) => `ほか ${n} 人`,
    problem: {
      'not-found': 'このアドレスにはサーバーがありません。入力ミスがないか確認してください。',
      'no-answer': '応答がありません。再起動中かもしれません。',
      refused: 'オフラインです。コンピューターには届きますが、サーバーが動いていません。',
      'bad-reply': '応答はありましたが、Minecraft サーバーではありません。',
    },
  },
};
