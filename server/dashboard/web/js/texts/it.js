// The dashboard's texts in Italian. Every language file in this folder has the same keys and the same functions;
// i18n.js loads one. Dates, times, durations and "3 hours ago" come from the browser's Intl, in the page's locale.
// Wording: short, neutral and technical, without addressing the reader; labels over sentences.
// Counts arrive as numbers: each language formats them and picks its plural forms.
// Glossary (game terms as Minecraft's it_it says them; the rest as the CosmioCraft app says them):
//   whitelist: la lista consentita. operator: l'operatore. ban: bannare, il ban; unban: riammettere. kick: espellere.
//   advancement, challenge, goal: il progresso (compiuto), l'impresa (completata), l'obiettivo (raggiunto).
//   mobs: creature. Overworld, Nether, End: as in English. Player messages follow the game's own ("Espulso Alex",
//   "si è unito/a alla partita").
//   backup: il backup (invariable). crash: l'arresto anomalo; crash report: il report di arresto anomalo.
//   pack: il modpack. update: aggiornare, l'aggiornamento. release notes: le note sulla versione.
//   server folder: la cartella del server. The repair tool: Controlla e ripara. The CosmioCraft app: l'app CosmioCraft.
//   Fell behind (lag): rimanere indietro. Needs attention: Da gestire. Logbook: Diario di bordo. Health: Stato.
//   Buttons are imperatives (Avvia, Annulla), as in the app; instructions in running text use the infinitive
//   ("eseguire"), never "tu".

const plural = (n, forms) => forms[new Intl.PluralRules('it').select(n)] ?? forms.other;
const num = (n) => new Intl.NumberFormat('it').format(n);
const list = (items) => new Intl.ListFormat('it', { type: 'conjunction' }).format(items);

export default {
  languageName: 'Italiano',
  /** For numbers, dates and lists, by Intl. */
  locale: 'it',

  app: {
    title: 'Dashboard del server',
    loading: 'Caricamento…',
    unreachable: 'La dashboard non risponde. Potrebbe essere in fase di riavvio.',
    httpError: (status) => `La dashboard ha restituito il codice HTTP ${status}.`,
  },

  login: {
    password: 'Password',
    signIn: 'Accedi',
    noPassword: 'Non è impostata nessuna password per la dashboard. Sul server, nella cartella del server, eseguire:',
    noPasswordRoot: 'Non è impostata nessuna password per la dashboard. Sul server, come root, eseguire:',
    reload: 'Poi ricaricare questa pagina.',
  },

  nav: {
    label: 'Pagine',
    logbook: 'Diario di bordo',
    players: 'Giocatori',
    console: 'Console',
    backups: 'Backup',
    health: 'Stato',
    server: 'Server',
    attention: (n) => `${num(n)} ${plural(n, { one: 'elemento', other: 'elementi' })} da gestire`,
    language: 'Lingua',
    signOut: 'Esci',
  },

  state: {
    running: 'In esecuzione',
    starting: 'Avvio in corso',
    stopping: 'Arresto in corso',
    stopped: 'Arrestato',
    failed: 'Arrestato dopo un errore',
    checking: 'Verifica…',
    unreachable: 'La dashboard non risponde',
  },

  common: {
    cancel: 'Annulla',
    retry: 'Riprova',
    refresh: 'Aggiorna',
    viewReport: 'Mostra il report',
    hideReport: 'Nascondi il report',
    reasonPlaceholder: 'Motivo (facoltativo)',
    reason: 'Motivo',
    serverReply: 'Risposta del server',
    times: (n) => `${num(n)} ${plural(n, { one: 'volta', other: 'volte' })}`,
    attempts: (n) => `${num(n)} ${plural(n, { one: 'tentativo', other: 'tentativi' })}`,
    players: (n) => `${num(n)} ${plural(n, { one: 'giocatore', other: 'giocatori' })}`,
    list,
  },

  dimensions: {
    'minecraft:overworld': 'Overworld',
    'minecraft:the_nether': 'Nether',
    'minecraft:the_end': 'End',
    'aether:the_aether': 'Aether',
    'deeperdarker:otherside': 'Otherside',
    'northstar:earth_orbit': 'Orbita terrestre',
    'northstar:moon': 'Luna',
    'northstar:mars': 'Marte',
    'northstar:mars_orbit': 'Orbita di Marte',
    'northstar:mercury': 'Mercurio',
    'northstar:mercury_orbit': 'Orbita di Mercurio',
    'northstar:venus': 'Venere',
    'northstar:venus_orbit': 'Orbita di Venere',
  },

  control: {
    start: 'Avvia',
    stop: 'Arresta',
    restart: 'Riavvia',
    cancel: 'Annulla',
    confirmStop: 'Arrestare il server?',
    confirmRestart: 'Riavviare il server?',
    warning: (seconds) =>
      `I giocatori ricevono un avviso in chat ${num(seconds)} ${plural(seconds, { one: 'secondo', other: 'secondi' })} prima.`,
    noStartAgain: 'La dashboard non potrà avviare di nuovo questo server.',
    stoppingIn: (seconds) => `Arresto tra ${num(seconds)} s`,
    restartingIn: (seconds) => `Riavvio tra ${num(seconds)} s`,
    starting: 'Avvio in corso…',
    stopping: 'Arresto in corso…',
    restarting: 'Riavvio in corso…',
    updating: 'È in corso un aggiornamento del server. Avvio, arresto, riavvio e backup attendono che finisca.',
    failed: "L'ultimo avvio, arresto o riavvio non è riuscito:",
    // Sent to the game's chat before a stop or restart. {seconds} is replaced with the number.
    notices: {
      stopSoon: 'Arresto del server tra {seconds} secondi.',
      restartSoon: 'Riavvio del server tra {seconds} secondi.',
      stopCancelled: 'Arresto del server annullato.',
      restartCancelled: 'Riavvio del server annullato.',
    },
  },

  logbook: {
    title: 'Diario di bordo',
    upSince: (when) => `Ultimo avvio: ${when}`,
    downSince: (when) => `Ultimo arresto: ${when}`,
    slots: (count, max) => `${num(count)} ${plural(count, { one: 'giocatore', other: 'giocatori' })} online su ${num(max)}`,
    backingUp: 'Backup in corso',
    nextBackup: (when) => `Prossimo backup: ${when}`,

    needs: 'Da gestire',
    needsNone: 'Niente da gestire.',
    online: 'Online',
    onlineNone: 'Nessun giocatore online.',
    serverStopped: 'Il server è fermo.',
    events: 'Eventi',
    chat: 'Chat',
    eventsNone:
      'Ancora nessun evento. Qui vengono registrati avvii, arresti, ingressi, uscite e connessioni rifiutate.',
    earlier: 'Carica i giorni precedenti',
    noEarlier: 'Nessun evento precedente.',

    // What needs attention: a title, then details.
    refused: {
      whitelist: (name) => `Un client ha usato il nome ${name}, che non è nella lista consentita`,
      neoforge: (name) => `Un client senza NeoForge ha usato il nome ${name}`,
      mods: (name) => `Un client con mod diverse ha usato il nome ${name}`,
      version: (name) => `Un client con un'altra versione di Minecraft ha usato il nome ${name}`,
      banned: (name) => `Un client ha usato il nome bannato ${name}`,
      verify: (name) => `Un client ha usato il nome ${name} senza un account verificato`,
      other: (name) => `Connessione rifiutata per un client con il nome ${name}`,
    },
    from: (addresses) => `Origine: ${addresses}.`,
    address: (address, notes) => (notes.length ? `${address} (${notes.join(', ')})` : address),
    joinedFrom: 'questo nome è già entrato da qui',
    neoforgeDetail:
      "Il gioco è stato avviato senza NeoForge. Va avviato con il profilo CosmioCraft; “Controlla e ripara” nell'app CosmioCraft ripristina un profilo mancante.",
    modsDetail: (message) =>
      `Messaggio del client: “${message}”. Un aggiornamento o una riparazione del modpack nell'app CosmioCraft allinea i mod a quelli del server.`,
    serverMessage: (message) => `Messaggio del server: “${message}”`,
    verifyDetail:
      "I server di sessione di Mojang non hanno verificato l'account: o non sono disponibili, oppure un giocatore offline usa il nome di un account Microsoft. Un giocatore in questa situazione può essere aggiunto come giocatore offline.",
    addToWhitelist: (name) => `Aggiungi ${name} alla lista consentita`,
    attemptFrom: (address) => `Ultimo tentativo da ${address}.`,
    attemptNoAddress: 'Il log non indica un indirizzo per il tentativo.',
    offlineWarning: 'Un nome offline nella lista consentita appartiene a chi lo registra per primo con EasyAuth.',
    // A name's account type on this server, from the UUID the game's lists hold for it.
    profileLine: {
      microsoft: 'Account Microsoft su questo server.',
      none: 'Account offline su questo server.',
      unknown: 'Account di tipo sconosciuto su questo server.',
      missing: 'Nessun account su questo server.',
    },
    newAddress: (name) => `Tentativo di accesso come ${name} da un indirizzo mai visto per questo nome`,
    newAddressJoins: (n) =>
      `${num(n)} ${plural(n, { one: 'connessione è entrata', other: 'connessioni sono entrate' })} in partita.`,
    newAddressRefused: (reasons) => `Rifiutati: ${reasons}.`,
    unban: 'Riammetti',
    down: 'Il server si è arrestato in modo imprevisto',
    downDetail:
      "Di solito un arresto anomalo o un'interruzione di corrente. Le ultime righe del log sono nella pagina Console.",
    crash: (when, description) => `Arresto anomalo del server (${when})${description ? `: ${description}` : ''}`,
    crashMods: (mods) => `Mod citati nel report: ${list(mods)}.`,
    lag: (times, seconds) => `Il server è rimasto indietro ${times} nell'ultima ora, fino a ${seconds} s`,
    lagDetail: (start, stop) =>
      `Il ritardo si nota in gioco: blocchi che ricompaiono, creature che saltano. Per trovarne la causa, eseguire ${start} nella pagina Console e ${stop} qualche minuto dopo.`,
    disk: (free, total) => `Poco spazio su disco: ${free} liberi su ${total}`,
    diskDetail:
      'Il mondo e i suoi backup hanno bisogno di spazio per crescere. I vecchi backup e i report di arresto anomalo sono i primi file da spostare fuori dal server.',
    backupFailed: "L'ultimo backup del mondo non è riuscito",
    backupOld: (ago) => `Ultimo backup del mondo: ${ago}`,
    backupNone: 'Ancora nessun backup del mondo',
    backupDetail: 'La dashboard esegue il backup del mondo a intervalli regolari mentre il server è in esecuzione.',
    backUpNow: 'Esegui il backup ora',
    backupStarted: 'Backup avviato. Al termine compare nella pagina Backup.',
    update: (latest, installed) => `È disponibile CosmioCraft ${latest} (versione installata: ${installed})`,
    updateDetail: (command) =>
      `Aggiornare il server con ${command}; poi i giocatori aggiornano nell'app CosmioCraft. Le note sulla versione sono nella pagina Stato.`,
    rcon: 'RCON è disattivato',
    rconDetail: (command) =>
      `La console e le azioni sui giocatori usano RCON. Sul server, nella cartella del server, eseguire ${command}, poi riavviare il server.`,

    // The events list.
    joined: (name) => `${name} si è unito/a alla partita`,
    left: (name) => `${name} ha abbandonato la partita`,
    leftAfter: (name, duration) => `${name} ha abbandonato la partita dopo ${duration}`,
    advancement: (name, title) => `${name} ha compiuto il progresso ${title}`,
    challenge: (name, title) => `${name} ha completato l'impresa ${title}`,
    goal: (name, title) => `${name} ha raggiunto l'obiettivo ${title}`,
    command: (name, command) => `${name} ha eseguito ${command}`,
    refusedEvent: (name, reason, address) => `Connessione rifiutata per un client con il nome ${name}: ${reason}${address ? ` (${address})` : ''}`,
    reasons: {
      whitelist: 'non è nella lista consentita',
      neoforge: 'NeoForge mancante',
      mods: 'mod non corrispondenti',
      version: 'versione di Minecraft non corrispondente',
      banned: 'bannato',
      verify: 'account non verificato',
    },
    lagEvent: (seconds) => `Il server è rimasto indietro di ${seconds} s`,
    lagIn: (seconds, place) => `Il server è rimasto indietro di ${seconds} s; dimensione più onerosa: ${place}`,
    started: 'Server avviato',
    startedIn: (seconds) => `Server avviato in ${num(seconds)} s`,
    stopped: 'Server arrestato',
    stoppedUnexpectedly: 'Arresto imprevisto del server',
    crashed: 'Arresto anomalo del server',
    scanner: (count, addresses) =>
      `${count === 1 ? 'Connessione non Minecraft' : `${num(count)} connessioni non Minecraft`}${addresses ? ` da ${addresses}` : ''} (scansione da Internet)`,
    andMore: (n) => plural(n, { one: `${num(n)} altro`, other: `altri ${num(n)}` }),
    dashboard: {
      added: (name) => `Aggiunto ${name} alla lista consentita`,
      addedOffline: (name) => `Aggiunto ${name} alla lista consentita come giocatore offline`,
      removed: (name) => `Rimosso ${name} dalla lista consentita`,
      op: (name) => `Assegnato il ruolo di operatore a ${name}`,
      deop: (name) => `Revocato il ruolo di operatore a ${name}`,
      kick: (name) => `Espulso ${name}`,
      ban: (name) => `Bannato ${name}`,
      pardon: (name) => `Riammesso ${name}`,
      passwordCleared: (name) => `Eliminata la password di ${name}`,
      backup: (file) => `Backup del mondo creato: ${file}`,
      backupFailed: (problem) => `Backup del mondo non riuscito: ${problem}`,
      started: 'Server avviato dalla dashboard',
      stopped: 'Server arrestato dalla dashboard',
      restarted: 'Server riavviato dalla dashboard',
      signIn: (address) => `Accesso alla dashboard da ${address}`,
      signInFailed: (address) => `Password della dashboard errata da ${address}`,
      lockout: (address) => `Accesso da ${address} bloccato dopo ripetute password errate`,
      banIp: (address) => `Indirizzo ${address} bannato`,
      pardonIp: (address) => `Indirizzo ${address} riammesso`,
      motd: "Messaggio nell'elenco dei server modificato",
      icon: "Icona nell'elenco dei server sostituita",
      historyStart: (when) => `Inizio della cronologia impostato: ${when}`,
      historyCleared: 'Inizio della cronologia rimosso',
      sessionEnded: 'Sessione connessa chiusa',
      sessionsEnded: (n) =>
        `${plural(n, { one: 'Altra sessione connessa chiusa', other: 'Altre sessioni connesse chiuse' })}: ${num(n)}`,
      tracking: 'Misurazione delle entità eseguita',
      certificate: (reason) =>
        reason === 'new'
          ? 'Certificato della dashboard emesso'
          : reason === 'ending'
            ? 'Certificato della dashboard rinnovato prima della scadenza'
            : 'Certificato della dashboard rinnovato per nuovi indirizzi',
      console: (command) => `Comando della console: ${command}`,
      startFailed: (problem) => `Avvio dalla dashboard non riuscito: ${problem}`,
      stopFailed: (problem) => `Arresto dalla dashboard non riuscito: ${problem}`,
      restartFailed: (problem) => `Riavvio dalla dashboard non riuscito: ${problem}`,
      stopCancelled: 'Arresto annullato dalla dashboard',
      restartCancelled: 'Riavvio annullato dalla dashboard',
    },
  },

  players: {
    title: 'Giocatori',
    views: { label: 'Vista', whitelist: 'Lista consentita', addresses: 'Indirizzi' },
    onWhitelist: (n) => `${num(n)} nella lista consentita`,
    whitelistOff: "Lista consentita disattivata: qualsiasi giocatore con l'indirizzo può entrare",
    onlineNow: (n) => `${num(n)} online`,
    serverStopped: 'Server arrestato',

    add: 'Aggiungi alla lista consentita',
    name: 'Nome del giocatore',
    account: 'Account',
    microsoft: 'Account Microsoft',
    offline: 'Offline (EasyAuth)',
    addButton: 'Aggiungi',
    nameRule: 'Un nome Minecraft ha da 3 a 16 caratteri tra lettere, cifre e trattini bassi.',
    offlineHint: (register, login) =>
      `I giocatori offline impostano una password con ${register} al primo accesso, poi accedono con ${login}.`,

    whitelist: 'Lista consentita',
    whitelistEmpty: 'La lista consentita è vuota.',
    columns: { name: 'Nome', status: 'Stato', played: 'Tempo di gioco', account: 'Account', party: 'Party' },
    operator: 'operatore',
    banned: 'bannato',
    onlineIn: (place) => `Online, ${place}`,
    online: 'Online',
    neverJoined: 'Nessun accesso',
    accountMicrosoft: 'Microsoft',
    accountOffline: 'Offline',

    stats: {
      played: 'Tempo di gioco',
      distance: 'Distanza',
      mobKills: 'Creature uccise',
      playerKills: 'Giocatori uccisi',
      deaths: 'Decessi',
    },
    noStats: 'Ancora nessuna statistica.',
    position: 'Posizione',
    lastPosition: 'Ultima posizione',
    ban: 'Banna',
    banEntry: 'Ban',
    banReason: (reason) => `Motivo: ${reason}`,
    banUntil: (until) => `Scadenza: ${until}`,
    kick: 'Espelli',
    makeOperator: 'Rendi operatore',
    removeOperator: 'Rimuovi operatore',
    unban: 'Riammetti',
    clearPassword: 'Elimina password',
    remove: 'Rimuovi dalla lista consentita',
    confirmKick: (name) => `Espellere ${name}?`,
    confirmBan: (name) => `Bannare ${name}?`,
    confirmClear: (name) =>
      `Eliminare la password di ${name}? Al prossimo accesso se ne imposta una nuova con /register.`,
    confirmRemove: (name) =>
      `Rimuovere ${name} dalla lista consentita? L'accesso sarà possibile solo dopo un nuovo inserimento nella lista.`,
    clear: 'Elimina',
    removeConfirm: 'Rimuovi',
    stoppedNote: 'Con il server fermo è disponibile solo la rimozione dalla lista consentita.',

    done: {
      'whitelist.added': (name) => `Aggiunto ${name} alla lista consentita.`,
      'whitelist.addedOnStart': (name) =>
        `Aggiunto ${name} alla lista consentita. La modifica è effettiva all'avvio del server.`,
      'whitelist.addedOffline': (name) =>
        `Aggiunto ${name} alla lista consentita come giocatore offline. Primo accesso: /register <password> <password>.`,
      'whitelist.addedOfflineMarked': (name) =>
        `Aggiunto ${name} come giocatore offline. Un account Microsoft ha lo stesso nome, quindi ora EasyAuth tratta questo nome come offline. Primo accesso: /register <password> <password>.`,
      'whitelist.addedOfflineOnStart': (name) =>
        `Aggiunto ${name} alla lista consentita come giocatore offline. La modifica è effettiva all'avvio del server.`,
      'whitelist.removed': (name) => `Rimosso ${name} dalla lista consentita.`,
      'player.op': (name) => `${name} ora è un operatore.`,
      'player.deop': (name) => `${name} non è più un operatore.`,
      'player.kick': (name) => `Espulso ${name}.`,
      'player.ban': (name) => `Bannato ${name}.`,
      'player.pardon': (name) => `Riammesso ${name}.`,
      'player.passwordCleared': (name) =>
        `Eliminata la password di ${name}. La nuova password si imposta con /register.`,
      'address.banned': (address) => `${address} bannato. Il gioco rifiuta ogni connessione da questo indirizzo.`,
      'address.pardoned': (address) => `${address} riammesso.`,
    },

    // The address view: the names and addresses of the log's connection attempts, the attempts, and the bans. The
    // log shows only the name a client gave: the texts say what a client did, never who it was.
    addressView: {
      names: 'Nomi',
      addresses: 'Indirizzi',
      attempts: 'Tentativi',
      bans: 'Ban',
      span: (names, addresses) =>
        `${num(names)} ${plural(names, { one: 'nome', other: 'nomi' })} da ${num(addresses)} ${plural(addresses, { one: 'indirizzo', other: 'indirizzi' })} nel log`,
      showAll: 'Mostra tutto',
      showAttempts: 'Mostra i tentativi',
      hint: "Selezionare un nome o un indirizzo restringe l'altro elenco.",
      namesEmpty: 'Ancora nessun tentativo di connessione nel log.',
      addressesEmpty: 'Ancora nessun indirizzo nel log.',
      attemptsEmpty: 'Ancora nessun tentativo di connessione nel log.',
      noNamesFrom: 'Nessun nome da questo indirizzo, solo connessioni non Minecraft.',
      noAddressesFor: 'Il log non indica alcun indirizzo per questo nome.',
      noAttempts: 'Nessun tentativo corrispondente.',
      notInLog: 'Non presente nel log.',
      flaggedMark: 'Indirizzo mai visto per questo nome',
      nameLine: (profile, attempts, joins) =>
        `${num(attempts)} ${plural(attempts, { one: 'tentativo', other: 'tentativi' })}, ${num(joins)} ${plural(joins, { one: 'ingresso', other: 'ingressi' })}; ${profile}`,
      fromThisAddress: (attempts, joins) =>
        `Da questo indirizzo: ${num(attempts)} ${plural(attempts, { one: 'tentativo', other: 'tentativi' })}, ${num(joins)} ${plural(joins, { one: 'ingresso', other: 'ingressi' })}`,
      asThisName: (attempts, joins) =>
        `Con questo nome: ${num(attempts)} ${plural(attempts, { one: 'tentativo', other: 'tentativi' })}, ${num(joins)} ${plural(joins, { one: 'ingresso', other: 'ingressi' })}`,
      moreNames: (n) => plural(n, { one: `${num(n)} altro nome`, other: `altri ${num(n)} nomi` }),
      addressLine: (names, attempts) => `${names}; ${num(attempts)} ${plural(attempts, { one: 'tentativo', other: 'tentativi' })}`,
      scansOnly: (n) => `${num(n)} ${plural(n, { one: 'connessione', other: 'connessioni' })} non Minecraft`,
      // A name's account type on this server, inside a sentence.
      profiles: {
        microsoft: 'account Microsoft',
        none: 'account offline',
        unknown: 'account di tipo sconosciuto',
        missing: 'nessun account su questo server',
      },
      about: (profile, isNew) => (isNew ? `${profile}, indirizzo mai visto per questo nome` : profile),
      // One attempt. address may be null: the log gives none for some refusals.
      sentence: {
        joined: (address, name, about) =>
          `${address ? `Un client da ${address}` : 'Un client'} ha usato il nome ${name} (${about}) ed è entrato in partita.`,
        refused: (address, name, about, reason) =>
          `${address ? `Un client da ${address}` : 'Un client'} ha usato il nome ${name} (${about}) ed è stato rifiutato: ${reason}.`,
        disconnected: (address, name, about) =>
          `${address ? `Un client da ${address}` : 'Un client'} ha usato il nome ${name} (${about}); la connessione si è chiusa durante l'accesso.`,
      },
      facts: {
        profile: 'Account',
        attempts: 'Tentativi',
        joins: 'Ingressi',
        refused: 'Rifiutati',
        ended: "Chiusi durante l'accesso",
        scans: 'Non Minecraft',
        names: 'Nomi usati',
        first: 'Prima volta',
        last: 'Ultima volta',
        joinedFrom: 'Entrato da',
      },
      timesFrom: (address, n) => `${address} (${num(n)} ${plural(n, { one: 'volta', other: 'volte' })})`,
      noName: 'Nessuno, solo connessioni non Minecraft',
      ban: 'Banna indirizzo',
      confirmBan: (address, joined) =>
        `Bannare ${address}? Il gioco rifiuta ogni connessione da questo indirizzo, con qualsiasi nome, e disconnette i giocatori connessi da qui.${joined.length ? ` Nomi entrati da questo indirizzo: ${list(joined)}.` : ''}`,
      ipv6Note: 'I ban per indirizzo del gioco valgono solo per gli indirizzi IPv4.',
      stoppedNote: 'Con il server fermo non si possono aggiungere né revocare ban.',
      updatingNote: 'È in corso un aggiornamento del server. I ban attendono che finisca.',
      bannedPlayers: 'Giocatori',
      bannedAddresses: 'Indirizzi',
      bansEmpty: 'Nessun ban.',
      banFacts: (created, source, until) =>
        `${created ? `Ban: ${created}` : 'Ban'}${source ? `, da ${source}` : ''}, ${until ? `fino a ${until}` : 'senza scadenza'}`,
    },

    former: 'Ex giocatori',
    formerHint: 'Hanno giocato su questo server, non sono più nella lista consentita.',
    lastSeen: (ago) => `Ultimo accesso: ${ago}`,
    addAgain: 'Aggiungi di nuovo',

    quests: 'Progressi delle quest',
    questsSize: (quests, chapters) =>
      `${num(quests)} quest in ${num(chapters)} ${plural(chapters, { one: 'capitolo', other: 'capitoli' })}`,
    questsShared: "I progressi sono condivisi all'interno di ogni party.",
    noQuestBook: 'Questo server non ha un libro delle quest.',
    noQuests: 'Ancora nessuna quest completata.',
    solo: 'Solo',
    progress: (done, total) => `${num(done)} / ${num(total)}`,
    percentDone: (percent) => `${num(percent)}% completato`,
    byChapter: 'Per capitolo',
  },

  console: {
    title: 'Console',
    filters: 'Mostra',
    all: 'Tutto',
    problems: 'Avvisi ed errori',
    chat: 'Chat',
    find: 'Filtra',
    findLabel: 'Filtra il log',
    log: 'Log del server',
    lines: (n) => `${num(n)} ${plural(n, { one: 'riga', other: 'righe' })}`,
    empty: "Il log è vuoto. Si riempie all'avvio del server.",
    noMatch: (count, query) =>
      count === 1
        ? `L'ultima riga non contiene “${query}”.`
        : `Nessuna delle ultime ${num(count)} righe contiene “${query}”.`,
    noProblems: "Nessun avviso o errore dall'avvio del server.",
    noChat: "Nessun messaggio in chat dall'avvio del server.",
    command: 'Comando',
    placeholder: 'Comando, senza la barra',
    send: 'Invia',
    you: 'inviato',
    noAnswer: 'Nessun output. Molti comandi non stampano nulla qui; il loro effetto si vede nel log.',
    confirmStop:
      'Il comando stop arresta subito il server, senza avvisare i giocatori. Il pulsante Arresta nella pagina Diario di bordo concede loro un periodo di preavviso.',
    stopNow: 'Arresta ora',
    rconOff: (command) =>
      `I comandi richiedono RCON, che è disattivato. Sul server, nella cartella del server, eseguire ${command}, poi riavviare il server.`,
    stopped: 'Il server è fermo. I comandi sono disponibili mentre è in esecuzione.',
  },

  backups: {
    title: 'Backup',
    backUpNow: 'Esegui il backup ora',
    backingUp: 'Backup in corso…',
    schedule: (hours, keep) =>
      `${hours === 1 ? 'Ogni ora' : `Ogni ${num(hours)} h`} mentre il server è in esecuzione; ${plural(keep, { one: 'si conserva solo il più recente', other: `si conservano i ${num(keep)} più recenti` })}`,
    next: (when) => `Prossimo backup: ${when}`,
    scheduleOff: (setting, file) => `I backup pianificati sono disattivati (${setting} in ${file}).`,
    busy: 'Backup in corso. Il server resta in esecuzione; il salvataggio del mondo è sospeso fino al termine della copia.',
    failed: (problem) => `L'ultimo backup non è riuscito: ${problem}`,

    world: 'Backup del mondo',
    worldEmpty: 'Ancora nessun backup del mondo.',
    folder: (folder) => `Cartella: ${folder}`,
    inServerFolder: 'nella cartella del server',
    columns: { made: 'Creato', size: 'Dimensione', file: 'File', update: 'Aggiornamento', folder: 'Cartella' },
    download: 'Scarica',

    updates: 'Backup degli aggiornamenti',
    updatesHint:
      "Prima di ogni aggiornamento, il programma di aggiornamento salva ogni file che sostituisce in una cartella che prende il nome dall'ora dell'aggiornamento. Salvo BACKUP_WORLD=no in cosmiocraft/settings.conf, la cartella contiene anche una copia del mondo.",
    updatesEmpty: 'Ancora nessun aggiornamento.',

    restore: 'Ripristino di un backup',
    stepStop: 'Arrestare il server: pulsante Arresta nella pagina Diario di bordo.',
    stepStopService: (command) =>
      `Arrestare il server: pulsante Arresta nella pagina Diario di bordo, oppure ${command}.`,
    stepMove: (command) => `Nella cartella del server, mettere da parte il mondo attuale: ${command}`,
    stepExtract: (command) =>
      `Estrarre il backup nella cartella del server: ${command}. Così vengono ripristinati il mondo, server.properties, la lista consentita, gli operatori e i ban.`,
    stepStart: (folder) => `Avviare il server e controllare il mondo, poi eliminare ${folder}.`,
    checksum: (file) => `Accanto a ogni backup c'è un file ${file}.`,
    checksumWindows: (command) => `Per verificare una copia scaricata, confrontarla con ${command}.`,
    checksumUnix: (command) => `Per verificarne uno, eseguire ${command} nella sua cartella.`,
  },

  health: {
    title: 'Stato',
    keepingUp: (tps, ms) => `${tps} TPS, ${ms} per tick`,
    withinBudget: 'entro il budget di 50 ms',
    overBudget: 'oltre il budget di 50 ms',
    noTicks: 'Nessun dato sui tick: la dashboard li legge con neoforge tps, che richiede RCON.',
    stopped: 'Server arrestato. La cronologia qui sotto risale a quando era in esecuzione.',
    memoryLine: (parts) => `Memoria: ${parts}`,
    memoryServer: (used, heap) => (heap ? `server ${used} (limite heap ${heap})` : `server ${used}`),
    memoryMachine: (free, total) => `macchina ${free} liberi su ${total}`,
    processorLine: (parts) => `Processore: ${parts}`,
    cores: (n) => `${num(n)} core`,
    cpuServer: (percent) => `server ${percent}`,
    cpuMachine: (percent) => `macchina ${percent}`,

    dimensions: 'Tempo per tick, per dimensione',
    dimensionsEmpty: 'Ancora nessun dato sui tick. La dashboard li legge una volta al minuto mentre il server è in esecuzione.',
    overall: 'Tutte le dimensioni',
    columns: {
      dimension: 'Dimensione',
      now: 'Ora',
      worst: "Peggiore, ultima ora",
      worstSince: (time) => `Peggiore dalle ${time}`,
      type: 'Tipo',
      where: 'Posizione',
      time: 'Per tick',
      source: 'Origine',
      warnings: 'Avvisi',
      errors: 'Errori',
      latest: 'Ultimo messaggio',
    },

    day: 'Ultime 24 ore',
    noLag: 'Nessun ritardo nelle ultime 24 ore',
    lagSummary: (times, seconds, when) => `Rimasto indietro ${times}, fino a ${seconds} s; ultima volta: ${when}`,
    tickChart: 'Tempo per tick, tutte le dimensioni',
    tickChartOf: (name) => `Tempo per tick: ${name}`,
    since: (when) => `Registrato da: ${when}`,
    budget: 'Budget di 50 ms',
    chartEmpty: 'Ancora nessuna misurazione. La dashboard ne registra una al minuto mentre il server è in esecuzione.',
    chartKeys: 'I tasti freccia scorrono le misurazioni.',
    perTick: (ms) => `${ms} per tick`,

    tracking: 'Entità ed entità blocco più onerose',
    track: (seconds) => `Misura per ${num(seconds)} s`,
    trackingAbout: (seconds) =>
      `Una misurazione rileva per ${num(seconds)} s quali entità ed entità blocco richiedono più tempo per tick, e dove si trovano.`,
    trackingOps: 'La misurazione usa neoforge track tramite RCON; gli operatori online ne vedono i messaggi in chat.',
    trackingRunning: (time) => `Misurazione in corso fino alle ${time}…`,
    trackingStopped: 'La misurazione richiede il server in esecuzione.',
    trackingFrom: (when) => `Misurato fino a: ${when}`,
    trackingFailed: (problem) => `Misurazione non riuscita: ${problem}`,
    trackingNone: 'Niente di misurato.',
    entities: 'Entità',
    blockEntities: 'Entità blocco',

    crashes: 'Report di arresto anomalo',
    crashesNone: 'Nessun report di arresto anomalo.',
    crashMods: (mods) => `Mod citati: ${list(mods)}`,

    problems: 'Avvisi ed errori per origine',
    problemsSince: "Dall'ultimo avvio",
    problemsNone: "Nessuno dall'avvio del server.",

    pack: 'Modpack',
    installed: (name, version) => `${name} ${version}`,
    unknownVersion: (name) => `${name}, versione sconosciuta`,
    minecraft: (version) => `Minecraft ${version}`,
    neoforge: (version) => `NeoForge ${version}`,
    available: (version, ago) => `È disponibile la versione ${version}${ago ? `, pubblicata ${ago}` : ''}.`,
    updateHow: (command) =>
      `Aggiornare il server con ${command}; poi i giocatori aggiornano nell'app CosmioCraft.`,
    notes: 'Note sulla versione',
    upToDate: 'Aggiornato.',
    checkFailed: (problem) => `Controllo degli aggiornamenti non riuscito: ${problem}`,
  },

  server: {
    title: 'Server',

    listing: 'Elenco dei server',
    line: (n) => `Riga ${num(n)}`,
    codes: 'Codici di formattazione',
    colours: {
      0: 'Nero',
      1: 'Blu scuro',
      2: 'Verde scuro',
      3: 'Ciano scuro',
      4: 'Rosso scuro',
      5: 'Viola scuro',
      6: 'Oro',
      7: 'Grigio',
      8: 'Grigio scuro',
      9: 'Blu',
      a: 'Verde',
      b: 'Ciano',
      c: 'Rosso',
      d: 'Viola chiaro',
      e: 'Giallo',
      f: 'Bianco',
    },
    styles: { l: 'Grassetto', o: 'Corsivo', n: 'Sottolineato', m: 'Barrato', k: 'Offuscato', r: 'Ripristina' },
    long: (line, count, max) =>
      `La riga ${num(line)} mostra ${num(count)} caratteri; l'elenco dei server può tagliare una riga oltre ${num(max)}.`,
    preview: 'Anteprima',
    token: (token) => `A ogni aggiornamento, lo script di aggiornamento del modpack scrive la nuova versione in ${token}.`,
    noToken: (token) =>
      `Con ${token} nel messaggio, lo script di aggiornamento del modpack tiene la versione aggiornata a ogni aggiornamento.`,
    save: 'Salva messaggio',
    saved: 'Salvato in server.properties.',
    icon: 'Icona',
    iconRule: 'PNG, 64 × 64 pixel.',
    noIcon: 'Nessuna icona.',
    chooseIcon: 'Scegli un file PNG',
    iconSaved: 'Salvata come server-icon.png.',
    nextStart: "Il server legge il messaggio e l'icona all'avvio: le modifiche compaiono dal prossimo avvio.",

    certificate: 'Certificato della dashboard',
    plainHttp: 'La dashboard usa HTTP semplice (--http): nessun certificato in uso.',
    facts: {
      inUse: 'In uso',
      names: 'Nomi',
      valid: 'Valido fino a',
      renewal: 'Rinnovo',
      authority: 'Autorità',
      fingerprint: 'SHA-256',
    },
    byAuthority: "Emesso dall'autorità di certificazione propria della dashboard",
    ownFile: (file) => `Certificato del proprietario, da ${file}`,
    ownPending: (file) => `${file} è pronto e sostituisce questo certificato al prossimo avvio della dashboard.`,
    ownRenewal: "A carico di chi ha creato il file; la dashboard lo legge all'avvio.",
    renews: (when) => `Automatico (prossimo: ${when}); prima se la macchina riceve un nuovo indirizzo`,
    renewFailed: (problem) => `Emissione di un nuovo certificato non riuscita: ${problem}`,
    download: "Scarica il certificato dell'autorità",
    device:
      "Un dispositivo considera attendibile la dashboard dopo aver installato questo file come certificato radice attendibile; su iPhone e iPad l'attendibilità completa si attiva poi in Impostazioni, Generali, Info, Impostazioni certificati attendibili.",
    hsts: 'I browser che hanno già aperto la dashboard restano su HTTPS per un anno (HSTS) e rifiutano un certificato non attendibile, senza possibilità di proseguire.',

    history: 'Inizio della cronologia',
    historyAll: "Le pagine mostrano tutta la cronologia registrata.",
    historyFrom: (when) => `Le pagine mostrano la cronologia da: ${when}.`,
    startNow: 'Inizia da ora',
    confirmNow: 'Nascondere la cronologia precedente a ora? Nessun file viene eliminato.',
    hide: 'Nascondi',
    date: 'Inizia il',
    set: 'Imposta',
    showAll: 'Mostra tutto',
    historyScope:
      'Vale per tutto ciò che le pagine leggono dai log e dalle misurazioni, tranne i tentativi di connessione in Giocatori. Nessun file viene eliminato: un inizio precedente mostra di nuovo la cronologia più vecchia.',

    sessions: 'Sessioni connesse',
    sessionsNone: 'Nessuna sessione.',
    columns: { started: 'Accesso', used: 'Ultimo uso', address: 'Indirizzo' },
    current: 'Questa sessione',
    notRecorded: 'non registrato',
    end: 'Chiudi',
    endOthers: 'Chiudi tutte le altre',
    confirmEndOthers: (n) =>
      `Chiudere ${plural(n, { one: "l'altra sessione", other: `le altre ${num(n)} sessioni` })}?`,
  },

  // Errors from the dashboard, by their code. args holds the values named in each.
  problems: {
    io: (a) => a.detail,
    internal: (a) => `Errore interno: ${a.detail}`,
    interrupted: 'Interrotto.',
    'request.origin': 'La richiesta non proviene dalla pagina della dashboard.',
    'request.incomplete': "La richiesta deve contenere un nome e un'azione.",
    'request.json': 'La richiesta deve essere in formato JSON.',
    'request.large': 'La richiesta è troppo grande.',
    'request.route': (a) => `Richiesta sconosciuta: ${a.route}`,
    'login.required': 'Sessione scaduta. Accedere di nuovo.',
    'login.wait': (a) => `Troppi tentativi non riusciti. Nuovo tentativo possibile tra ${a.seconds} s.`,
    'login.noPassword': 'Non è impostata nessuna password per la dashboard.',
    'login.wrong': 'Password errata.',
    'login.busy': 'Un altro tentativo di accesso è ancora in verifica. Nuovo tentativo possibile tra un momento.',
    'session.current': 'Questa sessione si chiude con Esci.',
    'session.missing': 'La sessione è già chiusa.',
    'motd.invalid': 'Il messaggio contiene un carattere di controllo.',
    'motd.lines': "L'elenco dei server mostra al massimo due righe.",
    'motd.long': (a) => `Una riga supera i ${num(a.max)} caratteri.`,
    'icon.notPng': "Il file non è un'immagine PNG.",
    'icon.size': (a) => `L'immagine misura ${num(a.width)} × ${num(a.height)} pixel; l'elenco dei server richiede 64 × 64.`,
    'icon.large': (a) => `Il file supera ${num(a.max)} KB.`,
    'history.invalid': "L'inizio della cronologia deve essere un momento passato.",
    'tracking.busy': 'Una misurazione è già in corso.',
    'crash.missing': 'Report di arresto anomalo non trovato.',
    'backup.missing': 'Backup non trovato.',
    'command.empty': 'Nessun comando inserito.',
    'command.tooLong': 'Il comando supera il limite RCON di 1446 byte.',
    'command.failed': (a) => `Il comando non è riuscito: ${a.detail}`,
    'rcon.noAnswer': (a) => `RCON non risponde: ${a.detail}`,
    'rcon.unknown': (a) => `RCON ha smesso di rispondere dopo l'invio del comando: ${a.detail}. Il comando potrebbe essere stato eseguito.`,
    'rcon.off': 'RCON è disattivato in server.properties.',
    'rcon.closed': 'RCON non è disponibile: il server è fermo o ancora in fase di avvio.',
    'rcon.password': 'Il server ha rifiutato la password RCON di server.properties.',
    'name.invalid': 'Un nome Minecraft ha da 3 a 16 caratteri tra lettere, cifre e trattini bassi.',
    'account.missing': (a) =>
      `Nessun account Microsoft ha il nome ${a.name}. Per aggiungere un giocatore senza account Microsoft, scegliere Offline.`,
    'lookup.status': (a) =>
      `La ricerca del nome presso Mojang ha restituito il codice HTTP ${a.status}. Riprovare più tardi.`,
    'lookup.unreachable': (a) => `La ricerca del nome presso Mojang non è raggiungibile: ${a.detail}`,
    'easyauth.missing': 'EasyAuth non è installato sul server.',
    'name.taken': (a) =>
      `${a.name} è anche il nome di un account Microsoft. Avviare il server per aggiungerlo come giocatore offline.`,
    'whitelist.absent': (a) => `${a.name} non è nella lista consentita.`,
    'whitelist.present': (a) => `${a.name} è già nella lista consentita.`,
    'address.invalid': (a) => `Non è un indirizzo IP: ${a.address}`,
    'address.ipv6': 'I ban per indirizzo del gioco valgono solo per gli indirizzi IPv4.',
    'address.alreadyBanned': (a) => `${a.address} è già bannato.`,
    'address.notBanned': (a) => `${a.address} non è bannato.`,
    'server.stopped': 'Il server non è in esecuzione.',
    'action.unknown': 'Azione sconosciuta.',
    'file.write': (a) => `Scrittura di ${a.file} non riuscita: ${a.detail}`,
    'control.busy': 'Un avvio, un arresto o un riavvio è già in corso.',
    'control.stopTimeout': "Il server era ancora in esecuzione dieci minuti dopo l'arresto.",
    'update.running': 'È in corso un aggiornamento del server. Avvio, arresto, riavvio e backup attendono che finisca.',
    'control.running': 'Il server è già in esecuzione.',
    'control.noStart':
      'Non è configurato alcun modo per avviare questo server: nessun servizio di sistema, e START_COMMAND in cosmiocraft/settings.conf è vuoto.',
    'control.noRestart':
      'Non è configurato alcun modo per avviare di nuovo questo server: nessun servizio di sistema, e START_COMMAND in cosmiocraft/settings.conf è vuoto.',
    'systemd.denied': (a) =>
      `systemd ha negato l'operazione ${a.verb} su ${a.service}. La regola polkit del programma di installazione la consente; vedere la guida del server.`,
    'systemd.failed': (a) => `systemctl ${a.verb} ${a.service} non riuscito: ${a.detail}`,
    'backup.busy': 'Un backup è già in corso.',
    'backup.exists': 'Esiste già un backup di questo minuto.',
    'backup.notSaved': (a) => `Il server non ha confermato il salvataggio: ${a.detail}`,
    'backup.noWorld': (a) => `Nessuna cartella del mondo chiamata ${a.name}.`,
    'github.status': (a) => `GitHub ha restituito il codice HTTP ${a.status}.`,
    'github.unreachable': 'GitHub non è raggiungibile.',
  },
};
