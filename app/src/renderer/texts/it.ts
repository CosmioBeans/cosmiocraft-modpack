// Every text a player sees, in Italian, as en.ts has them in English.
// Tone: neutral, technical and impersonal, without addressing the reader (no "tu", no "Lei"): instructions in running
// text use the infinitive ("Chiudere il launcher e riprovare"), states are plain statements or the passive. Buttons
// are short imperatives (Installa, Riprova, Annulla), as Italian software writes them. Game terms follow Minecraft's
// it_it.json; UI conventions follow Microsoft's Italian style guide (sentence case, "Non è possibile" over
// "Impossibile", quotes as “ ”).
// Glossary (keep later texts consistent with it, and with the server dashboard's it.js):
//   pack: il modpack. Not "il pacchetto": the game's it_it uses "pacchetto" for resource packs ("pacchetti di
//     risorse"), and Italian players call a modpack a modpack.
//   mod: il mod, i mod (foreign words don't change in the plural, like "i file", "gli shader").
//   launcher: il launcher. world: il mondo. server: il server. screenshots: le schermate (game).
//   installation (Minecraft Launcher): l'installazione, as the launcher's "Installazioni" tab. profile (SKlauncher):
//     il profilo. instance (Prism and others): l'istanza.
//   game folder: la cartella del gioco. backup folder: la cartella di backup. previous: precedente.
//   key: il tasto, i tasti. key layout: l'assegnazione dei tasti (game's "Assegnazione dei tasti"). pack default:
//     il tasto predefinito del modpack.
//   Controls page: Comandi (the game's Options button is "Comandi"). Pages: Home, Guida al modpack, Schermate,
//     Comandi, Extra e grafica, Prestazioni, Impostazioni, Aiuto. Sentences name a page as "la pagina Aiuto",
//     "dalla pagina Home".
//   quest: la missione. quest book: il libro delle missioni. performance check: l'analisi (delle prestazioni).
//     readings: le misurazioni (as the dashboard). frame rate: il frame rate. thread: il thread.
//   Percentages take their article through il() and del(): "il 71%", "l'80%".
//   Video Settings: le impostazioni grafiche (game's screen title). graphics level: il livello grafico (Basso, Medio,
//     Alto). render distance: la visibilità (game).
//   crash: l'arresto anomalo, "si è arrestato in modo anomalo" (Microsoft's term, as in the dashboard); crash report:
//     il report di arresto anomalo. froze: si è bloccato. stutter: scattare.
//   game session: la sessione di gioco. game log: il log del gioco.
//   sign in: accedere. download: scaricare (verb), il download (noun, also in progress steps). damaged: danneggiato.
//   release (on GitHub): la versione. problem report: la segnalazione del problema, made with "creare".
//   Check and repair: “Controlla e ripara”, quoted when a sentence names it.
//   server operator: l'amministratore del server (not "operatore", which is the game's word for an op).
//   Retry: Riprova (button), riprovare (running text). Select: selezionare.
//   Cancel: "Annulla" (Microsoft's word), and Undo: "Ripristina", which reads as "revert" next to Salva or Applica.
//   Progress and busy texts are nouns ("Download di Java 21", "Salvataggio"), as Italian software writes them.
//   Sizes: "12 MB", "2 GB", with a normal space.
import type { Texts, Translation } from './en.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const list = (names: string[]) => new Intl.ListFormat('it', { type: 'conjunction' }).format(names);
/** Whole megabytes, at least 1: a size the screen can't read shows as 1 MB, never as NaN. */
const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1024 / 1024) || 1);
/** A percentage takes its article by how it's read: "il 71%", "l'80%" (uno, otto, undici, ottanta), "lo 0%". */
const ZERO = /^0(?!\d)/;
const VOWEL = /^(?:1|8|11|8\d)(?!\d)/;
const il = (percent: string) =>
  ZERO.test(percent) ? `lo ${percent}` : VOWEL.test(percent) ? `l'${percent}` : `il ${percent}`;
const del = (percent: string) =>
  ZERO.test(percent)
    ? `dello ${percent}`
    : VOWEL.test(percent)
      ? `dell'${percent}`
      : `del ${percent}`;

const launcher: Texts['launcher'] = {
  official: 'il Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: 'il launcher',
};

export const it: Translation = {
  languageName: 'Italiano',
  locale: 'it',
  startFailed: "Non è stato possibile avviare CosmioCraft. Chiudere l'app e riaprirla.",

  nav: {
    label: 'Pagine',
    home: 'Home',
    guide: 'Guida al modpack',
    screenshots: 'Schermate',
    controls: 'Comandi',
    extras: 'Extra e grafica',
    performance: 'Prestazioni',
    settings: 'Impostazioni',
    help: 'Aiuto',
  },

  problems: {
    'rate-limited':
      "GitHub sta limitando per ora le richieste da questa connessione. Riprovare più tardi; il limite si toglie entro un'ora.",
    'needs-newer-app':
      "Questa versione del modpack richiede una versione più recente dell'app. Aggiornare prima l'app, poi riprovare.",
    'bad-release':
      'La versione del modpack su GitHub è incompleta o danneggiata, quindi non può essere installata. Riprovare più tardi.',
    'cant-tell':
      "L'app non riesce a capire se Minecraft è in esecuzione. Chiudere il gioco, poi confermare che è chiuso.",
    'game-running':
      'Minecraft è in esecuzione. Chiudere prima il gioco: alla chiusura sovrascrive le proprie impostazioni.',
    'launcher-running':
      'Il launcher è in esecuzione. Chiudere prima il launcher: alla chiusura sovrascrive le proprie impostazioni.',
    busy: "È in corso un'installazione o un aggiornamento. Attendere il completamento.",
    'not-installed': 'Il modpack non è installato in questa cartella del gioco.',
    offline: 'GitHub non è raggiungibile. Controllare la connessione a Internet e riprovare.',
    damaged: 'Un download è arrivato danneggiato più volte. Riprovare più tardi.',
    'read-only':
      'Non è possibile modificare la cartella del gioco. Verificare che non sia di sola lettura.',
    'disk-full': 'Il disco è pieno. Liberare spazio e riprovare.',
    disk: 'Non è stato possibile modificare un file nella cartella del gioco. Riprovare.',
    cancelled: 'Interrotto. Non è stata apportata nessuna modifica.',
    'no-minecraft-folder':
      'Minecraft non è ancora stato avviato su questo computer. Aprire il launcher una volta e accedere, poi riprovare.',
    'launcher-not-set-up':
      'La configurazione del Minecraft Launcher non è completa. Aprirlo una volta, accedere e chiuderlo, poi riprovare.',
    'launcher-file':
      "Non è possibile leggere o modificare l'elenco delle installazioni del launcher. Chiudere il launcher e riprovare.",
    'missing-requirement':
      'Un mod opzionale selezionato ne richiede un altro. Selezionarli entrambi o nessuno dei due.',
    'not-enough-space':
      'Spazio su disco insufficiente per il modpack. Liberare spazio e riprovare.',
    'java-download':
      'Non è stato possibile scaricare Java 21, richiesto dal programma di installazione di NeoForge. Controllare la connessione a Internet e riprovare.',
    neoforge:
      'Il programma di installazione di NeoForge non è riuscito. Riprovare; in caso di nuovo errore, creare una segnalazione del problema nella pagina Aiuto.',
    'shared-folder':
      'La cartella del gioco contiene anche i file di Minecraft stesso e non può essere messa da parte. Usare invece “Controlla e ripara” nella pagina Aiuto.',
    'reinstall-stuck':
      'La reinstallazione non è riuscita e non è stato possibile ripristinare la cartella del gioco precedente. Nessun dato è andato perso: la cartella è indicata qui sotto.',
    'reinstall-copy-back':
      'Il modpack è stato reinstallato, ma non è stato possibile ricopiare alcuni file. Sono tutti ancora nella cartella del gioco precedente, indicata qui sotto.',
    unknown:
      "Si è verificato un errore imprevisto. Riprovare; se l'errore persiste, creare una segnalazione del problema nella pagina Aiuto.",
  },

  sidebar: {
    packVersion: (version) => `Modpack ${version}`,
    appVersion: (version) => `App ${version}`,
  },

  appUpdate: {
    check: 'Cerca aggiornamenti',
    checkAgain: 'Cerca di nuovo',
    checking: "Ricerca di aggiornamenti dell'app",
    current: "L'app è aggiornata.",
    downloading: (version, percent) => `Download della versione ${version} dell'app: ${percent}%`,
    downloadingAny: (version) => `Download della versione ${version} dell'app`,
    failed: {
      offline: 'Ricerca degli aggiornamenti non riuscita: GitHub non è raggiungibile.',
      'rate-limited':
        'Ricerca degli aggiornamenti non riuscita: GitHub sta limitando le richieste per ora.',
      damaged:
        "L'aggiornamento dell'app è arrivato danneggiato. Verrà scaricato di nuovo alla prossima ricerca.",
      disk: "Non è stato possibile salvare l'aggiornamento dell'app. Controllare lo spazio libero su disco.",
      unknown: "L'aggiornamento dell'app non è riuscito. L'app riproverà più tardi.",
    },
    limitedUntil: (time) =>
      `Ricerca degli aggiornamenti non riuscita: GitHub limita le richieste fino alle ${time}.`,
    ready: (version) => `La versione ${version} dell'app è pronta per l'installazione.`,
    restart: 'Riavvia per aggiornare',
    out: (version) => `È disponibile la versione ${version} dell'app.`,
    download: 'Scarica',
  },

  launcher,
  /** The window's title: the page, then the app. */
  windowTitle: (page) => `${page} - CosmioCraft`,
  jobs: {
    kinds: {
      install: 'Installazione del pack',
      update: 'Aggiornamento del pack',
      repair: 'Riparazione del pack',
      reinstall: 'Reinstallazione del pack',
      extras: 'Modifica degli extra',
      uninstall: 'Disinstallazione del pack',
      cleanup: 'Pulizia dei vecchi file',
      settings: 'Salvataggio di una modifica al gioco',
      check: 'Controllo dei file del modpack',
    },
    withPercent: (name, percent) => `${name}, ${percent}%`,
    closeStops: (job) => `${job}. Chiudendo ora l'app, l'operazione si interrompe.`,
    closeWaits: (job) => `${job}. Non si può più interrompere, quindi l'app si chiude al termine.`,
    stopAndClose: 'Interrompi e chiudi',
    closeWhenDone: 'Chiudi al termine',
    keepOpen: "Lascia aperta l'app",
    closing: "L'app si chiude appena l'operazione è terminata.",
  },
  broken: {
    title: 'Questa pagina ha smesso di funzionare',
    about: "Qualcosa è andato storto nel mostrarla. Il resto dell'app funziona ancora.",
    home: 'Vai alla Home',
    again: 'Mostrala di nuovo',
  },
  gameCheck: {
    closed: 'Minecraft è chiuso',
    retryNow: 'Riprovare ora la modifica.',
  },
  gamePlace: {
    loading: 'durante il caricamento',
    titleScreen: 'nella schermata del titolo o in un menu',
    joining: "durante l'ingresso in un mondo",
    joiningServer: (server) => `durante l'ingresso in ${server}`,
    inWorld: 'in un mondo',
    inServer: (server) => `in un mondo su ${server}`,
    singleplayer: 'in un mondo in giocatore singolo',
    closed: 'dopo una chiusura normale',
  },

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
    rateLimited:
      "GitHub sta limitando per ora le richieste da questa connessione; potrebbe essere disponibile un modpack più recente. L'app controlla di nuovo più tardi.",
    rateLimitedUntil: (time) =>
      `GitHub limita le richieste da questa connessione fino alle ${time}; potrebbe essere disponibile un modpack più recente.`,
    needsNewerApp: (version, app) =>
      `CosmioCraft ${version} richiede l'app ${app} o successiva. Aggiornare prima l'app; la barra laterale indica quando l'aggiornamento è pronto.`,
    needsNewerAppAny: (version) =>
      `CosmioCraft ${version} richiede una versione più recente di questa app. Aggiornare prima l'app; la barra laterale indica quando l'aggiornamento è pronto.`,
    badRelease: (version) =>
      `CosmioCraft ${version} è su GitHub, ma i suoi file sono incompleti o danneggiati, quindi non può ancora essere installato.`,
    badReleaseAny:
      'La versione più recente del modpack su GitHub è incompleta o danneggiata, quindi non può ancora essere installata.',
    cacheDisk:
      "Non è possibile scrivere nella cartella della cache dell'app, quindi il modpack più recente non può essere letto. Controllare lo spazio libero su disco.",
    checking: 'Controllo del modpack in corso',
    failed: 'Controllo del modpack non riuscito',
    failedLead: 'Non è stato possibile leggere la cartella del gioco.',
    tryAgain: 'Riprova',
    title: {
      ready: 'Pronto per giocare',
      update: 'Aggiornamento disponibile',
      'not-installed': 'Non installato',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} è installato. Per giocare, avviare la sua istanza nel launcher.`
        : `CosmioCraft ${version} è installato. Per giocare, aprire ${launcher[name ?? 'official']}, selezionare CosmioCraft e premere Gioca.`,
    updateLead: (installed, latest) =>
      `È disponibile CosmioCraft ${latest} (versione installata: ${installed}). Il server potrebbe rifiutare un modpack meno recente.`,
    notInstalledLead:
      "Il modpack viene installato nel launcher di Minecraft esistente. L'installazione richiede alcuni minuti; i mondi e le impostazioni esistenti non vengono modificati.",
    setUp: 'Configura',
    updateNow: 'Aggiorna ora',
    crashed: "L'ultima sessione di gioco si è conclusa con un arresto anomalo.",
    seeWhy: 'Visualizza dettagli',
    offline: 'GitHub non è raggiungibile; potrebbe essere disponibile un modpack più recente.',
    noRelease: 'Nessuna versione del modpack su GitHub per ora.',
    whatsNew: (version) => `Modifiche nella versione ${version}`,
    allReleases: 'Tutte le versioni',
    releasePage: 'Pagina della versione',
    noNotes: 'Questa versione non ha note.',
    serverTitle: "Il server usa un'altra versione",
    serverLead: (server, installed) =>
      `Il server usa CosmioCraft ${server}; questo computer ha la ${installed}. Il server può rifiutare una versione diversa.`,
    versions: { installed: 'Installata', newest: 'Ultima versione', server: 'Server' },
    installVersion: (version) => `Installa la ${version}`,
    serverReason: (version) => `Il server usa la ${version}.`,
    serverNotPublished: (version) =>
      `Il server indica CosmioCraft ${version}, che non è una versione pubblicata, quindi non viene installato nulla.`,
    back: (version) => `Torna alla ${version}`,
    backReason: (version) => `La ${version} è la versione precedente all'ultimo aggiornamento.`,
    cancel: 'Annulla',
    changes: {
      heading: (from, to) => `Dalla ${from} alla ${to}`,
      added: (names) => `Mod aggiunte: ${list(names)}`,
      removed: (names) => `Mod rimosse: ${list(names)}`,
      updated: (names) => `Mod aggiornate: ${list(names)}`,
      chaptersAdded: (titles) => `Nuovi capitoli delle missioni: ${list(titles)}`,
      chaptersRemoved: (titles) => `Capitoli delle missioni rimossi: ${list(titles)}`,
      keysAdded: (labels) => `Nuovi tasti: ${list(labels)}`,
      more: (n) => `altri ${n}`,
      none: 'Mod, capitoli delle missioni e tasti restano uguali.',
    },
  },

  controls: {
    title: 'Comandi',
    loading: 'Lettura dei tasti in corso',
    failed: 'Non è stato possibile leggere i tasti.',
    tryAgain: 'Riprova',
    notInstalled:
      'Il modpack include una propria assegnazione dei tasti. Installare prima il modpack dalla pagina Home.',
    noPackData:
      "Non è stato possibile scaricare da GitHub l'assegnazione dei tasti del modpack. Controllare la connessione a Internet e riprovare.",
    notPlayed:
      'Il gioco non è ancora stato avviato con il modpack. Questi sono i tasti predefiniti.',
    allPack: "Tutti i tasti corrispondono all'assegnazione del modpack.",
    yours: (n) =>
      plural(
        n,
        "1 tasto è diverso dall'assegnazione del modpack.",
        `${n} tasti sono diversi dall'assegnazione del modpack.`,
      ),
    clashes: (n) =>
      plural(
        n,
        '1 tasto è assegnato a due azioni.',
        `${n} tasti sono assegnati a due azioni ciascuno.`,
      ),
    reset: "Ripristina l'assegnazione dei tasti del modpack",
    resetQuestion:
      "Tutti i tasti tornano all'assegnazione del modpack, compresi quelli modificati. Una copia delle impostazioni attuali viene salvata nella cartella backups della cartella del gioco.",
    resetConfirm: 'Ripristina i tasti',
    cancel: 'Annulla',
    resetDone:
      "Tasti ripristinati all'assegnazione del modpack. La modifica ha effetto al prossimo avvio del gioco.",
    groups: 'Gruppi di tasti',
    allGroups: 'Tutti i tasti',
    find: 'Cerca un tasto',
    findHint: 'Nome o tasto, ad es. Alt+J',
    count: (n) => plural(n, '1 tasto', `${n} tasti`),
    noMatch: (query) => `Nessun tasto corrisponde a “${query}”.`,
    notSet: 'Non assegnato',
    packKey: (name) => `Tasto predefinito del modpack: ${name}.`,
    usePackKey: 'Usa il tasto predefinito del modpack',
    sameKeyAs: (labels) => `Stesso tasto di ${labels.join(', ')}.`,
    changeHint: 'Selezionare un tasto per cambiarlo. Il gioco deve essere chiuso.',
    changeKey: (label, key) => `${label}: ${key}. Cambia`,
    recording: (label) => `Nuovo tasto per ${label}`,
    pressKey: 'Premere un tasto o fare clic qui',
    noKey: 'Nessun tasto',
    keyUnusable: 'Il gioco non può usare questo tasto.',
    keySet: 'Tasto cambiato. La modifica ha effetto al prossimo avvio del gioco.',
  },

  install: {
    removedBackups: {
      windows: (names) =>
        `I backup più vecchi della cartella delle mod sono stati spostati nel Cestino: ${list(names)}.`,
      mac: (names) =>
        `I backup più vecchi della cartella delle mod sono stati spostati nel Cestino: ${list(names)}.`,
      linux: (names) =>
        `I backup più vecchi della cartella delle mod sono stati spostati nel Cestino: ${list(names)}.`,
    },
    preparing: 'Verifica delle modifiche necessarie',
    steps: {
      'pack-data': 'Download dei dati del modpack',
      checking: 'Controllo dei file',
      java: 'Download di Java 21',
      neoforge: 'Installazione di NeoForge',
      mods: 'Download dei mod',
      settings: 'Applicazione di tasti e impostazioni',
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
        `1 file da scaricare (${mb(bytes)} MB).`,
        `${files} file da scaricare (${mb(bytes)} MB).`,
      ),
    nothingToDownload: 'Tutti i file sono presenti.',
    javaToo:
      'Il programma di installazione di NeoForge richiede Java 21, che viene scaricato a sua volta (circa 50 MB).',
    neoForgeToo: 'Anche NeoForge viene aggiunto al launcher.',
    moveOld: (n) =>
      plural(
        n,
        '1 vecchio file del modpack viene spostato in una cartella di backup.',
        `${n} vecchi file del modpack vengono spostati in una cartella di backup.`,
      ),
    foreign: (n) =>
      plural(
        n,
        'Questa cartella contiene 1 altro file di mod. Spostarlo in una cartella di backup, in modo che il gioco carichi solo il modpack.',
        `Questa cartella contiene altri ${n} file di mod. Spostarli in una cartella di backup, in modo che il gioco carichi solo il modpack.`,
      ),
    newExtras: 'Nuovi mod opzionali',
    extras: 'Mod opzionali',
    needs: (names) => `Richiede ${list(names)}.`,
    comesWith: (names) => `Include ${list(names)}.`,
    noLauncherFolder:
      'Minecraft non è ancora stato avviato su questo computer. Aprire il launcher una volta e accedere, poi tornare qui.',
    launcherNotSetUp:
      'La configurazione del Minecraft Launcher non è completa. Aprirlo una volta, accedere e chiuderlo, poi tornare qui.',
    missing: (names) =>
      `${list(names)} ${names.length === 1 ? 'richiede' : 'richiedono'} un altro mod opzionale. Selezionarli entrambi o nessuno dei due.`,
    space: (need, free) =>
      `Il modpack richiede ${mb(need)} MB su questo disco; spazio libero: ${mb(free)} MB.`,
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
        ? 'Tutti i file del modpack sono integri. Nessuna riparazione necessaria.'
        : plural(
            n,
            'Ripristinato 1 file mancante o danneggiato.',
            `Ripristinati ${n} file mancanti o danneggiati.`,
          ),
    extrasDone: 'Salvato. I mod opzionali cambiano al prossimo avvio del gioco.',
    theirs: (n) =>
      plural(
        n,
        '1 mod che non fa parte del modpack è stato lasciato al suo posto.',
        `${n} mod che non fanno parte del modpack sono stati lasciati al loro posto.`,
      ),
    check: {
      allMatch: (n, version) =>
        plural(
          n,
          `Il file del modpack corrisponde a CosmioCraft ${version}.`,
          `Tutti i ${n} file del modpack corrispondono a CosmioCraft ${version}.`,
        ),
      differ: (n, version) =>
        plural(
          n,
          `1 differenza rispetto a CosmioCraft ${version}:`,
          `${n} differenze rispetto a CosmioCraft ${version}:`,
        ),
      missing: 'Mancante',
      changed: 'Modificato: danneggiato o di un’altra build',
      disabled: 'Disattivato',
      extra: 'Non fa parte del modpack',
      neoForgeOther: (found, needed) => `Versione ${found}; il modpack richiede la ${needed}`,
      neoForgeMissing: (needed) => `La versione ${needed} non è installata`,
      more: (n) => `e altri ${n}`,
    },
    movedAdded: (n, folder) =>
      plural(
        n,
        `1 mod che non fa parte del modpack è stato spostato in backups/${folder} nella cartella del gioco.`,
        `${n} mod che non fanno parte del modpack sono stati spostati in backups/${folder} nella cartella del gioco.`,
      ),
  },

  setup: {
    existing: {
      installed: (version) => `CosmioCraft ${version} è già installato su questo computer.`,
      folder: (folder) => `Cartella del gioco: ${folder}`,
      launcher: (name) => `Launcher: ${name}`,
      use: 'Usa questa installazione',
      orAgain: "L'app se ne occupa dove si trova. Oppure configurarlo di nuovo qui sotto.",
      played: 'Cartelle in cui è stato giocato il pack',
      playedNote: 'Installando in una di esse se ne conservano mondi e impostazioni.',
    },
    instanceLaunchers: {
      prism: 'Prism Launcher',
      curseforge: 'CurseForge',
      modrinth: 'Modrinth App',
      sklauncher4: 'SKlauncher 4',
    },
    loader: {
      right: (version) => `Questa istanza ha NeoForge ${version}, quello che serve al pack.`,
      missing: (neoForge, minecraft) =>
        `Questa istanza non ha NeoForge. Prima aggiungere NeoForge ${neoForge} per Minecraft ${minecraft} nel launcher.`,
      wrong: (has, neoForge) =>
        `Questa istanza ha NeoForge ${has}, ma il pack richiede NeoForge ${neoForge}. Prima cambiarlo nel launcher.`,
      needs: (neoForge, minecraft) =>
        `L'istanza richiede Minecraft ${minecraft} con NeoForge ${neoForge}.`,
      listVersion: (launcher, version) => `${launcher}, NeoForge ${version}`,
      listNone: (launcher) => `${launcher}, senza NeoForge`,
    },
    steps: { launcher: 'Launcher', server: 'Server', install: 'Installazione' },
    stepsLabel: 'Passaggi della configurazione',
    looking: 'Ricerca dei launcher in corso',
    launcherTitle: 'Launcher di Minecraft',
    launcherLead:
      "CosmioCraft installa il modpack in un launcher esistente. L'accesso e l'avvio del gioco restano in quel launcher.",
    launcherLabel: 'Launcher',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Un altro launcher',
    },
    foundAt: (folder) => `Trovato. Cartella del gioco: ${folder}`,
    found: 'Trovato su questo computer',
    notFound: 'Non trovato su questo computer',
    otherDetail:
      'Prism, CurseForge, MultiMC o un altro launcher: selezionare la cartella della sua istanza, in cui CosmioCraft installa il modpack.',
    noneFound: {
      before:
        'Non è stato trovato nessun launcher su questo computer. Installare il Minecraft Launcher da ',
      link: 'minecraft.net',
      after: ', poi tornare qui, oppure selezionare la cartella di un altro launcher.',
    },
    notThere: (name) =>
      `${name} non è installato su questo computer. Installarlo prima, oppure selezionare un altro launcher.`,
    ownProfile:
      'Il modpack ha un proprio profilo o una propria istanza. Gli altri mondi, modpack e impostazioni non vengono modificati.',
    pickFolder: "Seleziona la cartella dell'istanza",
    pickAnother: "Seleziona un'altra cartella",
    picked: (folder) => `Percorso di installazione: ${folder}`,
    select: 'Seleziona',
    instances: 'Istanze trovate su questo computer',
    folderProblems: {
      'not-found': 'La cartella non esiste.',
      'not-a-folder': 'Il percorso indica un file, non una cartella.',
      'not-absolute': 'Il percorso non è il percorso completo di una cartella.',
      empty: 'Nessuna cartella selezionata.',
    },
    needFolder: "Selezionare prima la cartella dell'istanza.",
    continue: 'Continua',
    back: 'Indietro',
    serverTitle: 'Server',
    serverSet: (address) => `La pagina Home mostra lo stato di ${address}.`,
    skip: 'Salta',
    installTitle: 'Installazione',
    installLead:
      "Selezionare i mod opzionali, poi installare. L'installazione richiede alcuni minuti.",
    goHome: 'Vai alla Home',
  },

  extras: {
    title: 'Extra e grafica',
    loading: 'Lettura delle impostazioni grafiche',
    failed: 'Non è stato possibile leggere le impostazioni grafiche.',
    tryAgain: 'Riprova',
    notInstalled:
      'Installare prima il modpack dalla pagina Home. I livelli grafici si impostano poi qui.',
    graphics: 'Grafica',
    level: 'Livello grafico',
    levels: { low: 'Basso', medium: 'Medio', high: 'Alto' },
    levelNotes: {
      low: 'Per i portatili meno recenti: visibilità ridotta, foglie semplici, senza nuvole né ombre.',
      medium:
        'Per la maggior parte dei computer: tutta la visibilità del server, con un frame rate stabile.',
      high: 'Per i computer da gaming: visibilità elevata, nuvole in 3D e tutti gli effetti.',
    },
    ownMix:
      'Sono in uso impostazioni grafiche personalizzate. La selezione di un livello sostituisce visibilità, foglie, particelle, ombre, nuvole e illuminazione.',
    suits: (level) =>
      `Consigliato per questo computer: ${level}. Le singole opzioni restano modificabili nelle Impostazioni grafiche del gioco.`,
    apply: 'Applica',
    undo: 'Ripristina',
    saving: 'Salvataggio',
    saved: 'Salvato. Le modifiche hanno effetto al prossimo avvio del gioco.',
    mods: 'Mod opzionali',
    modsFailed: 'Non è stato possibile leggere i mod opzionali.',
    modsOffline:
      "Non è stato possibile scaricare da GitHub l'elenco dei mod opzionali del modpack. Controllare la connessione a Internet.",
    applyMods: (n) => plural(n, 'Applica 1 modifica', `Applica ${n} modifiche`),
  },

  settings: {
    title: 'Impostazioni',
    game: 'Gioco',
    launcher: 'Launcher',
    launcherNames: {
      official: 'Minecraft Launcher, installazione “CosmioCraft”',
      sklauncher: 'SKlauncher, profilo “CosmioCraft”',
      other: "Un altro launcher, con un'istanza CosmioCraft dedicata",
    },
    noLauncher: "Non selezionato. Viene richiesto durante l'installazione del modpack.",
    gameFolder: 'Cartella del gioco',
    noGameFolder: "Nessuna. L'installazione del modpack ne crea una.",
    openFolder: 'Apri la cartella',
    opened: {
      windows: 'Aperta in Esplora file.',
      mac: 'Aperta nel Finder.',
      linux: 'Aperta nel gestore di file.',
    },
    memory: 'Memoria del gioco',
    memoryLoading: 'Lettura delle impostazioni del launcher',
    gb: (gb) => `${gb} GB`,
    memoryRight: (computerGb) =>
      `Consigliata per questo modpack su questo computer (${computerGb} GB installati).`,
    memoryLow:
      'Troppo poca per questo modpack: il gioco può scattare o arrestarsi in modo anomalo.',
    memoryHigh: 'Più di quanta ne serva al modpack; resta meno memoria per gli altri programmi.',
    memoryElsewhere: (gb, computerGb) =>
      `Si imposta nel launcher, per l'istanza di CosmioCraft. Consigliata: ${gb} GB (questo computer ha ${computerGb} GB).`,
    memoryNoProfile:
      "Il launcher non ha ancora un'installazione di CosmioCraft. L'installazione del modpack ne crea una.",
    save: 'Salva',
    saving: 'Salvataggio',
    undo: 'Ripristina',
    memorySaved: (gb) => `Salvato. Il gioco usa ${gb} GB dal prossimo avvio.`,
    server: 'Server',
    serverAddress: 'Indirizzo del server',
    noServer: "Non impostato. L'indirizzo è fornito dall'amministratore del server.",
    change: 'Cambia',
    app: 'App',
    language: 'Lingua',
    version: 'Versione',
    fix: 'Manutenzione',
    cleanup: {
      listTitle: 'Residui trovati',
      name: 'Pulisci i vecchi file',
      about:
        'Cerca i file lasciati dalle installazioni precedenti: versioni scaricate, script di supporto, file temporanei, il vecchio menu di PowerShell e installazioni in più nel launcher.',
      look: 'Cerca',
      looking: 'Ricerca in corso',
      nothing: 'Nessun file residuo trovato.',
      found: (n) => plural(n, '1 elemento residuo trovato.', `${n} elementi residui trovati.`),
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
        'La rimozione di una cartella del gioco selezionata rimuove anche i suoi mondi e le sue schermate.',
      move: {
        windows: 'Sposta la selezione nel Cestino',
        mac: 'Sposta la selezione nel Cestino',
        linux: 'Sposta la selezione nel Cestino',
      },
      moving: 'Rimozione in corso',
      removed: (n) => plural(n, '1 elemento rimosso.', `${n} elementi rimossi.`),
      failed: (names) =>
        names.length === 1
          ? `Non è stato possibile rimuovere ${list(names)}. Chiudere i programmi che lo usano e riprovare.`
          : `Non è stato possibile rimuovere ${list(names)}. Chiudere i programmi che li usano e riprovare.`,
    },
    reinstall: {
      name: 'Reinstallazione pulita',
      about:
        "Per un'installazione che “Controlla e ripara” non riesce a correggere. La cartella del gioco viene messa da parte, il modpack viene reinstallato da zero e mondi, schermate, impostazioni e tasti vengono ripristinati.",
      notInstalled: 'Il modpack non è installato.',
      sharedFolder:
        'La cartella del gioco contiene anche i file di Minecraft stesso e non può essere messa da parte. “Controlla e ripara”, nella pagina Aiuto, corregge i file del modpack.',
      start: 'Reinstalla',
      question:
        "Reinstallare CosmioCraft da zero? Tutti i mod vengono scaricati di nuovo; l'operazione richiede alcuni minuti. Chiudere prima Minecraft e il launcher.",
      confirm: 'Reinstalla',
      cancel: 'Annulla',
      stop: 'Interrompi',
      done: (version) =>
        `CosmioCraft ${version} è stato reinstallato; mondi, schermate, impostazioni e tasti sono stati ripristinati.`,
      checkFirst:
        'La cartella del gioco precedente viene conservata. Rimuoverla dopo aver avviato il gioco una volta e controllato i mondi.',
      oldFolders: (n) =>
        plural(
          n,
          'Resta una cartella del gioco precedente, da una reinstallazione pulita:',
          `Restano ${n} cartelle del gioco precedenti, da reinstallazioni pulite:`,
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
        'Rimuove il modpack da questo computer: i suoi mod e la sua installazione nel launcher. Minecraft, le altre installazioni e NeoForge restano.',
      notInstalled: 'Il modpack non è installato.',
      start: 'Disinstalla',
      question:
        'Disinstallare CosmioCraft? I mondi restano nella cartella del gioco, salvo eliminazione manuale.',
      setAside: {
        windows: (count) =>
          count === 1
            ? 'Anche la cartella messa da parte da una reinstallazione pulita viene spostata nel Cestino.'
            : `Anche le ${String(count)} cartelle messe da parte dalle reinstallazioni pulite vengono spostate nel Cestino.`,
        mac: (count) =>
          count === 1
            ? 'Anche la cartella messa da parte da una reinstallazione pulita viene spostata nel Cestino.'
            : `Anche le ${String(count)} cartelle messe da parte dalle reinstallazioni pulite vengono spostate nel Cestino.`,
        linux: (count) =>
          count === 1
            ? 'Anche la cartella messa da parte da una reinstallazione pulita viene spostata nel Cestino.'
            : `Anche le ${String(count)} cartelle messe da parte dalle reinstallazioni pulite vengono spostate nel Cestino.`,
      },
      folderToo: {
        windows:
          'Sposta anche tutta la cartella del gioco nel Cestino. Mondi, schermate e impostazioni vengono prima spostati in Documenti.',
        mac: 'Sposta anche tutta la cartella del gioco nel Cestino. Mondi, schermate e impostazioni vengono prima spostati in Documenti.',
        linux:
          'Sposta anche tutta la cartella del gioco nel Cestino. Mondi, schermate e impostazioni vengono prima spostati in Documenti.',
      },
      confirm: 'Disinstalla',
      cancel: 'Annulla',
      working: 'Disinstallazione in corso',
      done: 'CosmioCraft è stato disinstallato.',
      worldsStay: 'I mondi restano nella cartella del gioco.',
      keptIn: (path) => `Mondi, schermate e impostazioni sono stati spostati in ${path}.`,
      folderLeft: (path) =>
        `Non è stato possibile rimuovere la cartella del gioco, che resta in ${path}.`,
      modsLeft: (path) =>
        `Non è stato possibile rimuovere i mod del modpack, che restano in ${path}.`,
      setAsideLeft: (paths) =>
        `Non è stato possibile rimuovere una cartella messa da parte da una reinstallazione pulita, che resta: ${paths.join(', ')}.`,
    },
    appData: {
      name: "Dati dell'app",
      about:
        "Impostazioni, download, analisi delle prestazioni e registro, che restano dopo l'eliminazione dell'app. Il modpack installato e i mondi non vengono toccati.",
      start: 'Elimina',
      question: "Eliminare i dati dell'app? L'app si chiude.",
      confirm: 'Elimina e chiudi',
      cancel: 'Annulla',
      working: 'Chiusura',
    },
  },

  help: {
    title: 'Aiuto',
    loading: "Lettura dell'ultima sessione di gioco",
    failed: "Non è stato possibile leggere l'ultima sessione di gioco.",
    tryAgain: 'Riprova',
    notInstalled:
      "Dopo l'installazione del modpack, questa pagina mostra la causa di ogni arresto anomalo del gioco.",
    neverPlayed:
      'Il gioco non è ancora stato avviato con il modpack. Questa pagina mostra la causa di ogni arresto anomalo.',
    normal: "L'ultima sessione di gioco si è conclusa normalmente.",
    running: 'Il gioco sembra in esecuzione.',
    unfinished:
      "L'ultima sessione di gioco si è interrotta senza chiusura: il gioco si è bloccato ed è stato terminato, oppure il computer si è spento.",
    crashed: "L'ultima sessione di gioco si è conclusa con un arresto anomalo",
    stoppedAt: (place) => `Il gioco si è fermato ${place}.`,
    today: (time) => `Oggi alle ${time}`,
    yesterday: (time) => `Ieri alle ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `Minecraft ha esaurito la memoria: il modpack richiede più dei ${gb} GB assegnati.`,
      outOfMemoryUnknown:
        'Minecraft ha esaurito la memoria: il modpack richiede più memoria di quella assegnata.',
      computerOutOfMemory:
        'Il computer ha esaurito la memoria mentre il gioco era in esecuzione. Chiudere gli altri programmi, come i browser web, prima di giocare.',
      modMissing: (names) =>
        `Alcuni mod mancano o hanno una versione rifiutata da un altro mod: ${list(names)}.`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? 'NeoForge non è riuscito a caricare i mod.'
          : `NeoForge non è riuscito a caricare ${list(names)}.`,
      modFilesHint:
        'Cause tipiche: un file danneggiato, oppure un mod aggiunto manualmente che non corrisponde alle versioni del modpack.',
      wrongJava: (found, needed) =>
        `Il gioco è stato avviato con Java ${found}; il modpack richiede Java ${needed}.`,
      wrongJavaUnknown: (needed) =>
        `Il gioco è stato avviato con una versione di Java non compatibile. Il modpack richiede Java ${needed}.`,
      graphicsDriver: 'Il gioco si è arrestato in modo anomalo nel driver grafico.',
      graphicsDriverNamed: (driver) =>
        `Il gioco si è arrestato in modo anomalo nel driver grafico (${driver}).`,
      modError: (names) =>
        names.length === 0
          ? 'Si è verificato un errore in un mod.'
          : `Il gioco si è arrestato in modo anomalo in ${list(names)}.`,
      modChangeFailed: (names) =>
        names.length === 0
          ? 'Un mod non è riuscito a modificare il codice del gioco. Si verifica quando un mod non corrisponde alle versioni del modpack.'
          : names.length === 1
            ? `${list(names)} non è riuscito a modificare il codice del gioco. Si verifica quando un mod non corrisponde alle versioni del modpack.`
            : `${list(names)} non sono riusciti a modificare il codice del gioco. Si verifica quando un mod non corrisponde alle versioni del modpack.`,
      unknown: 'Il log del gioco non indica una causa.',
    },
    javaFix: {
      official:
        "Nel Minecraft Launcher, modificare l'installazione CosmioCraft, aprire Altre opzioni e svuotare il campo Eseguibile Java, in modo che il launcher usi il proprio Java integrato.",
      sklauncher:
        'In SKlauncher, aprire le impostazioni del profilo CosmioCraft e impostare Java su automatico.',
      other: "Configurare il launcher in modo che usi Java 21 per l'istanza di CosmioCraft.",
    },
    driverFix: {
      nvidia: 'Installare il driver più recente di NVIDIA, poi riavviare il computer.',
      amd: 'Installare il driver più recente di AMD, poi riavviare il computer.',
      intel: 'Installare il driver più recente di Intel, poi riavviare il computer.',
      apple: "Installare l'aggiornamento di macOS più recente da Impostazioni di Sistema.",
    },
    driverFixUnknown:
      'Installare il driver grafico più recente dal sito del produttore, poi riavviare il computer.',
    driverPage: {
      nvidia: 'Pagina dei driver NVIDIA',
      amd: 'Pagina dei driver AMD',
      intel: 'Pagina dei driver Intel',
    },
    memorySuits: (computerGb, gb) =>
      `Questo computer ha ${computerGb} GB; il gioco può usare ${gb} GB.`,
    memoryRaised: (gb) => `Ora il gioco ha ${gb} GB, più che al momento dell'arresto anomalo.`,
    memoryAtMost:
      'Il gioco aveva già il massimo che questo computer può assegnargli. Chiudere gli altri programmi prima di giocare, oppure selezionare un livello grafico più basso.',
    memoryInLauncher: (gb) =>
      `Assegnare ${gb} GB nelle impostazioni del launcher, per l'istanza di CosmioCraft.`,
    memoryLess: (gb, computerGb) =>
      `Inoltre il gioco è impostato per usare ${gb} GB dei ${computerGb} GB di questo computer.`,
    giveMemory: (gb) => `Assegna ${gb} GB al gioco`,
    memoryDone: (gb) => `Salvato. Il gioco usa ${gb} GB dal prossimo avvio.`,
    sendReport:
      "Se il problema si ripete, creare una segnalazione qui sotto e inviarla all'amministratore del server.",
    showDetails: "Mostra l'estratto del log del gioco",
    hideDetails: "Nascondi l'estratto del log del gioco",
    from: (file) => `Dal file ${file}`,
    tools: 'Strumenti',
    repairHint:
      '“Controlla e ripara”, qui sotto, ripristina i file del modpack mancanti o danneggiati.',
    rule: {
      jars: 'File',
      moveJars: (n) =>
        plural(n, 'Sposta in una cartella di backup', `Sposta ${n} file in una cartella di backup`),
      shadersOff: 'Disattiva gli shader',
      shadersAreOff: 'Gli shader sono disattivati.',
      moved: (n, folder) =>
        plural(
          n,
          `1 file spostato in backups/${folder} nella cartella del gioco.`,
          `${n} file spostati in backups/${folder} nella cartella del gioco.`,
        ),
      restored: 'I file del modpack sono stati ripristinati.',
      undo: 'Ripristina',
      undone: 'La modifica è stata annullata.',
    },
    upload: {
      heading: 'Caricamento del log',
      about:
        'Pulisce il log del gioco e lo mostra prima di caricare qualsiasi cosa. Vengono rimossi i nomi dei giocatori, la cartella utente, gli indirizzi, i token e gli ID di sessione.',
      prepare: 'Pulisci il log',
      cleaning: 'Pulizia del log',
      none: 'Ancora nessun log del gioco: il gioco non è stato avviato con il modpack.',
      notice:
        'Il caricamento pubblica questo testo su mclo.gs, un servizio esterno, e crea un link che chiunque lo possieda può aprire.',
      preview: (file) => `${file} ripulito`,
      lines: (n) => plural(n, '1 riga.', `${n} righe.`),
      linesCut: (n) =>
        `${n} righe. Il log è più lungo di quanto conserva mclo.gs; sono inclusi l'inizio e la fine.`,
      send: 'Carica su mclo.gs',
      sending: 'Caricamento',
      cancel: 'Annulla',
      sent: 'Log caricato.',
      sentNote: 'Il link apre il log su mclo.gs. Chiunque abbia il link può leggerlo.',
    },
    startTime: {
      last: (seconds, version) => `Ultimo avvio: ${seconds} s (versione ${version}).`,
      lastNoVersion: (seconds) => `Ultimo avvio: ${seconds} s.`,
      previous: (seconds, version) => `Versione ${version}: ${seconds} s.`,
      none: 'Tempo di avvio: non presente nei log del gioco.',
    },
    repair: {
      heading: 'Controlla e ripara',
      about:
        "Verifica ogni file del modpack e l'installazione nel launcher, e ripristina tutto ciò che manca o è danneggiato.",
      check: 'Controlla i file',
      checking: 'Controllo dei file',
      restore: 'Ripristina i file del modpack',
      restoreNote:
        'I file mancanti o modificati vengono scaricati di nuovo. I mod che non fanno parte del modpack vengono spostati in una cartella di backup nella cartella del gioco.',
      neoForgeElsewhere:
        "NeoForge si sceglie nelle impostazioni dell'istanza nel launcher: lì va impostata la versione richiesta dal modpack.",
    },
    report: {
      heading: 'Segnalazione del problema',
      about:
        "Un unico file con log, report di arresto anomalo e dettagli del modpack, destinato all'amministratore del server. Token di accesso, nomi utente e nomi delle cartelle vengono rimossi.",
      make: 'Crea segnalazione',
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
        question: 'Il gioco non si avvia',
        answer:
          "Un arresto anomalo durante il caricamento viene spiegato in questa pagina appena si verifica. In assenza di una spiegazione, usare “Controlla e ripara” qui sopra per ripristinare i file del modpack mancanti o danneggiati. Se il problema persiste, creare una segnalazione del problema e inviarla all'amministratore del server.",
      },
      cantJoin: {
        question: 'Non è possibile connettersi al server',
        answer: [
          'La pagina ',
          { page: 'home', text: 'Home' },
          ' mostra lo stato del server e se è disponibile un modpack più recente. Un messaggio nel gioco su mod o versioni non corrispondenti indica un modpack non aggiornato. Un server che non risponde potrebbe essere in fase di riavvio.',
        ],
      },
      slow: {
        question: 'Frame rate basso o scatti',
        answer: (gb) => [
          "Un'analisi nella pagina ",
          { page: 'performance', text: 'Prestazioni' },
          ' indica quale componente limita il frame rate. Selezionare Basso o Medio in ',
          { page: 'extras', text: 'Extra e grafica' },
          `. Se il gioco ha meno di ${gb} GB di memoria, aumentarla in `,
          { page: 'settings', text: 'Impostazioni' },
          '.',
        ],
      },
      crosshair: {
        question: 'Simbolo accanto al mirino',
        answer: (key) =>
          `La funzione di Quark che blocca la rotazione è attiva: ogni blocco piazzato è rivolto dalla stessa parte. ${key} la attiva e la disattiva.`,
        noKey: [
          'La funzione di Quark che blocca la rotazione è attiva: ogni blocco piazzato è rivolto dalla stessa parte. Non ha un tasto assegnato. In ',
          { page: 'controls', text: 'Comandi' },
          ', usare il tasto predefinito del modpack per questa funzione, poi premere quel tasto.',
        ],
      },
      looks: {
        question: 'Il gioco ha un aspetto diverso',
        answer: (key) =>
          `${key} attiva e disattiva gli shader di Iris. Premere di nuovo ${key} per tornare alla visualizzazione precedente.`,
      },
    },
  },

  guide: {
    cached: (version) => `CosmioCraft ${version}, come l'app l'ha scaricato l'ultima volta.`,
    title: 'Guida al modpack',
    loading: 'Lettura dei dati del modpack',
    offline:
      'Non è stato possibile scaricare da GitHub i dati del modpack. Controllare la connessione a Internet e riprovare.',
    tryAgain: 'Riprova',
    installed: (version) => `CosmioCraft ${version}, la versione installata.`,
    latest: (version) =>
      `CosmioCraft ${version}, la versione più recente. Il modpack non è ancora installato.`,
    view: 'Mostra',
    views: { mods: 'Mod', chapters: 'Capitoli delle missioni' },
    mods: 'Mod',
    modCount: (n) => plural(n, '1 mod', `${n} mod`),
    libraries: 'Librerie',
    find: 'Cerca un mod',
    findHint: 'Nome o ciò che aggiunge, ad es. backpack',
    noMatch: (words) => `Nessun mod corrisponde a “${words}”.`,
    newIn: (version) => `Novità della versione ${version}`,
    otherMods: 'Altri mod',
    optional: 'Opzionale: si attiva e si disattiva nella pagina Extra e grafica.',
    library: 'Libreria: serve ad altri mod e non aggiunge nulla di suo.',
    shaderPack:
      'Pacchetto di shader: si sceglie nel gioco, dal menu dei pacchetti di shader di Iris.',
    gunPack: 'Pacchetto di armi per Timeless and Classics Zero, sul server e in ogni gioco.',
    comesWith: (names) => `Installato con ${list(names)}, dalla pagina Extra e grafica.`,
    page: 'Pagina del mod',
    chapters: 'Capitoli delle missioni',
    chapterCount: (chapters, quests) =>
      `${plural(chapters, '1 capitolo', `${chapters} capitoli`)}, ${plural(quests, '1 missione', `${quests} missioni`)}`,
    questCount: (n) => plural(n, '1 missione', `${n} missioni`),
    bookNote: [
      'Nel gioco, il libro delle missioni si apre con il tasto indicato nella pagina ',
      { page: 'controls', text: 'Comandi' },
      '. Il server conserva i progressi delle missioni.',
    ],
    noBook: 'Questa versione del modpack non ha un libro delle missioni.',
    ungrouped: 'Capitoli',
    neededBy: (names) => `Necessaria per ${names.join(', ')}.`,
    findQuest: 'Cerca una missione',
    findQuestHint: 'Titolo o compito, ad es. Moon',
    questMatches: (n) => plural(n, '1 missione corrisponde', `${n} missioni corrispondono`),
    noQuestMatch: (words) => `Nessuna missione corrisponde a “${words}”.`,
    questOptional: 'Facoltativa',
    questRepeatable: 'Ripetibile',
    questTasks: 'Compiti',
    questAfter: (titles) => `Richiede ${titles.map((title) => `“${title}”`).join(', ')}`,
    task: {
      item: (what, count) => (count > 1 ? `Ottenere ${what} × ${count}` : `Ottenere ${what}`),
      kill: (what, count) => (count > 1 ? `Sconfiggere ${what} × ${count}` : `Sconfiggere ${what}`),
      advancement: (what) => `Progresso: ${what}`,
      structure: (what) => `Trovare: ${what}`,
      biome: (what) => `Visitare il bioma: ${what}`,
      dimension: (what) => `Raggiungere: ${what}`,
      stat: (what, count) => `Statistica ${what}: ${count}`,
      checkmark: (what) => `Spuntare nel libro: ${what}`,
      tick: 'Spuntare nel libro',
      other: 'Un compito che la guida non descrive',
    },
  },

  screenshots: {
    title: 'Schermate',
    loading: 'Lettura delle schermate',
    failed: 'Non è stato possibile leggere le schermate.',
    tryAgain: 'Riprova',
    notInstalled:
      'Installare prima il modpack dalla pagina Home. Le schermate del gioco compaiono poi qui.',
    count: (n) => plural(n, '1 immagine', `${n} immagini`),
    openFolder: 'Apri la cartella',
    empty: 'Ancora nessuna schermata. Nel gioco, F2 ne scatta una.',
    emptyKey: (key) => `Ancora nessuna schermata. Nel gioco, ${key} ne scatta una.`,
    picture: (when) => `Schermata, ${when}`,
    position: (n, total) => `${n} di ${total}`,
    previous: 'Precedente',
    next: 'Successiva',
    all: 'Tutte le schermate',
    copy: "Copia l'immagine",
    copied: 'Copiata negli appunti.',
    open: 'Apri',
    show: 'Mostra nella cartella',
    trash: {
      windows: 'Sposta nel Cestino',
      mac: 'Sposta nel Cestino',
      linux: 'Sposta nel Cestino',
    },
    trashed: {
      windows: 'Spostata nel Cestino.',
      mac: 'Spostata nel Cestino.',
      linux: 'Spostata nel Cestino.',
    },
    unreadable: 'Non è stato possibile leggere questa immagine.',
    megabytes: (amount) => `${amount} MB`,
    kilobytes: (amount) => `${amount} KB`,
    keys: "I tasti freccia passano all'immagine precedente o successiva; Esc torna a tutte le schermate.",
  },

  performance: {
    title: 'Prestazioni',
    loading: 'Lettura dei dati del gioco',
    failed: "Non è stato possibile leggere l'analisi delle prestazioni.",
    tryAgain: 'Riprova',
    notInstalled:
      "Installare prima il modpack dalla pagina Home. Un'analisi delle prestazioni registra il gioco mentre è in esecuzione.",
    lead: "Un'analisi delle prestazioni registra processore, scheda grafica e memoria mentre si gioca normalmente, poi indica cosa limita il frame rate e quale modifica aiuta.",
    kind: 'Tipo',
    kinds: {
      play: 'Gioco normale',
      fixed: 'Test fisso',
    },
    fixedLead:
      'Il test fisso dura un minuto nel gioco. La visuale ruota attorno al giocatore senza limite del frame rate né sincronizzazione verticale, così i risultati ottenuti nello stesso luogo si possono confrontare, ad esempio prima e dopo una modifica delle impostazioni.',
    fixedRunning:
      'Il gioco è in esecuzione. Il test fisso inizia quando la finestra del gioco è in primo piano senza menu aperti. Muoversi, subire danni o aprire un menu lo interrompe.',
    fixedWaiting:
      'In attesa della finestra del gioco. Il test inizia quando è in primo piano senza menu aperti.',
    fixedNote:
      'Muoversi, subire danni o aprire un menu nel gioco interrompe il test senza risultato.',
    length: 'Durata',
    minutes: (n) => plural(n, '1 minuto', `${n} minuti`),
    gameRunning:
      "Il gioco è in esecuzione. Durante l'analisi, giocare normalmente in un luogo movimentato: una base, un villaggio, un combattimento. L'app può restare dietro al gioco.",
    gameClosed: "Avviare prima il gioco: l'analisi lo registra mentre è in esecuzione.",
    gameUnknown:
      "L'app non riesce a determinare se il gioco è in esecuzione. In caso contrario, avviarlo prima.",
    start: "Avvia l'analisi",
    starting: 'Avvio in corso',
    problems: {
      'game-not-running':
        "Il gioco non è in esecuzione con il modpack. Avviare il gioco, poi l'analisi.",
      'cant-measure':
        "Questo computer non ha fornito dati sull'esecuzione del gioco, quindi l'analisi non ha potuto registrarlo. I dettagli sono nel log dell'app.",
      'not-installed': 'Il modpack non è installato in questa cartella del gioco.',
      busy: "È già in corso un'analisi.",
      'too-short':
        "L'analisi si è conclusa prima di raccogliere mezzo minuto di misurazioni, quindi non ha un risultato.",
      'test-needs-mod':
        'Il gioco in esecuzione non ha il test fisso. È incluso nella versione più recente del mod CosmioCraft del modpack: aggiornare il modpack, poi riavviare il gioco.',
      'test-stopped':
        'Il test fisso non ha un risultato: la finestra del gioco non era in primo piano, si è aperto un menu, oppure il giocatore si è mosso o ha subito danni.',
    },
    recording: 'Registrazione in corso',
    elapsed: (done, total) => `${done} di ${total}`,
    recordingNote:
      "Il risultato compare al termine dell'analisi. La chiusura del gioco la conclude in anticipo, con i dati registrati fino a quel momento.",
    now: 'Ora',
    stop: "Interrompi l'analisi",
    stopping: 'Interruzione in corso',
    thread: 'Processore (il thread del gioco con più carico)',
    graphics: 'Scheda grafica',
    gameMemory: 'Memoria del gioco in uso',
    renderThread: 'Processore (il thread di rendering del gioco)',
    javaHeap: 'Memoria del gioco in uso (heap Java)',
    frameRate: 'Frame rate',
    fps: (fps) => `${fps} FPS`,
    fpsRange: (average, lowest) => `media ${average}, minimo ${lowest}`,
    computerMemory: 'Memoria del computer in uso',
    notRead: 'Dato non fornito da questo computer',
    readFailed: 'Lettura non riuscita',
    graphicsEstimated: 'Scheda grafica (stima in base ai frame del gioco)',
    diskReads: 'Memoria riletta dal disco',
    mbPerSecond: (mb) => `${mb} MB/s`,
    clock: 'Velocità del processore (quota della velocità nominale)',
    waiting: 'Prima misurazione tra un istante',
    gb: (amount) => `${amount} GB`,
    gbOf: (used, total) => `${used} GB su ${total} GB`,
    limits: {
      processor: 'Il processore limita il frame rate',
      graphics: 'La scheda grafica limita il frame rate',
      'processor-or-graphics': 'Il processore o la scheda grafica limita il frame rate',
      'computer-memory': 'Il computer resta a corto di memoria',
      freezes: 'Il gioco si è bloccato',
      'frame-limit': 'Il gioco raggiunge il frame rate massimo consentito dalle sue impostazioni',
      none: 'Nessun componente ha lavorato al limite',
    },
    why: {
      processor: (share) =>
        `Per ${il(share)} dell'analisi, il thread del gioco con più carico ha tenuto un core del processore completamente occupato: il gioco ha dovuto attendere il processore.`,
      graphicsAverage: (average) => `La scheda grafica ha avuto un utilizzo medio ${del(average)}.`,
      graphics: (share) =>
        `Per ${il(share)} dell'analisi, la scheda grafica è stata al 90% o più: il gioco ha dovuto attenderla.`,
      threadAverage: (average) =>
        `Il thread del gioco con più carico ha usato in media ${il(average)} di un core del processore.`,
      processorOrGraphics: (share) =>
        `Per ${il(share)} dell'analisi, il thread del gioco con più carico ha tenuto un core del processore completamente occupato. Questo computer non indica l'utilizzo della sua scheda grafica, e una scheda grafica sotto pieno carico appare allo stesso modo dal lato del processore.`,
      memory: (share) =>
        `Per ${il(share)} dell'analisi, il computer aveva poca memoria libera. In questi casi sposta parte della memoria sul disco, e questo provoca scatti nel gioco.`,
      none: 'Nessun componente è rimasto al limite a lungo. Il frame rate era determinato dal limite del frame rate o dalla sincronizzazione verticale nelle Impostazioni grafiche, oppure il computer aveva risorse in eccesso.',
      noneMeasured:
        'Nessun componente è rimasto al limite a lungo e non è stato registrato alcun blocco prolungato.',
      frameLimit: (share, fps) =>
        `Per ${il(share)} dell'analisi, il gioco è andato a ${fps} FPS, il limite del frame rate impostato nelle Impostazioni grafiche.`,
      vsync: (share, fps) =>
        `Per ${il(share)} dell'analisi, il gioco è andato a ${fps} FPS, la frequenza dello schermo: la sincronizzazione verticale nelle Impostazioni grafiche non consente di più.`,
      freezes: (count, total, longest) =>
        plural(
          count,
          `L'immagine è rimasta ferma una volta, per ${longest} s.`,
          `L'immagine è rimasta ferma ${count} volte, per ${total} s in totale e ${longest} s al massimo.`,
        ),
      slowest: (low, ms) =>
        `L'1% più lento dei frame è andato a ${low} FPS; il frame più lento ha richiesto ${ms} ms.`,
      fixedTest: (average, low) =>
        `Il test fisso ha avuto una media di ${average} FPS; l'1% più lento dei frame è andato a ${low} FPS.`,
      fixedBefore: (average, when) =>
        `Il test fisso precedente nello stesso luogo, ${when}, aveva avuto una media di ${average} FPS.`,
      renderProcessor: (share) =>
        `Per ${il(share)} dell'analisi, il thread di rendering del gioco ha tenuto un core del processore completamente occupato: il gioco ha dovuto attendere il processore.`,
      renderThreadAverage: (average) =>
        `Il thread di rendering del gioco ha usato in media ${il(average)} di un core del processore.`,
      renderProcessorOrGraphics: (share) =>
        `Per ${il(share)} dell'analisi, il thread di rendering del gioco ha tenuto un core del processore completamente occupato. Questo computer non indica l'utilizzo della sua scheda grafica, e una scheda grafica sotto pieno carico appare allo stesso modo dal lato del processore.`,
      frameRate: (average, lowest) =>
        `Il frame rate medio è stato di ${average} FPS; i 2 secondi più lenti sono andati a ${lowest} FPS.`,
    },
    freezeCauses: {
      memory: 'memoria del computer esaurita',
      paused: 'computer sospeso o in pausa',
      'garbage-collection': 'pulizia della memoria di Java',
      window: 'sistema delle finestre',
      'graphics-driver': 'driver grafico',
      waiting: "attesa di un'altra attività",
      loading: 'caricamento del mondo',
      game: 'codice del gioco',
    },
    freezeWhy: {
      memory:
        'Il computer non aveva quasi più memoria libera e ne ha spostata una parte sul disco. Chiudere gli altri programmi ne lascia di più al gioco.',
      paused:
        "L'intero computer si è fermato, come quando entra in sospensione. Le impostazioni di alimentazione del sistema stabiliscono quando avviene.",
      'garbage-collection':
        'La maggior parte di questo tempo è andata alla pulizia della memoria del gioco da parte di Java.',
      window:
        'Per la maggior parte di questo tempo il gioco ha atteso il sistema delle finestre, come quando si sposta una finestra o cambia uno schermo.',
      'graphics-driver':
        'Per la maggior parte di questo tempo il gioco ha atteso il driver grafico. Un driver più recente del produttore della scheda grafica può aiutare.',
      waiting:
        "Per la maggior parte di questo tempo il gioco ha atteso un'altra delle proprie attività.",
      loading: 'Per la maggior parte di questo tempo il gioco stava caricando il mondo.',
      game: 'Per la maggior parte di questo tempo il gioco era occupato con il proprio codice.',
    },
    freezeMod: (mod) => `Mod più probabilmente coinvolto: ${mod}.`,
    freezes: 'Blocchi',
    freezesTotal: (count, seconds) =>
      plural(count, `1, ${seconds} s`, `${count}, ${seconds} s in totale`),
    noFreezes: 'Nessuno',
    freezeLength: (seconds) => `${seconds} s`,
    found: {
      title: 'Rilevato inoltre',
      freezes: (count, total, cause) =>
        plural(
          count,
          `1 blocco di ${total} s, causa: ${cause}`,
          `${count} blocchi, ${total} s in totale, causa principale: ${cause}`,
        ),
      slow: (seconds) =>
        `${seconds} s molto al di sotto del frame rate abituale, senza alcun componente al limite`,
      slowPart: (seconds, part) =>
        `${seconds} s molto al di sotto del frame rate abituale, causa principale: ${part}`,
      slowParts: {
        processor: 'processore',
        graphics: 'scheda grafica',
        'computer-memory': 'memoria del computer',
        'garbage-collection': 'pulizia della memoria di Java',
      },
      memoryLeft: (gb) => `Memoria libera del computer scesa a ${gb} GB`,
      strongerCard: (used, other) =>
        `Il gioco usa ${used} e non ${other}. Le impostazioni grafiche del sistema stabiliscono la scheda per ogni programma.`,
      battery:
        'Il computer funzionava a batteria, il che rallenta il processore e la scheda grafica',
      clock: (percent) =>
        `Velocità del processore sotto carico scesa fino a ${percent} di quella nominale: calore o una modalità di risparmio energetico`,
      serverTick: (ms) =>
        `Tick del server fino a ${ms} ms in media: oltre 50 ms, è il mondo stesso a rallentare`,
    },
    fixLevel: {
      low: 'Il livello grafico Basso riduce la visibilità a 6 chunk e disattiva nuvole, ombre e illuminazione uniforme, così resta meno lavoro per ogni frame.',
      medium:
        'Il livello grafico Medio riduce la visibilità a 10 chunk e mostra nuvole piatte, così resta meno lavoro per ogni frame.',
      high: 'Il livello grafico Alto disegna più elementi in ogni frame.',
    },
    fixClose: 'Chiudere prima il gioco: la modifica ha effetto al prossimo avvio.',
    alreadyLow:
      'Il livello grafico è già Basso. Chiudere gli altri programmi che usano il processore o la scheda grafica lascia più risorse al gioco.',
    shaders: [
      'Se gli shader sono attivi, disattivarli nel gioco è ciò che aiuta di più. Il tasto è indicato nella pagina ',
      { page: 'controls', text: 'Comandi' },
      '.',
    ],
    memoryHas: (gameGb, computerGb) =>
      `Il gioco ha ${gameGb} GB dei ${computerGb} GB di questo computer.`,
    memoryLeaves: (gb) => `Con ${gb} GB resta più memoria per il sistema e gli altri programmi.`,
    memoryFull: (gameGb) =>
      `Il gioco ha usato quasi tutti i suoi ${gameGb} GB, quindi Java ha dovuto liberare spesso la memoria.`,
    memoryMore: (gb) => `${gb} GB sono adatti a questo computer e lasciano più spazio a Java.`,
    closePrograms:
      'Chiudere gli altri programmi, come il browser web, lascia più memoria al gioco.',
    apply: (level) => `Applica il livello ${level}`,
    giveMemory: (gb) => `Assegna ${gb} GB al gioco`,
    applied: 'Salvato. Le modifiche hanno effetto al prossimo avvio del gioco.',
    newCheck: 'Nuova analisi',
    readings: 'Misurazioni',
    readingsCount: (minutes, seconds) =>
      plural(seconds, `${minutes}, una al secondo`, `${minutes}, una ogni ${seconds} secondi`),
    lengthSeconds: (minutes, seconds) => `${minutes} min ${seconds} s`,
    average: (average, peak) => `media ${average}, picco ${peak}`,
    at: (time, value) => `al minuto ${time}: ${value}`,
    noFigures: 'nessun dato dal gioco',
    gaps: {
      'not-focused': 'gioco in secondo piano',
      'screen-open': 'menu aperto',
      'no-world': 'non in un mondo',
    },
    saveReport: 'Salva il report',
    saving: 'Salvataggio',
    saved: {
      desktop: 'Salvato sul Desktop come',
      downloads: 'Salvato nella cartella Download come',
    },
    showReport: 'Mostra nella cartella',
    separator: ', ',
    sentences: (parts) => parts.join(' '),
    foot: (span, facts) => `${span}. ${facts}.`,
    span: (from, to) => `${from} fino alle ${to}`,
    pack: (version) => `CosmioCraft ${version}`,
    level: (level) => `livello grafico ${level}`,
    customLevel: 'impostazioni grafiche personalizzate',
    memoryOf: (gameGb, computerGb) => `${gameGb} GB su ${computerGb} GB`,
    computerMemoryOnly: (gb) => `${gb} GB di memoria`,
    threads: (n) => plural(n, '1 thread del processore', `${n} thread del processore`),
    endedEarly: 'conclusa in anticipo',
    renderDistance: (chunks) => plural(chunks, 'visibilità 1 chunk', `visibilità ${chunks} chunk`),
    cap: {
      limit: (fps) => `limite ${fps} FPS`,
      vsync: (fps) => `sincronizzazione verticale a ${fps} FPS`,
    },
    noCap: 'nessun limite del frame rate',
    shadersOn: 'shader attivi',
    earlier: 'Analisi precedenti',
    show: 'Mostra',
    back: 'Indietro',
    view: 'Mostra',
    views: { sessions: 'Sessioni di gioco', check: 'Analisi delle prestazioni' },
    sessions: {
      failed: 'Non è stato possibile leggere le sessioni di gioco.',
      title: 'Sessioni recenti',
      note: "I dati sui frame contano solo il tempo trascorso in un mondo, con la finestra del gioco in primo piano e nessun menu aperto. La memoria è l'heap Java.",
      empty:
        "Ancora nessuna sessione di gioco registrata. Il mod CosmioCraft del modpack registra ogni sessione, dall'avvio del gioco all'uscita.",
      columns: {
        session: 'Sessione',
        fps: 'FPS medi',
        low: 'FPS 1% low',
        slowest: 'Frame più lento',
        freezes: 'Blocchi',
        memory: 'Picco di memoria',
        join: 'Tempo di ingresso',
        tick: 'Tick del server',
      },
      length: (hours, minutes) =>
        hours === 0
          ? minutes === 0
            ? 'meno di 1 min'
            : `${minutes} min`
          : `${hours} h ${minutes} min`,
      saveNewest: "Salva l'ultima sessione",
      running: 'In esecuzione',
      stopped: (place) => `Interrotta ${place}`,
      stoppedUnknown: 'Non chiusa normalmente',
      ms: (ms) => `${ms} ms`,
      seconds: (seconds) => `${seconds} s`,
      gbOf: (used, max) => `${used} GB su ${max} GB`,
      freezes: (count, seconds) => (count === 0 ? '0' : `${count} (${seconds} s)`),
    },
    live: {
      waiting: 'I dati del gioco compaiono al termine del caricamento.',
      withoutMod:
        'Il gioco in esecuzione non invia dati: è avviato senza il mod CosmioCraft del modpack.',
      slowest: (fps, ms) => `${fps} FPS, frame più lento ${ms} ms`,
      ago: (time, value) => `${time} fa: ${value}`,
      noFrames: 'Nessun frame contato',
      gameMemory: 'Memoria del gioco',
      renderThread: 'Thread di rendering',
      ofCore: (percent) => `${percent} di un core`,
      processor: 'Processore',
      ofAll: (percent) => `${percent} di tutti i core`,
      serverTick: 'Tick del server',
      notCounted: {
        'not-focused':
          'I frame non vengono contati mentre la finestra del gioco è in secondo piano.',
        'screen-open': 'I frame non vengono contati mentre è aperto un menu o una schermata.',
        'no-world': 'I frame vengono contati solo in un mondo.',
      },
    },
  },

  server: {
    heading: 'Server',
    askAddress: "Inserire l'indirizzo del server, fornito dall'amministratore del server.",
    addressLabel: 'Indirizzo del server',
    save: 'Salva',
    cancel: 'Annulla',
    change: 'Cambia',
    checkAgain: 'Controlla di nuovo',
    checking: 'Controllo in corso',
    invalid: 'Indirizzo del server non valido. Esempi: play.example.com, 203.0.113.5:25565.',
    saveFailed: "Non è stato possibile salvare l'indirizzo. Riprovare.",
    checkFailed: 'Non è stato possibile controllare lo stato del server. Riprovare.',
    online: (n) =>
      n === 0
        ? 'Online, nessun giocatore'
        : plural(n, 'Online, 1 giocatore', `Online, ${n} giocatori`),
    morePlayers: (n) => `e altri ${n}`,
    problem: {
      'not-found':
        "L'indirizzo non porta a nessun server. Verificare che non contenga errori di battitura.",
      'no-answer': 'Nessuna risposta. Il server potrebbe essere in fase di riavvio.',
      refused: "Offline. L'host è raggiungibile, ma il server non è in esecuzione.",
      'bad-reply': "L'indirizzo ha risposto, ma non come un server di Minecraft.",
    },
    maintenance: 'In manutenzione. Potrebbe non essere possibile entrare fino alla fine.',
    restart: (when) => `Riavvio previsto: ${when}`,
    day: (day) => `Giorno ${day} nel mondo`,
    voice: {
      checking: 'Chat vocale: controllo in corso',
      failed: 'Chat vocale: non è stato possibile leggere le impostazioni.',
      notInstalled: 'Chat vocale: Simple Voice Chat non è installato.',
      disabled: 'Chat vocale: disattivata nelle sue impostazioni.',
      connected: "Chat vocale: connessa nell'ultima sessione di gioco.",
      noAnswer: "Chat vocale: nessuna risposta dal server nell'ultima sessione di gioco.",
      noAnswerHint:
        "Di solito significa che la porta UDP del server per la voce è chiusa. Solo l'amministratore del server può aprirla.",
      notTried: "Chat vocale: nessuna connessione nell'ultima sessione di gioco.",
      pushToTalk: (key) => `Tasto per parlare: ${key}`,
      noKey: 'Tasto per parlare: nessun tasto assegnato',
      voiceActivated: 'Attivazione vocale',
    },
  },
};
