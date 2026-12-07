// Every text a player sees, in Italian, as en.ts has them in English.
// Address: tu, as Minecraft's own Italian does. Game terms follow Minecraft's it_it.json; UI conventions follow
// Microsoft's Italian style guide (buttons as tu imperatives, sentence case, "Non è possibile" over "Impossibile").
// Glossary (keep later texts consistent with it):
//   pack: il modpack. Not "il pacchetto": the game's it_it uses "pacchetto" for resource packs ("pacchetti di
//     risorse"), and Italian players call a modpack a modpack.
//   mod: il mod, i mod (foreign words don't change in the plural, like "i file", "gli shader").
//   launcher: il launcher. world: il mondo. server: il server. screenshots: le schermate (game).
//   installation (Minecraft Launcher): l'installazione, as the launcher's "Installazioni" tab. profile (SKlauncher):
//     il profilo. instance (Prism and others): l'istanza.
//   game folder: la cartella del gioco. backup folder: cartella di backup.
//   key: il tasto, i tasti. key layout: l'assegnazione dei tasti (game's "Assegnazione dei tasti").
//   Controls page: Comandi (the game's Options button is "Comandi"). Pages: Home, Comandi, Extra e grafica,
//     Impostazioni, Aiuto.
//   Video Settings: le impostazioni grafiche (game's screen title). graphics level: il livello grafico (Basso, Medio,
//     Alto). render distance: la visibilità (game).
//   crash: "si chiude per un errore". Plain words; "crashare" is slang. froze: si è bloccato. stutter: scattare.
//   sign in: accedere. download: scaricare (verb), il download (noun, also in progress steps). damaged: danneggiato.
//   release (on GitHub): la versione. problem report: la segnalazione del problema, made with "creare".
//   Check and repair: Controlla e ripara. whoever runs the server: chi gestisce il server.
//   Cancel: "Annulla" (Microsoft's word), and Undo: "Ripristina", which reads as "revert" next to Salva or Applica.
//   Progress and busy texts are nouns ("Download di Java 21", "Salvataggio"), as Italian software writes them.
//   Sizes: "12 MB", "2 GB", with a normal space.
import type { Texts } from './en.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const list = (names: string[]) => new Intl.ListFormat('it', { type: 'conjunction' }).format(names);
/** Whole megabytes, at least 1: a size the screen can't read shows as 1 MB, never as NaN. */
const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1024 / 1024) || 1);

const launcher: Texts['launcher'] = {
  official: 'il Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: 'il tuo launcher',
};

export const it: Texts = {
  languageName: 'Italiano',
  locale: 'it',
  startFailed: 'Non è stato possibile avviare CosmioCraft. Chiudilo e riaprilo.',

  nav: {
    label: 'Pagine',
    home: 'Home',
    controls: 'Comandi',
    extras: 'Extra e grafica',
    settings: 'Impostazioni',
    help: 'Aiuto',
  },

  problems: {
    'game-running':
      'Prima chiudi Minecraft. Quando si chiude, il gioco salva le sue impostazioni e sovrascrive qualsiasi modifica.',
    'launcher-running':
      'Prima chiudi il launcher. Quando si chiude, salva le sue impostazioni e sovrascrive qualsiasi modifica.',
    busy: "Aspetta che finisca l'installazione o l'aggiornamento in corso.",
    'not-installed': 'Il modpack non è installato in questa cartella del gioco.',
    offline: 'Non è possibile raggiungere GitHub. Controlla la connessione a Internet e riprova.',
    damaged: 'Un download è arrivato danneggiato più volte. Riprova più tardi.',
    'read-only':
      'Non è possibile modificare la cartella del gioco. Controlla che non sia di sola lettura.',
    'disk-full': "Il disco è pieno. Libera un po' di spazio e riprova.",
    disk: 'Non è stato possibile modificare un file nella cartella del gioco. Riprova.',
    cancelled: 'Interrotto. Non è cambiato niente.',
    'no-minecraft-folder':
      'Minecraft non è ancora stato avviato su questo computer. Apri il launcher una volta, accedi e riprova.',
    'launcher-not-set-up':
      'Il Minecraft Launcher non ha ancora finito la configurazione. Aprilo una volta, accedi, chiudilo e riprova.',
    'launcher-file':
      "Non è possibile leggere o modificare l'elenco delle installazioni del launcher. Chiudi il launcher e riprova.",
    'missing-requirement':
      'Un extra che hai scelto ne richiede un altro. Sceglili entrambi o nessuno dei due.',
    'not-enough-space':
      "Sul disco non c'è abbastanza spazio per il modpack. Libera un po' di spazio e riprova.",
    'java-download':
      'Non è possibile scaricare Java 21, che serve al programma di installazione di NeoForge. Controlla la connessione a Internet e riprova.',
    neoforge:
      'Il programma di installazione di NeoForge non ha funzionato. Riprova e, se succede ancora, crea una segnalazione del problema in Aiuto.',
    'shared-folder':
      'La cartella del gioco contiene anche i file di Minecraft stesso, quindi non può essere messa da parte. Usa invece Controlla e ripara in Aiuto.',
    'reinstall-stuck':
      "La reinstallazione non è riuscita e la vecchia cartella del gioco non è potuta tornare al suo posto. Non hai perso niente: è nell'elenco qui sotto.",
    'reinstall-copy-back':
      "Il modpack è stato installato da zero, ma non è stato possibile ricopiare alcune delle tue cose. Sono ancora tutte nella vecchia cartella del gioco, nell'elenco qui sotto.",
    unknown:
      'Qualcosa è andato storto. Riprova e, se succede ancora, crea una segnalazione del problema in Aiuto.',
  },

  sidebar: {
    packVersion: (version) => `Modpack ${version}`,
    appVersion: (version) => `App ${version}`,
  },

  appUpdate: {
    ready: (version) => `La versione ${version} dell'app è pronta.`,
    restart: 'Riavvia per aggiornare',
    out: (version) => `È uscita la versione ${version} dell'app.`,
    download: 'Scaricala',
  },

  launcher,

  keyNames: {
    notSet: 'Non assegnato',
    words: {
      space: 'Spazio',
      tab: 'Tabulatore',
      enter: 'Invio',
      escape: 'Esc',
      backspace: 'Indietro',
      insert: 'Ins',
      delete: 'Canc',
      home: 'Inizio',
      end: 'Fine',
      'page.up': 'Pag ↑',
      'page.down': 'Pag ↓',
      up: 'Freccia su',
      down: 'Freccia giù',
      left: 'Freccia sinistra',
      right: 'Freccia destra',
      'caps.lock': 'Bloc maiusc',
      'num.lock': 'Bloc num',
      'scroll.lock': 'Bloc scorr',
      'print.screen': 'Stamp',
      pause: 'Pausa',
      menu: 'Menù',
      'left.shift': 'Maiusc sinistro',
      'right.shift': 'Maiusc destro',
      'left.control': 'Ctrl sinistro',
      'right.control': 'Ctrl destro',
      // As the game and an Italian keyboard name them: the right one is Alt Gr.
      'left.alt': 'Alt',
      'right.alt': 'Alt Gr',
      'left.win': 'Win/Cmd sinistro',
      'right.win': 'Win/Cmd destro',
      'world.1': 'Mondo 1',
      'world.2': 'Mondo 2',
      // The game writes keypad keys as "1 Tn" (tastierino numerico).
      'keypad.add': '+ Tn',
      'keypad.subtract': '- Tn',
      'keypad.multiply': '* Tn',
      'keypad.divide': '/ Tn',
      'keypad.decimal': 'Decimale Tn',
      'keypad.enter': 'Invio Tn',
      'keypad.equal': '= Tn',
    },
    mouse: {
      left: 'Tasto sinistro',
      right: 'Tasto destro',
      middle: 'Tasto centrale',
      '4': 'Tasto 4 (indietro)',
      '5': 'Tasto 5 (avanti)',
      '6': 'Tasto 6',
      '7': 'Tasto 7',
      '8': 'Tasto 8',
    },
    keypad: (key) => `${key} Tn`,
    // The game calls a mouse button "Tasto 4", so a keyboard key known only by its number says it's the keyboard's.
    numbered: (n) => `Tasto ${n} della tastiera`,
    mouseButton: (n) => `Tasto ${n}`,
    modifiers: { alt: 'Alt', control: 'Ctrl', shift: 'Maiusc' },
  },

  gameActions: {
    names: {
      'key.forward': 'Cammina in avanti',
      'key.back': "Cammina all'indietro",
      'key.left': 'Cammina verso sinistra',
      'key.right': 'Cammina verso destra',
      'key.jump': 'Salta',
      'key.sneak': 'Accovacciati',
      'key.sprint': 'Corri',
      'key.attack': 'Attacca o distruggi',
      'key.use': 'Usa o piazza',
      'key.pickItem': 'Seleziona il blocco',
      'key.inventory': "Apri o chiudi l'inventario",
      'key.drop': "Rilascia l'oggetto selezionato",
      'key.swapOffhand': 'Scambia gli oggetti tra le mani',
      'key.chat': 'Apri la chat',
      'key.command': 'Digita un comando',
      'key.playerlist': 'Elenca i giocatori',
      'key.screenshot': 'Scatta una schermata',
      'key.togglePerspective': 'Cambia la modalità di visuale',
      'key.smoothCamera': 'Visuale cinematica',
      'key.fullscreen': 'Modalità a schermo intero',
      'key.spectatorOutlines': 'Evidenzia i giocatori',
      'key.advancements': 'Progressi',
      'key.socialInteractions': 'Interazioni sociali',
      'key.saveToolbarActivator': 'Salva una barra rapida',
      'key.loadToolbarActivator': 'Carica una barra rapida',
    },
    hotbar: (slot) => `Casella di scelta rapida ${slot}`,
  },

  home: {
    checking: 'Controllo del modpack in corso',
    failed: 'Non è stato possibile controllare il modpack',
    failedLead: 'Qualcosa è andato storto durante la lettura della cartella del gioco.',
    tryAgain: 'Riprova',
    title: {
      ready: 'Pronto per giocare',
      update: 'Prima aggiorna',
      'not-installed': 'Non ancora installato',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} è installato. Per giocare, avvia la sua istanza nel tuo launcher.`
        : `CosmioCraft ${version} è installato. Per giocare, apri ${launcher[name ?? 'official']}, scegli CosmioCraft e premi Gioca.`,
    updateLead: (installed, latest) =>
      `È uscito CosmioCraft ${latest} e tu hai la versione ${installed}. Il server potrebbe rifiutare un modpack più vecchio.`,
    notInstalledLead:
      'Il modpack va nel launcher che usi già. Ci vogliono pochi minuti, e i tuoi mondi e le tue impostazioni restano come sono.',
    setUp: 'Configura',
    updateNow: 'Aggiorna ora',
    crashed: "L'ultima partita si è chiusa per un errore.",
    seeWhy: 'Vedi cosa fare',
    offline:
      'Non è possibile raggiungere GitHub, quindi potrebbe esserci una versione più nuova del modpack.',
    noRelease: "Su GitHub non c'è ancora nessuna versione del modpack.",
    whatsNew: (version) => `Novità della versione ${version}`,
    moreChanges: (n) =>
      plural(
        n,
        "Un'altra modifica nella pagina della versione",
        `Altre ${n} modifiche nella pagina della versione`,
      ),
    allReleases: 'Tutte le versioni',
  },

  controls: {
    title: 'Comandi',
    loading: 'Lettura dei tasti in corso',
    failed: 'Non è stato possibile leggere i tuoi tasti.',
    tryAgain: 'Riprova',
    notInstalled: 'Il modpack ha una sua assegnazione dei tasti. Prima installalo da Home.',
    noPackData:
      "Non è possibile scaricare da GitHub l'assegnazione dei tasti del modpack. Controlla la connessione a Internet e riprova.",
    notPlayed:
      'Il gioco non è ancora stato avviato con il modpack. Questi sono i tasti con cui parte.',
    allPack: 'Tutti i tasti sono quelli del modpack.',
    yours: (n) =>
      plural(
        n,
        '1 tasto è tuo. Gli altri sono quelli del modpack.',
        `${n} tasti sono tuoi. Gli altri sono quelli del modpack.`,
      ),
    clashes: (n) => plural(n, '1 tasto fa due cose insieme.', `${n} tasti fanno due cose insieme.`),
    reset: 'Riporta tutti i tasti a quelli del modpack',
    resetQuestion:
      'Tutti i tasti tornano a quelli del modpack, compresi quelli che hai cambiato. Una copia delle tue vecchie impostazioni va nella cartella backups, dentro la cartella del gioco.',
    resetConfirm: 'Ripristina i tasti',
    cancel: 'Annulla',
    resetDone:
      'Fatto. Dal prossimo avvio del gioco, tutti i tasti tornano a essere quelli del modpack.',
    groups: 'Gruppi di tasti',
    allGroups: 'Tutti i tasti',
    find: 'Cerca un tasto',
    findHint: 'Un nome o un tasto, come Alt+J',
    count: (n) => plural(n, '1 tasto', `${n} tasti`),
    // The pack's key list is in English, so the examples stay in English.
    noMatch: (query) =>
      `Nessun tasto corrisponde a "${query}". Prova con una parte di un nome, come "map" o "voice".`,
    notSet: 'Non assegnato',
    packKey: (name) => `Il tasto del modpack è ${name}.`,
    usePackKey: 'Usa il tasto del modpack',
    sameKeyAs: (labels) => `Stesso tasto di ${labels.join(', ')}.`,
  },

  install: {
    preparing: 'Verifica delle operazioni da fare',
    steps: {
      'pack-data': 'Download del modpack',
      checking: 'Controllo dei file',
      java: 'Download di Java 21',
      neoforge: 'Installazione di NeoForge',
      mods: 'Download dei mod',
      settings: 'Configurazione di tasti e impostazioni',
      profile: 'Aggiunta di CosmioCraft al launcher',
      moving: 'Spostamento dei vecchi file',
      removing: 'Rimozione dei file',
    },
    filesDone: (done, total) => `${done} file su ${total}`,
    bytesDone: (done, total) => `${mb(done)} MB su ${mb(total)} MB`,
    stop: 'Interrompi',
    download: (files, bytes) =>
      plural(
        files,
        `1 file da scaricare, ${mb(bytes)} MB.`,
        `${files} file da scaricare, ${mb(bytes)} MB.`,
      ),
    nothingToDownload: 'Tutti i file sono già qui.',
    javaToo:
      'Il programma di installazione di NeoForge ha bisogno di Java 21, quindi viene scaricato anche quello: circa 50 MB.',
    neoForgeToo: 'Anche NeoForge viene installato nel launcher.',
    moveOld: (n) =>
      plural(
        n,
        '1 vecchio file del modpack viene spostato in una cartella di backup.',
        `${n} vecchi file del modpack vengono spostati in una cartella di backup.`,
      ),
    foreign: (n) =>
      plural(
        n,
        'Questa cartella contiene già 1 file di mod. Prima spostalo in una cartella di backup, così il gioco carica solo il modpack.',
        `Questa cartella contiene già ${n} file di mod. Prima spostali in una cartella di backup, così il gioco carica solo il modpack.`,
      ),
    newExtras: 'Il modpack ha nuovi mod opzionali. Vuoi aggiungerne qualcuno?',
    extras: 'Mod opzionali',
    needs: (names) => `Richiede ${list(names)}.`,
    noLauncherFolder:
      'Minecraft non è ancora stato avviato su questo computer. Apri il launcher una volta e accedi, poi torna qui.',
    launcherNotSetUp:
      'Il Minecraft Launcher non ha ancora finito la configurazione. Aprilo una volta, accedi e chiudilo, poi torna qui.',
    missing: (names) =>
      `Per ${list(names)} serve un altro mod opzionale. Sceglili entrambi o nessuno dei due.`,
    space: (need, free) =>
      `Il modpack ha bisogno di ${mb(need)} MB su questo disco, e lo spazio libero è di ${mb(free)} MB.`,
    start: {
      install: 'Installa',
      update: 'Aggiorna',
      repair: 'Ripara',
    },
    cancel: 'Annulla',
    tryAgain: 'Riprova',
    installed: (version) => `CosmioCraft ${version} è installato.`,
    updated: (version) => `Aggiornato a CosmioCraft ${version}.`,
    repaired: (n) =>
      n === 0
        ? "Tutti i file del modpack erano già a posto. Non c'era niente da riparare."
        : plural(
            n,
            'Ripristinato 1 file che mancava o era danneggiato.',
            `Ripristinati ${n} file che mancavano o erano danneggiati.`,
          ),
    extrasDone: 'Salvato. I mod opzionali cambiano al prossimo avvio del gioco.',
    theirs: (n) =>
      plural(n, '1 mod tuo è rimasto al suo posto.', `${n} mod tuoi sono rimasti al loro posto.`),
  },

  setup: {
    steps: { launcher: 'Il tuo launcher', server: 'Il server', install: 'Installa' },
    stepsLabel: 'Configurazione',
    looking: 'Ricerca dei launcher in corso',
    launcherTitle: 'Dove giochi a Minecraft?',
    launcherLead:
      'CosmioCraft mette il modpack nel launcher che usi già. Continui ad accedere e a premere Gioca da lì.',
    launcherLabel: 'Launcher',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Un altro launcher',
    },
    foundAt: (folder) => `Trovato. Cartella del gioco: ${folder}`,
    found: 'Trovato su questo computer',
    notFound: 'Non presente su questo computer',
    otherDetail:
      "Prism, CurseForge, MultiMC o un altro: scegli la cartella dell'istanza e CosmioCraft ci mette il modpack.",
    noneFound: {
      before:
        'Su questo computer non è stato trovato nessun launcher. Installa il Minecraft Launcher da ',
      link: 'minecraft.net',
      after: ' e poi torna qui, oppure scegli la cartella di un altro launcher.',
    },
    notThere: (name) =>
      `${name} non è su questo computer. Prima installalo, oppure scegline un altro.`,
    ownProfile:
      'Il modpack ha un suo profilo o una sua istanza. I tuoi altri mondi, modpack e impostazioni restano come sono.',
    pickFolder: "Scegli la cartella dell'istanza",
    pickAnother: "Scegli un'altra cartella",
    picked: (folder) => `Il modpack va in ${folder}`,
    instances: "Oppure usa un'istanza trovata su questo computer:",
    folderProblems: {
      'not-found': 'Quella cartella non esiste.',
      'not-a-folder': 'Questo è un file, non una cartella.',
      'not-absolute': 'Questo non è il percorso completo di una cartella.',
      empty: 'Non è stata scelta nessuna cartella.',
    },
    needFolder: "Prima scegli la cartella dell'istanza.",
    continue: 'Continua',
    back: 'Indietro',
    serverTitle: 'Il server',
    serverSet: (address) => `La pagina Home mostra se ${address} è online.`,
    skip: 'Salta per ora',
    installTitle: 'Installa',
    installLead: 'Scegli i mod opzionali che vuoi, poi installa. Ci vogliono pochi minuti.',
    goHome: 'Vai alla Home',
  },

  extras: {
    title: 'Extra e grafica',
    loading: 'Lettura delle impostazioni grafiche',
    failed: 'Non è stato possibile leggere le tue impostazioni grafiche.',
    tryAgain: 'Riprova',
    notInstalled:
      'Prima installa il modpack da Home. Poi scegli qui quanto dettaglio deve mostrare il gioco.',
    graphics: 'Grafica',
    level: 'Livello grafico',
    levels: { low: 'Basso', medium: 'Medio', high: 'Alto' },
    levelNotes: {
      low: 'Per i portatili più vecchi: visuale corta, foglie semplici, niente nuvole né ombre.',
      medium: 'Per la maggior parte dei computer: tutta la visibilità del server, con FPS stabili.',
      high: 'Per i computer da gaming: visuale lunga, nuvole in 3D e tutti gli effetti attivi.',
    },
    ownMix:
      'Le tue impostazioni grafiche sono un mix tutto tuo. Scegliere un livello sostituisce visibilità, foglie, particelle, ombre, nuvole e illuminazione.',
    suits: (level) =>
      `${level} è adatto a questo computer. Puoi comunque cambiare le singole opzioni nelle Impostazioni grafiche del gioco.`,
    apply: 'Applica',
    undo: 'Ripristina',
    saving: 'Salvataggio',
    saved: 'Salvato. Le modifiche valgono dal prossimo avvio del gioco.',
    mods: 'Mod opzionali',
    modsFailed: 'Non è stato possibile leggere i mod opzionali.',
    modsOffline:
      "Non è possibile scaricare da GitHub l'elenco dei mod opzionali del modpack. Controlla la connessione a Internet.",
    applyMods: (n) => plural(n, 'Applica 1 modifica', `Applica ${n} modifiche`),
  },

  settings: {
    title: 'Impostazioni',
    game: 'Gioco',
    launcher: 'Launcher',
    launcherNames: {
      official: 'Minecraft Launcher, installazione "CosmioCraft"',
      sklauncher: 'SKlauncher, profilo "CosmioCraft"',
      other: 'Un altro launcher, con una sua istanza di CosmioCraft',
    },
    noLauncher: "Non ancora scelto. Te lo chiede l'installazione del modpack.",
    gameFolder: 'Cartella del gioco',
    noGameFolder: 'Ancora nessuna. Viene creata quando installi il modpack.',
    openFolder: 'Apri la cartella',
    opened: {
      windows: 'Aperta in Esplora file.',
      mac: 'Aperta nel Finder.',
      linux: 'Aperta nel gestore di file.',
    },
    memory: 'Memoria per il gioco',
    memoryLoading: 'Lettura del launcher',
    gb: (gb) => `${gb} GB`,
    memoryRight: (computerGb) =>
      `Giusta per questo modpack su questo computer, che ha ${computerGb} GB.`,
    memoryLow: 'Troppo poca per così tanti mod: il gioco può scattare o chiudersi per un errore.',
    memoryHigh: 'Più di quanta ne serva al modpack, e ne resta meno per il resto del computer.',
    memoryElsewhere: (gb, computerGb) =>
      `Impostala nel tuo launcher, per l'istanza di CosmioCraft. ${gb} GB sono adatti a questo computer, che ha ${computerGb} GB.`,
    memoryNoProfile:
      "Il launcher non ha ancora un'installazione di CosmioCraft. Viene creata quando installi il modpack.",
    save: 'Salva',
    saving: 'Salvataggio',
    undo: 'Ripristina',
    memorySaved: (gb) => `Salvato. Dal prossimo avvio il gioco ha ${gb} GB.`,
    server: 'Server',
    serverAddress: 'Indirizzo del server',
    noServer: 'Non ancora impostato. Chi gestisce il server ti può dire qual è.',
    change: 'Cambia',
    app: 'App',
    language: 'Lingua',
    version: 'Versione',
    fix: 'Ripara o rimuovi',
    cleanup: {
      name: 'Pulisci i vecchi file',
      about:
        'Cerca quello che hanno lasciato le installazioni precedenti: versioni scaricate, script di supporto, file temporanei, il vecchio menu di PowerShell e installazioni in più nel launcher.',
      look: 'Cerca i file',
      looking: 'Ricerca in corso',
      nothing: 'Non è rimasto niente.',
      found: (n) =>
        plural(
          n,
          'Le installazioni precedenti hanno lasciato 1 elemento.',
          `Le installazioni precedenti hanno lasciato ${n} elementi.`,
        ),
      kinds: {
        'release-download': 'Versione scaricata',
        'helper-script': 'Script di supporto',
        'temp-files': 'File temporanei',
        'old-menu': 'Vecchio menu di PowerShell',
        'launcher-profile': 'Installazione del launcher',
        'other-game-folder': "Un'altra cartella del gioco",
      },
      worlds: (n) => plural(n, 'contiene 1 mondo', `contiene ${n} mondi`),
      folderWarning:
        'Se selezioni una cartella del gioco, finiscono nel Cestino anche i suoi mondi e le sue schermate.',
      move: {
        windows: 'Sposta gli elementi selezionati nel Cestino',
        mac: 'Sposta gli elementi selezionati nel Cestino',
        linux: 'Sposta gli elementi selezionati nel Cestino',
      },
      moving: 'Rimozione in corso',
      removed: (n) => plural(n, '1 elemento rimosso.', `${n} elementi rimossi.`),
      failed: (names) =>
        names.length === 1
          ? `Non è stato possibile rimuovere ${list(names)}. Chiudi i programmi che lo stanno usando e riprova.`
          : `Non è stato possibile rimuovere ${list(names)}. Chiudi i programmi che li stanno usando e riprova.`,
    },
    reinstall: {
      name: 'Reinstallazione pulita',
      about:
        "Per un'installazione che Controlla e ripara non riesce a sistemare. La cartella del gioco viene messa da parte, il modpack viene installato da zero e tornano i tuoi mondi, le schermate, le impostazioni e i tasti.",
      notInstalled: "Il modpack non è installato, quindi non c'è niente da reinstallare.",
      sharedFolder:
        'La cartella del gioco contiene anche i file di Minecraft stesso, quindi non può essere messa da parte. Controlla e ripara, in Aiuto, sistema i file del modpack.',
      start: 'Reinstalla',
      question:
        'Vuoi reinstallare CosmioCraft da zero? Tutti i mod vengono scaricati di nuovo e ci vogliono alcuni minuti. Prima chiudi Minecraft e il launcher.',
      confirm: 'Reinstalla',
      cancel: 'Annulla',
      stop: 'Interrompi',
      done: (version) =>
        `CosmioCraft ${version} è stato reinstallato da zero e le tue cose sono tornate.`,
      checkFirst:
        'La vecchia cartella del gioco resta qui finché non hai giocato una volta e controllato che ci siano tutti i tuoi mondi.',
      oldFolders: (n) =>
        plural(
          n,
          'È ancora qui una vecchia cartella del gioco, da una reinstallazione pulita:',
          `Sono ancora qui ${n} vecchie cartelle del gioco, da reinstallazioni pulite:`,
        ),
      show: 'Mostra nella cartella',
      remove: {
        windows: 'Sposta nel Cestino',
        mac: 'Sposta nel Cestino',
        linux: 'Sposta nel Cestino',
      },
      removing: 'Spostamento in corso',
    },
    uninstall: {
      name: 'Disinstalla CosmioCraft',
      about:
        'Toglie il modpack da questo computer: i suoi mod e la sua installazione nel launcher. Minecraft, le tue altre installazioni e NeoForge restano.',
      notInstalled: "Il modpack non è installato, quindi non c'è niente da disinstallare.",
      start: 'Disinstalla',
      question:
        'Vuoi disinstallare CosmioCraft? I tuoi mondi restano nella cartella del gioco, a meno che non li elimini tu.',
      folderToo: {
        windows:
          'Sposta anche tutta la cartella del gioco nel Cestino. Prima i tuoi mondi, le schermate e le impostazioni vanno in Documenti.',
        mac: 'Sposta anche tutta la cartella del gioco nel Cestino. Prima i tuoi mondi, le schermate e le impostazioni vanno in Documenti.',
        linux:
          'Sposta anche tutta la cartella del gioco nel Cestino. Prima i tuoi mondi, le schermate e le impostazioni vanno in Documenti.',
      },
      confirm: 'Disinstalla',
      cancel: 'Annulla',
      working: 'Disinstallazione in corso',
      done: 'CosmioCraft è stato disinstallato.',
      worldsStay: 'I tuoi mondi sono ancora nella cartella del gioco.',
      keptIn: (path) => `I tuoi mondi, le schermate e le impostazioni sono in ${path}.`,
      folderLeft: (path) =>
        `Non è stato possibile rimuovere la cartella del gioco, quindi è ancora in ${path}.`,
      modsLeft: (path) =>
        `Non è stato possibile rimuovere i mod del modpack, che sono ancora in ${path}.`,
    },
  },

  help: {
    title: 'Aiuto',
    loading: "Lettura dell'ultima partita",
    failed: "Non è stato possibile leggere l'ultima partita.",
    tryAgain: 'Riprova',
    notInstalled:
      'Quando il modpack è installato, questa pagina spiega subito perché il gioco si è chiuso per un errore, se succede.',
    neverPlayed:
      'Il gioco non è ancora stato avviato con il modpack. Se si chiude per un errore, questa pagina spiega perché.',
    normal: "L'ultima partita si è chiusa normalmente.",
    running: 'Il gioco sembra aperto in questo momento.',
    unfinished:
      "L'ultima partita si è interrotta senza chiudersi: il gioco si è bloccato ed è stato chiuso, oppure il computer si è spento.",
    crashed: "L'ultima partita si è chiusa per un errore",
    today: (time) => `Oggi alle ${time}`,
    yesterday: (time) => `Ieri alle ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `Minecraft ha esaurito la memoria: il modpack ha bisogno di più dei ${gb} GB che aveva.`,
      outOfMemoryUnknown:
        'Minecraft ha esaurito la memoria: il modpack ha bisogno di più memoria di quella che aveva.',
      computerOutOfMemory:
        'Il computer ha esaurito la memoria mentre il gioco era aperto. Prima di giocare, chiudi gli altri programmi, come il browser.',
      modMissing: (names) =>
        `Alcuni mod mancano o hanno una versione che un altro mod rifiuta: ${list(names)}.`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? 'NeoForge non è riuscito a caricare i mod.'
          : `NeoForge non è riuscito a caricare ${list(names)}.`,
      modFilesHint:
        'Succede con un file danneggiato o con un mod aggiunto a mano che non è compatibile con le versioni del modpack.',
      wrongJava: (found, needed) =>
        `Il gioco è partito con Java ${found}, ma il modpack ha bisogno di Java ${needed}.`,
      wrongJavaUnknown: (needed) =>
        `Il gioco è partito con la versione di Java sbagliata. Il modpack ha bisogno di Java ${needed}.`,
      graphicsDriver: 'Il gioco si è chiuso per un errore nel driver grafico.',
      graphicsDriverNamed: (driver) =>
        `Il gioco si è chiuso per un errore nel driver grafico, in ${driver}.`,
      modError: (names) =>
        names.length === 0
          ? 'Un mod ha avuto un errore.'
          : `Il gioco si è chiuso per un errore in ${list(names)}.`,
      modChangeFailed: (names) =>
        names.length === 0
          ? 'Un mod non è riuscito a modificare il codice del gioco. Succede quando un mod non è compatibile con le versioni del modpack.'
          : names.length === 1
            ? `${list(names)} non è riuscito a modificare il codice del gioco. Succede quando un mod non è compatibile con le versioni del modpack.`
            : `${list(names)} non sono riusciti a modificare il codice del gioco. Succede quando un mod non è compatibile con le versioni del modpack.`,
      unknown: 'Quello che ha scritto il gioco non dice il perché.',
    },
    javaFix: {
      official:
        "Nel Minecraft Launcher, modifica l'installazione CosmioCraft, apri Altre opzioni e svuota il campo Eseguibile Java, così il launcher usa il suo Java.",
      sklauncher:
        'In SKlauncher, apri le impostazioni del profilo CosmioCraft e rimetti Java su automatico.',
      other: "Imposta il tuo launcher in modo che usi Java 21 per l'istanza di CosmioCraft.",
    },
    driverFix: {
      nvidia: 'Installa il driver più recente di NVIDIA, poi riavvia il computer.',
      amd: 'Installa il driver più recente di AMD, poi riavvia il computer.',
      intel: 'Installa il driver più recente di Intel, poi riavvia il computer.',
      apple: "Installa l'aggiornamento di macOS più recente da Impostazioni di Sistema.",
    },
    driverFixUnknown:
      'Installa il driver più recente della scheda grafica dal sito del produttore, poi riavvia il computer.',
    driverPage: {
      nvidia: 'Pagina dei driver NVIDIA',
      amd: 'Pagina dei driver AMD',
      intel: 'Pagina dei driver Intel',
    },
    memorySuits: (computerGb, gb) =>
      `Questo computer ha ${computerGb} GB, quindi il gioco può usare ${gb} GB senza problemi.`,
    memoryRaised: (gb) => `Ora il gioco ha ${gb} GB, più di quando si è chiuso per l'errore.`,
    memoryAtMost:
      'Aveva già tutta la memoria che questo computer può dare. Prima di giocare, chiudi gli altri programmi oppure scegli un livello grafico più basso.',
    memoryInLauncher: (gb) =>
      `Assegna ${gb} GB al gioco nelle impostazioni del tuo launcher, per l'istanza di CosmioCraft.`,
    memoryLess: (gb, computerGb) =>
      `Inoltre, il gioco è impostato per usare ${gb} GB dei ${computerGb} GB di questo computer.`,
    giveMemory: (gb) => `Assegna ${gb} GB al gioco`,
    memoryDone: (gb) => `Fatto. Dal prossimo avvio il gioco ha ${gb} GB.`,
    sendReport:
      'Se succede ancora, crea una segnalazione del problema qui sotto e inviala a chi gestisce il server.',
    showDetails: 'Mostra cosa ha scritto il gioco',
    hideDetails: 'Nascondi cosa ha scritto il gioco',
    from: (file) => `Dal file ${file}`,
    tools: 'Strumenti',
    repairHint:
      'Controlla e ripara, qui sotto, rimette a posto i file del modpack che mancano o sono danneggiati.',
    repair: {
      heading: 'Controlla e ripara',
      about:
        "Controlla tutti i file del modpack e l'installazione nel launcher, e rimette a posto quello che manca o è danneggiato.",
      start: 'Controlla e ripara',
    },
    report: {
      heading: 'Segnalazione del problema',
      about:
        'Un unico file con i tuoi log, i report degli errori e i dettagli del modpack, da inviare a chi gestisce il server. Il token di accesso, il nome utente e i nomi delle cartelle vengono tolti.',
      make: 'Crea una segnalazione',
      making: 'Creazione della segnalazione',
      saved: {
        desktop: 'Salvata sul Desktop come',
        downloads: 'Salvata nella cartella Download come',
      },
      show: 'Mostra nella cartella',
    },
    common: {
      heading: 'Problemi comuni',
      wontStart: {
        question: 'Il gioco non parte',
        answer:
          "Se si chiude per un errore durante il caricamento, questa pagina spiega subito perché. Se non c'è nessuna spiegazione, usa Controlla e ripara qui sopra: rimette a posto i file del modpack che mancano o sono danneggiati. Se non basta, crea una segnalazione del problema e inviala a chi gestisce il server.",
      },
      cantJoin: {
        question: 'Non riesco a entrare nel server',
        answer: [
          'La pagina ',
          { page: 'home', text: 'Home' },
          " mostra se il server è online e se c'è una versione più nuova del modpack. Un messaggio nel gioco su mod o versioni che non corrispondono vuol dire che il tuo modpack non è aggiornato. Se il server non risponde, potrebbe essere in fase di riavvio.",
        ],
      },
      slow: {
        question: 'Il gioco è lento o scatta',
        answer: (gb) => [
          'Scegli Basso o Medio in ',
          { page: 'extras', text: 'Extra e grafica' },
          `. Se il gioco ha meno di ${gb} GB di memoria, dagliene di più in `,
          { page: 'settings', text: 'Impostazioni' },
          '.',
        ],
      },
      crosshair: {
        question: "C'è un simbolo fisso accanto al mirino",
        answer: (key) =>
          `È la funzione di Quark che blocca la rotazione: quando è attiva, ogni blocco che piazzi è rivolto dalla stessa parte. ${key} la attiva e la disattiva.`,
        noKey: [
          'È la funzione di Quark che blocca la rotazione: quando è attiva, ogni blocco che piazzi è rivolto dalla stessa parte. Ora non ha un tasto. In ',
          { page: 'controls', text: 'Comandi' },
          ', usa il tasto del modpack per questa funzione, poi premilo.',
        ],
      },
      looks: {
        question: "All'improvviso il gioco ha un aspetto diverso",
        answer: (key) =>
          `${key} attiva e disattiva gli shader di Iris. Premi di nuovo ${key} per tornare come prima.`,
      },
    },
  },

  server: {
    heading: 'Il server',
    askAddress:
      'Scrivi il suo indirizzo una volta sola. Chi gestisce il server ti può dire qual è.',
    addressLabel: 'Indirizzo del server',
    save: 'Salva',
    cancel: 'Annulla',
    change: 'Cambia',
    checkAgain: 'Controlla di nuovo',
    checking: 'Controllo in corso',
    invalid:
      'Questo non è un indirizzo di server. Un indirizzo è fatto così: play.example.com o 203.0.113.5:25565.',
    saveFailed: "Non è stato possibile salvare l'indirizzo. Riprova.",
    checkFailed: 'Non è stato possibile controllare il server. Riprova.',
    online: (n) =>
      n === 0
        ? 'Online, nessuno sta giocando'
        : plural(n, 'Online, 1 giocatore', `Online, ${n} giocatori`),
    morePlayers: (n) => `e altri ${n}`,
    problem: {
      'not-found': "Quell'indirizzo non porta a nessun server. Controlla che sia scritto bene.",
      'no-answer': 'Non risponde. Potrebbe essere in fase di riavvio.',
      refused: "Offline. Il computer c'è, ma il server non è in esecuzione.",
      'bad-reply': 'Ha risposto qualcosa, ma non è un server di Minecraft.',
    },
  },
};
