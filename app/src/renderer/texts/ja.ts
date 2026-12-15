// Every text a player sees, in Japanese, as en.ts has them in English.
// Style: neutral and technical, impersonal: labels (体言止め) where English has a label or heading, です/ます in full
// sentences, no keigo, no あなた, no 自分で. ください only in instructions the player must carry out (recovering
// from an error), at most once per sentence; steps, advice and help procedures end in します, and a
// required step elsewhere is a statement (先に閉じる必要があります).
// Game terms follow Minecraft's ja_jp.json; UI conventions follow Microsoft's Japanese style guide.
// Punctuation is full-width (。、：？（）／) as in Minecraft's ja_jp.json, with a half-width space between Japanese
// and Latin words or numbers ("Java 21 を", "Mod パック", "3 個", "12 MB"). Long vowels: サーバー, フォルダー,
// コンピューター, but メモリ as Windows writes it.
// Glossary (keep later texts consistent with it; the server dashboard's texts use the same words):
//   pack: Mod パック (the modpack; パック alone would read as a resource pack)
//   mod: Mod (as Minecraft's ja_jp.json writes it); optional mods, the "extras": 追加 Mod
//   launcher: ランチャー (Minecraft Launcher and SKlauncher stay in Latin script)
//   installation (in the Minecraft Launcher): 起動構成 (the launcher's own Japanese word);
//   profile (SKlauncher): プロファイル; instance (Prism, MultiMC): インスタンス
//   game folder: ゲームフォルダー; the backups folder keeps its real name: backups フォルダー
//   world: ワールド; server: サーバー; server address: サーバーアドレス; screenshot: スクリーンショット (Minecraft)
//   game session: ゲームセッション; game log excerpt: ゲームのログの抜粋
//   key: キー; key bindings: キー割り当て; not set: 未割り当て (Minecraft's word for an unbound key)
//   pack default (key): Mod パックの初期設定
//   Controls page: 操作設定 (Minecraft's name for its own Controls screen)
//   Video Settings: ビデオ設定; render distance: 描画距離 (Minecraft)
//   graphics level: 画質 (低/中/高), the app's own preset; Minecraft's グラフィックス is a single game option
//   crash: クラッシュ; memory: メモリ; computer: コンピューター; shaders: シェーダー
//   install / update / repair / uninstall / reinstall: インストール / アップデート / 修復 / アンインストール / 再インストール
//   Check and repair: チェックと修復; Clean reinstall: クリーン再インストール; Problem report: 問題レポート
//   Create report: レポートを作成; Maintenance (settings section): メンテナンス
//   the server operator: サーバー管理者 (the person who runs the server); sign in: サインイン (Microsoft's word)
//   Retry (button and sentence): 再試行; Select: 選択; Stop: 中止; Play (the launcher's button): プレイ
//   Counters: キー、ファイル、Mod、フォルダー、ワールドは 個; changes and found items 件; players 人.
//   Names of pages, buttons and sections inside a sentence go in 「」, exactly as the page or button says:
//   「ヘルプ」の「チェックと修復」.
import type { Texts, Translation } from './en.ts';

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

export const ja: Translation = {
  languageName: '日本語',
  locale: 'ja',
  startFailed: 'CosmioCraft を起動できませんでした。アプリを閉じて、もう一度開いてください。',

  nav: {
    label: 'ページ',
    home: 'ホーム',
    guide: 'Mod パックガイド',
    screenshots: 'スクリーンショット',
    controls: '操作設定',
    extras: '追加 Mod と画質',
    performance: 'パフォーマンス',
    settings: '設定',
    help: 'ヘルプ',
  },

  problems: {
    'rate-limited':
      'GitHub がこの接続からのリクエストを一時的に制限しています。しばらくしてから再試行してください。制限は 1 時間以内に解除されます。',
    'needs-newer-app':
      'この Mod パックのバージョンには、より新しいアプリが必要です。先にアプリを更新してから、再試行してください。',
    'bad-release':
      'GitHub 上の Mod パックのリリースが不完全または破損しているため、インストールできません。しばらくしてから再試行してください。',
    'cant-tell':
      'Minecraft が実行中かどうかをアプリで判別できません。ゲームを閉じてから、閉じたことを確認してください。',
    'game-running':
      'Minecraft が実行中です。ゲームは終了時に設定を上書きするため、先に閉じる必要があります。',
    'launcher-running':
      'ランチャーが実行中です。ランチャーは終了時に設定を上書きするため、先に閉じる必要があります。',
    busy: 'インストールまたはアップデートを実行中です。完了するまで待つ必要があります。',
    'not-installed': 'このゲームフォルダーには Mod パックがインストールされていません。',
    offline: 'GitHub に接続できません。インターネット接続を確認して、再試行してください。',
    damaged:
      'ダウンロードしたファイルが繰り返し破損していました。しばらくしてから再試行してください。',
    'read-only': 'ゲームフォルダーを変更できません。読み取り専用になっていないか確認してください。',
    'disk-full': 'ディスクがいっぱいです。空き容量を確保して、再試行してください。',
    disk: 'ゲームフォルダー内のファイルを変更できませんでした。再試行してください。',
    cancelled: '中止しました。変更はありません。',
    'no-minecraft-folder':
      'このコンピューターでは、まだ Minecraft が起動されていません。ランチャーを一度開いてサインインしてから、再試行してください。',
    'launcher-not-set-up':
      'Minecraft Launcher の初期設定が完了していません。一度開いてサインインし、閉じてから再試行してください。',
    'launcher-file':
      'ランチャーの起動構成の一覧を読み込めないか、変更できませんでした。ランチャーを閉じて、再試行してください。',
    'missing-requirement':
      '選択した追加 Mod には、別の追加 Mod が必要です。両方を選択するか、両方の選択を解除します。',
    'not-enough-space':
      'Mod パックに必要なディスク容量が足りません。空き容量を確保して、再試行してください。',
    'java-download':
      'NeoForge のインストーラーに必要な Java 21 をダウンロードできませんでした。インターネット接続を確認して、再試行してください。',
    neoforge:
      'NeoForge のインストーラーが失敗しました。再試行し、再び失敗する場合は「ヘルプ」で問題レポートを作成してください。',
    'shared-folder':
      'ゲームフォルダーには Minecraft 自体のファイルも含まれるため、別の場所に移せません。代わりに「ヘルプ」の「チェックと修復」を使用してください。',
    'reinstall-stuck':
      '再インストールに失敗し、以前のゲームフォルダーを元に戻せませんでした。データは失われていません。フォルダーは下の一覧にあります。',
    'reinstall-copy-back':
      'Mod パックは再インストールされましたが、一部のファイルを元に戻せませんでした。それらはすべて、下の一覧にある以前のゲームフォルダーに残っています。',
    unknown:
      '予期しないエラーが発生しました。再試行し、解決しない場合は「ヘルプ」で問題レポートを作成してください。',
  },

  sidebar: {
    packVersion: (version) => `Mod パック ${version}`,
    appVersion: (version) => `アプリ ${version}`,
  },

  appUpdate: {
    check: 'アプリの更新を確認',
    checkAgain: 'もう一度確認',
    checking: 'アプリの更新を確認しています',
    current: 'アプリは最新です。',
    downloading: (version, percent) => `アプリ ${version} をダウンロードしています: ${percent}%`,
    downloadingAny: (version) => `アプリ ${version} をダウンロードしています`,
    failed: {
      offline: 'アプリの更新を確認できませんでした。GitHub に接続できません。',
      'rate-limited':
        'アプリの更新を確認できませんでした。GitHub がリクエストを一時的に制限しています。',
      damaged: 'アプリの更新ファイルが破損していました。次回の確認時にもう一度ダウンロードします。',
      disk: 'アプリの更新を保存できませんでした。ディスクの空き容量を確認してください。',
      unknown: 'アプリの更新に失敗しました。アプリは後でもう一度試します。',
    },
    limitedUntil: (time) =>
      `アプリの更新を確認できませんでした。GitHub が ${time} までリクエストを制限しています。`,
    ready: (version) => `アプリ ${version} をインストールできます。`,
    restart: '再起動してアップデート',
    out: (version) => `アプリ ${version} が利用可能です。`,
    download: 'ダウンロード',
  },

  launcher,
  /** The window's title: the page, then the app. */
  windowTitle: (page) => `${page} - CosmioCraft`,
  jobs: {
    kinds: {
      install: 'パックをインストール中',
      update: 'パックをアップデート中',
      repair: 'パックを修復中',
      reinstall: 'パックを再インストール中',
      extras: '追加 Mod を変更中',
      uninstall: 'パックをアンインストール中',
      cleanup: '古いファイルを整理中',
      settings: 'ゲームの変更を保存中',
      check: 'Mod パックのファイルをチェック中',
    },
    withPercent: (name, percent) => `${name}、${percent}%`,
    closeStops: (job) => `${job}。今アプリを閉じると中止されます。`,
    closeWaits: (job) => `${job}。もう中止できないため、完了後にアプリが閉じます。`,
    stopAndClose: '中止して閉じる',
    closeWhenDone: '完了後に閉じる',
    keepOpen: 'アプリを開いたままにする',
    closing: '完了したらすぐにアプリが閉じます。',
  },
  broken: {
    title: 'このページは動作を停止しました',
    about: '表示中に問題が発生しました。アプリの他の部分は引き続き使えます。',
    home: 'ホームへ',
    again: 'もう一度表示',
  },
  gameCheck: {
    closed: 'Minecraft は閉じています',
    retryNow: 'もう一度変更を実行してください。',
  },
  gamePlace: {
    loading: '読み込み中',
    titleScreen: 'タイトル画面またはメニュー',
    joining: 'ワールドへの参加中',
    joiningServer: (server) => `${server} への参加中`,
    inWorld: 'ワールド内',
    inServer: (server) => `${server} のワールド内`,
    singleplayer: 'シングルプレイのワールド内',
    closed: '正常終了の後',
  },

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
    rateLimited:
      'GitHub がこの接続からのリクエストを一時的に制限しています。新しい Mod パックが公開されている可能性があります。アプリは後でもう一度確認します。',
    rateLimitedUntil: (time) =>
      `GitHub がこの接続からのリクエストを ${time} まで制限しています。新しい Mod パックが公開されている可能性があります。`,
    needsNewerApp: (version, app) =>
      `CosmioCraft ${version} にはアプリ ${app} 以降が必要です。先にアプリを更新してください。更新の準備ができるとサイドバーに表示されます。`,
    needsNewerAppAny: (version) =>
      `CosmioCraft ${version} には、より新しいアプリが必要です。先にアプリを更新してください。更新の準備ができるとサイドバーに表示されます。`,
    badRelease: (version) =>
      `CosmioCraft ${version} は GitHub にありますが、ファイルが不完全または破損しているため、まだインストールできません。`,
    badReleaseAny:
      'GitHub 上の最新の Mod パックのリリースが不完全または破損しているため、まだインストールできません。',
    cacheDisk:
      'アプリのキャッシュフォルダーに書き込めないため、最新の Mod パックを読み込めません。ディスクの空き容量を確認してください。',
    checking: 'Mod パックを確認中',
    failed: 'Mod パックの確認に失敗',
    failedLead: 'ゲームフォルダーを読み込めませんでした。',
    tryAgain: '再試行',
    title: {
      ready: '準備完了',
      update: 'アップデートあり',
      'not-installed': '未インストール',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} はインストール済みです。プレイするには、ランチャーで CosmioCraft のインスタンスを起動します。`
        : `CosmioCraft ${version} はインストール済みです。プレイするには、${launcher[name ?? 'official']} を開いて CosmioCraft を選択し、「プレイ」を押します。`,
    updateLead: (installed, latest) =>
      `CosmioCraft ${latest} が利用可能です（インストール済み：${installed}）。古い Mod パックはサーバーに拒否される場合があります。`,
    notInstalledLead:
      'Mod パックは既存の Minecraft ランチャーにインストールされます。インストールには数分かかります。既存のワールドと設定は変更されません。',
    setUp: 'セットアップ',
    updateNow: '今すぐアップデート',
    crashed: '前回のゲームセッションはクラッシュしました。',
    seeWhy: '詳細を表示',
    offline: 'GitHub に接続できません。新しい Mod パックが公開されている可能性があります。',
    noRelease: 'GitHub に Mod パックのリリースはまだありません。',
    whatsNew: (version) => `${version} の変更点`,
    allReleases: 'すべてのリリース',
    releasePage: 'リリースページ',
    noNotes: 'このリリースにはリリースノートがありません。',
    serverTitle: 'サーバーは別のバージョンです',
    serverLead: (server, installed) =>
      `サーバーは CosmioCraft ${server} で、このコンピューターには ${installed} が入っています。バージョンが違うとサーバーに参加できないことがあります。`,
    versions: { installed: 'インストール済み', newest: '最新リリース', server: 'サーバー' },
    installVersion: (version) => `${version} をインストール`,
    serverReason: (version) => `サーバーは ${version} です。`,
    serverNotPublished: (version) =>
      `サーバーが示す CosmioCraft ${version} は公開されたリリースではないため、何もインストールしません。`,
    back: (version) => `${version} に戻す`,
    backReason: (version) => `${version} は前回の更新より前のバージョンです。`,
    cancel: 'キャンセル',
    changes: {
      heading: (from, to) => `${from} から ${to} へ`,
      added: (names) => `追加される Mod: ${list(names)}`,
      removed: (names) => `削除される Mod: ${list(names)}`,
      updated: (names) => `更新される Mod: ${list(names)}`,
      chaptersAdded: (titles) => `新しいクエストの章: ${quoted(titles)}`,
      chaptersRemoved: (titles) => `削除されるクエストの章: ${quoted(titles)}`,
      keysAdded: (labels) => `新しいキー: ${quoted(labels)}`,
      more: (n) => `ほか ${n} 件`,
      none: 'Mod、クエストの章、キーは変わりません。',
    },
  },

  controls: {
    title: '操作設定',
    loading: 'キー割り当てを読み込み中',
    failed: 'キー割り当てを読み込めませんでした。',
    tryAgain: '再試行',
    notInstalled:
      'Mod パックには専用のキー配置があります。先に「ホーム」から Mod パックをインストールする必要があります。',
    noPackData:
      'Mod パックのキー配置を GitHub からダウンロードできませんでした。インターネット接続を確認して、再試行してください。',
    notPlayed: 'Mod パックでゲームがまだ起動されていません。以下は初期設定のキーです。',
    allPack: 'すべてのキーが Mod パックの配置と一致しています。',
    yours: (n) => `${n} 個のキーが Mod パックの配置と異なります。`,
    clashes: (n) => `${n} 個のキーに、2 つの操作が割り当てられています。`,
    reset: 'すべてのキーを Mod パックの配置にリセット',
    resetQuestion:
      '変更したキーも含め、すべてのキーが Mod パックの配置に戻ります。現在の設定のコピーは、ゲームフォルダーの backups フォルダーに保存されます。',
    resetConfirm: 'キーをリセット',
    cancel: 'キャンセル',
    resetDone: 'キーを Mod パックの配置にリセットしました。次回のゲーム起動時に反映されます。',
    groups: 'キーのグループ',
    allGroups: 'すべてのキー',
    find: 'キーを検索',
    findHint: '名前またはキー（例：Alt+J）',
    count: (n) => `キー ${n} 個`,
    noMatch: (query) => `「${query}」に一致するキーはありません。`,
    notSet: '未割り当て',
    packKey: (name) => `Mod パックの初期設定：${name}`,
    usePackKey: 'Mod パックの初期設定を使用',
    sameKeyAs: (labels) => `${quoted(labels)}と同じキーです。`,
    changeHint: 'キーを選択すると変更できます。ゲームを閉じておく必要があります。',
    changeKey: (label, key) => `${label}：${key}。変更`,
    recording: (label) => `${label} の新しいキー`,
    pressKey: 'キーを押すか、ここをクリック',
    noKey: 'キーなし',
    keyUnusable: 'このキーはゲームで使用できません。',
    keySet: 'キーを変更しました。次回のゲーム起動時に反映されます。',
  },

  install: {
    removedBackups: {
      windows: (names) => `mods フォルダーの古いバックアップをごみ箱に移動しました: ${list(names)}`,
      mac: (names) => `mods フォルダーの古いバックアップをゴミ箱に移動しました: ${list(names)}`,
      linux: (names) => `mods フォルダーの古いバックアップをゴミ箱に移動しました: ${list(names)}`,
    },
    preparing: '必要な変更を確認中',
    steps: {
      'pack-data': 'Mod パックのデータをダウンロード中',
      checking: 'ファイルを確認中',
      java: 'Java 21 をダウンロード中',
      neoforge: 'NeoForge をインストール中',
      mods: 'Mod をダウンロード中',
      settings: 'キーと設定を適用中',
      profile: 'CosmioCraft をランチャーに追加中',
      moving: '古いファイルを移動中',
      removing: 'ファイルを削除中',
    },
    filesDone: (done, total) => `${done}/${total} ファイル`,
    bytesDone: (done, total) => `${mb(done)}/${mb(total)} MB`,
    stop: '中止',
    download: (files, bytes) => `ダウンロードするファイル：${files} 個（${mb(bytes)} MB）`,
    nothingToDownload: 'すべてのファイルがそろっています。',
    javaToo:
      'NeoForge のインストーラーには Java 21 が必要なため、これもダウンロードします（約 50 MB）。',
    neoForgeToo: 'NeoForge もランチャーに追加します。',
    moveOld: (n) => `古い Mod パックのファイル ${n} 個を、バックアップフォルダーに移動します。`,
    foreign: (n) =>
      `このフォルダーにあるほかの Mod ファイル ${n} 個をバックアップフォルダーに移動し、ゲームが Mod パックだけを読み込むようにする`,
    newExtras: '新しい追加 Mod',
    extras: '追加 Mod',
    needs: (names) => `${list(names)} が必要です。`,
    comesWith: (names) => `${list(names)} も一緒にインストールされます。`,
    noLauncherFolder:
      'このコンピューターでは、まだ Minecraft が起動されていません。ランチャーを一度開いてサインインしてから、ここに戻ります。',
    launcherNotSetUp:
      'Minecraft Launcher の初期設定が完了していません。一度開いてサインインし、閉じてから、ここに戻ります。',
    missing: (names) =>
      `${list(names)} には、別の追加 Mod が必要です。両方を選択するか、両方の選択を解除します。`,
    space: (need, free) =>
      `Mod パックには、このディスクに ${mb(need)} MB が必要です。空き容量は ${mb(free)} MB です。`,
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
        ? 'Mod パックのファイルはすべて正常です。修復は不要でした。'
        : `見つからないファイルまたは破損したファイル ${n} 個を復元しました。`,
    extrasDone: '保存しました。追加 Mod の変更は次回のゲーム起動時に反映されます。',
    theirs: (n) => `Mod パックに含まれない Mod ${n} 個は、そのまま残しました。`,
    check: {
      allMatch: (n, version) =>
        `Mod パックのファイル ${n} 個はすべて CosmioCraft ${version} と一致しています。`,
      differ: (n, version) => `CosmioCraft ${version} との違いが ${n} 件あります:`,
      missing: '見つかりません',
      changed: '変更あり: 破損しているか別のビルドです',
      disabled: '無効',
      extra: 'Mod パックに含まれません',
      neoForgeOther: (found, needed) => `バージョン ${found}。Mod パックには ${needed} が必要です`,
      neoForgeMissing: (needed) => `バージョン ${needed} がインストールされていません`,
      more: (n) => `ほか ${n} 件`,
    },
    movedAdded: (n, folder) =>
      `Mod パックに含まれない Mod ${n} 個を、ゲームフォルダーの backups/${folder} に移しました。`,
  },

  setup: {
    existing: {
      installed: (version) =>
        `CosmioCraft ${version} はこのコンピューターにすでにインストールされています。`,
      folder: (folder) => `ゲームフォルダー: ${folder}`,
      launcher: (name) => `ランチャー: ${name}`,
      use: 'このインストールを使う',
      orAgain:
        'アプリはその場所のまま管理します。もう一度セットアップする場合は下から選んでください。',
      played: 'パックがプレイされたフォルダー',
      playedNote: 'このいずれかにインストールすると、ワールドと設定はそのまま残ります。',
    },
    instanceLaunchers: {
      prism: 'Prism Launcher',
      curseforge: 'CurseForge',
      modrinth: 'Modrinth App',
      sklauncher4: 'SKlauncher 4',
    },
    loader: {
      right: (version) =>
        `このインスタンスには、パックに必要な NeoForge ${version} が入っています。`,
      missing: (neoForge, minecraft) =>
        `このインスタンスには NeoForge がありません。先にランチャーで Minecraft ${minecraft} 用の NeoForge ${neoForge} を追加してください。`,
      wrong: (has, neoForge) =>
        `このインスタンスの NeoForge は ${has} ですが、パックには NeoForge ${neoForge} が必要です。先にランチャーで変更してください。`,
      needs: (neoForge, minecraft) =>
        `インスタンスには Minecraft ${minecraft} と NeoForge ${neoForge} が必要です。`,
      listVersion: (launcher, version) => `${launcher}、NeoForge ${version}`,
      listNone: (launcher) => `${launcher}、NeoForge なし`,
    },
    steps: { launcher: 'ランチャー', server: 'サーバー', install: 'インストール' },
    stepsLabel: 'セットアップの手順',
    looking: 'ランチャーを検索中',
    launcherTitle: 'Minecraft のランチャー',
    launcherLead:
      'CosmioCraft は既存のランチャーに Mod パックをインストールします。サインインとゲームの起動は、引き続きそのランチャーで行います。',
    launcherLabel: 'ランチャー',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'その他のランチャー',
    },
    foundAt: (folder) => `検出されました。ゲームフォルダー：${folder}`,
    found: 'このコンピューターで検出',
    notFound: 'このコンピューターでは未検出',
    otherDetail:
      'Prism、CurseForge、MultiMC などのランチャー：インスタンスのフォルダーを選択すると、CosmioCraft がそこに Mod パックをインストールします。',
    noneFound: {
      before: 'このコンピューターにランチャーが見つかりませんでした。',
      link: 'minecraft.net',
      after:
        ' から Minecraft Launcher をインストールしてここに戻るか、別のランチャーのフォルダーを選択します。',
    },
    notThere: (name) =>
      `${name} はこのコンピューターにインストールされていません。先にインストールするか、別のランチャーを選択します。`,
    ownProfile:
      'Mod パックには専用の起動構成またはインスタンスが作成されます。ほかのワールド、パック、設定は変更されません。',
    pickFolder: 'インスタンスのフォルダーを選択',
    pickAnother: '別のフォルダーを選択',
    picked: (folder) => `インストール先：${folder}`,
    select: '選択',
    instances: 'このコンピューターで見つかったインスタンス',
    folderProblems: {
      'not-found': 'そのフォルダーは存在しません。',
      'not-a-folder': 'このパスはフォルダーではなく、ファイルです。',
      'not-absolute': 'フォルダーの完全なパスではありません。',
      empty: 'フォルダーが選択されていません。',
    },
    needFolder: '先にインスタンスのフォルダーを選択する必要があります。',
    continue: '次へ',
    back: '戻る',
    serverTitle: 'サーバー',
    serverSet: (address) => `${address} の状態は「ホーム」に表示されます。`,
    skip: 'スキップ',
    installTitle: 'インストール',
    installLead: '追加 Mod の選択後にインストールします。所要時間は数分です。',
    goHome: 'ホームへ',
  },

  extras: {
    title: '追加 Mod と画質',
    loading: 'ビデオ設定を読み込み中',
    failed: 'ビデオ設定を読み込めませんでした。',
    tryAgain: '再試行',
    notInstalled:
      '先に「ホーム」から Mod パックをインストールする必要があります。画質レベルは、その後ここで設定できます。',
    graphics: '画質',
    level: '画質レベル',
    levels: { low: '低', medium: '中', high: '高' },
    levelNotes: {
      low: '古いノートパソコン向け：描画距離は短め、葉は軽量表示、雲と影はなし。',
      medium:
        '一般的なコンピューター向け：サーバーの描画距離をすべて表示し、フレームレートも安定。',
      high: 'ゲーミング PC 向け：遠距離描画、3D の雲、すべての効果。',
    },
    ownMix:
      'カスタムのビデオ設定が使用されています。レベルを選択すると、描画距離、葉、パーティクル、影、雲、ライティングの設定が置き換わります。',
    suits: (level) =>
      `このコンピューターの推奨：「${level}」。個々の設定は、ゲームの「ビデオ設定」で引き続き変更できます。`,
    apply: '適用',
    undo: '元に戻す',
    saving: '保存中',
    saved: '保存しました。次回のゲーム起動時に反映されます。',
    mods: '追加 Mod',
    modsFailed: '追加 Mod を読み込めませんでした。',
    modsOffline:
      'Mod パックの追加 Mod の一覧を GitHub からダウンロードできませんでした。インターネット接続を確認してください。',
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
    noLauncher: '未選択。Mod パックのインストール時に選択します。',
    gameFolder: 'ゲームフォルダー',
    noGameFolder: 'なし。Mod パックのインストール時に作成されます。',
    openFolder: 'フォルダーを開く',
    opened: {
      windows: 'エクスプローラーで開きました。',
      mac: 'Finder で開きました。',
      linux: 'ファイルマネージャーで開きました。',
    },
    memory: 'ゲームのメモリ',
    memoryLoading: 'ランチャーの設定を読み込み中',
    gb: (gb) => `${gb} GB`,
    memoryRight: (computerGb) =>
      `このコンピューター（${computerGb} GB）でこの Mod パックに推奨される量です。`,
    memoryLow:
      'この Mod パックには少なすぎます。ゲームがカクついたり、クラッシュしたりする場合があります。',
    memoryHigh: 'Mod パックに必要な量より多く、ほかのプログラムが使えるメモリが減ります。',
    memoryElsewhere: (gb, computerGb) =>
      `ランチャーで、CosmioCraft のインスタンスに設定します。推奨：${gb} GB（このコンピューターは ${computerGb} GB）。`,
    memoryNoProfile:
      'ランチャーに CosmioCraft の起動構成がまだありません。Mod パックのインストール時に作成されます。',
    save: '保存',
    saving: '保存中',
    undo: '元に戻す',
    memorySaved: (gb) => `保存しました。次回の起動から、ゲームは ${gb} GB を使用します。`,
    server: 'サーバー',
    serverAddress: 'サーバーアドレス',
    noServer: '未設定。アドレスはサーバー管理者から提供されます。',
    change: '変更',
    app: 'アプリ',
    language: '言語',
    version: 'バージョン',
    fix: 'メンテナンス',
    cleanup: {
      listTitle: '見つかった残りファイル',
      name: '古いファイルの整理',
      about:
        '以前のインストールで残ったファイルを検索します。対象は、ダウンロードしたリリース、補助スクリプト、一時ファイル、古い PowerShell メニュー、余分なランチャーの起動構成です。',
      look: '検索',
      looking: '検索中',
      nothing: '残っているファイルはありません。',
      found: (n) => `残っている項目が ${n} 件見つかりました。`,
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
        '選択したゲームフォルダーを削除すると、中のワールドとスクリーンショットも削除されます。',
      move: {
        windows: '選択した項目をごみ箱へ移動',
        mac: '選択した項目をゴミ箱へ移動',
        linux: '選択した項目をゴミ箱へ移動',
      },
      moving: '削除中',
      removed: (n) => `${n} 件を削除しました。`,
      failed: (names) =>
        `${list(names)} を削除できませんでした。使用中のプログラムを閉じて、再試行してください。`,
    },
    reinstall: {
      name: 'クリーン再インストール',
      about:
        '「チェックと修復」で直らないインストールに使用します。ゲームフォルダーを別の場所に移し、Mod パックを新しくインストールしてから、ワールド、スクリーンショット、設定、キーを復元します。',
      notInstalled: 'Mod パックはインストールされていません。',
      sharedFolder:
        'ゲームフォルダーには Minecraft 自体のファイルも含まれるため、別の場所に移せません。Mod パックのファイルは「ヘルプ」の「チェックと修復」で修復できます。',
      start: '再インストール',
      question:
        'CosmioCraft を最初から再インストールしますか？すべての Mod を再ダウンロードするため、数分かかります。先に Minecraft とランチャーを閉じる必要があります。',
      confirm: '再インストール',
      cancel: 'キャンセル',
      stop: '中止',
      done: (version) =>
        `CosmioCraft ${version} を再インストールしました。ワールド、スクリーンショット、設定、キーは復元済みです。`,
      checkFirst:
        '以前のゲームフォルダーは残してあります。削除は、ゲームを一度起動してワールドを確認した後に行います。',
      oldFolders: (n) => `クリーン再インストールで残った以前のゲームフォルダー（${n} 個）：`,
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
        'このコンピューターから Mod パック（Mod とランチャーの起動構成）を削除します。Minecraft、ほかの起動構成、NeoForge は残ります。',
      notInstalled: 'Mod パックはインストールされていません。',
      start: 'アンインストール',
      question:
        'CosmioCraft をアンインストールしますか？ワールドは、手動で削除しない限りゲームフォルダーに残ります。',
      setAside: {
        windows: (count) =>
          count === 1
            ? 'クリーン再インストールで残った以前のゲームフォルダーもごみ箱へ移動されます。'
            : `クリーン再インストールで残った以前のゲームフォルダー ${String(count)} 個もごみ箱へ移動されます。`,
        mac: (count) =>
          count === 1
            ? 'クリーン再インストールで残った以前のゲームフォルダーもゴミ箱へ移動されます。'
            : `クリーン再インストールで残った以前のゲームフォルダー ${String(count)} 個もゴミ箱へ移動されます。`,
        linux: (count) =>
          count === 1
            ? 'クリーン再インストールで残った以前のゲームフォルダーもゴミ箱へ移動されます。'
            : `クリーン再インストールで残った以前のゲームフォルダー ${String(count)} 個もゴミ箱へ移動されます。`,
      },
      folderToo: {
        windows:
          'ゲームフォルダー全体もごみ箱へ移動する。ワールド、スクリーンショット、設定は、先に「ドキュメント」へ移動されます。',
        mac: 'ゲームフォルダー全体もゴミ箱へ移動する。ワールド、スクリーンショット、設定は、先に「ドキュメント」へ移動されます。',
        linux:
          'ゲームフォルダー全体もゴミ箱へ移動する。ワールド、スクリーンショット、設定は、先に「ドキュメント」へ移動されます。',
      },
      confirm: 'アンインストール',
      cancel: 'キャンセル',
      working: 'アンインストール中',
      done: 'CosmioCraft をアンインストールしました。',
      worldsStay: 'ワールドはゲームフォルダーに残っています。',
      keptIn: (path) => `ワールド、スクリーンショット、設定は ${path} に移動されました。`,
      folderLeft: (path) => `ゲームフォルダーを削除できませんでした。${path} に残っています。`,
      modsLeft: (path) => `Mod パックの Mod を削除できませんでした。${path} に残っています。`,
      setAsideLeft: (paths) =>
        `クリーン再インストールで残った以前のゲームフォルダーを削除できませんでした。次の場所に残っています：${paths.join('、')}。`,
    },
    appData: {
      name: 'アプリのデータ',
      about:
        'アプリの削除後も残る、設定、ダウンロード、パフォーマンスの計測結果、ログです。インストール済みの Mod パックとワールドには影響しません。',
      start: '削除',
      question: 'アプリのデータを削除しますか？アプリは終了します。',
      confirm: '削除して終了',
      cancel: 'キャンセル',
      working: '終了中',
    },
  },

  help: {
    title: 'ヘルプ',
    loading: '前回のゲームセッションを読み込み中',
    failed: '前回のゲームセッションを読み込めませんでした。',
    tryAgain: '再試行',
    notInstalled:
      'Mod パックのインストール後、ゲームがクラッシュした場合は、このページに原因が表示されます。',
    neverPlayed:
      'Mod パックでゲームがまだ起動されていません。クラッシュした場合は、このページに原因が表示されます。',
    normal: '前回のゲームセッションは正常に終了しました。',
    running: 'ゲームは実行中のようです。',
    unfinished:
      '前回のゲームセッションは正常に終了していません。ゲームがフリーズして強制終了されたか、コンピューターの電源が切れました。',
    crashed: '前回のゲームセッションはクラッシュしました',
    stoppedAt: (place) => `ゲーム停止時の状況：${place}。`,
    today: (time) => `今日 ${time}`,
    yesterday: (time) => `昨日 ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `Minecraft のメモリが不足しました。Mod パックには、割り当てられた ${gb} GB より多くのメモリが必要です。`,
      outOfMemoryUnknown:
        'Minecraft のメモリが不足しました。Mod パックには、割り当て量より多くのメモリが必要です。',
      computerOutOfMemory:
        'ゲームの実行中に、コンピューターのメモリが不足しました。プレイ前に、Web ブラウザーなどほかのプログラムを閉じます。',
      modMissing: (names) =>
        `見つからない Mod、またはほかの Mod が受け付けないバージョンの Mod があります：${list(names)}。`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? 'NeoForge が Mod を読み込めませんでした。'
          : `NeoForge が ${list(names)} を読み込めませんでした。`,
      modFilesHint:
        '主な原因：破損したファイル、または Mod パックのバージョンに合わない手動追加の Mod。',
      wrongJava: (found, needed) =>
        `ゲームは Java ${found} で起動しました。Mod パックには Java ${needed} が必要です。`,
      wrongJavaUnknown: (needed) =>
        `ゲームが互換性のないバージョンの Java で起動しました。Mod パックには Java ${needed} が必要です。`,
      graphicsDriver: 'グラフィックドライバー内でゲームがクラッシュしました。',
      graphicsDriverNamed: (driver) =>
        `グラフィックドライバー（${driver}）内でゲームがクラッシュしました。`,
      modError: (names) =>
        names.length === 0
          ? 'Mod でエラーが発生しました。'
          : `${list(names)} でゲームがクラッシュしました。`,
      modChangeFailed: (names) =>
        names.length === 0
          ? 'Mod がゲームのコードを変更できませんでした。Mod が Mod パックのバージョンに合わない場合に発生します。'
          : `${list(names)} がゲームのコードを変更できませんでした。Mod が Mod パックのバージョンに合わない場合に発生します。`,
      unknown: 'ゲームのログには原因が記載されていません。',
    },
    javaFix: {
      official:
        'Minecraft Launcher で「CosmioCraft」の起動構成を編集し、「その他のオプション」を開いて「Java 実行ファイル」の欄を空にします。これで、ランチャー付属の Java が使用されます。',
      sklauncher: 'SKlauncher で「CosmioCraft」プロファイルの設定を開き、Java を自動に設定します。',
      other: 'CosmioCraft のインスタンスで Java 21 を使用するように、ランチャーを設定します。',
    },
    driverFix: {
      nvidia: 'NVIDIA から最新のドライバーをインストールし、コンピューターを再起動します。',
      amd: 'AMD から最新のドライバーをインストールし、コンピューターを再起動します。',
      intel: 'Intel から最新のドライバーをインストールし、コンピューターを再起動します。',
      apple: '「システム設定」から最新の macOS アップデートをインストールします。',
    },
    driverFixUnknown:
      'グラフィックカードのメーカーの Web サイトから最新のドライバーをインストールし、コンピューターを再起動します。',
    driverPage: {
      nvidia: 'NVIDIA のドライバーページ',
      amd: 'AMD のドライバーページ',
      intel: 'Intel のドライバーページ',
    },
    memorySuits: (computerGb, gb) =>
      `このコンピューターのメモリは ${computerGb} GB です。ゲームには ${gb} GB を割り当てられます。`,
    memoryRaised: (gb) => `ゲームのメモリは現在 ${gb} GB で、クラッシュ時より多くなっています。`,
    memoryAtMost:
      'ゲームには、このコンピューターで割り当て可能な最大量のメモリがすでにありました。プレイ前にほかのプログラムを閉じるか、より低い画質レベルを選択します。',
    memoryInLauncher: (gb) =>
      `ランチャーの設定で、CosmioCraft のインスタンスに ${gb} GB を割り当てます。`,
    memoryLess: (gb, computerGb) =>
      `また、ゲームは、このコンピューターの ${computerGb} GB のうち ${gb} GB を使用する設定です。`,
    giveMemory: (gb) => `ゲームに ${gb} GB を割り当て`,
    memoryDone: (gb) => `保存しました。次回の起動から、ゲームは ${gb} GB を使用します。`,
    sendReport: '問題が再発する場合は、下で問題レポートを作成し、サーバー管理者に送ります。',
    showDetails: 'ゲームのログの抜粋を表示',
    hideDetails: 'ゲームのログの抜粋を非表示',
    from: (file) => `${file} より`,
    tools: 'ツール',
    repairHint:
      '見つからない、または破損した Mod パックのファイルは、下の「チェックと修復」で復元できます。',
    rule: {
      jars: 'ファイル',
      moveJars: (n) =>
        n === 1
          ? 'バックアップフォルダーに移動'
          : `${n} 個のファイルをバックアップフォルダーに移動`,
      shadersOff: 'シェーダーをオフ',
      shadersAreOff: 'シェーダーはオフです。',
      moved: (n, folder) =>
        `${n} 個のファイルを、ゲームフォルダーの backups/${folder} に移動しました。`,
      restored: 'Mod パックのファイルを復元しました。',
      undo: '元に戻す',
      undone: '変更を元に戻しました。',
    },
    upload: {
      heading: 'ログのアップロード',
      about:
        'アップロードの前に、ゲームのログをクリーンアップして表示します。プレイヤー名、ユーザーフォルダー、アドレス、トークン、セッション ID は削除されます。',
      prepare: 'ログをクリーンアップ',
      cleaning: 'ログをクリーンアップ中',
      none: 'ゲームのログはまだありません。Mod パックでゲームがまだ起動されていません。',
      notice:
        'アップロードすると、このテキストが外部サービスの mclo.gs に送信され、リンクを知っている人なら誰でも開けるリンクが作成されます。',
      preview: (file) => `クリーンアップ済みの ${file}`,
      lines: (n) => `${n} 行。`,
      linesCut: (n) =>
        `${n} 行。ログが mclo.gs で保存できる長さを超えているため、先頭と末尾の部分を含めています。`,
      send: 'mclo.gs にアップロード',
      sending: 'アップロード中',
      cancel: 'キャンセル',
      sent: 'ログをアップロードしました。',
      sentNote:
        'リンクから mclo.gs 上のログを開けます。リンクを知っている人は誰でも読むことができます。',
    },
    startTime: {
      last: (seconds, version) => `前回の起動：${seconds} 秒（バージョン ${version}）。`,
      lastNoVersion: (seconds) => `前回の起動：${seconds} 秒。`,
      previous: (seconds, version) => `バージョン ${version}：${seconds} 秒。`,
      none: '起動時間：ゲームのログに記録がありません。',
    },
    repair: {
      heading: 'チェックと修復',
      about:
        'Mod パックのすべてのファイルとランチャーの起動構成を検証し、見つからないものや破損したものを復元します。',
      check: 'ファイルをチェック',
      checking: 'ファイルをチェック中',
      restore: 'Mod パックのファイルを復元',
      restoreNote:
        '見つからないファイルと変更されたファイルをダウンロードし直します。Mod パックに含まれない Mod は、ゲームフォルダー内のバックアップフォルダーに移します。',
      neoForgeElsewhere:
        'NeoForge はランチャーのインスタンス設定で選びます。そこで Mod パックに必要なバージョンを選んでください。',
    },
    report: {
      heading: '問題レポート',
      about:
        'ログ、クラッシュレポート、Mod パックの情報をまとめた 1 つのファイルで、サーバー管理者に送るためのものです。サインイン用のトークン、ユーザー名、フォルダー名は削除されます。',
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
          '読み込み中にクラッシュした場合、その原因はこのページにすぐ表示されます。原因が表示されない場合は、上の「チェックと修復」で、見つからない、または破損した Mod パックのファイルを復元します。解決しない場合は、問題レポートを作成してサーバー管理者に送ります。',
      },
      cantJoin: {
        question: 'サーバーに参加できない',
        answer: [
          '「',
          { page: 'home', text: 'ホーム' },
          '」には、サーバーの状態と、新しい Mod パックの有無が表示されます。ゲーム内で Mod やバージョンの不一致に関するメッセージが出る場合は、Mod パックが古くなっています。サーバーが応答しない場合は、再起動中の可能性があります。',
        ],
      },
      slow: {
        question: 'フレームレートが低い、カクつく',
        answer: (gb) => [
          '「',
          { page: 'performance', text: 'パフォーマンス' },
          '」で計測すると、フレームレートを制限している部分を特定できます。「',
          { page: 'extras', text: '追加 Mod と画質' },
          `」で「低」または「中」を選択します。ゲームのメモリが ${gb} GB 未満の場合は、「`,
          { page: 'settings', text: '設定' },
          '」で増やします。',
        ],
      },
      crosshair: {
        question: 'クロスヘアの横に記号が表示される',
        answer: (key) =>
          `Quark の回転ロックがオンになっています。置くブロックはすべて同じ向きになります。${key} でオン／オフを切り替えます。`,
        noKey: [
          'Quark の回転ロックがオンになっています。置くブロックはすべて同じ向きになります。この機能にはキーが割り当てられていません。「',
          { page: 'controls', text: '操作設定' },
          '」で Mod パックの初期設定のキーを使用し、そのキーを押します。',
        ],
      },
      looks: {
        question: 'ゲームの見た目が変わった',
        answer: (key) =>
          `${key} で Iris のシェーダーのオン／オフを切り替えます。もう一度 ${key} を押すと元に戻ります。`,
      },
    },
  },

  guide: {
    cached: (version) => `アプリが最後にダウンロードした CosmioCraft ${version} の内容です。`,
    title: 'Mod パックガイド',
    loading: 'Mod パックのデータを読み込み中',
    offline:
      'Mod パックのデータを GitHub からダウンロードできませんでした。インターネット接続を確認して、再試行してください。',
    tryAgain: '再試行',
    installed: (version) => `インストール済みの CosmioCraft ${version} の内容です。`,
    latest: (version) =>
      `最新リリースの CosmioCraft ${version} の内容です。Mod パックはまだインストールされていません。`,
    view: '表示',
    views: { mods: 'Mod', chapters: 'クエストチャプター' },
    mods: 'Mod',
    modCount: (n) => `Mod ${n} 個`,
    libraries: 'ライブラリ',
    find: 'Mod を検索',
    findHint: '名前または追加内容（例：backpack）',
    noMatch: (words) => `「${words}」に一致する Mod はありません。`,
    newIn: (version) => `${version} で追加`,
    otherMods: 'その他の Mod',
    optional: '追加 Mod：「追加 Mod と画質」でオン／オフを切り替えます。',
    library: 'ライブラリ：ほかの Mod が必要とする Mod です。単独では何も追加しません。',
    shaderPack: 'シェーダーパック：ゲーム内の Iris のシェーダーパックメニューで選択します。',
    gunPack: 'Timeless and Classics Zero 用の銃パックです。サーバーとすべてのゲームに含まれます。',
    comesWith: (names) => `「追加 Mod と画質」の ${list(names)} と一緒にインストールされます。`,
    page: 'Mod のページ',
    chapters: 'クエストチャプター',
    chapterCount: (chapters, quests) => `チャプター ${chapters} 個、クエスト ${quests} 個`,
    questCount: (n) => `クエスト ${n} 個`,
    bookNote: [
      'クエストブックは、ゲーム内で「',
      { page: 'controls', text: '操作設定' },
      '」に表示されるキーを押して開きます。クエストの進行状況はサーバーに保存されます。',
    ],
    noBook: 'この Mod パックのバージョンにはクエストブックがありません。',
    ungrouped: 'チャプター',
    neededBy: (names) => `必要とする Mod：${names.join('、')}`,
    findQuest: 'クエストを検索',
    findQuestHint: 'タイトルまたはタスク（例：Moon）',
    questMatches: (n) => `一致するクエスト ${n} 個`,
    noQuestMatch: (words) => `「${words}」に一致するクエストはありません。`,
    questOptional: '任意',
    questRepeatable: '繰り返し可能',
    questTasks: 'タスク',
    questAfter: (titles) => `前提クエスト：${quoted(titles)}`,
    task: {
      item: (what, count) => (count > 1 ? `入手：${what} × ${count}` : `入手：${what}`),
      kill: (what, count) => (count > 1 ? `討伐：${what} × ${count}` : `討伐：${what}`),
      advancement: (what) => `進捗：${what}`,
      structure: (what) => `発見：${what}`,
      biome: (what) => `バイオームを訪れる：${what}`,
      dimension: (what) => `移動：${what}`,
      stat: (what, count) => `統計 ${what}：${count}`,
      checkmark: (what) => `クエストブックでチェック：${what}`,
      tick: 'クエストブックでチェック',
      other: 'ガイドで説明していないタスク',
    },
  },

  screenshots: {
    title: 'スクリーンショット',
    loading: 'スクリーンショットを読み込み中',
    failed: 'スクリーンショットを読み込めませんでした。',
    tryAgain: '再試行',
    notInstalled:
      '先に「ホーム」から Mod パックをインストールする必要があります。ゲームのスクリーンショットは、その後ここに一覧表示されます。',
    count: (n) => `${n} 枚`,
    openFolder: 'フォルダーを開く',
    empty: 'スクリーンショットはまだありません。ゲーム内で F2 を押すと保存されます。',
    emptyKey: (key) =>
      `スクリーンショットはまだありません。ゲーム内で ${key} を押すと保存されます。`,
    picture: (when) => `${when} のスクリーンショット`,
    position: (n, total) => `${n}/${total}`,
    previous: '前へ',
    next: '次へ',
    all: 'すべてのスクリーンショット',
    copy: '画像をコピー',
    copied: 'クリップボードにコピーしました。',
    open: '開く',
    show: 'フォルダーで表示',
    trash: {
      windows: 'ごみ箱へ移動',
      mac: 'ゴミ箱へ移動',
      linux: 'ゴミ箱へ移動',
    },
    trashed: {
      windows: 'ごみ箱へ移動しました。',
      mac: 'ゴミ箱へ移動しました。',
      linux: 'ゴミ箱へ移動しました。',
    },
    unreadable: 'この画像を読み込めませんでした。',
    megabytes: (amount) => `${amount} MB`,
    kilobytes: (amount) => `${amount} KB`,
    keys: '方向キーで前後の画像に移動し、Esc で一覧に戻ります。',
  },

  performance: {
    title: 'パフォーマンス',
    loading: 'ゲームの状態を読み込み中',
    failed: 'パフォーマンスの計測結果を読み込めませんでした。',
    tryAgain: '再試行',
    notInstalled:
      '先に「ホーム」から Mod パックをインストールする必要があります。パフォーマンスの計測では、実行中のゲームを記録します。',
    lead: 'パフォーマンスの計測では、普段どおりにプレイしている間のプロセッサー、グラフィックカード、メモリを記録し、フレームレートを制限している部分と、改善に役立つ変更を示します。',
    kind: '種類',
    kinds: {
      play: '通常のプレイ',
      fixed: '固定テスト',
    },
    fixedLead:
      '固定テストはゲーム内で 1 分間行われます。フレームレートの上限と垂直同期なしで視点がプレイヤーの周囲を回るため、設定の変更前後など、同じ場所での結果を比較できます。',
    fixedRunning:
      'ゲームは実行中です。固定テストは、ゲームウィンドウが前面にあり、メニューが開いていない状態になると始まります。移動する、ダメージを受ける、メニューを開くと中止されます。',
    fixedWaiting:
      'ゲームウィンドウを待っています。前面にあり、メニューが開いていない状態になるとテストが始まります。',
    fixedNote:
      'ゲーム内で移動する、ダメージを受ける、メニューを開くと、テストは結果なしで中止されます。',
    length: '計測時間',
    minutes: (n) => `${n} 分`,
    gameRunning:
      'ゲームは実行中です。計測中は、拠点、村、戦闘など、負荷の高い場面で普段どおりにプレイします。アプリはゲームの背後に置いたままで計測できます。',
    gameClosed: '先にゲームを起動する必要があります。計測では、実行中のゲームを記録します。',
    gameUnknown: 'ゲームが実行中かどうかを判別できません。実行していない場合は、先に起動します。',
    start: '計測を開始',
    starting: '開始中',
    problems: {
      'game-not-running':
        'Mod パックでゲームが実行されていません。ゲームを起動してから、計測を開始してください。',
      'cant-measure':
        'このコンピューターがゲームの動作状況を報告しなかったため、計測で記録できませんでした。詳細はアプリのログにあります。',
      'not-installed': 'このゲームフォルダーには Mod パックがインストールされていません。',
      busy: 'すでに別の計測を記録中です。',
      'too-short': '記録が 30 秒分たまる前に計測が終了したため、結果はありません。',
      'test-needs-mod':
        '実行中のゲームには固定テストがありません。固定テストは、Mod パックの CosmioCraft Mod の最新バージョンに含まれています。Mod パックをアップデートしてから、ゲームを再起動してください。',
      'test-stopped':
        '固定テストの結果はありません。ゲームウィンドウが前面になかったか、メニューが開いたか、プレイヤーが移動したかダメージを受けました。',
    },
    recording: '記録中',
    elapsed: (done, total) => `${done}/${total}`,
    recordingNote:
      '結果は計測の終了時に表示されます。ゲームを閉じると、その時点までの記録で計測が早めに終了します。',
    now: '現在',
    stop: '計測を終了',
    stopping: '終了中',
    thread: 'プロセッサー（ゲームで最も負荷の高いスレッド）',
    graphics: 'グラフィックカード',
    gameMemory: 'ゲームのメモリ使用量',
    renderThread: 'プロセッサー（ゲームの描画スレッド）',
    javaHeap: 'ゲームのメモリ使用量（Java ヒープ）',
    frameRate: 'フレームレート',
    fps: (fps) => `${fps} FPS`,
    fpsRange: (average, lowest) => `平均 ${average}、最低 ${lowest}`,
    computerMemory: 'コンピューターのメモリ使用量',
    notRead: 'このコンピューターでは取得できません',
    readFailed: '読み取れませんでした',
    graphicsEstimated: 'グラフィックカード（ゲームのフレームからの推定）',
    diskReads: 'ディスクから読み戻されたメモリ',
    mbPerSecond: (mb) => `${mb} MB/秒`,
    clock: 'プロセッサーの速度（定格速度に対する割合）',
    waiting: '最初の値をまもなく表示',
    gb: (amount) => `${amount} GB`,
    gbOf: (used, total) => `${used}/${total} GB`,
    limits: {
      processor: 'プロセッサーがフレームレートを制限しています',
      graphics: 'グラフィックカードがフレームレートを制限しています',
      'processor-or-graphics':
        'プロセッサーまたはグラフィックカードがフレームレートを制限しています',
      'computer-memory': 'コンピューターのメモリが不足しています',
      freezes: 'ゲームがフリーズしました',
      'frame-limit': 'ゲームは設定で許可された最大のフレームレートに達しています',
      none: '上限に達した部分はありません',
    },
    why: {
      processor: (share) =>
        `計測時間の ${share} の間、ゲームで最も負荷の高いスレッドがプロセッサーのコア 1 つをフル稼働させていました。ゲームはプロセッサーの処理を待っていました。`,
      graphicsAverage: (average) => `グラフィックカードの平均使用率は ${average} でした。`,
      graphics: (share) =>
        `計測時間の ${share} の間、グラフィックカードの使用率が 90% 以上でした。ゲームはグラフィックカードの処理を待っていました。`,
      threadAverage: (average) =>
        `ゲームで最も負荷の高いスレッドは、平均でプロセッサーのコア 1 つの ${average} を使用していました。`,
      processorOrGraphics: (share) =>
        `計測時間の ${share} の間、ゲームで最も負荷の高いスレッドがプロセッサーのコア 1 つをフル稼働させていました。このコンピューターはグラフィックカードの使用率を報告しません。また、グラフィックカードの負荷が高い場合も、プロセッサー側からは同じように見えます。`,
      memory: (share) =>
        `計測時間の ${share} の間、コンピューターの空きメモリがほとんどありませんでした。この状態ではメモリの内容がディスクに移され、ゲームがカクつきます。`,
      none: 'どの部分も、長時間上限に達することはありませんでした。フレームレートは、ゲームの「ビデオ設定」にある最大フレームレートまたは垂直同期によって決まっていたか、コンピューターの処理能力に余裕がありました。',
      noneMeasured:
        'どの部分も、長時間上限に達することはなく、長いフリーズも記録されませんでした。',
      frameLimit: (share, fps) =>
        `計測時間の ${share} の間、ゲームは「ビデオ設定」で最大フレームレートに設定された ${fps} FPS で動作していました。`,
      vsync: (share, fps) =>
        `計測時間の ${share} の間、ゲームはディスプレイの ${fps} FPS で動作していました。「ビデオ設定」の垂直同期により、これ以上にはなりません。`,
      freezes: (count, total, longest) =>
        count === 1
          ? `画面が 1 回、${longest} 秒間止まりました。`
          : `画面が ${count} 回、合計 ${total} 秒間止まりました。最長は ${longest} 秒です。`,
      slowest: (low, ms) =>
        `最も遅い 1% のフレームは ${low} FPS で、最も遅いフレームは ${ms} ms かかりました。`,
      fixedTest: (average, low) =>
        `固定テストの平均は ${average} FPS で、最も遅い 1% のフレームは ${low} FPS でした。`,
      fixedBefore: (average, when) =>
        `同じ場所での前回の固定テスト（${when}）の平均は ${average} FPS でした。`,
      renderProcessor: (share) =>
        `計測時間の ${share} の間、ゲームの描画スレッドがプロセッサーのコア 1 つをフル稼働させていました。ゲームはプロセッサーの処理を待っていました。`,
      renderThreadAverage: (average) =>
        `ゲームの描画スレッドは、平均でプロセッサーのコア 1 つの ${average} を使用していました。`,
      renderProcessorOrGraphics: (share) =>
        `計測時間の ${share} の間、ゲームの描画スレッドがプロセッサーのコア 1 つをフル稼働させていました。このコンピューターはグラフィックカードの使用率を報告しません。また、グラフィックカードの負荷が高い場合も、プロセッサー側からは同じように見えます。`,
      frameRate: (average, lowest) =>
        `フレームレートの平均は ${average} FPS で、最も遅い 2 秒間は ${lowest} FPS でした。`,
    },
    freezeCauses: {
      memory: 'コンピューターのメモリ不足',
      paused: 'コンピューターのスリープまたは一時停止',
      'garbage-collection': 'Java のメモリ整理',
      window: 'ウィンドウシステム',
      'graphics-driver': 'グラフィックドライバー',
      waiting: '別のタスクの待機',
      loading: 'ワールドの読み込み',
      game: 'ゲームのコード',
    },
    freezeWhy: {
      memory:
        'コンピューターの空きメモリがほとんどなく、メモリの内容がディスクに移されていました。ほかのプログラムを閉じると、ゲームが使えるメモリが増えます。',
      paused:
        'スリープに入るときのように、コンピューター全体が止まっていました。スリープに入るタイミングは、システムの電源設定で決まります。',
      'garbage-collection': 'この時間の大半は、Java によるゲームのメモリ整理に費やされました。',
      window:
        'この時間の大半、ゲームはウィンドウシステムを待っていました。ウィンドウの移動やディスプレイの変更のときに起こります。',
      'graphics-driver':
        'この時間の大半、ゲームはグラフィックドライバーを待っていました。グラフィックカードのメーカーが提供する新しいドライバーで改善することがあります。',
      waiting: 'この時間の大半、ゲームは自身の別のタスクを待っていました。',
      loading: 'この時間の大半、ゲームはワールドを読み込んでいました。',
      game: 'この時間の大半、ゲームは自身のコードを処理していました。',
    },
    freezeMod: (mod) => `処理していた可能性が最も高い Mod：${mod}。`,
    freezes: 'フリーズ',
    freezesTotal: (count, seconds) =>
      count === 1 ? `1 回、${seconds} 秒` : `${count} 回、合計 ${seconds} 秒`,
    noFreezes: 'なし',
    freezeLength: (seconds) => `${seconds} 秒`,
    found: {
      title: 'そのほかの検出',
      freezes: (count, total, cause) =>
        count === 1
          ? `${total} 秒のフリーズ 1 回、原因：${cause}`
          : `フリーズ ${count} 回、合計 ${total} 秒、主な原因：${cause}`,
      slow: (seconds) =>
        `${seconds} 秒間、通常のフレームレートを大きく下回りました（上限に達した部分なし）`,
      slowPart: (seconds, part) =>
        `${seconds} 秒間、通常のフレームレートを大きく下回りました。主な原因：${part}`,
      slowParts: {
        processor: 'プロセッサー',
        graphics: 'グラフィックカード',
        'computer-memory': 'コンピューターのメモリ',
        'garbage-collection': 'Java のメモリ整理',
      },
      memoryLeft: (gb) => `コンピューターの空きメモリが ${gb} GB まで減少`,
      strongerCard: (used, other) =>
        `ゲームは ${other} ではなく ${used} で動作しています。各プログラムが使うカードは、システムのグラフィック設定で決まります。`,
      battery:
        'コンピューターがバッテリーで動作していました。プロセッサーとグラフィックカードが遅くなります',
      clock: (percent) =>
        `負荷時にプロセッサーの速度が定格の ${percent} まで低下：発熱または省電力モード`,
      serverTick: (ms) =>
        `サーバーのティックが平均で最大 ${ms} ms：50 ms を超えると、ワールド自体が遅くなります`,
    },
    fixLevel: {
      low: '画質「低」では、描画距離を 6 チャンクに縮め、雲、影、スムーズライティングをオフにするため、1 フレームごとの処理が減ります。',
      medium:
        '画質「中」では、描画距離を 10 チャンクに縮め、雲を 2D で描画するため、1 フレームごとの処理が減ります。',
      high: '画質「高」では、1 フレームごとの描画量が増えます。',
    },
    fixClose: '先にゲームを閉じる必要があります。変更は次回のゲーム起動時に反映されます。',
    alreadyLow:
      '画質はすでに「低」です。プロセッサーやグラフィックカードを使用しているほかのプログラムを閉じると、ゲームが使える分が増えます。',
    shaders: [
      'シェーダーがオンの場合は、ゲーム内でオフにすると最も効果があります。キーは「',
      { page: 'controls', text: '操作設定' },
      '」にあります。',
    ],
    memoryHas: (gameGb, computerGb) =>
      `ゲームには、このコンピューターの ${computerGb} GB のうち ${gameGb} GB が割り当てられています。`,
    memoryLeaves: (gb) => `${gb} GB にすると、システムやほかのプログラムが使えるメモリが増えます。`,
    memoryFull: (gameGb) =>
      `ゲームが割り当てられた ${gameGb} GB をほぼすべて使用したため、Java が頻繁にメモリを整理していました。`,
    memoryMore: (gb) => `このコンピューターには ${gb} GB が適しており、Java の余裕が増えます。`,
    closePrograms: 'Web ブラウザーなどほかのプログラムを閉じると、ゲームが使えるメモリが増えます。',
    apply: (level) => `「${level}」を適用`,
    giveMemory: (gb) => `ゲームに ${gb} GB を割り当て`,
    applied: '保存しました。次回のゲーム起動時に反映されます。',
    newCheck: '新しい計測',
    readings: '記録',
    readingsCount: (minutes, seconds) => `${minutes}、${seconds} 秒ごと`,
    lengthSeconds: (minutes, seconds) => `${minutes} 分 ${seconds} 秒`,
    average: (average, peak) => `平均 ${average}、最大 ${peak}`,
    at: (time, value) => `${time} 時点：${value}`,
    noFigures: 'ゲームからのデータなし',
    gaps: {
      'not-focused': 'ゲームがバックグラウンド',
      'screen-open': 'メニュー表示中',
      'no-world': 'ワールド外',
    },
    saveReport: 'レポートを保存',
    saving: '保存中',
    saved: {
      desktop: 'デスクトップに保存しました。ファイル名：',
      downloads: '「ダウンロード」フォルダーに保存しました。ファイル名：',
    },
    showReport: 'フォルダーで表示',
    separator: '、',
    sentences: (parts) => parts.join(''),
    foot: (span, facts) => `${span}。${facts}。`,
    span: (from, to) => `${from}～${to}`,
    pack: (version) => `CosmioCraft ${version}`,
    level: (level) => `画質「${level}」`,
    customLevel: 'カスタムのビデオ設定',
    memoryOf: (gameGb, computerGb) => `メモリ ${computerGb} GB 中 ${gameGb} GB`,
    computerMemoryOnly: (gb) => `メモリ ${gb} GB`,
    threads: (n) => `プロセッサー ${n} スレッド`,
    endedEarly: '途中で終了',
    renderDistance: (chunks) => `描画距離 ${chunks} チャンク`,
    cap: {
      limit: (fps) => `上限 ${fps} FPS`,
      vsync: (fps) => `垂直同期 ${fps} FPS`,
    },
    noCap: 'フレームレートの上限なし',
    shadersOn: 'シェーダーオン',
    earlier: '以前の計測',
    show: '表示',
    back: '戻る',
    view: '表示',
    views: { sessions: 'ゲームセッション', check: 'パフォーマンスの計測' },
    sessions: {
      failed: 'ゲームセッションを読み込めませんでした。',
      title: '最近のセッション',
      note: 'フレームの数値は、ゲームウィンドウがアクティブでメニューが開いていない状態で、ワールド内にいた時間だけを集計します。メモリは Java ヒープの値です。',
      empty:
        'ゲームセッションはまだ記録されていません。Mod パックの CosmioCraft Mod が、ゲームの起動から終了までの各セッションを記録します。',
      columns: {
        session: 'セッション',
        fps: '平均 FPS',
        low: '下位 1% の FPS',
        slowest: '最も遅いフレーム',
        freezes: 'フリーズ',
        memory: 'メモリのピーク',
        join: '参加時間',
        tick: 'サーバーのティック',
      },
      length: (hours, minutes) =>
        hours === 0
          ? minutes === 0
            ? '1 分未満'
            : `${minutes} 分`
          : `${hours} 時間 ${minutes} 分`,
      saveNewest: '最新のセッションを保存',
      running: '実行中',
      stopped: (place) => `停止時：${place}`,
      stoppedUnknown: '正常に終了しませんでした',
      ms: (ms) => `${ms} ms`,
      seconds: (seconds) => `${seconds} 秒`,
      gbOf: (used, max) => `${used}/${max} GB`,
      freezes: (count, seconds) => (count === 0 ? '0' : `${count}（${seconds} 秒）`),
    },
    live: {
      waiting: 'ゲームの数値は、読み込みが完了すると表示されます。',
      withoutMod:
        '実行中のゲームから数値が送られていません。ゲームは Mod パックの CosmioCraft Mod なしで実行されています。',
      slowest: (fps, ms) => `${fps} FPS、最も遅いフレーム ${ms} ms`,
      ago: (time, value) => `${time} 前：${value}`,
      noFrames: 'フレームの集計なし',
      gameMemory: 'ゲームのメモリ',
      renderThread: '描画スレッド',
      ofCore: (percent) => `1 コアの ${percent}`,
      processor: 'プロセッサー',
      ofAll: (percent) => `全コアの ${percent}`,
      serverTick: 'サーバーのティック',
      notCounted: {
        'not-focused': 'ゲームウィンドウがバックグラウンドにある間は、フレームを集計しません。',
        'screen-open': 'メニューや画面が開いている間は、フレームを集計しません。',
        'no-world': 'フレームはワールド内でのみ集計します。',
      },
    },
  },

  server: {
    heading: 'サーバー',
    askAddress: 'サーバーアドレスを入力します。アドレスはサーバー管理者から提供されます。',
    addressLabel: 'サーバーアドレス',
    save: '保存',
    cancel: 'キャンセル',
    change: '変更',
    checkAgain: '再確認',
    checking: '確認中',
    invalid: '有効なサーバーアドレスではありません。例：play.example.com、203.0.113.5:25565',
    saveFailed: 'アドレスを保存できませんでした。再試行してください。',
    checkFailed: 'サーバーの状態を確認できませんでした。再試行してください。',
    online: (n) => (n === 0 ? 'オンライン、プレイヤーなし' : `オンライン、プレイヤー ${n} 人`),
    morePlayers: (n) => `ほか ${n} 人`,
    problem: {
      'not-found': 'このアドレスにはサーバーがありません。入力ミスがないか確認してください。',
      'no-answer': '応答がありません。サーバーが再起動中の可能性があります。',
      refused: 'オフラインです。ホストには接続できますが、サーバーが実行されていません。',
      'bad-reply': 'アドレスから応答はありましたが、Minecraft サーバーとしての応答ではありません。',
    },
    maintenance: 'メンテナンス中です。終わるまで参加できないことがあります。',
    restart: (when) => `再起動の予定: ${when}`,
    day: (day) => `ワールドの ${day} 日目`,
    voice: {
      checking: 'ボイスチャット：確認中',
      failed: 'ボイスチャット：設定を読み込めませんでした。',
      notInstalled: 'ボイスチャット：Simple Voice Chat がインストールされていません。',
      disabled: 'ボイスチャット：設定でオフになっています。',
      connected: 'ボイスチャット：前回のゲームセッションで接続しました。',
      noAnswer: 'ボイスチャット：前回のゲームセッションでサーバーから応答がありませんでした。',
      noAnswerHint:
        '通常、サーバーのボイスチャット用 UDP ポートが閉じていることを示します。ポートを開けられるのはサーバー管理者だけです。',
      notTried: 'ボイスチャット：前回のゲームセッションでは接続していません。',
      pushToTalk: (key) => `プッシュトゥトーク：${key}`,
      noKey: 'プッシュトゥトーク：キー未割り当て',
      voiceActivated: '音声検出',
    },
  },
};
