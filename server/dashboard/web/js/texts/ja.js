// The dashboard's texts in Japanese, as en.js has them in English. i18n.js loads one language file.
// Dates, times, durations and "3 時間前" come from the browser's Intl, in the page's locale.
// Wording: short, neutral and technical, without addressing the reader; labels over sentences (体言止め), です/ます
// in full sentences. Punctuation is full-width (。、：（）「」), with a half-width space between Japanese and Latin
// words or numbers. Units as Intl writes them in Japanese: ms, 秒, 時間.
// Game terms follow Minecraft's ja_jp.json; the app's terms follow app/src/renderer/texts/ja.ts.
// Glossary: dashboard ダッシュボード; whitelist ホワイトリスト; operator 管理者 (サーバー管理者権限);
//   ban / unban アクセス禁止 / アクセス禁止を解除; kick ゲームから退出させる; advancement / challenge / goal
//   進捗 / 挑戦 / 目標; world ワールド; backup バックアップ; pack Mod パック; update / repair アップデート / 修復;
//   Check and repair (the app's tool) チェックと修復; installation (launcher) 起動構成; server folder サーバーフォルダー;
//   tick ティック; lag 処理遅延; Logbook 日誌; Health 稼働状況; machine マシン; party パーティー.
// Counters: players 人; items, events, backups found 件; backups kept 個.

const num = (n) => new Intl.NumberFormat('ja').format(n);
const list = (items) => new Intl.ListFormat('ja', { type: 'conjunction' }).format(items);

export default {
  languageName: '日本語',
  /** For numbers, dates and lists, by Intl. */
  locale: 'ja',

  app: {
    title: 'サーバーダッシュボード',
    loading: '読み込み中…',
    unreachable: 'ダッシュボードが応答しません。再起動中の可能性があります。',
    httpError: (status) => `ダッシュボードから HTTP ${status} が返されました。`,
  },

  login: {
    password: 'パスワード',
    signIn: 'サインイン',
    noPassword: 'ダッシュボードのパスワードが設定されていません。サーバー上のサーバーフォルダーで、次のコマンドを実行します：',
    noPasswordService: (command) =>
      `システムサービスとしてインストールしたサーバーでは、代わりに root で ${command} を実行します。`,
    reload: 'その後、このページを再読み込みします。',
  },

  nav: {
    label: 'ページ',
    logbook: '日誌',
    players: 'プレイヤー',
    console: 'コンソール',
    backups: 'バックアップ',
    health: '稼働状況',
    attention: (n) => `要対応 ${num(n)} 件`,
    language: '言語',
    signOut: 'サインアウト',
  },

  state: {
    running: '実行中',
    starting: '起動中',
    stopping: '停止処理中',
    stopped: '停止',
    failed: 'エラーにより停止',
    checking: '確認中…',
    unreachable: 'ダッシュボード応答なし',
  },

  common: {
    cancel: 'キャンセル',
    retry: '再試行',
    refresh: '更新',
    viewReport: 'レポートを表示',
    hideReport: 'レポートを非表示',
    reasonPlaceholder: '理由（任意）',
    reason: '理由',
    serverReply: 'サーバーの応答',
    times: (n) => `${num(n)} 回`,
    attempts: (n) => `${num(n)} 回試行`,
    players: (n) => `プレイヤー ${num(n)} 人`,
    list,
  },

  dimensions: {
    'minecraft:overworld': 'オーバーワールド',
    'minecraft:the_nether': 'ネザー',
    'minecraft:the_end': 'ジ・エンド',
    'aether:the_aether': 'エーテル界',
    'deeperdarker:otherside': '向こう側',
  },

  control: {
    start: '起動',
    stop: '停止',
    restart: '再起動',
    cancel: 'キャンセル',
    confirmStop: 'サーバーを停止しますか？',
    confirmRestart: 'サーバーを再起動しますか？',
    warning: (seconds) => `プレイヤーにはチャットで ${num(seconds)} 秒前に予告されます。`,
    noStartAgain: '停止後、ダッシュボードからこのサーバーを再び起動することはできません。',
    stoppingIn: (seconds) => `${num(seconds)} 秒後に停止`,
    restartingIn: (seconds) => `${num(seconds)} 秒後に再起動`,
    starting: '起動中…',
    stopping: '停止処理中…',
    restarting: '再起動中…',
    failed: '前回の起動、停止または再起動に失敗しました：',
    // Sent to the game's chat before a stop or restart. {seconds} is replaced with the number.
    notices: {
      stopSoon: 'サーバーは {seconds} 秒後に停止します。',
      restartSoon: 'サーバーは {seconds} 秒後に再起動します。',
      stopCancelled: 'サーバーの停止は取り消されました。',
      restartCancelled: 'サーバーの再起動は取り消されました。',
    },
  },

  logbook: {
    title: '日誌',
    upSince: (when) => `${when} から稼働中`,
    downSince: (when) => `${when} から停止`,
    slots: (count, max) => `オンライン ${num(count)}/${num(max)} 人`,
    backingUp: 'バックアップ中',
    nextBackup: (when) => `次回のバックアップ：${when}`,

    needs: '要対応',
    needsNone: '対応が必要な項目はありません。',
    online: 'オンライン',
    onlineNone: 'オンラインのプレイヤーはいません。',
    serverStopped: 'サーバーは停止しています。',
    events: 'イベント',
    chat: 'チャット',
    eventsNone: 'イベントはまだありません。起動、停止、参加、退出、拒否された接続がここに記録されます。',
    earlier: '前の日を読み込む',
    noEarlier: 'これより前のイベントはありません。',

    // What needs attention: a title, then details.
    refused: {
      whitelist: (name) => `${name} の接続を拒否：ホワイトリスト未登録`,
      neoforge: (name) => `${name} の接続を拒否：NeoForge なし`,
      mods: (name) => `${name} の接続を拒否：Mod の不一致`,
      version: (name) => `${name} の接続を拒否：Minecraft のバージョン不一致`,
      banned: (name) => `${name} の接続を拒否：アクセス禁止`,
      verify: (name) => `${name} の接続を拒否：アカウント未検証`,
      other: (name) => `${name} の接続を拒否`,
    },
    from: (address) => `接続元：${address}`,
    neoforgeDetail:
      'ゲームが NeoForge なしで起動されました。プレイヤーは CosmioCraft の起動構成で起動する必要があります。起動構成がない場合は、CosmioCraft アプリの「チェックと修復」で復元できます。',
    modsDetail: (message) =>
      `クライアントのメッセージ：「${message}」。CosmioCraft アプリで Mod パックをアップデートまたは修復すると、Mod が一致します。`,
    serverMessage: (message) => `サーバーのメッセージ：「${message}」`,
    verifyDetail:
      'Mojang のセッションサーバーがアカウントを検証できませんでした。セッションサーバーが利用できないか、オフラインのプレイヤーが Microsoft アカウントと同じ名前を使用しています。このようなプレイヤーは、オフラインプレイヤーとして追加できます。',
    addToWhitelist: (name) => `${name} をホワイトリストに追加`,
    unban: 'アクセス禁止を解除',
    down: 'サーバーが予期せず停止',
    downDetail: '主な原因はクラッシュまたは停電です。最後のログ行は「コンソール」ページにあります。',
    crash: (when, description) => `${when} にサーバーがクラッシュ${description ? `：${description}` : ''}`,
    crashMods: (mods) => `レポートに記載された Mod：${list(mods)}`,
    lag: (times, seconds) => `直近 1 時間でサーバーの処理が ${times}遅延（最大 ${seconds} 秒）`,
    lagDetail: (start, stop) =>
      `処理遅延が起きると、ブロックが再び現れたり、Mob が瞬間移動したりします。原因を調べるには、「コンソール」ページで ${start} を実行し、数分後に ${stop} を実行します。`,
    disk: (free, total) => `ディスクの空き容量不足：${total} 中 ${free} の空き`,
    diskDetail:
      'ワールドとそのバックアップには、増加分の容量が必要です。サーバー外へ移動するファイルは、古いバックアップとクラッシュレポートを優先します。',
    backupFailed: '前回のワールドのバックアップに失敗',
    backupOld: (ago) => `最新のワールドのバックアップ：${ago}`,
    backupNone: 'ワールドのバックアップなし',
    backupDetail: 'サーバーの実行中、ダッシュボードはスケジュールに従ってワールドをバックアップします。',
    backUpNow: '今すぐバックアップ',
    backupStarted: 'バックアップを開始しました。完了すると「バックアップ」ページに表示されます。',
    update: (latest, installed) => `CosmioCraft ${latest} が利用可能（インストール済み：${installed}）`,
    updateDetail: (command) =>
      `${command} でサーバーをアップデートします。その後、プレイヤーは CosmioCraft アプリでアップデートします。変更点は「稼働状況」ページにあります。`,
    rcon: 'RCON が無効',
    rconDetail: (command) =>
      `コンソールとプレイヤー操作は RCON を使用します。サーバー上のサーバーフォルダーで ${command} を実行し、サーバーを再起動します。`,

    // The events list.
    joined: (name) => `${name} がゲームに参加しました`,
    left: (name) => `${name} がゲームを退出しました`,
    leftAfter: (name, duration) => `${name} がゲームを退出しました（プレイ時間 ${duration}）`,
    advancement: (name, title) => `${name} が進捗「${title}」を達成しました`,
    challenge: (name, title) => `${name} が挑戦「${title}」を完了しました`,
    goal: (name, title) => `${name} が目標「${title}」を達成しました`,
    command: (name, command) => `${name} が ${command} を実行しました`,
    refusedEvent: (name, reason) => `${name} の接続を拒否：${reason}`,
    reasons: {
      whitelist: 'ホワイトリスト未登録',
      neoforge: 'NeoForge なし',
      mods: 'Mod の不一致',
      version: 'Minecraft のバージョン不一致',
      banned: 'アクセス禁止',
      verify: 'アカウント未検証',
    },
    lagEvent: (seconds) => `サーバーの処理が ${seconds} 秒遅延`,
    started: 'サーバーが起動しました',
    startedIn: (seconds) => `サーバーが起動しました（${num(seconds)} 秒）`,
    stopped: 'サーバーが停止しました',
    stoppedUnexpectedly: 'サーバーが予期せず停止しました',
    crashed: 'サーバーがクラッシュしました',
    scanner: (count, addresses) =>
      `Minecraft 以外の接続 ${num(count)} 件（インターネットスキャン）${addresses ? `、接続元：${addresses}` : ''}`,
    andMore: (n) => `ほか ${num(n)} 件`,
    dashboard: {
      added: (name) => `${name} をホワイトリストに追加しました`,
      addedOffline: (name) => `${name} をオフラインプレイヤーとしてホワイトリストに追加しました`,
      removed: (name) => `${name} をホワイトリストから削除しました`,
      op: (name) => `${name} にサーバー管理者権限を付与しました`,
      deop: (name) => `${name} のサーバー管理者権限を解除しました`,
      kick: (name) => `${name} をゲームから退出させました`,
      ban: (name) => `${name} のアクセスを禁止しました`,
      pardon: (name) => `${name} のアクセス禁止を解除しました`,
      passwordCleared: (name) => `${name} のパスワードを消去しました`,
      backup: (file) => `ワールドのバックアップを作成しました：${file}`,
      backupFailed: (problem) => `ワールドのバックアップに失敗しました：${problem}`,
      started: 'ダッシュボードからサーバーを起動しました',
      stopped: 'ダッシュボードからサーバーを停止しました',
      restarted: 'ダッシュボードからサーバーを再起動しました',
    },
  },

  players: {
    title: 'プレイヤー',
    onWhitelist: (n) => `ホワイトリスト：${num(n)} 人`,
    whitelistOff: 'ホワイトリスト無効：アドレスを知っているプレイヤーは誰でも参加可能',
    onlineNow: (n) => `オンライン：${num(n)} 人`,
    serverStopped: 'サーバー停止',

    add: 'ホワイトリストに追加',
    name: 'プレイヤー名',
    account: 'アカウント',
    microsoft: 'Microsoft アカウント',
    offline: 'オフライン（EasyAuth）',
    addButton: '追加',
    nameRule: 'Minecraft の名前は、3 から 16 文字の英字、数字、アンダースコアで構成されます。',
    offlineHint: (register, login) =>
      `オフラインプレイヤーは、初回参加時に ${register} でパスワードを設定し、以降は ${login} でログインします。`,

    whitelist: 'ホワイトリスト',
    whitelistEmpty: 'ホワイトリストは空です。',
    columns: { name: '名前', status: '状態', played: 'プレイ時間', account: 'アカウント', party: 'パーティー' },
    operator: '管理者',
    banned: 'アクセス禁止',
    onlineIn: (place) => `オンライン（${place}）`,
    online: 'オンライン',
    neverJoined: '未参加',
    accountMicrosoft: 'Microsoft',
    accountOffline: 'オフライン',

    stats: {
      played: 'プレイ時間',
      distance: '移動距離',
      mobKills: 'Mob を倒した回数',
      playerKills: 'プレイヤーを倒した回数',
      deaths: '死んだ回数',
    },
    noStats: '統計はまだありません。',
    position: '位置',
    lastPosition: '最後の位置',
    ban: 'アクセス禁止',
    banEntry: 'アクセス禁止',
    banReason: (reason) => `理由：${reason}`,
    banUntil: (until) => `期限：${until}`,
    kick: 'ゲームから退出させる',
    makeOperator: '管理者権限を付与',
    removeOperator: '管理者権限を解除',
    unban: 'アクセス禁止を解除',
    clearPassword: 'パスワードを消去',
    remove: 'ホワイトリストから削除',
    confirmKick: (name) => `${name} をゲームから退出させますか？`,
    confirmBan: (name) => `${name} のアクセスを禁止しますか？`,
    confirmClear: (name) =>
      `${name} のパスワードを消去しますか？次回の参加時に、/register で新しいパスワードを設定します。`,
    confirmRemove: (name) => `${name} をホワイトリストから削除しますか？再び追加されるまで参加できません。`,
    clear: '消去',
    removeConfirm: '削除',
    stoppedNote: 'サーバーの停止中は、ホワイトリストからの削除のみ実行できます。',

    done: {
      'whitelist.added': (name) => `${name} をホワイトリストに追加しました。`,
      'whitelist.addedOnStart': (name) =>
        `${name} をホワイトリストに追加しました。サーバーの起動時に有効になります。`,
      'whitelist.addedOffline': (name) =>
        `${name} をオフラインプレイヤーとしてホワイトリストに追加しました。初回参加時：/register <パスワード> <パスワード>`,
      'whitelist.addedOfflineMarked': (name) =>
        `${name} をオフラインプレイヤーとして追加しました。同じ名前の Microsoft アカウントがあるため、EasyAuth はこのプレイヤーをオフラインとして扱います。初回参加時：/register <パスワード> <パスワード>`,
      'whitelist.addedOfflineOnStart': (name) =>
        `${name} をオフラインプレイヤーとしてホワイトリストに追加しました。サーバーの起動時に有効になります。`,
      'whitelist.removed': (name) => `${name} をホワイトリストから削除しました。`,
      'player.op': (name) => `${name} にサーバー管理者権限を付与しました。`,
      'player.deop': (name) => `${name} のサーバー管理者権限を解除しました。`,
      'player.kick': (name) => `${name} をゲームから退出させました。`,
      'player.ban': (name) => `${name} のアクセスを禁止しました。`,
      'player.pardon': (name) => `${name} のアクセス禁止を解除しました。`,
      'player.passwordCleared': (name) =>
        `${name} のパスワードを消去しました。新しいパスワードは /register で設定します。`,
    },

    former: '以前のプレイヤー',
    formerHint: 'このサーバーでプレイしたことがあり、現在はホワイトリストにないプレイヤー。',
    lastSeen: (ago) => `最終オンライン：${ago}`,
    addAgain: '再追加',

    quests: 'クエストの進行状況',
    questsSize: (quests, chapters) => `${num(chapters)} チャプター、${num(quests)} クエスト`,
    questsShared: 'パーティー内で進行状況を共有します。',
    noQuestBook: 'このサーバーにはクエストブックがありません。',
    noQuests: '完了したクエストはまだありません。',
    solo: 'ソロ',
    progress: (done, total) => `${num(done)} / ${num(total)}`,
    percentDone: (percent) => `${num(percent)}% 完了`,
    byChapter: 'チャプター別',
  },

  console: {
    title: 'コンソール',
    filters: '表示',
    all: 'すべて',
    problems: '警告とエラー',
    chat: 'チャット',
    find: 'フィルター',
    findLabel: 'ログを絞り込む',
    log: 'サーバーログ',
    lines: (n) => `${num(n)} 行`,
    empty: 'ログは空です。サーバーが起動すると記録されます。',
    noMatch: (count, query) => `直近の ${num(count)} 行に「${query}」を含む行はありません。`,
    noProblems: 'サーバーの起動以降、警告やエラーはありません。',
    noChat: 'サーバーの起動以降、チャットはありません。',
    command: 'コマンド',
    placeholder: 'コマンド（スラッシュなし）',
    send: '送信',
    you: '送信済み',
    noAnswer: '出力はありません。多くのコマンドはここに何も出力せず、結果はログに表示されます。',
    confirmStop:
      'stop はプレイヤーに予告せず、サーバーを即座に停止します。「日誌」ページの「停止」では、プレイヤーへの予告期間が設けられます。',
    stopNow: '今すぐ停止',
    rconOff: (command) =>
      `コマンドには RCON が必要ですが、無効になっています。サーバー上のサーバーフォルダーで ${command} を実行し、サーバーを再起動します。`,
    stopped: 'サーバーは停止しています。コマンドはサーバーの実行中に使用できます。',
  },

  backups: {
    title: 'バックアップ',
    backUpNow: '今すぐバックアップ',
    backingUp: 'バックアップ中…',
    schedule: (hours, keep) => `サーバーの実行中に ${num(hours)} 時間ごと、最新 ${num(keep)} 個を保持`,
    next: (when) => `次回：${when}`,
    scheduleOff: (setting, file) => `定期バックアップは無効です（${file} の ${setting}）。`,
    busy: 'バックアップ中です。サーバーは実行を続けます。コピーが完了するまで、セーブは一時停止します。',
    failed: (problem) => `前回のバックアップに失敗しました：${problem}`,

    world: 'ワールドのバックアップ',
    worldEmpty: 'ワールドのバックアップはまだありません。',
    folder: (folder) => `フォルダー：${folder}`,
    inServerFolder: 'サーバーフォルダー内',
    columns: { made: '作成日時', size: 'サイズ', file: 'ファイル', update: 'アップデート', folder: 'フォルダー' },
    download: 'ダウンロード',

    updates: 'アップデートのバックアップ',
    updatesHint:
      'アップデートの前に、アップデーターは置き換えるすべてのファイルを、アップデート日時を名前とするフォルダーに保存します。ワールドはアップデートの対象になりません。',
    updatesEmpty: 'アップデートはまだありません。',

    restore: 'バックアップの復元',
    stepStop: 'サーバーを停止：「日誌」ページの「停止」を使用します。',
    stepStopService: (command) => `サーバーを停止：「日誌」ページの「停止」を使用するか、${command} を実行します。`,
    stepMove: (command) => `サーバーフォルダーで、現在のワールドを退避：${command}`,
    stepExtract: (command) =>
      `サーバーフォルダーでバックアップを展開：${command}。ワールド、server.properties、ホワイトリスト、管理者、アクセス禁止の設定が復元されます。`,
    stepStart: (folder) => `サーバーを起動してワールドを確認し、${folder} を削除します。`,
    checksum: (file) => `各バックアップと同じ場所に ${file} ファイルがあります。`,
    checksumWindows: (command) => `ダウンロードしたコピーを検証するには、${command} の結果と比較します。`,
    checksumUnix: (command) => `検証するには、バックアップのあるフォルダーで ${command} を実行します。`,
  },

  health: {
    title: '稼働状況',
    keepingUp: (tps, ms) => `${tps} TPS、1 ティックあたり ${ms}`,
    withinBudget: '50 ms の上限内',
    overBudget: '50 ms の上限超過',
    noTicks: 'ティックのデータがありません：ダッシュボードは neoforge tps で読み取るため、RCON が必要です。',
    stopped: 'サーバーは停止しています。グラフには過去 24 時間が表示されます。',

    dimensions: 'ディメンション別のティック時間',
    columns: {
      dimension: 'ディメンション',
      mspt: 'ティック時間',
      tps: 'TPS',
      hour: '時間帯',
      peakPlayers: '最大プレイヤー数',
      slowest: '最も遅いティック',
      source: 'ソース',
      warnings: '警告',
      errors: 'エラー',
      latest: '最新',
    },

    day: '過去 24 時間',
    noLag: '過去 24 時間に処理遅延なし',
    lagSummary: (times, seconds, when) => `処理遅延 ${times}、最大 ${seconds} 秒、最終 ${when}`,
    playersChart: 'オンラインのプレイヤー',
    tickChart: 'ティック時間',
    budget: '50 ms の上限',
    chartEmpty: 'サンプルはまだありません。サーバーの実行中、ダッシュボードは 1 分ごとに 1 回記録します。',
    chartKeys: '矢印キーで値を順に移動できます。',
    perTick: (ms) => `1 ティックあたり ${ms}`,
    hourly: '時間別の表',

    machine: 'マシン',
    memory: 'メモリ',
    memoryServer: (used, heap) => (heap ? `サーバー ${used}（ヒープ上限 ${heap}）` : `サーバー ${used}`),
    memoryMachine: (free, total) => `マシン ${total} 中 ${free} 空き`,
    processor: 'プロセッサ',
    cores: (n) => `${num(n)} コア`,
    cpuServer: (percent) => `サーバー ${percent}`,
    cpuMachine: (percent) => `マシン ${percent}`,
    disk: 'ディスク',
    diskFree: (free, total) => `${total} 中 ${free} 空き（サーバーフォルダー）`,
    process: 'サーバープロセス',
    processStarted: (when) => `起動：${when}`,
    system: 'システム',

    crashes: 'クラッシュレポート',
    crashesNone: 'クラッシュレポートはありません。',
    crashMods: (mods) => `記載された Mod：${list(mods)}`,

    problems: 'ソース別の警告とエラー',
    problemsSince: '前回の起動以降',
    problemsNone: 'サーバーの起動以降、ありません。',

    pack: 'Mod パック',
    installed: (name, version) => `${name} ${version}`,
    unknownVersion: (name) => `${name}（バージョン不明）`,
    minecraft: (version) => `Minecraft ${version}`,
    neoforge: (version) => `NeoForge ${version}`,
    available: (version, ago) => `${version} が利用可能です${ago ? `（${ago}にリリース）` : ''}。`,
    updateHow: (command) =>
      `${command} でサーバーをアップデートします。その後、プレイヤーは CosmioCraft アプリでアップデートします。`,
    notes: '変更点',
    upToDate: '最新です。',
    checkFailed: (problem) => `アップデートの確認に失敗しました：${problem}`,
  },

  // Errors from the dashboard, by their code. args holds the values named in each.
  problems: {
    io: (a) => a.detail,
    internal: (a) => `内部エラー：${a.detail}`,
    interrupted: '中断されました。',
    'request.origin': 'リクエストがダッシュボードのページから送信されていません。',
    'request.incomplete': 'リクエストには名前と操作が必要です。',
    'request.json': 'リクエストは JSON 形式である必要があります。',
    'request.large': 'リクエストが大きすぎます。',
    'request.route': (a) => `不明なリクエスト：${a.route}`,
    'login.required': 'セッションの有効期限が切れました。再度サインインが必要です。',
    'login.wait': (a) => `失敗した試行が多すぎます。${a.seconds} 秒後に再試行できます。`,
    'login.noPassword': 'ダッシュボードのパスワードが設定されていません。',
    'login.wrong': 'パスワードが正しくありません。',
    'crash.missing': 'クラッシュレポートが見つかりません。',
    'backup.missing': 'バックアップが見つかりません。',
    'command.empty': 'コマンドが入力されていません。',
    'command.tooLong': 'コマンドが RCON の上限（1446 バイト）を超えています。',
    'command.failed': (a) => `コマンドが失敗しました：${a.detail}`,
    'rcon.noAnswer': (a) => `RCON が応答しません：${a.detail}`,
    'rcon.off': 'server.properties で RCON が無効になっています。',
    'rcon.closed': 'RCON を使用できません：サーバーが停止しているか、まだ起動中です。',
    'rcon.password': 'サーバーが server.properties の RCON パスワードを拒否しました。',
    'name.invalid': 'Minecraft の名前は、3 から 16 文字の英字、数字、アンダースコアで構成されます。',
    'account.missing': (a) =>
      `${a.name} という名前の Microsoft アカウントはありません。アカウントのないプレイヤーを追加するには、「オフライン」を選択します。`,
    'lookup.status': (a) =>
      `Mojang の名前検索から HTTP ${a.status} が返されました。しばらくしてから再試行してください。`,
    'lookup.unreachable': (a) => `Mojang の名前検索に接続できません：${a.detail}`,
    'easyauth.missing': 'サーバーに EasyAuth がインストールされていません。',
    'name.taken': (a) =>
      `${a.name} は Microsoft アカウントの名前でもあります。オフラインプレイヤーとして追加するには、サーバーを起動します。`,
    'whitelist.absent': (a) => `${a.name} はホワイトリストにありません。`,
    'whitelist.present': (a) => `${a.name} はすでにホワイトリストにあります。`,
    'server.stopped': 'サーバーは実行されていません。',
    'action.unknown': '不明な操作です。',
    'file.write': (a) => `${a.file} の書き込みに失敗しました：${a.detail}`,
    'control.busy': '起動、停止、再起動のいずれかがすでに実行中です。',
    'control.running': 'サーバーはすでに実行中です。',
    'control.noStart':
      'このサーバーの起動方法が設定されていません：システムサービスがなく、cosmiocraft/settings.conf の START_COMMAND が空です。',
    'control.noRestart':
      'このサーバーを再び起動する方法が設定されていません：システムサービスがなく、cosmiocraft/settings.conf の START_COMMAND が空です。',
    'systemd.denied': (a) =>
      `systemd が ${a.service} の ${a.verb} を拒否しました。インストーラーの polkit ルールで許可されます（サーバーガイドを参照）。`,
    'systemd.failed': (a) => `systemctl ${a.verb} ${a.service} に失敗しました：${a.detail}`,
    'backup.busy': 'バックアップはすでに実行中です。',
    'backup.exists': '同じ時刻（分単位）のバックアップがすでに存在します。',
    'backup.notSaved': (a) => `サーバーからセーブ完了の応答がありませんでした：${a.detail}`,
    'backup.noWorld': (a) => `${a.name} という名前のワールドフォルダーはありません。`,
    'github.status': (a) => `GitHub から HTTP ${a.status} が返されました。`,
    'github.unreachable': 'GitHub に接続できません。',
  },
};
