// The dashboard's texts in German. Every language file in this folder has the same keys and the same functions;
// i18n.js loads one. Dates, times, durations and "3 hours ago" come from the browser's Intl, in the page's locale.
// Wording: short, neutral and technical, without addressing the reader; labels over sentences.
// Counts arrive as numbers: each language formats them and picks its plural forms.
// Glossary (game terms as Minecraft's de_de says them; the rest as the CosmioCraft app says them):
//   whitelist: die Gästeliste ("auf die Gästeliste setzen"). operator: der Operator. ban: sperren, entsperren.
//   kick: hinauswerfen. advancement, challenge, goal: der Fortschritt (erzielt), die Aufgabe (erledigt), das Ziel
//   (erreicht). mobs: Kreaturen. Overworld, Nether, End: Oberwelt, Nether, Ende.
//   backup: die Sicherung, sichern. crash: der Absturz; crash report: der Absturzbericht. pack: das Pack.
//   update: aktualisieren, das Update. server folder: der Serverordner. The repair tool: „Prüfen und reparieren“.
//   Fell behind (lag): im Rückstand. Needs attention: Handlungsbedarf. Logbook: Logbuch. Health: Zustand.
//   Instructions use the infinitive ("ausführen"), never "du" or "Sie".

const plural = (n, forms) => forms[new Intl.PluralRules('de').select(n)] ?? forms.other;
const num = (n) => new Intl.NumberFormat('de').format(n);
const list = (items) => new Intl.ListFormat('de', { type: 'conjunction' }).format(items);

export default {
  languageName: 'Deutsch',
  /** For numbers, dates and lists, by Intl. */
  locale: 'de',

  app: {
    title: 'Server-Dashboard',
    loading: 'Wird geladen…',
    unreachable: 'Das Dashboard antwortet nicht. Möglicherweise startet es gerade neu.',
    httpError: (status) => `Das Dashboard hat HTTP ${status} zurückgegeben.`,
  },

  login: {
    password: 'Passwort',
    signIn: 'Anmelden',
    noPassword: 'Es ist kein Dashboard-Passwort festgelegt. Auf dem Server im Serverordner ausführen:',
    noPasswordRoot: 'Es ist kein Dashboard-Passwort festgelegt. Auf dem Server als root ausführen:',
    reload: 'Danach diese Seite neu laden.',
  },

  nav: {
    label: 'Seiten',
    logbook: 'Logbuch',
    players: 'Spieler',
    console: 'Konsole',
    backups: 'Sicherungen',
    health: 'Zustand',
    attention: (n) => `${num(n)} ${plural(n, { one: 'Punkt', other: 'Punkte' })} mit Handlungsbedarf`,
    language: 'Sprache',
    signOut: 'Abmelden',
  },

  state: {
    running: 'Läuft',
    starting: 'Wird gestartet',
    stopping: 'Wird gestoppt',
    stopped: 'Gestoppt',
    failed: 'Nach einem Fehler gestoppt',
    checking: 'Wird geprüft…',
    unreachable: 'Dashboard antwortet nicht',
  },

  common: {
    cancel: 'Abbrechen',
    retry: 'Wiederholen',
    refresh: 'Aktualisieren',
    viewReport: 'Bericht anzeigen',
    hideReport: 'Bericht ausblenden',
    reasonPlaceholder: 'Grund (optional)',
    reason: 'Grund',
    serverReply: 'Antwort des Servers',
    times: (n) => `${num(n)}-mal`,
    attempts: (n) => `${num(n)} ${plural(n, { one: 'Versuch', other: 'Versuche' })}`,
    players: (n) => `${num(n)} Spieler`,
    list,
  },

  dimensions: {
    'minecraft:overworld': 'Oberwelt',
    'minecraft:the_nether': 'Nether',
    'minecraft:the_end': 'Ende',
    'aether:the_aether': 'Aether',
    'deeperdarker:otherside': 'Otherside',
    'northstar:earth_orbit': 'Erdorbit',
    'northstar:moon': 'Mond',
    'northstar:mars': 'Mars',
    'northstar:mars_orbit': 'Marsorbit',
    'northstar:mercury': 'Merkur',
    'northstar:mercury_orbit': 'Merkurorbit',
    'northstar:venus': 'Venus',
    'northstar:venus_orbit': 'Venusorbit',
  },

  control: {
    start: 'Starten',
    stop: 'Stoppen',
    restart: 'Neu starten',
    cancel: 'Abbrechen',
    confirmStop: 'Server stoppen?',
    confirmRestart: 'Server neu starten?',
    warning: (seconds) =>
      `Die Spieler werden ${num(seconds)} ${plural(seconds, { one: 'Sekunde', other: 'Sekunden' })} vorher im Chat gewarnt.`,
    noStartAgain: 'Das Dashboard kann diesen Server danach nicht wieder starten.',
    stoppingIn: (seconds) => `Wird in ${num(seconds)} s gestoppt`,
    restartingIn: (seconds) => `Wird in ${num(seconds)} s neu gestartet`,
    starting: 'Wird gestartet…',
    stopping: 'Wird gestoppt…',
    restarting: 'Wird neu gestartet…',
    updating: 'Ein Update des Servers läuft. Start, Stopp, Neustart und Sicherungen warten, bis es abgeschlossen ist.',
    failed: 'Der letzte Start, Stopp oder Neustart ist fehlgeschlagen:',
    // Sent to the game's chat before a stop or restart. {seconds} is replaced with the number.
    notices: {
      stopSoon: 'Der Server wird in {seconds} Sekunden gestoppt.',
      restartSoon: 'Der Server wird in {seconds} Sekunden neu gestartet.',
      stopCancelled: 'Der Stopp des Servers wurde abgebrochen.',
      restartCancelled: 'Der Neustart des Servers wurde abgebrochen.',
    },
  },

  logbook: {
    title: 'Logbuch',
    upSince: (when) => `Läuft seit ${when}`,
    downSince: (when) => `Gestoppt seit ${when}`,
    slots: (count, max) => `${num(count)} von ${num(max)} ${plural(max, { one: 'Spieler', other: 'Spielern' })} online`,
    backingUp: 'Sicherung läuft',
    nextBackup: (when) => `Nächste Sicherung: ${when}`,

    needs: 'Handlungsbedarf',
    needsNone: 'Kein Handlungsbedarf.',
    online: 'Online',
    onlineNone: 'Keine Spieler online.',
    serverStopped: 'Der Server ist gestoppt.',
    events: 'Ereignisse',
    chat: 'Chat',
    eventsNone: 'Noch keine Ereignisse. Starts, Stopps, Beitritte, Abgänge und abgewiesene Verbindungen werden hier erfasst.',
    earlier: 'Frühere Tage laden',
    noEarlier: 'Keine früheren Ereignisse.',

    // What needs attention: a title, then details.
    refused: {
      whitelist: (name) => `Ein Client hat den Namen ${name} verwendet, der nicht auf der Gästeliste steht`,
      neoforge: (name) => `Ein Client ohne NeoForge hat den Namen ${name} verwendet`,
      mods: (name) => `Ein Client mit anderen Mods hat den Namen ${name} verwendet`,
      version: (name) => `Ein Client mit einer anderen Minecraft-Version hat den Namen ${name} verwendet`,
      banned: (name) => `Ein Client hat den gesperrten Namen ${name} verwendet`,
      verify: (name) => `Ein Client hat den Namen ${name} ohne überprüftes Konto verwendet`,
      other: (name) => `Ein Client mit dem Namen ${name} wurde abgewiesen`,
    },
    from: (addresses) => `Verbindungen von ${addresses}.`,
    address: (address, notes) => (notes.length ? `${address} (${notes.join(', ')})` : address),
    joinedFrom: 'mit diesem Namen schon von dort beigetreten',
    neoforgeDetail:
      'Das Spiel wurde ohne NeoForge gestartet. Es muss über das CosmioCraft-Profil gestartet werden; „Prüfen und reparieren“ in der CosmioCraft-App stellt ein fehlendes Profil wieder her.',
    modsDetail: (message) =>
      `Meldung des Clients: „${message}“. Ein Update oder eine Reparatur des Packs in der CosmioCraft-App gleicht die Mods an.`,
    serverMessage: (message) => `Meldung des Servers: „${message}“`,
    verifyDetail:
      'Die Sitzungsserver von Mojang haben das Konto nicht überprüft: Entweder sind sie nicht verfügbar, oder ein Offline-Spieler verwendet den Namen eines Microsoft-Kontos. Ein solcher Spieler kann als Offline-Spieler hinzugefügt werden.',
    addToWhitelist: (name) => `${name} auf die Gästeliste setzen`,
    attemptFrom: (address) => `Letzter Versuch von ${address}.`,
    attemptNoAddress: 'Das Log nennt keine Adresse für den Versuch.',
    offlineWarning: 'Ein Offline-Name auf der Gästeliste gehört dem, der ihn zuerst bei EasyAuth registriert.',
    // A name's account type on this server, from the UUID the game's lists hold for it.
    profileLine: {
      microsoft: 'Microsoft-Konto auf diesem Server.',
      none: 'Offline-Konto auf diesem Server.',
      unknown: 'Konto unbekannten Typs auf diesem Server.',
      missing: 'Kein Konto auf diesem Server.',
    },
    newAddress: (name) => `Anmeldeversuch als ${name} von einer für diesen Namen neuen Adresse`,
    newAddressJoins: (n) =>
      `${num(n)} ${plural(n, { one: 'Verbindung ist', other: 'Verbindungen sind' })} dem Spiel beigetreten.`,
    newAddressRefused: (reasons) => `Abgewiesen: ${reasons}.`,
    unban: 'Entsperren',
    down: 'Der Server ist unerwartet ausgefallen',
    downDetail: 'Meist ein Absturz oder ein Stromausfall. Die letzten Logzeilen stehen auf der Seite Konsole.',
    crash: (when, description) => `Serverabsturz (${when})${description ? `: ${description}` : ''}`,
    crashMods: (mods) => `Im Bericht genannte Mods: ${list(mods)}.`,
    lag: (times, seconds) => `Der Server war in der letzten Stunde ${times} im Rückstand, um bis zu ${seconds} s`,
    lagDetail: (start, stop) =>
      `Ein Rückstand zeigt sich im Spiel als Lag: Blöcke tauchen wieder auf, Kreaturen springen. Zur Ursachensuche auf der Seite Konsole ${start} ausführen und einige Minuten später ${stop}.`,
    disk: (free, total) => `Wenig Speicherplatz: ${free} von ${total} frei`,
    diskDetail: 'Die Welt und ihre Sicherungen brauchen Platz zum Wachsen. Alte Sicherungen und Absturzberichte sind die ersten Dateien, die vom Server verschoben werden sollten.',
    backupFailed: 'Die letzte Weltsicherung ist fehlgeschlagen',
    backupOld: (ago) => `Neueste Weltsicherung: ${ago}`,
    backupNone: 'Noch keine Weltsicherung',
    backupDetail: 'Das Dashboard sichert die Welt nach Zeitplan, solange der Server läuft.',
    backUpNow: 'Jetzt sichern',
    backupStarted: 'Sicherung gestartet. Sie erscheint nach Abschluss auf der Seite Sicherungen.',
    update: (latest, installed) => `CosmioCraft ${latest} ist verfügbar (installiert: ${installed})`,
    updateDetail: (command) =>
      `Den Server mit ${command} aktualisieren; danach aktualisieren die Spieler in der CosmioCraft-App. Die Versionshinweise stehen auf der Seite Zustand.`,
    rcon: 'RCON ist deaktiviert',
    rconDetail: (command) =>
      `Die Konsole und die Spieleraktionen nutzen RCON. Auf dem Server im Serverordner ${command} ausführen und den Server danach neu starten.`,

    // The events list.
    joined: (name) => `${name} hat das Spiel betreten`,
    left: (name) => `${name} hat das Spiel verlassen`,
    leftAfter: (name, duration) => `${name} hat das Spiel nach ${duration} verlassen`,
    advancement: (name, title) => `${name} hat den Fortschritt ${title} erzielt`,
    challenge: (name, title) => `${name} hat die Aufgabe ${title} erledigt`,
    goal: (name, title) => `${name} hat das Ziel ${title} erreicht`,
    command: (name, command) => `${name} hat ${command} ausgeführt`,
    refusedEvent: (name, reason, address) => `Client mit dem Namen ${name} abgewiesen: ${reason}${address ? ` (${address})` : ''}`,
    reasons: {
      whitelist: 'nicht auf der Gästeliste',
      neoforge: 'NeoForge fehlt',
      mods: 'Mods stimmen nicht überein',
      version: 'Minecraft-Version stimmt nicht überein',
      banned: 'gesperrt',
      verify: 'Konto nicht überprüft',
    },
    lagEvent: (seconds) => `Server ${seconds} s im Rückstand`,
    started: 'Server gestartet',
    startedIn: (seconds) => `Server in ${num(seconds)} s gestartet`,
    stopped: 'Server gestoppt',
    stoppedUnexpectedly: 'Server unerwartet ausgefallen',
    crashed: 'Server abgestürzt',
    scanner: (count, addresses) =>
      `${count === 1 ? 'Nicht-Minecraft-Verbindung' : `${num(count)} Nicht-Minecraft-Verbindungen`}${addresses ? ` von ${addresses}` : ''} (Internet-Scan)`,
    andMore: (n) => `${num(n)} weitere`,
    dashboard: {
      added: (name) => `${name} auf die Gästeliste gesetzt`,
      addedOffline: (name) => `${name} als Offline-Spieler auf die Gästeliste gesetzt`,
      removed: (name) => `${name} von der Gästeliste entfernt`,
      op: (name) => `${name} zum Operator ernannt`,
      deop: (name) => `Operatorstatus von ${name} entfernt`,
      kick: (name) => `${name} hinausgeworfen`,
      ban: (name) => `${name} gesperrt`,
      pardon: (name) => `${name} entsperrt`,
      passwordCleared: (name) => `Passwort von ${name} gelöscht`,
      backup: (file) => `Weltsicherung erstellt: ${file}`,
      backupFailed: (problem) => `Weltsicherung fehlgeschlagen: ${problem}`,
      started: 'Server über das Dashboard gestartet',
      stopped: 'Server über das Dashboard gestoppt',
      restarted: 'Server über das Dashboard neu gestartet',
      signIn: (address) => `Anmeldung am Dashboard von ${address}`,
      signInFailed: (address) => `Falsches Dashboard-Passwort von ${address}`,
      lockout: (address) => `Anmeldung von ${address} nach wiederholt falschen Passwörtern gesperrt`,
      banIp: (address) => `Adresse ${address} gesperrt`,
      pardonIp: (address) => `Adresse ${address} entsperrt`,
      console: (command) => `Konsolenbefehl: ${command}`,
      startFailed: (problem) => `Start über das Dashboard fehlgeschlagen: ${problem}`,
      stopFailed: (problem) => `Stopp über das Dashboard fehlgeschlagen: ${problem}`,
      restartFailed: (problem) => `Neustart über das Dashboard fehlgeschlagen: ${problem}`,
      stopCancelled: 'Stopp über das Dashboard abgebrochen',
      restartCancelled: 'Neustart über das Dashboard abgebrochen',
    },
  },

  players: {
    title: 'Spieler',
    views: { label: 'Ansicht', whitelist: 'Gästeliste', addresses: 'Adressen' },
    onWhitelist: (n) => `${num(n)} auf der Gästeliste`,
    whitelistOff: 'Gästeliste deaktiviert: Jeder Spieler mit der Adresse kann beitreten',
    onlineNow: (n) => `${num(n)} online`,
    serverStopped: 'Server gestoppt',

    add: 'Zur Gästeliste hinzufügen',
    name: 'Spielername',
    account: 'Konto',
    microsoft: 'Microsoft-Konto',
    offline: 'Offline (EasyAuth)',
    addButton: 'Hinzufügen',
    nameRule: 'Ein Minecraft-Name besteht aus 3 bis 16 Buchstaben, Ziffern oder Unterstrichen.',
    offlineHint: (register, login) =>
      `Offline-Spieler legen beim ersten Beitritt mit ${register} ein Passwort fest und melden sich danach mit ${login} an.`,

    whitelist: 'Gästeliste',
    whitelistEmpty: 'Die Gästeliste ist leer.',
    columns: { name: 'Name', status: 'Status', played: 'Spieldauer', account: 'Konto', party: 'Party' },
    operator: 'Operator',
    banned: 'gesperrt',
    onlineIn: (place) => `Online, ${place}`,
    online: 'Online',
    neverJoined: 'Nie beigetreten',
    accountMicrosoft: 'Microsoft',
    accountOffline: 'Offline',

    stats: {
      played: 'Spieldauer',
      distance: 'Strecke',
      mobKills: 'Kreaturen erlegt',
      playerKills: 'Spieler getötet',
      deaths: 'Tode',
    },
    noStats: 'Noch keine Statistiken.',
    position: 'Position',
    lastPosition: 'Letzte Position',
    ban: 'Sperren',
    banEntry: 'Sperre',
    banReason: (reason) => `Grund: ${reason}`,
    banUntil: (until) => `Bis ${until}`,
    kick: 'Hinauswerfen',
    makeOperator: 'Zum Operator ernennen',
    removeOperator: 'Operatorstatus entfernen',
    unban: 'Entsperren',
    clearPassword: 'Passwort löschen',
    remove: 'Von der Gästeliste entfernen',
    confirmKick: (name) => `${name} hinauswerfen?`,
    confirmBan: (name) => `${name} sperren?`,
    confirmClear: (name) => `Passwort von ${name} löschen? Beim nächsten Beitritt wird mit /register ein neues festgelegt.`,
    confirmRemove: (name) => `${name} von der Gästeliste entfernen? Ein Beitritt ist erst nach erneutem Hinzufügen möglich.`,
    clear: 'Löschen',
    removeConfirm: 'Entfernen',
    stoppedNote: 'Bei gestopptem Server ist nur das Entfernen von der Gästeliste möglich.',

    done: {
      'whitelist.added': (name) => `${name} wurde auf die Gästeliste gesetzt.`,
      'whitelist.addedOnStart': (name) => `${name} wurde auf die Gästeliste gesetzt. Wirksam ab dem Serverstart.`,
      'whitelist.addedOffline': (name) =>
        `${name} wurde als Offline-Spieler auf die Gästeliste gesetzt. Erster Beitritt: /register <Passwort> <Passwort>.`,
      'whitelist.addedOfflineMarked': (name) =>
        `${name} wurde als Offline-Spieler hinzugefügt. Ein Microsoft-Konto trägt denselben Namen, daher behandelt EasyAuth diesen Namen jetzt als offline. Erster Beitritt: /register <Passwort> <Passwort>.`,
      'whitelist.addedOfflineOnStart': (name) =>
        `${name} wurde als Offline-Spieler auf die Gästeliste gesetzt. Wirksam ab dem Serverstart.`,
      'whitelist.removed': (name) => `${name} wurde von der Gästeliste entfernt.`,
      'player.op': (name) => `${name} ist jetzt Operator.`,
      'player.deop': (name) => `${name} ist kein Operator mehr.`,
      'player.kick': (name) => `${name} wurde hinausgeworfen.`,
      'player.ban': (name) => `${name} wurde gesperrt.`,
      'player.pardon': (name) => `${name} wurde entsperrt.`,
      'player.passwordCleared': (name) => `Passwort von ${name} gelöscht. Mit /register wird ein neues festgelegt.`,
      'address.banned': (address) => `${address} gesperrt. Das Spiel weist jede Verbindung von dort ab.`,
      'address.pardoned': (address) => `${address} entsperrt.`,
    },

    // The address view: the names and addresses of the log's connection attempts, the attempts, and the bans. The
    // log shows only the name a client gave: the texts say what a client did, never who it was.
    addressView: {
      names: 'Namen',
      addresses: 'Adressen',
      attempts: 'Versuche',
      bans: 'Sperren',
      span: (names, addresses) =>
        `${num(names)} ${plural(names, { one: 'Name', other: 'Namen' })} von ${num(addresses)} ${plural(addresses, { one: 'Adresse', other: 'Adressen' })} im Log`,
      showAll: 'Alle anzeigen',
      showAttempts: 'Versuche anzeigen',
      hint: 'Die Auswahl eines Namens oder einer Adresse grenzt die andere Liste ein.',
      namesEmpty: 'Noch keine Verbindungsversuche im Log.',
      addressesEmpty: 'Noch keine Adressen im Log.',
      attemptsEmpty: 'Noch keine Verbindungsversuche im Log.',
      noNamesFrom: 'Von dieser Adresse kam kein Name, nur Nicht-Minecraft-Verbindungen.',
      noAddressesFor: 'Das Log nennt für diesen Namen keine Adresse.',
      noAttempts: 'Keine passenden Versuche.',
      notInLog: 'Nicht im Log.',
      flaggedMark: 'Für diesen Namen neue Adresse',
      nameLine: (profile, attempts, joins) =>
        `${num(attempts)} ${plural(attempts, { one: 'Versuch', other: 'Versuche' })}, ${num(joins)} ${plural(joins, { one: 'Beitritt', other: 'Beitritte' })}; ${profile}`,
      fromThisAddress: (attempts, joins) =>
        `Von dieser Adresse: ${num(attempts)} ${plural(attempts, { one: 'Versuch', other: 'Versuche' })}, ${num(joins)} ${plural(joins, { one: 'Beitritt', other: 'Beitritte' })}`,
      asThisName: (attempts, joins) =>
        `Mit diesem Namen: ${num(attempts)} ${plural(attempts, { one: 'Versuch', other: 'Versuche' })}, ${num(joins)} ${plural(joins, { one: 'Beitritt', other: 'Beitritte' })}`,
      moreNames: (n) => `${num(n)} ${plural(n, { one: 'weiterer Name', other: 'weitere Namen' })}`,
      addressLine: (names, attempts) => `${names}; ${num(attempts)} ${plural(attempts, { one: 'Versuch', other: 'Versuche' })}`,
      scansOnly: (n) =>
        `${num(n)} ${plural(n, { one: 'Nicht-Minecraft-Verbindung', other: 'Nicht-Minecraft-Verbindungen' })}`,
      // A name's account type on this server, inside a sentence.
      profiles: {
        microsoft: 'Microsoft-Konto',
        none: 'Offline-Konto',
        unknown: 'Konto unbekannten Typs',
        missing: 'kein Konto auf diesem Server',
      },
      about: (profile, isNew) => (isNew ? `${profile}, für diesen Namen neue Adresse` : profile),
      // One attempt. address may be null: the log gives none for some refusals.
      sentence: {
        joined: (address, name, about) =>
          `${address ? `Ein Client von ${address}` : 'Ein Client'} hat den Namen ${name} verwendet (${about}) und ist dem Spiel beigetreten.`,
        refused: (address, name, about, reason) =>
          `${address ? `Ein Client von ${address}` : 'Ein Client'} hat den Namen ${name} verwendet (${about}) und wurde abgewiesen: ${reason}.`,
        disconnected: (address, name, about) =>
          `${address ? `Ein Client von ${address}` : 'Ein Client'} hat den Namen ${name} verwendet (${about}); die Verbindung endete während der Anmeldung.`,
      },
      facts: {
        profile: 'Konto',
        attempts: 'Versuche',
        joins: 'Beitritte',
        refused: 'Abgewiesen',
        ended: 'Während der Anmeldung beendet',
        scans: 'Nicht-Minecraft',
        names: 'Verwendete Namen',
        first: 'Zuerst gesehen',
        last: 'Zuletzt gesehen',
        joinedFrom: 'Beigetreten von',
      },
      timesFrom: (address, n) => `${address} (${num(n)}-mal)`,
      noName: 'Keiner, nur Nicht-Minecraft-Verbindungen',
      ban: 'Adresse sperren',
      confirmBan: (address, joined) =>
        `${address} sperren? Das Spiel weist dann jede Verbindung von dort ab, unter jedem Namen, und trennt Spieler, die von dort verbunden sind.${joined.length ? ` Von dort beigetretene Namen: ${list(joined)}.` : ''}`,
      ipv6Note: 'Die Adresssperren des Spiels gelten nur für IPv4-Adressen.',
      stoppedNote: 'Bei gestopptem Server lassen sich keine Sperren setzen oder aufheben.',
      updatingNote: 'Ein Update des Servers läuft. Sperren warten, bis es fertig ist.',
      bannedPlayers: 'Spieler',
      bannedAddresses: 'Adressen',
      bansEmpty: 'Keine Sperren.',
      banFacts: (created, source, until) =>
        `${created ? `Gesperrt ${created}` : 'Gesperrt'}${source ? ` von ${source}` : ''}, ${until ? `bis ${until}` : 'ohne Ende'}`,
    },

    former: 'Ehemalige Spieler',
    formerHint: 'Haben auf diesem Server gespielt, stehen nicht mehr auf der Gästeliste.',
    lastSeen: (ago) => `Zuletzt online: ${ago}`,
    addAgain: 'Wieder hinzufügen',

    quests: 'Quest-Fortschritt',
    questsSize: (quests, chapters) =>
      `${num(quests)} ${plural(quests, { one: 'Quest', other: 'Quests' })} in ${num(chapters)} ${plural(chapters, { one: 'Kapitel', other: 'Kapiteln' })}`,
    questsShared: 'Partys teilen ihren Fortschritt.',
    noQuestBook: 'Dieser Server hat kein Questbuch.',
    noQuests: 'Noch keine Quests abgeschlossen.',
    solo: 'Solo',
    progress: (done, total) => `${num(done)} / ${num(total)}`,
    percentDone: (percent) => `${num(percent)}\u00a0% abgeschlossen`,
    byChapter: 'Nach Kapitel',
  },

  console: {
    title: 'Konsole',
    filters: 'Anzeigen',
    all: 'Alle',
    problems: 'Warnungen und Fehler',
    chat: 'Chat',
    find: 'Filtern',
    findLabel: 'Log filtern',
    log: 'Serverlog',
    lines: (n) => `${num(n)} ${plural(n, { one: 'Zeile', other: 'Zeilen' })}`,
    empty: 'Das Log ist leer. Es füllt sich, sobald der Server startet.',
    noMatch: (count, query) =>
      plural(count, {
        one: `Die letzte Zeile enthält „${query}“ nicht.`,
        other: `Keine der letzten ${num(count)} Zeilen enthält „${query}“.`,
      }),
    noProblems: 'Keine Warnungen oder Fehler seit dem Serverstart.',
    noChat: 'Kein Chat seit dem Serverstart.',
    command: 'Befehl',
    placeholder: 'Befehl ohne Schrägstrich',
    send: 'Senden',
    you: 'gesendet',
    noAnswer: 'Keine Ausgabe. Viele Befehle geben hier nichts aus; ihre Wirkung zeigt sich im Log.',
    confirmStop:
      'Der Befehl stop fährt den Server sofort herunter, ohne die Spieler zu warnen. „Stoppen“ auf der Seite Logbuch gibt ihnen eine Vorwarnzeit.',
    stopNow: 'Jetzt stoppen',
    rconOff: (command) =>
      `Befehle erfordern RCON, das deaktiviert ist. Auf dem Server im Serverordner ${command} ausführen und den Server danach neu starten.`,
    stopped: 'Der Server ist gestoppt. Befehle sind verfügbar, solange er läuft.',
  },

  backups: {
    title: 'Sicherungen',
    backUpNow: 'Jetzt sichern',
    backingUp: 'Wird gesichert…',
    schedule: (hours, keep) =>
      `${hours === 1 ? 'Stündlich' : `Alle ${num(hours)} h`}, solange der Server läuft; ${plural(keep, { one: 'nur die neueste Sicherung bleibt erhalten', other: `die neuesten ${num(keep)} Sicherungen bleiben erhalten` })}`,
    next: (when) => `Nächste Sicherung: ${when}`,
    scheduleOff: (setting, file) => `Geplante Sicherungen sind deaktiviert (${setting} in ${file}).`,
    busy: 'Sicherung wird erstellt. Der Server läuft weiter; das Speichern der Welt ist pausiert, bis die Kopie fertig ist.',
    failed: (problem) => `Die letzte Sicherung ist fehlgeschlagen: ${problem}`,

    world: 'Weltsicherungen',
    worldEmpty: 'Noch keine Weltsicherungen.',
    folder: (folder) => `Ordner: ${folder}`,
    inServerFolder: 'im Serverordner',
    columns: { made: 'Erstellt', size: 'Größe', file: 'Datei', update: 'Update', folder: 'Ordner' },
    download: 'Herunterladen',

    updates: 'Update-Sicherungen',
    updatesHint:
      'Vor jedem Update sichert das Update-Programm jede Datei, die es ersetzt, in einem Ordner, der nach dem Zeitpunkt des Updates benannt ist. Sofern in cosmiocraft/settings.conf nicht BACKUP_WORLD=no gesetzt ist, enthält dieser Ordner auch eine Kopie der Welt.',
    updatesEmpty: 'Noch keine Updates.',

    restore: 'Sicherung wiederherstellen',
    stepStop: 'Den Server stoppen: „Stoppen“ auf der Seite Logbuch.',
    stepStopService: (command) => `Den Server stoppen: „Stoppen“ auf der Seite Logbuch oder ${command}.`,
    stepMove: (command) => `Im Serverordner die aktuelle Welt beiseitelegen: ${command}`,
    stepExtract: (command) =>
      `Die Sicherung im Serverordner entpacken: ${command}. Das stellt die Welt, server.properties, die Gästeliste, die Operatoren und die Sperren wieder her.`,
    stepStart: (folder) => `Den Server starten, die Welt prüfen und danach ${folder} löschen.`,
    checksum: (file) => `Neben jeder Sicherung liegt eine Datei ${file}.`,
    checksumWindows: (command) => `Zum Prüfen einer heruntergeladenen Kopie mit ${command} vergleichen.`,
    checksumUnix: (command) => `Zum Prüfen ${command} im Ordner der Sicherung ausführen.`,
  },

  health: {
    title: 'Zustand',
    keepingUp: (tps, ms) => `${tps} TPS, ${ms} pro Tick`,
    withinBudget: 'innerhalb des Budgets von 50 ms',
    overBudget: 'über dem Budget von 50 ms',
    noTicks: 'Keine Tick-Daten: Das Dashboard liest sie mit neoforge tps, und das erfordert RCON.',
    stopped: 'Server gestoppt. Die Diagramme zeigen die letzten 24 Stunden.',

    dimensions: 'Tick-Zeit nach Dimension',
    columns: {
      dimension: 'Dimension',
      mspt: 'Zeit pro Tick',
      tps: 'TPS',
      hour: 'Stunde',
      peakPlayers: 'Spieler (Höchstwert)',
      slowest: 'Langsamster Tick',
      source: 'Quelle',
      warnings: 'Warnungen',
      errors: 'Fehler',
      latest: 'Letzte Meldung',
    },

    day: 'Letzte 24 Stunden',
    noLag: 'Kein Rückstand in den letzten 24 Stunden',
    lagSummary: (times, seconds, when) => `${times} im Rückstand, um bis zu ${seconds} s, zuletzt ${when}`,
    playersChart: 'Spieler online',
    tickChart: 'Zeit pro Tick',
    budget: 'Budget von 50 ms',
    chartEmpty: 'Noch keine Messwerte. Das Dashboard erfasst einen pro Minute, solange der Server läuft.',
    chartKeys: 'Die Pfeiltasten wechseln zwischen den Messwerten.',
    perTick: (ms) => `${ms} pro Tick`,
    hourly: 'Tabelle nach Stunden',

    machine: 'Rechner',
    memory: 'Arbeitsspeicher',
    memoryServer: (used, heap) => (heap ? `Server ${used} (Heap-Limit ${heap})` : `Server ${used}`),
    memoryMachine: (free, total) => `Rechner: ${free} von ${total} frei`,
    processor: 'Prozessor',
    cores: (n) => `${num(n)} ${plural(n, { one: 'Kern', other: 'Kerne' })}`,
    cpuServer: (percent) => `Server ${percent}`,
    cpuMachine: (percent) => `Rechner ${percent}`,
    disk: 'Festplatte',
    diskFree: (free, total) => `${free} von ${total} frei (Serverordner)`,
    process: 'Serverprozess',
    processStarted: (when) => `Gestartet: ${when}`,
    system: 'System',

    crashes: 'Absturzberichte',
    crashesNone: 'Keine Absturzberichte.',
    crashMods: (mods) => `Genannte Mods: ${list(mods)}`,

    problems: 'Warnungen und Fehler nach Quelle',
    problemsSince: 'Seit dem letzten Start',
    problemsNone: 'Keine seit dem Serverstart.',

    pack: 'Pack',
    installed: (name, version) => `${name} ${version}`,
    unknownVersion: (name) => `${name}, Version unbekannt`,
    minecraft: (version) => `Minecraft ${version}`,
    neoforge: (version) => `NeoForge ${version}`,
    available: (version, ago) => `${version} ist verfügbar${ago ? `, veröffentlicht ${ago}` : ''}.`,
    updateHow: (command) => `Den Server mit ${command} aktualisieren; danach aktualisieren die Spieler in der CosmioCraft-App.`,
    notes: 'Versionshinweise',
    upToDate: 'Auf dem neuesten Stand.',
    checkFailed: (problem) => `Update-Prüfung fehlgeschlagen: ${problem}`,
  },

  // Errors from the dashboard, by their code. args holds the values named in each.
  problems: {
    io: (a) => a.detail,
    internal: (a) => `Interner Fehler: ${a.detail}`,
    interrupted: 'Unterbrochen.',
    'request.origin': 'Die Anfrage stammt nicht von der Dashboard-Seite.',
    'request.incomplete': 'Die Anfrage erfordert einen Namen und eine Aktion.',
    'request.json': 'Die Anfrage muss JSON sein.',
    'request.large': 'Die Anfrage ist zu groß.',
    'request.route': (a) => `Unbekannte Anfrage: ${a.route}`,
    'login.required': 'Sitzung abgelaufen. Erneut anmelden.',
    'login.wait': (a) => `Zu viele fehlgeschlagene Versuche. Erneuter Versuch in ${a.seconds} s möglich.`,
    'login.noPassword': 'Es ist kein Dashboard-Passwort festgelegt.',
    'login.wrong': 'Falsches Passwort.',
    'login.busy': 'Ein anderer Anmeldeversuch wird noch geprüft. Erneuter Versuch gleich möglich.',
    'crash.missing': 'Absturzbericht nicht gefunden.',
    'backup.missing': 'Sicherung nicht gefunden.',
    'command.empty': 'Kein Befehl eingegeben.',
    'command.tooLong': 'Der Befehl überschreitet das RCON-Limit von 1446 Bytes.',
    'command.failed': (a) => `Der Befehl ist fehlgeschlagen: ${a.detail}`,
    'rcon.noAnswer': (a) => `RCON antwortet nicht: ${a.detail}`,
    'rcon.unknown': (a) => `RCON antwortet nach dem Senden des Befehls nicht mehr: ${a.detail}. Der Befehl wurde möglicherweise ausgeführt.`,
    'rcon.off': 'RCON ist in server.properties deaktiviert.',
    'rcon.closed': 'RCON ist nicht verfügbar: Der Server ist gestoppt oder startet noch.',
    'rcon.password': 'Der Server hat das RCON-Passwort aus server.properties abgelehnt.',
    'name.invalid': 'Ein Minecraft-Name besteht aus 3 bis 16 Buchstaben, Ziffern oder Unterstrichen.',
    'account.missing': (a) =>
      `Kein Microsoft-Konto trägt den Namen ${a.name}. Für einen Spieler ohne Microsoft-Konto „Offline“ wählen.`,
    'lookup.status': (a) => `Die Namenssuche bei Mojang hat HTTP ${a.status} zurückgegeben. Später erneut versuchen.`,
    'lookup.unreachable': (a) => `Die Namenssuche bei Mojang ist nicht erreichbar: ${a.detail}`,
    'easyauth.missing': 'EasyAuth ist auf dem Server nicht installiert.',
    'name.taken': (a) =>
      `${a.name} ist auch der Name eines Microsoft-Kontos. Zum Hinzufügen als Offline-Spieler den Server starten.`,
    'whitelist.absent': (a) => `${a.name} steht nicht auf der Gästeliste.`,
    'whitelist.present': (a) => `${a.name} steht bereits auf der Gästeliste.`,
    'address.invalid': (a) => `Keine IP-Adresse: ${a.address}`,
    'address.ipv6': 'Die Adresssperren des Spiels gelten nur für IPv4-Adressen.',
    'address.alreadyBanned': (a) => `${a.address} ist bereits gesperrt.`,
    'address.notBanned': (a) => `${a.address} ist nicht gesperrt.`,
    'server.stopped': 'Der Server läuft nicht.',
    'action.unknown': 'Unbekannte Aktion.',
    'file.write': (a) => `Schreiben von ${a.file} fehlgeschlagen: ${a.detail}`,
    'control.busy': 'Ein Start, Stopp oder Neustart läuft bereits.',
    'control.stopTimeout': 'Der Server lief zehn Minuten nach dem Stopp noch.',
    'update.running': 'Ein Update des Servers läuft. Start, Stopp, Neustart und Sicherungen warten, bis es abgeschlossen ist.',
    'control.running': 'Der Server läuft bereits.',
    'control.noStart':
      'Für diesen Server ist keine Startmethode eingerichtet: kein Systemdienst, und START_COMMAND in cosmiocraft/settings.conf ist leer.',
    'control.noRestart':
      'Für diesen Server ist keine Methode für einen erneuten Start eingerichtet: kein Systemdienst, und START_COMMAND in cosmiocraft/settings.conf ist leer.',
    'systemd.denied': (a) =>
      `systemd hat „${a.verb}“ für ${a.service} verweigert. Die polkit-Regel des Installationsprogramms erlaubt das; siehe Serveranleitung.`,
    'systemd.failed': (a) => `systemctl ${a.verb} ${a.service} fehlgeschlagen: ${a.detail}`,
    'backup.busy': 'Eine Sicherung läuft bereits.',
    'backup.exists': 'Eine Sicherung aus dieser Minute ist bereits vorhanden.',
    'backup.notSaved': (a) => `Der Server hat das Speichern nicht bestätigt: ${a.detail}`,
    'backup.noWorld': (a) => `Kein Weltordner namens ${a.name}.`,
    'github.status': (a) => `GitHub hat HTTP ${a.status} zurückgegeben.`,
    'github.unreachable': 'GitHub ist nicht erreichbar.',
  },
};
