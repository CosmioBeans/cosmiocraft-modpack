// The dashboard's texts in Russian, as en.js has them in English. i18n.js loads one language file.
// Dates, times, durations and "3 часа назад" come from the browser's Intl, in the page's locale.
// Wording: short, neutral and technical. Instructions are impersonal ("нужно выполнить") or infinitives in steps;
// no dashes, « » quotes. Arguments are fixed strings, so they stand in the nominative, after a colon, or after a
// noun that takes the case ("игрока {name}", "командой {command}").
// Glossary (Minecraft's ru_ru.json and the CosmioCraft app's ru.ts):
//   whitelist: белый список; operator: оператор; ban/unban: заблокировать/разблокировать; kick: исключить
//   advancement/challenge/goal: достижение/испытание/цель; tick: такт; mob: моб; crash: сбой
//   Overworld/Nether/End: Обычный мир/Незер/Энд; Aether: Эфир and Otherside: Потусторонье (the mods' own ru_ru)
//   quest/chapter/party: квест/глава/группа (FTB Quests and FTB Teams ru_ru)
//   pack: сборка; the app: приложение CosmioCraft; its repair tool: «Проверить и восстановить»; profile: профиль
//   backup: резервная копия; server folder: папка сервера; server log: лог сервера; dashboard: панель управления
//   offline player: офлайн-игрок; release notes: примечания к выпуску; machine: компьютер
// Counts arrive as numbers: plural() picks one (1, 21), few (2-4, 22) or many (0, 5-20, 25).

const plural = (n, forms) => forms[new Intl.PluralRules('ru').select(n)] ?? forms.other;
const num = (n) => new Intl.NumberFormat('ru').format(n);
const list = (items) => new Intl.ListFormat('ru', { type: 'conjunction' }).format(items);

export default {
  languageName: 'Русский',
  /** For numbers, dates and lists, by Intl. */
  locale: 'ru',

  app: {
    title: 'Панель управления сервером',
    loading: 'Загрузка…',
    unreachable: 'Панель управления не отвечает. Возможно, она перезапускается.',
    httpError: (status) => `Панель управления вернула ответ HTTP ${status}.`,
  },

  login: {
    password: 'Пароль',
    signIn: 'Войти',
    noPassword: 'Пароль панели управления не задан. Чтобы задать его, на сервере в папке сервера нужно выполнить:',
    noPasswordRoot: 'Пароль панели управления не задан. Чтобы задать его, на сервере от имени root нужно выполнить:',
    reload: 'После этого страницу нужно перезагрузить.',
  },

  nav: {
    label: 'Страницы',
    logbook: 'Журнал',
    players: 'Игроки',
    console: 'Консоль',
    backups: 'Резервные копии',
    health: 'Состояние',
    server: 'Сервер',
    attention: (n) =>
      `${num(n)} ${plural(n, {
        one: 'пункт требует',
        few: 'пункта требуют',
        many: 'пунктов требуют',
        other: 'пункта требуют',
      })} внимания`,
    language: 'Язык',
    signOut: 'Выйти',
  },

  state: {
    running: 'Работает',
    starting: 'Запускается',
    stopping: 'Останавливается',
    stopped: 'Остановлен',
    failed: 'Остановлен после сбоя',
    checking: 'Проверка…',
    unreachable: 'Панель управления не отвечает',
  },

  common: {
    cancel: 'Отмена',
    retry: 'Повторить',
    refresh: 'Обновить',
    viewReport: 'Показать отчёт',
    hideReport: 'Скрыть отчёт',
    reasonPlaceholder: 'Причина (необязательно)',
    reason: 'Причина',
    serverReply: 'Ответ сервера',
    times: (n) => `${num(n)} ${plural(n, { one: 'раз', few: 'раза', many: 'раз', other: 'раза' })}`,
    attempts: (n) => `${num(n)} ${plural(n, { one: 'попытка', few: 'попытки', many: 'попыток', other: 'попытки' })}`,
    players: (n) => `${num(n)} ${plural(n, { one: 'игрок', few: 'игрока', many: 'игроков', other: 'игрока' })}`,
    list,
  },

  dimensions: {
    'minecraft:overworld': 'Обычный мир',
    'minecraft:the_nether': 'Незер',
    'minecraft:the_end': 'Энд',
    'aether:the_aether': 'Эфир',
    'deeperdarker:otherside': 'Потусторонье',
    'northstar:earth_orbit': 'Орбита Земли',
    'northstar:moon': 'Луна',
    'northstar:mars': 'Марс',
    'northstar:mars_orbit': 'Орбита Марса',
    'northstar:mercury': 'Меркурий',
    'northstar:mercury_orbit': 'Орбита Меркурия',
    'northstar:venus': 'Венера',
    'northstar:venus_orbit': 'Орбита Венеры',
  },

  control: {
    start: 'Запустить',
    stop: 'Остановить',
    restart: 'Перезапустить',
    cancel: 'Отменить',
    confirmStop: 'Остановить сервер?',
    confirmRestart: 'Перезапустить сервер?',
    warning: (seconds) => `Игроки получат предупреждение в чате за ${num(seconds)} с.`,
    noStartAgain: 'Панель управления не сможет снова запустить этот сервер.',
    stoppingIn: (seconds) => `Остановка через ${num(seconds)} с`,
    restartingIn: (seconds) => `Перезапуск через ${num(seconds)} с`,
    starting: 'Запуск…',
    stopping: 'Остановка…',
    restarting: 'Перезапуск…',
    updating: 'Идёт обновление сервера. Запуск, остановка, перезапуск и резервные копии ждут его завершения.',
    failed: 'Последняя операция запуска, остановки или перезапуска не удалась:',
    // Sent to the game's chat before a stop or restart. {seconds} is replaced with the number.
    notices: {
      stopSoon: 'Сервер остановится через {seconds} с.',
      restartSoon: 'Сервер перезапустится через {seconds} с.',
      stopCancelled: 'Остановка сервера отменена.',
      restartCancelled: 'Перезапуск сервера отменён.',
    },
  },

  logbook: {
    title: 'Журнал',
    upSince: (when) => `Работает с ${when}`,
    downSince: (when) => `Не работает с ${when}`,
    slots: (count, max) => `Игроков онлайн: ${num(count)} из ${num(max)}`,
    backingUp: 'Идёт резервное копирование',
    nextBackup: (when) => `Следующая резервная копия: ${when}`,

    needs: 'Требует внимания',
    needsNone: 'Ничто не требует внимания.',
    online: 'Онлайн',
    onlineNone: 'Игроков онлайн нет.',
    serverStopped: 'Сервер остановлен.',
    events: 'События',
    chat: 'Чат',
    eventsNone:
      'Событий пока нет. Здесь записываются запуски и остановки сервера, входы и выходы игроков, отклонённые подключения.',
    earlier: 'Загрузить предыдущие дни',
    noEarlier: 'Более ранних событий нет.',

    // What needs attention: a title, then details.
    refused: {
      whitelist: (name) => `Клиент использовал имя ${name}, которого нет в белом списке`,
      neoforge: (name) => `Клиент без NeoForge использовал имя ${name}`,
      mods: (name) => `Клиент с другими модами использовал имя ${name}`,
      version: (name) => `Клиент с другой версией Minecraft использовал имя ${name}`,
      banned: (name) => `Клиент использовал заблокированное имя ${name}`,
      verify: (name) => `Клиент использовал имя ${name} без подтверждённой учётной записи`,
      other: (name) => `Отклонён клиент с именем ${name}`,
    },
    from: (addresses) => `Подключения с ${addresses}.`,
    address: (address, notes) => (notes.length ? `${address} (${notes.join(', ')})` : address),
    joinedFrom: 'с него уже входили под этим именем',
    neoforgeDetail:
      'Игра запущена без NeoForge. Игроку нужно запускать профиль CosmioCraft; пропавший профиль восстанавливает инструмент «Проверить и восстановить» в приложении CosmioCraft.',
    modsDetail: (message) =>
      `Сообщение клиента: «${message}». Чтобы моды совпали, нужно обновить или восстановить сборку в приложении CosmioCraft.`,
    serverMessage: (message) => `Сообщение сервера: «${message}»`,
    verifyDetail:
      'Серверы аутентификации Mojang не подтвердили аккаунт: либо они недоступны, либо офлайн-игрок использует имя аккаунта Microsoft. Такого игрока можно добавить как офлайн-игрока.',
    addToWhitelist: (name) => `Добавить ${name} в белый список`,
    attemptFrom: (address) => `Последняя попытка с адреса ${address}.`,
    attemptNoAddress: 'В логе нет адреса этой попытки.',
    offlineWarning: 'Офлайн-имя в белом списке достаётся тому, кто первым зарегистрирует его в EasyAuth.',
    // A name's account type on this server, from the UUID the game's lists hold for it.
    profileLine: {
      microsoft: 'Аккаунт Microsoft на этом сервере.',
      none: 'Офлайн-аккаунт на этом сервере.',
      unknown: 'Аккаунт неизвестного типа на этом сервере.',
      missing: 'Нет аккаунта на этом сервере.',
    },
    newAddress: (name) => `Попытка входа под именем ${name} с адреса, нового для этого имени`,
    newAddressJoins: (n) => `Входов в игру: ${num(n)}.`,
    newAddressRefused: (reasons) => `Отклонено: ${reasons}.`,
    unban: 'Разблокировать',
    down: 'Сервер неожиданно остановился',
    downDetail: 'Обычно причина в сбое или отключении питания. Последние строки лога есть на странице «Консоль».',
    crash: (when, description) => `Сбой сервера (${when})${description ? `: ${description}` : ''}`,
    crashMods: (mods) => `Моды, упомянутые в отчёте: ${list(mods)}.`,
    lag: (times, seconds) => `За последний час сервер отставал ${times}, максимум на ${seconds} с`,
    lagDetail: (start, stop) =>
      `Отставание заметно по блокам, которые появляются снова, и по дёргающимся мобам. Чтобы найти причину, нужно выполнить ${start} на странице «Консоль», а через несколько минут ${stop}.`,
    disk: (free, total) => `Мало места на диске: свободно ${free} из ${total}`,
    diskDetail:
      'Миру и его резервным копиям нужно место для роста. В первую очередь с сервера стоит перенести старые резервные копии и отчёты о сбоях.',
    backupFailed: 'Последнее резервное копирование мира не удалось',
    backupOld: (ago) => `Последняя резервная копия мира создана ${ago}`,
    backupNone: 'Резервных копий мира пока нет',
    backupDetail: 'Панель управления создаёт резервные копии мира по расписанию, пока сервер работает.',
    backUpNow: 'Создать резервную копию',
    backupStarted: 'Резервное копирование запущено. Готовая копия появится на странице «Резервные копии».',
    update: (latest, installed) => `Доступна версия CosmioCraft ${latest} (установлена: ${installed})`,
    updateDetail: (command) =>
      `Сервер обновляется командой ${command}; затем игроки обновляют сборку в приложении CosmioCraft. Примечания к выпуску есть на странице «Состояние».`,
    rcon: 'RCON отключён',
    rconDetail: (command) =>
      `Консоль и действия с игроками используют RCON. Чтобы включить его, нужно выполнить ${command} на сервере в папке сервера, затем перезапустить сервер.`,

    // The events list.
    joined: (name) => `Вход в игру: ${name}`,
    left: (name) => `Выход из игры: ${name}`,
    leftAfter: (name, duration) => `Выход из игры: ${name} (в игре ${duration})`,
    advancement: (name, title) => `Получено достижение «${title}»: ${name}`,
    challenge: (name, title) => `Завершено испытание «${title}»: ${name}`,
    goal: (name, title) => `Достигнута цель «${title}»: ${name}`,
    command: (name, command) => `Команда игрока ${name}: ${command}`,
    refusedEvent: (name, reason, address) => `Отклонён клиент с именем ${name}: ${reason}${address ? ` (${address})` : ''}`,
    reasons: {
      whitelist: 'нет в белом списке',
      neoforge: 'нет NeoForge',
      mods: 'моды не совпадают',
      version: 'версия Minecraft не совпадает',
      banned: 'игрок заблокирован',
      verify: 'аккаунт не подтверждён',
    },
    lagEvent: (seconds) => `Сервер отстал на ${seconds} с`,
    lagIn: (seconds, place) => `Сервер отстал на ${seconds} с; самое затратное измерение: ${place}`,
    started: 'Сервер запущен',
    startedIn: (seconds) => `Сервер запущен за ${num(seconds)} с`,
    stopped: 'Сервер остановлен',
    stoppedUnexpectedly: 'Сервер неожиданно остановился',
    crashed: 'Сбой сервера',
    scanner: (count, addresses) =>
      `${
        count === 1
          ? 'Подключение не по протоколу Minecraft'
          : `${num(count)} ${plural(count, {
            one: 'подключение',
            few: 'подключения',
            many: 'подключений',
            other: 'подключения',
          })} не по протоколу Minecraft`
      }${addresses ? `, адреса: ${addresses}` : ''} (сетевое сканирование)`,
    andMore: (n) => `ещё ${num(n)}`,
    dashboard: {
      added: (name) => `Игрок ${name} добавлен в белый список`,
      addedOffline: (name) => `Игрок ${name} добавлен в белый список как офлайн-игрок`,
      removed: (name) => `Игрок ${name} удалён из белого списка`,
      op: (name) => `Игрок ${name} назначен оператором`,
      deop: (name) => `Игрок ${name} больше не является оператором`,
      kick: (name) => `Игрок ${name} исключён`,
      ban: (name) => `Игрок ${name} заблокирован`,
      pardon: (name) => `Игрок ${name} разблокирован`,
      passwordCleared: (name) => `Пароль игрока ${name} сброшен`,
      backup: (file) => `Создана резервная копия мира: ${file}`,
      backupFailed: (problem) => `Не удалось создать резервную копию мира: ${problem}`,
      started: 'Сервер запущен из панели управления',
      stopped: 'Сервер остановлен из панели управления',
      restarted: 'Сервер перезапущен из панели управления',
      signIn: (address) => `Вход в панель управления с ${address}`,
      signInFailed: (address) => `Неверный пароль панели управления с ${address}`,
      lockout: (address) => `Вход с ${address} заблокирован после нескольких неверных паролей`,
      banIp: (address) => `Заблокирован адрес ${address}`,
      pardonIp: (address) => `Разблокирован адрес ${address}`,
      motd: 'Изменено сообщение в списке серверов',
      icon: 'Заменён значок в списке серверов',
      historyStart: (when) => `Задано начало истории: ${when}`,
      historyCleared: 'Начало истории сброшено',
      sessionEnded: 'Завершён один из сеансов входа',
      sessionsEnded: (n) => `Завершены другие сеансы входа: ${num(n)}`,
      tracking: 'Выполнено измерение сущностей',
      certificate: (reason) =>
        reason === 'new'
          ? 'Выпущен сертификат панели управления'
          : reason === 'ending'
            ? 'Сертификат панели управления обновлён до окончания срока'
            : 'Сертификат панели управления обновлён для новых адресов',
      console: (command) => `Команда консоли: ${command}`,
      startFailed: (problem) => `Не удалось запустить сервер из панели управления: ${problem}`,
      stopFailed: (problem) => `Не удалось остановить сервер из панели управления: ${problem}`,
      restartFailed: (problem) => `Не удалось перезапустить сервер из панели управления: ${problem}`,
      stopCancelled: 'Остановка отменена из панели управления',
      restartCancelled: 'Перезапуск отменён из панели управления',
    },
  },

  players: {
    title: 'Игроки',
    views: { label: 'Вид', whitelist: 'Белый список', addresses: 'Адреса' },
    onWhitelist: (n) => `В белом списке: ${num(n)}`,
    whitelistOff: 'Белый список отключён: войти может любой игрок, знающий адрес',
    onlineNow: (n) => `Онлайн: ${num(n)}`,
    serverStopped: 'Сервер остановлен',

    add: 'Добавить в белый список',
    name: 'Имя игрока',
    account: 'Аккаунт',
    microsoft: 'Аккаунт Microsoft',
    offline: 'Офлайн (EasyAuth)',
    addButton: 'Добавить',
    nameRule: 'Имя в Minecraft: от 3 до 16 букв, цифр или знаков подчёркивания.',
    offlineHint: (register, login) =>
      `Офлайн-игроки задают пароль командой ${register} при первом входе, а затем входят командой ${login}.`,

    whitelist: 'Белый список',
    whitelistEmpty: 'Белый список пуст.',
    columns: { name: 'Имя', status: 'Статус', played: 'Время в игре', account: 'Аккаунт', party: 'Группа' },
    operator: 'оператор',
    banned: 'заблокирован',
    onlineIn: (place) => `Онлайн, ${place}`,
    online: 'Онлайн',
    neverJoined: 'Входов не было',
    accountMicrosoft: 'Microsoft',
    accountOffline: 'Офлайн',

    stats: {
      played: 'Время в игре',
      distance: 'Расстояние',
      mobKills: 'Убито мобов',
      playerKills: 'Убито игроков',
      deaths: 'Число смертей',
    },
    noStats: 'Статистики пока нет.',
    position: 'Местоположение',
    lastPosition: 'Последнее местоположение',
    ban: 'Заблокировать',
    banEntry: 'Блокировка',
    banReason: (reason) => `Причина: ${reason}`,
    banUntil: (until) => `До ${until}`,
    kick: 'Исключить',
    makeOperator: 'Назначить оператором',
    removeOperator: 'Снять права оператора',
    unban: 'Разблокировать',
    clearPassword: 'Сбросить пароль',
    remove: 'Удалить из белого списка',
    confirmKick: (name) => `Исключить игрока ${name}?`,
    confirmBan: (name) => `Заблокировать игрока ${name}?`,
    confirmClear: (name) =>
      `Сбросить пароль игрока ${name}? Новый пароль задаётся командой /register при следующем входе.`,
    confirmRemove: (name) =>
      `Удалить игрока ${name} из белого списка? Вход будет невозможен до повторного добавления.`,
    clear: 'Сбросить',
    removeConfirm: 'Удалить',
    stoppedNote: 'Пока сервер остановлен, доступно только удаление из белого списка.',

    done: {
      'whitelist.added': (name) => `Игрок ${name} добавлен в белый список.`,
      'whitelist.addedOnStart': (name) =>
        `Игрок ${name} добавлен в белый список. Изменение вступит в силу при запуске сервера.`,
      'whitelist.addedOffline': (name) =>
        `Игрок ${name} добавлен в белый список как офлайн-игрок. При первом входе: /register <пароль> <пароль>.`,
      'whitelist.addedOfflineMarked': (name) =>
        `Игрок ${name} добавлен как офлайн-игрок. Аккаунт Microsoft с таким же именем существует, поэтому EasyAuth теперь считает этого игрока офлайн-игроком. При первом входе: /register <пароль> <пароль>.`,
      'whitelist.addedOfflineOnStart': (name) =>
        `Игрок ${name} добавлен в белый список как офлайн-игрок. Изменение вступит в силу при запуске сервера.`,
      'whitelist.removed': (name) => `Игрок ${name} удалён из белого списка.`,
      'player.op': (name) => `Игрок ${name} назначен оператором.`,
      'player.deop': (name) => `Игрок ${name} больше не является оператором.`,
      'player.kick': (name) => `Игрок ${name} исключён.`,
      'player.ban': (name) => `Игрок ${name} заблокирован.`,
      'player.pardon': (name) => `Игрок ${name} разблокирован.`,
      'player.passwordCleared': (name) => `Пароль игрока ${name} сброшен. Новый пароль задаётся командой /register.`,
      'address.banned': (address) => `Адрес ${address} заблокирован. Игра отклоняет все подключения с него.`,
      'address.pardoned': (address) => `Адрес ${address} разблокирован.`,
    },

    // The address view: the names and addresses of the log's connection attempts, the attempts, and the bans. The
    // log shows only the name a client gave: the texts say what a client did, never who it was.
    addressView: {
      names: 'Имена',
      addresses: 'Адреса',
      attempts: 'Попытки',
      bans: 'Блокировки',
      span: (names, addresses) => `В логе: имён ${num(names)}, адресов ${num(addresses)}`,
      showAll: 'Показать все',
      showAttempts: 'Показать попытки',
      hint: 'Выбор имени или адреса сужает другой список.',
      namesEmpty: 'В логе пока нет попыток подключения.',
      addressesEmpty: 'В логе пока нет адресов.',
      attemptsEmpty: 'В логе пока нет попыток подключения.',
      noNamesFrom: 'С этого адреса не приходило ни одного имени, только подключения не по протоколу Minecraft.',
      noAddressesFor: 'В логе нет адреса для этого имени.',
      noAttempts: 'Подходящих попыток нет.',
      notInLog: 'Нет в логе.',
      flaggedMark: 'Адрес, новый для этого имени',
      nameLine: (profile, attempts, joins) => `Попыток: ${num(attempts)}, входов: ${num(joins)}; ${profile}`,
      fromThisAddress: (attempts, joins) => `С этого адреса: попыток ${num(attempts)}, входов ${num(joins)}`,
      asThisName: (attempts, joins) => `Под этим именем: попыток ${num(attempts)}, входов ${num(joins)}`,
      moreNames: (n) => `ещё ${num(n)}`,
      addressLine: (names, attempts) => `${names}; попыток: ${num(attempts)}`,
      scansOnly: (n) => `Подключений не по протоколу Minecraft: ${num(n)}`,
      // A name's account type on this server, inside a sentence.
      profiles: {
        microsoft: 'аккаунт Microsoft',
        none: 'офлайн-аккаунт',
        unknown: 'аккаунт неизвестного типа',
        missing: 'нет аккаунта на этом сервере',
      },
      about: (profile, isNew) => (isNew ? `${profile}, адрес новый для этого имени` : profile),
      // One attempt. address may be null: the log gives none for some refusals.
      sentence: {
        joined: (address, name, about) =>
          `${address ? `Клиент с адреса ${address}` : 'Клиент'} использовал имя ${name} (${about}) и вошёл в игру.`,
        refused: (address, name, about, reason) =>
          `${address ? `Клиент с адреса ${address}` : 'Клиент'} использовал имя ${name} (${about}) и был отклонён: ${reason}.`,
        disconnected: (address, name, about) =>
          `${address ? `Клиент с адреса ${address}` : 'Клиент'} использовал имя ${name} (${about}); соединение прервалось во время входа.`,
      },
      facts: {
        profile: 'Аккаунт',
        attempts: 'Попытки',
        joins: 'Входы',
        refused: 'Отклонено',
        ended: 'Прервано при входе',
        scans: 'Не Minecraft',
        names: 'Использованные имена',
        first: 'Впервые',
        last: 'Последний раз',
        joinedFrom: 'Входы с адресов',
      },
      timesFrom: (address, n) =>
        `${address} (${num(n)} ${plural(n, { one: 'раз', few: 'раза', many: 'раз', other: 'раза' })})`,
      noName: 'Нет, только подключения не по протоколу Minecraft',
      ban: 'Заблокировать адрес',
      confirmBan: (address, joined) =>
        `Заблокировать ${address}? Игра будет отклонять все подключения с этого адреса под любым именем и отключит игроков, подключённых с него.${joined.length ? ` Имена, входившие с этого адреса: ${list(joined)}.` : ''}`,
      ipv6Note: 'Блокировки адресов в игре действуют только для адресов IPv4.',
      stoppedNote: 'Пока сервер остановлен, блокировки нельзя добавить или снять.',
      updatingNote: 'Идёт обновление сервера. Блокировки ждут его завершения.',
      bannedPlayers: 'Игроки',
      bannedAddresses: 'Адреса',
      bansEmpty: 'Блокировок нет.',
      banFacts: (created, source, until) =>
        `${created ? `Заблокирован: ${created}` : 'Заблокирован'}${source ? `, источник: ${source}` : ''}, ${until ? `до ${until}` : 'бессрочно'}`,
    },

    former: 'Бывшие игроки',
    formerHint: 'Играли на этом сервере, но больше не в белом списке.',
    lastSeen: (ago) => `Последний раз в игре: ${ago}`,
    addAgain: 'Добавить снова',

    quests: 'Прогресс квестов',
    questsSize: (quests, chapters) =>
      `${num(quests)} ${plural(quests, { one: 'квест', few: 'квеста', many: 'квестов', other: 'квеста' })} в ${num(chapters)} ${plural(chapters, { one: 'главе', few: 'главах', many: 'главах', other: 'главах' })}`,
    questsShared: 'У группы общий прогресс.',
    noQuestBook: 'На этом сервере нет книги квестов.',
    noQuests: 'Выполненных квестов пока нет.',
    solo: 'Без группы',
    progress: (done, total) => `${num(done)} / ${num(total)}`,
    percentDone: (percent) => `Выполнено: ${num(percent)}\u00a0%`,
    byChapter: 'По главам',
  },

  console: {
    title: 'Консоль',
    filters: 'Показать',
    all: 'Все',
    problems: 'Предупреждения и ошибки',
    chat: 'Чат',
    find: 'Фильтр',
    findLabel: 'Фильтр лога',
    log: 'Лог сервера',
    lines: (n) => `${num(n)} ${plural(n, { one: 'строка', few: 'строки', many: 'строк', other: 'строки' })}`,
    empty: 'Лог пуст. Он заполняется после запуска сервера.',
    noMatch: (count, query) =>
      `Ни одна из последних ${num(count)} ${plural(count, { one: 'строки', few: 'строк', many: 'строк', other: 'строки' })} не содержит «${query}».`,
    noProblems: 'С момента запуска сервера предупреждений и ошибок нет.',
    noChat: 'С момента запуска сервера сообщений в чате нет.',
    command: 'Команда',
    placeholder: 'Команда без косой черты',
    send: 'Отправить',
    you: 'отправлено',
    noAnswer: 'Вывода нет. Многие команды ничего здесь не выводят; их результат виден в логе.',
    confirmStop:
      'Команда stop сразу выключает сервер, не предупреждая игроков. Кнопка «Остановить» на странице «Журнал» сначала предупреждает их.',
    stopNow: 'Остановить сейчас',
    rconOff: (command) =>
      `Для команд нужен RCON, а он отключён. Чтобы включить его, нужно выполнить ${command} на сервере в папке сервера, затем перезапустить сервер.`,
    stopped: 'Сервер остановлен. Команды доступны, пока он работает.',
  },

  backups: {
    title: 'Резервные копии',
    backUpNow: 'Создать резервную копию',
    backingUp: 'Создание копии…',
    schedule: (hours, keep) =>
      `Раз в ${num(hours)} ч, пока сервер работает; ${plural(keep, {
        one: `хранится ${num(keep)} последняя копия`,
        few: `хранятся ${num(keep)} последние копии`,
        many: `хранятся ${num(keep)} последних копий`,
        other: `хранятся ${num(keep)} последние копии`,
      })}`,
    next: (when) => `Следующая копия: ${when}`,
    scheduleOff: (setting, file) => `Резервное копирование по расписанию отключено (${setting} в ${file}).`,
    busy: 'Идёт резервное копирование. Сервер продолжает работать; сохранение мира приостановлено до завершения копирования.',
    failed: (problem) => `Последнее резервное копирование не удалось: ${problem}`,

    world: 'Резервные копии мира',
    worldEmpty: 'Резервных копий мира пока нет.',
    folder: (folder) => `Папка: ${folder}`,
    inServerFolder: 'в папке сервера',
    columns: { made: 'Создана', size: 'Размер', file: 'Файл', update: 'Обновление', folder: 'Папка' },
    download: 'Скачать',

    updates: 'Копии перед обновлениями',
    updatesHint:
      'Перед каждым обновлением программа обновления сохраняет каждый заменяемый файл в папку, названную по времени обновления. Если в cosmiocraft/settings.conf не задано BACKUP_WORLD=no, в этой папке есть и копия мира.',
    updatesEmpty: 'Обновлений пока не было.',

    restore: 'Восстановление из резервной копии',
    stepStop: 'Остановить сервер: кнопка «Остановить» на странице «Журнал».',
    stepStopService: (command) => `Остановить сервер: кнопка «Остановить» на странице «Журнал» или ${command}.`,
    stepMove: (command) => `В папке сервера сохранить текущий мир под другим именем: ${command}`,
    stepExtract: (command) =>
      `Распаковать резервную копию в папке сервера: ${command}. Это восстанавливает мир, server.properties, белый список, операторов и блокировки.`,
    stepStart: (folder) => `Запустить сервер и проверить мир, затем удалить ${folder}.`,
    checksum: (file) => `Рядом с каждой резервной копией лежит файл ${file}.`,
    checksumWindows: (command) => `Скачанная копия проверяется сравнением этого файла с выводом ${command}.`,
    checksumUnix: (command) => `Для проверки копии нужно выполнить ${command} в её папке.`,
  },

  health: {
    title: 'Состояние',
    keepingUp: (tps, ms) => `${tps} TPS, ${ms} на такт`,
    withinBudget: 'в пределах лимита 50 мс',
    overBudget: 'выше лимита 50 мс',
    noTicks: 'Нет данных о тактах: панель управления получает их командой neoforge tps, для которой нужен RCON.',
    stopped: 'Сервер остановлен. История ниже относится ко времени его работы.',
    memoryLine: (parts) => `Память: ${parts}`,
    memoryServer: (used, heap) => (heap ? `сервер ${used} (лимит кучи ${heap})` : `сервер ${used}`),
    memoryMachine: (free, total) => `компьютер: свободно ${free} из ${total}`,
    processorLine: (parts) => `Процессор: ${parts}`,
    cores: (n) => `${num(n)} ${plural(n, { one: 'ядро', few: 'ядра', many: 'ядер', other: 'ядра' })}`,
    cpuServer: (percent) => `сервер ${percent}`,
    cpuMachine: (percent) => `компьютер ${percent}`,

    dimensions: 'Время такта по измерениям',
    dimensionsEmpty: 'Данных о тактах пока нет. Панель управления получает их раз в минуту, пока сервер работает.',
    overall: 'Все измерения',
    columns: {
      dimension: 'Измерение',
      now: 'Сейчас',
      worst: 'Худшее за последний час',
      worstSince: (time) => `Худшее с ${time}`,
      type: 'Тип',
      where: 'Место',
      time: 'На такт',
      source: 'Источник',
      warnings: 'Предупреждения',
      errors: 'Ошибки',
      latest: 'Последнее сообщение',
    },

    day: 'Последние 24 часа',
    noLag: 'За последние 24 часа отставаний не было',
    lagSummary: (times, seconds, when) => `Сервер отставал ${times}, максимум на ${seconds} с; последний раз: ${when}`,
    tickChart: 'Время такта, все измерения',
    tickChartOf: (name) => `Время такта: ${name}`,
    since: (when) => `Записывается с: ${when}`,
    budget: 'Лимит 50 мс',
    chartEmpty: 'Данных пока нет. Панель управления записывает одно значение в минуту, пока сервер работает.',
    chartKeys: 'Клавиши со стрелками переключают значения.',
    perTick: (ms) => `${ms} на такт`,

    tracking: 'Самые затратные сущности и блоки-сущности',
    track: (seconds) => `Измерить (${num(seconds)} с)`,
    trackingAbout: (seconds) =>
      `Измерение в течение ${num(seconds)} с показывает, какие сущности и блоки-сущности занимают больше всего времени такта и где они находятся.`,
    trackingOps: 'Измерение выполняется командой neoforge track через RCON; операторы в сети видят её сообщения в чате.',
    trackingRunning: (time) => `Измерение идёт до ${time}…`,
    trackingStopped: 'Для измерения сервер должен работать.',
    trackingFrom: (when) => `Измерено до: ${when}`,
    trackingFailed: (problem) => `Измерение не удалось: ${problem}`,
    trackingNone: 'Ничего не измерено.',
    entities: 'Сущности',
    blockEntities: 'Блоки-сущности',

    crashes: 'Отчёты о сбоях',
    crashesNone: 'Отчётов о сбоях нет.',
    crashMods: (mods) => `Упомянутые моды: ${list(mods)}`,

    problems: 'Предупреждения и ошибки по источникам',
    problemsSince: 'С последнего запуска',
    problemsNone: 'С момента запуска сервера их нет.',

    pack: 'Сборка',
    installed: (name, version) => `${name} ${version}`,
    unknownVersion: (name) => `${name}, версия неизвестна`,
    minecraft: (version) => `Minecraft ${version}`,
    neoforge: (version) => `NeoForge ${version}`,
    available: (version, ago) => `Доступна версия ${version}${ago ? `, выпущена ${ago}` : ''}.`,
    updateHow: (command) =>
      `Сервер обновляется командой ${command}; затем игроки обновляют сборку в приложении CosmioCraft.`,
    notes: 'Примечания к выпуску',
    upToDate: 'Установлена последняя версия.',
    checkFailed: (problem) => `Не удалось проверить обновления: ${problem}`,
  },

  server: {
    title: 'Сервер',

    listing: 'Список серверов',
    line: (n) => `Строка ${num(n)}`,
    codes: 'Коды форматирования',
    colours: {
      0: 'Чёрный',
      1: 'Тёмно-синий',
      2: 'Тёмно-зелёный',
      3: 'Тёмно-бирюзовый',
      4: 'Тёмно-красный',
      5: 'Тёмно-фиолетовый',
      6: 'Золотой',
      7: 'Серый',
      8: 'Тёмно-серый',
      9: 'Синий',
      a: 'Зелёный',
      b: 'Бирюзовый',
      c: 'Красный',
      d: 'Светло-фиолетовый',
      e: 'Жёлтый',
      f: 'Белый',
    },
    styles: { l: 'Жирный', o: 'Курсив', n: 'Подчёркнутый', m: 'Зачёркнутый', k: 'Скрытый', r: 'Сброс' },
    long: (line, count, max) =>
      `Строка ${num(line)}: видимых символов ${num(count)}; список серверов может обрезать строки длиннее ${num(max)}.`,
    preview: 'Предпросмотр',
    token: (token) => `При каждом обновлении скрипт обновления сборки записывает новую версию в ${token}.`,
    noToken: (token) => `Если в сообщении есть ${token}, скрипт обновления сборки поддерживает версию актуальной.`,
    save: 'Сохранить сообщение',
    saved: 'Сохранено в server.properties.',
    icon: 'Значок',
    iconRule: 'PNG, 64 × 64 пикселя.',
    noIcon: 'Значка нет.',
    chooseIcon: 'Выбрать файл PNG',
    iconSaved: 'Сохранено как server-icon.png.',
    nextStart: 'Сервер читает сообщение и значок при запуске: изменения будут видны со следующего запуска.',

    certificate: 'Сертификат панели управления',
    plainHttp: 'Панель управления работает по обычному HTTP (--http): сертификат не используется.',
    facts: {
      inUse: 'Используется',
      names: 'Имена',
      valid: 'Действует до',
      renewal: 'Обновление',
      authority: 'Центр сертификации',
      fingerprint: 'SHA-256',
    },
    byAuthority: 'Выпущен собственным центром сертификации панели управления',
    ownFile: (file) => `Сертификат владельца из файла ${file}`,
    ownPending: (file) => `Файл ${file} на месте и заменит этот сертификат при следующем запуске панели управления.`,
    ownRenewal: 'Задача того, кто создал файл; панель управления читает его при запуске.',
    renews: (when) => `Автоматически (следующее: ${when}); раньше, если у компьютера появится новый адрес`,
    renewFailed: (problem) => `Не удалось выпустить новый сертификат: ${problem}`,
    download: 'Скачать сертификат центра сертификации',
    device:
      'Устройство доверяет панели управления, когда этот файл установлен на нём как доверенный корневой сертификат; на iPhone и iPad полное доверие затем включается в разделе Настройки, Основные, Об этом устройстве, Доверие сертификатам.',
    hsts: 'Браузеры, которые уже открывали панель управления, в течение года используют только HTTPS (HSTS) и отклоняют недоверенный сертификат без возможности продолжить.',

    history: 'Начало истории',
    historyAll: 'Страницы показывают всю записанную историю.',
    historyFrom: (when) => `Страницы показывают историю начиная с: ${when}.`,
    startNow: 'Начать сейчас',
    confirmNow: 'Скрыть историю до текущего момента? Файлы не удаляются.',
    hide: 'Скрыть',
    date: 'Начать с даты',
    set: 'Задать',
    showAll: 'Показать всё',
    historyScope:
      'Относится ко всему, что страницы читают из логов и измерений, кроме попыток подключения на странице «Игроки». Файлы не удаляются: более раннее начало снова показывает старую историю.',

    sessions: 'Сеансы входа',
    sessionsNone: 'Сеансов нет.',
    columns: { started: 'Вход', used: 'Последнее использование', address: 'Адрес' },
    current: 'Этот сеанс',
    notRecorded: 'не записано',
    end: 'Завершить',
    endOthers: 'Завершить все остальные',
    confirmEndOthers: (n) =>
      `Завершить ${plural(n, { one: `${num(n)} другой сеанс`, few: `${num(n)} других сеанса`, many: `${num(n)} других сеансов`, other: `${num(n)} другого сеанса` })}?`,
  },

  // Errors from the dashboard, by their code. args holds the values named in each.
  problems: {
    io: (a) => a.detail,
    internal: (a) => `Внутренняя ошибка: ${a.detail}`,
    interrupted: 'Прервано.',
    'request.origin': 'Запрос отправлен не со страницы панели управления.',
    'request.incomplete': 'В запросе должны быть имя и действие.',
    'request.json': 'Запрос должен быть в формате JSON.',
    'request.large': 'Запрос слишком большой.',
    'request.route': (a) => `Неизвестный запрос: ${a.route}`,
    'login.required': 'Сеанс истёк. Нужно войти снова.',
    'login.wait': (a) => `Слишком много неудачных попыток. Повторить можно через ${a.seconds} с.`,
    'login.noPassword': 'Пароль панели управления не задан.',
    'login.wrong': 'Неверный пароль.',
    'login.busy': 'Другая попытка входа ещё проверяется. Повторить можно через мгновение.',
    'session.current': 'Этот сеанс завершается кнопкой «Выйти».',
    'session.missing': 'Сеанс уже завершён.',
    'motd.invalid': 'В сообщении есть управляющий символ.',
    'motd.lines': 'Список серверов показывает не больше двух строк.',
    'motd.long': (a) => `Строка длиннее допустимого; предел в символах: ${num(a.max)}.`,
    'icon.notPng': 'Файл не является изображением PNG.',
    'icon.size': (a) => `Размер изображения: ${num(a.width)} × ${num(a.height)}; для списка серверов нужен 64 × 64.`,
    'icon.large': (a) => `Файл больше ${num(a.max)} КБ.`,
    'history.invalid': 'Начало истории должно быть моментом в прошлом.',
    'tracking.busy': 'Измерение уже идёт.',
    'crash.missing': 'Отчёт о сбое не найден.',
    'backup.missing': 'Резервная копия не найдена.',
    'command.empty': 'Команда не введена.',
    'command.tooLong': 'Команда превышает ограничение RCON в 1446 байт.',
    'command.failed': (a) => `Команда не выполнена: ${a.detail}`,
    'rcon.noAnswer': (a) => `RCON не отвечает: ${a.detail}`,
    'rcon.unknown': (a) => `RCON перестал отвечать после отправки команды: ${a.detail}. Команда могла выполниться.`,
    'rcon.off': 'RCON отключён в server.properties.',
    'rcon.closed': 'RCON недоступен: сервер остановлен или ещё запускается.',
    'rcon.password': 'Сервер отклонил пароль RCON из server.properties.',
    'name.invalid': 'Имя в Minecraft: от 3 до 16 букв, цифр или знаков подчёркивания.',
    'account.missing': (a) =>
      `Аккаунта Microsoft с именем ${a.name} нет. Чтобы добавить игрока без такого аккаунта, нужно выбрать «Офлайн».`,
    'lookup.status': (a) => `Поиск имени в Mojang вернул ответ HTTP ${a.status}. Повторить попытку можно позже.`,
    'lookup.unreachable': (a) => `Поиск имени в Mojang недоступен: ${a.detail}`,
    'easyauth.missing': 'EasyAuth не установлен на сервере.',
    'name.taken': (a) =>
      `Имя ${a.name} также принадлежит аккаунту Microsoft. Добавить такого игрока как офлайн-игрока можно только при запущенном сервере.`,
    'whitelist.absent': (a) => `Игрока ${a.name} нет в белом списке.`,
    'whitelist.present': (a) => `Игрок ${a.name} уже в белом списке.`,
    'address.invalid': (a) => `Это не IP-адрес: ${a.address}`,
    'address.ipv6': 'Блокировки адресов в игре действуют только для адресов IPv4.',
    'address.alreadyBanned': (a) => `Адрес ${a.address} уже заблокирован.`,
    'address.notBanned': (a) => `Адрес ${a.address} не заблокирован.`,
    'server.stopped': 'Сервер не запущен.',
    'action.unknown': 'Неизвестное действие.',
    'file.write': (a) => `Не удалось записать ${a.file}: ${a.detail}`,
    'control.busy': 'Операция запуска, остановки или перезапуска уже выполняется.',
    'control.stopTimeout': 'Через десять минут после остановки сервер всё ещё работал.',
    'update.running': 'Идёт обновление сервера. Запуск, остановка, перезапуск и резервные копии ждут его завершения.',
    'control.running': 'Сервер уже работает.',
    'control.noStart':
      'Способ запуска этого сервера не настроен: системной службы нет, а START_COMMAND в cosmiocraft/settings.conf пуст.',
    'control.noRestart':
      'Способ повторного запуска этого сервера не настроен: системной службы нет, а START_COMMAND в cosmiocraft/settings.conf пуст.',
    'systemd.denied': (a) =>
      `systemd отклонил действие ${a.verb} для ${a.service}. Его разрешает правило polkit из установщика; подробнее в руководстве по серверу.`,
    'systemd.failed': (a) => `Команда systemctl ${a.verb} ${a.service} не выполнена: ${a.detail}`,
    'backup.busy': 'Резервное копирование уже выполняется.',
    'backup.exists': 'Резервная копия за эту минуту уже существует.',
    'backup.notSaved': (a) => `Сервер не подтвердил сохранение: ${a.detail}`,
    'backup.noWorld': (a) => `Папки мира с именем ${a.name} нет.`,
    'github.status': (a) => `GitHub вернул ответ HTTP ${a.status}.`,
    'github.unreachable': 'GitHub недоступен.',
  },
};
