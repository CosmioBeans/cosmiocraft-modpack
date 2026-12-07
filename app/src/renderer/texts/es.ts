// Every text a player sees, in Spanish as spoken in Argentina (with vos).
import type { Texts } from './en.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const list = (names: string[]) => new Intl.ListFormat('es', { type: 'conjunction' }).format(names);
/** Whole megabytes, at least 1: a size the screen can't read shows as 1 MB, never as NaN. */
const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1024 / 1024) || 1);

const launcher: Texts['launcher'] = {
  official: 'el Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: 'tu launcher',
};

export const es: Texts = {
  languageName: 'Español',
  startFailed: 'CosmioCraft no pudo arrancar. Cerralo y volvé a abrirlo.',

  nav: {
    label: 'Páginas',
    home: 'Inicio',
    controls: 'Controles',
    extras: 'Extras y gráficos',
    settings: 'Configuración',
    help: 'Ayuda',
  },

  problems: {
    'game-running':
      'Primero cerrá Minecraft. El juego guarda su propia configuración al cerrarse, encima de cualquier cambio.',
    'launcher-running':
      'Primero cerrá el launcher. Guarda su propia configuración al cerrarse, encima de cualquier cambio.',
    busy: 'Esperá a que termine la instalación o actualización que está en curso.',
    'not-installed': 'El pack no está instalado en esta carpeta del juego.',
    offline: 'No se pudo llegar a GitHub. Revisá la conexión a internet y probá de nuevo.',
    damaged: 'Una descarga llegó dañada todas las veces. Probá de nuevo más tarde.',
    'read-only': 'No se puede cambiar la carpeta del juego. Fijate que no sea de solo lectura.',
    'disk-full': 'El disco está lleno. Liberá espacio y probá de nuevo.',
    disk: 'No se pudo cambiar un archivo de la carpeta del juego. Probá de nuevo.',
    cancelled: 'Se detuvo. No se cambió nada.',
    'no-minecraft-folder':
      'Minecraft todavía no se abrió en esta computadora. Abrí el launcher una vez, iniciá sesión y probá de nuevo.',
    'launcher-not-set-up':
      'El Minecraft Launcher todavía no terminó de prepararse. Abrilo una vez, iniciá sesión, cerralo y probá de nuevo.',
    'launcher-file':
      'No se pudo leer o cambiar la lista de instalaciones del launcher. Cerrá el launcher y probá de nuevo.',
    'missing-requirement': 'Un extra que elegiste necesita otro. Elegí los dos, o ninguno.',
    'not-enough-space': 'El disco está muy lleno para el pack. Liberá espacio y probá de nuevo.',
    'java-download':
      'No se pudo descargar Java 21, que necesita el instalador de NeoForge. Revisá la conexión a internet y probá de nuevo.',
    neoforge:
      'Falló el instalador de NeoForge. Probá de nuevo, y si sigue pasando, hacé un informe de problemas en Ayuda.',
    'shared-folder':
      'La carpeta del juego también tiene los archivos propios de Minecraft, así que no se puede apartar. Usá Revisar y reparar en Ayuda.',
    'reinstall-stuck':
      'La reinstalación falló y la carpeta vieja del juego no pudo volver a su lugar. No se perdió nada: está en la lista de abajo.',
    'reinstall-copy-back':
      'El pack quedó instalado de cero, pero algunas de tus cosas no se pudieron copiar de vuelta. Siguen todas en la carpeta vieja del juego, en la lista de abajo.',
    unknown:
      'Algo salió mal. Probá de nuevo, y si sigue pasando, hacé un informe del problema en Ayuda.',
  },

  sidebar: {
    language: 'Idioma',
    packVersion: (version) => `Pack ${version}`,
    appVersion: (version) => `App ${version}`,
  },

  appUpdate: {
    ready: (version) => `La app ${version} está lista.`,
    restart: 'Reiniciar para actualizar',
    out: (version) => `La app ${version} ya está disponible.`,
    download: 'Descargarla',
  },

  launcher,

  home: {
    checking: 'Revisando tu pack',
    failed: 'No se pudo revisar tu pack',
    failedLead: 'Algo salió mal al leer la carpeta del juego.',
    tryAgain: 'Probar de nuevo',
    title: {
      ready: 'Listo para jugar',
      update: 'Primero actualizá',
      'not-installed': 'Todavía no está instalado',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} está instalado. Para jugar, iniciá su instancia en tu launcher.`
        : `CosmioCraft ${version} está instalado. Para jugar, abrí ${launcher[name ?? 'official']}, elegí CosmioCraft y tocá Jugar.`,
    updateLead: (installed, latest) =>
      `Salió CosmioCraft ${latest} y vos tenés ${installed}. El servidor puede rechazar un pack más viejo.`,
    notInstalledLead:
      'El pack va en el launcher que ya usás. Tarda unos minutos, y tus mundos y tu configuración no se tocan.',
    setUp: 'Instalarlo',
    updateNow: 'Actualizar ahora',
    crashed: 'Tu última partida se cerró sola.',
    seeWhy: 'Ver qué hacer',
    offline: 'No se pudo conectar con GitHub, así que puede haber un pack más nuevo.',
    noRelease: 'GitHub todavía no tiene ninguna versión del pack.',
    whatsNew: (version) => `Novedades de ${version}`,
    moreChanges: (n) =>
      plural(
        n,
        '1 cambio más en la página de la versión',
        `${n} cambios más en la página de la versión`,
      ),
    allReleases: 'Todas las versiones',
  },

  controls: {
    title: 'Controles',
    loading: 'Leyendo tus teclas',
    failed: 'No se pudieron leer tus teclas.',
    tryAgain: 'Probar de nuevo',
    notInstalled: 'El pack trae su propia distribución de teclas. Primero instalalo desde Inicio.',
    noPackData:
      'No se pudo traer la distribución de teclas del pack desde GitHub. Revisá la conexión a internet y probá de nuevo.',
    notPlayed: 'El juego todavía no arrancó con el pack. Estas son las teclas con las que arranca.',
    allPack: 'Todas las teclas son las del pack.',
    yours: (n) =>
      plural(
        n,
        '1 tecla es tuya. El resto son las del pack.',
        `${n} teclas son tuyas. El resto son las del pack.`,
      ),
    clashes: (n) =>
      plural(n, '1 tecla hace dos cosas a la vez.', `${n} teclas hacen dos cosas a la vez.`),
    reset: 'Volver todas las teclas a las del pack',
    resetQuestion:
      'Todas las teclas vuelven a las del pack, también las que cambiaste. Una copia de tu configuración anterior queda en la carpeta backups del juego.',
    resetConfirm: 'Volver a las del pack',
    cancel: 'Cancelar',
    resetDone:
      'Listo. Todas las teclas son las del pack otra vez, desde la próxima vez que arranque el juego.',
    groups: 'Grupos de teclas',
    allGroups: 'Todas las teclas',
    find: 'Buscar una tecla',
    findHint: 'Un nombre, o una tecla como Alt+J',
    count: (n) => plural(n, '1 tecla', `${n} teclas`),
    noMatch: (query) =>
      `Ninguna tecla coincide con "${query}". Probá con parte de un nombre, como "map" o "voice".`,
    notSet: 'Sin asignar',
    packKey: (name) => `La tecla del pack es ${name}.`,
    usePackKey: 'Usar la tecla del pack',
    sameKeyAs: (labels) => `Misma tecla que ${labels.join(', ')}.`,
  },

  install: {
    preparing: 'Viendo qué hay que hacer',
    steps: {
      'pack-data': 'Bajando el pack',
      checking: 'Revisando los archivos',
      java: 'Descargando Java 21',
      neoforge: 'Instalando NeoForge',
      mods: 'Descargando mods',
      settings: 'Preparando teclas y configuración',
      profile: 'Agregando CosmioCraft al launcher',
      moving: 'Apartando archivos viejos',
      removing: 'Quitando archivos',
    },
    filesDone: (done, total) => `${done} de ${total} archivos`,
    bytesDone: (done, total) => `${mb(done)} de ${mb(total)} MB`,
    stop: 'Detener',
    download: (files, bytes) =>
      plural(
        files,
        `1 archivo para descargar, ${mb(bytes)} MB.`,
        `${files} archivos para descargar, ${mb(bytes)} MB.`,
      ),
    nothingToDownload: 'Ya están todos los archivos.',
    javaToo: 'El instalador de NeoForge necesita Java 21, así que también se descarga, unos 50 MB.',
    neoForgeToo: 'NeoForge también se instala en el launcher.',
    moveOld: (n) =>
      plural(
        n,
        '1 archivo viejo del pack pasa a una carpeta de respaldo.',
        `${n} archivos viejos del pack pasan a una carpeta de respaldo.`,
      ),
    foreign: (n) =>
      plural(
        n,
        'Esta carpeta ya tiene 1 archivo de mod. Pasalo antes a una carpeta de respaldo, así el juego carga solo el pack.',
        `Esta carpeta ya tiene ${n} archivos de mods. Pasalos antes a una carpeta de respaldo, así el juego carga solo el pack.`,
      ),
    newExtras: 'El pack tiene mods opcionales nuevos. ¿Agregás alguno?',
    extras: 'Mods opcionales',
    needs: (names) => `Necesita ${list(names)}.`,
    noLauncherFolder:
      'Minecraft todavía no se abrió en esta computadora. Abrí el launcher una vez e iniciá sesión, y después volvé.',
    launcherNotSetUp:
      'El Minecraft Launcher todavía no terminó de prepararse. Abrilo una vez, iniciá sesión y cerralo, y después volvé.',
    missing: (names) => `${list(names)} necesita otro mod opcional. Elegí los dos, o ninguno.`,
    space: (need, free) =>
      `El pack necesita ${mb(need)} MB en este disco, y hay ${mb(free)} MB libres.`,
    start: {
      install: 'Instalar',
      update: 'Actualizar',
      repair: 'Reparar',
    },
    cancel: 'Cancelar',
    tryAgain: 'Probar de nuevo',
    installed: (version) => `CosmioCraft ${version} está instalado.`,
    updated: (version) => `Actualizado a CosmioCraft ${version}.`,
    repaired: (n) =>
      n === 0
        ? 'Todos los archivos del pack estaban bien. No hubo que arreglar nada.'
        : plural(
            n,
            'Se repuso 1 archivo que faltaba o estaba dañado.',
            `Se repusieron ${n} archivos que faltaban o estaban dañados.`,
          ),
    extrasDone: 'Guardado. Los mods opcionales cambian la próxima vez que arranque el juego.',
    theirs: (n) =>
      plural(n, 'Se dejó en su lugar 1 mod tuyo.', `Se dejaron en su lugar ${n} mods tuyos.`),
  },

  setup: {
    steps: { launcher: 'Tu launcher', server: 'El servidor', install: 'Instalar' },
    stepsLabel: 'Preparando',
    looking: 'Buscando launchers',
    launcherTitle: '¿Dónde jugás Minecraft?',
    launcherLead:
      'CosmioCraft pone el pack en el launcher que ya usás. Seguís iniciando sesión y apretando Jugar ahí.',
    launcherLabel: 'Launcher',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Otro launcher',
    },
    foundAt: (folder) => `Encontrado. Carpeta del juego: ${folder}`,
    found: 'Está en esta computadora',
    notFound: 'No está en esta computadora',
    otherDetail:
      'Prism, CurseForge, MultiMC u otro: elegí la carpeta de su instancia, y CosmioCraft la llena con el pack.',
    noneFound: {
      before:
        'No se encontró ningún launcher en esta computadora. Instalá el Minecraft Launcher desde ',
      link: 'minecraft.net',
      after: ' y volvé, o elegí la carpeta de otro launcher.',
    },
    notThere: (name) => `${name} no está en esta computadora. Instalalo primero, o elegí otro.`,
    ownProfile:
      'El pack tiene su propio perfil o instancia. Tus otros mundos, packs y configuración quedan como están.',
    pickFolder: 'Elegir la carpeta de la instancia',
    pickAnother: 'Elegir otra carpeta',
    picked: (folder) => `El pack va en ${folder}`,
    instances: 'O usá una instancia que está en esta computadora:',
    folderProblems: {
      'not-found': 'Esa carpeta no existe.',
      'not-a-folder': 'Eso es un archivo, no una carpeta.',
      'not-absolute': 'Esa no es la ruta completa de una carpeta.',
      empty: 'No se eligió ninguna carpeta.',
    },
    needFolder: 'Primero elegí la carpeta de la instancia.',
    continue: 'Continuar',
    back: 'Volver',
    serverTitle: 'El servidor',
    serverSet: (address) => `Inicio muestra si ${address} está en línea.`,
    skip: 'Saltear por ahora',
    installTitle: 'Instalar',
    installLead: 'Elegí los mods opcionales que quieras y después instalá. Tarda unos minutos.',
    goHome: 'Ir a Inicio',
  },

  extras: {
    title: 'Extras y gráficos',
    loading: 'Leyendo tu configuración de video',
    failed: 'No se pudo leer tu configuración de video.',
    tryAgain: 'Probar de nuevo',
    notInstalled: 'Primero instalá el pack desde Inicio. Después elegí acá cuánto dibuja el juego.',
    graphics: 'Gráficos',
    level: 'Nivel de gráficos',
    levels: { low: 'Bajo', medium: 'Medio', high: 'Alto' },
    levelNotes: {
      low: 'Para notebooks viejas: poca distancia, hojas planas, sin nubes ni sombras.',
      medium:
        'Para la mayoría de las computadoras: todo lo que muestra el servidor, con cuadros por segundo estables.',
      high: 'Para computadoras gamer: mucha distancia, nubes en 3D y todos los efectos.',
    },
    ownMix:
      'Tu configuración de video es una mezcla propia. Elegir un nivel reemplaza la distancia de renderizado, las hojas, las partículas, las sombras, las nubes y la iluminación.',
    suits: (level) =>
      `${level} va bien con esta computadora. Cada opción se puede seguir cambiando en la configuración de video del juego.`,
    apply: 'Aplicar',
    undo: 'Deshacer',
    saving: 'Guardando',
    saved: 'Guardado. Se nota la próxima vez que arranque el juego.',
    mods: 'Mods opcionales',
    modsFailed: 'No se pudieron leer los mods opcionales.',
    modsOffline:
      'No se pudo bajar de GitHub la lista de mods opcionales del pack. Revisá la conexión a internet.',
    applyMods: (n) => plural(n, 'Aplicar 1 cambio', `Aplicar ${n} cambios`),
  },

  settings: {
    title: 'Configuración',
    game: 'Juego',
    launcher: 'Launcher',
    launcherNames: {
      official: 'Minecraft Launcher, instalación "CosmioCraft"',
      sklauncher: 'SKlauncher, perfil "CosmioCraft"',
      other: 'Otro launcher, con su propia instancia CosmioCraft',
    },
    noLauncher: 'Todavía no elegiste. Al instalar el pack te lo pregunta.',
    gameFolder: 'Carpeta del juego',
    noGameFolder: 'Todavía no hay. Al instalar el pack se crea una.',
    openFolder: 'Abrir carpeta',
    opened: {
      windows: 'Se abrió en el Explorador de archivos.',
      mac: 'Se abrió en el Finder.',
      linux: 'Se abrió en el administrador de archivos.',
    },
    memory: 'Memoria para el juego',
    memoryLoading: 'Leyendo el launcher',
    gb: (gb) => `${gb} GB`,
    memoryRight: (computerGb) =>
      `Justa para este pack en esta computadora, que tiene ${computerGb} GB.`,
    memoryLow: 'Muy poca para tantos mods: el juego puede trabarse o cerrarse solo.',
    memoryHigh: 'Más de la que necesita el pack, y le queda menos al resto de la computadora.',
    memoryElsewhere: (gb, computerGb) =>
      `Configurala en tu launcher, para la instancia CosmioCraft. ${gb} GB van bien con esta computadora, que tiene ${computerGb} GB.`,
    memoryNoProfile:
      'El launcher todavía no tiene una instalación CosmioCraft. Al instalar el pack se crea una.',
    save: 'Guardar',
    saving: 'Guardando',
    undo: 'Deshacer',
    memorySaved: (gb) => `Guardado. El juego tiene ${gb} GB desde la próxima vez que arranque.`,
    server: 'Servidor',
    serverAddress: 'Dirección del servidor',
    noServer: 'Todavía no está. Quien maneja el servidor te la puede decir.',
    change: 'Cambiar',
    app: 'App',
    version: 'Versión',
    fix: 'Arreglar o quitar',
    cleanup: {
      name: 'Limpiar archivos viejos',
      about:
        'Busca lo que dejaron instalaciones anteriores: versiones descargadas, scripts de ayuda, archivos temporales, el viejo menú de PowerShell e instalaciones de más en el launcher.',
      look: 'Buscar archivos',
      looking: 'Buscando',
      nothing: 'No quedó nada de antes.',
      found: (n) =>
        plural(
          n,
          'Las instalaciones anteriores dejaron 1 cosa.',
          `Las instalaciones anteriores dejaron ${n} cosas.`,
        ),
      kinds: {
        'release-download': 'Versión descargada',
        'helper-script': 'Script de ayuda',
        'temp-files': 'Archivos temporales',
        'old-menu': 'Viejo menú de PowerShell',
        'launcher-profile': 'Instalación del launcher',
        'other-game-folder': 'Otra carpeta del juego',
      },
      worlds: (n) => plural(n, 'tiene 1 mundo', `tiene ${n} mundos`),
      folderWarning: 'Una carpeta del juego marcada se va con sus mundos y capturas.',
      move: {
        windows: 'Mandar lo marcado a la Papelera de reciclaje',
        mac: 'Mandar lo marcado a la Papelera',
        linux: 'Mandar lo marcado a la Papelera',
      },
      moving: 'Quitando',
      removed: (n) => plural(n, 'Se quitó 1 cosa.', `Se quitaron ${n} cosas.`),
      failed: (names) =>
        `No se pudo quitar ${list(names)}. Cerrá cualquier programa que lo esté usando y probá de nuevo.`,
    },
    reinstall: {
      name: 'Reinstalar de cero',
      about:
        'Para una instalación que Revisar y reparar no arregla. La carpeta del juego se aparta, el pack se instala de cero y vuelven tus mundos, capturas, configuración y teclas.',
      notInstalled: 'El pack no está instalado, así que no hay nada que reinstalar.',
      sharedFolder:
        'La carpeta del juego también tiene los archivos propios de Minecraft, así que no se puede apartar. Revisar y reparar, en Ayuda, arregla los archivos del pack.',
      start: 'Reinstalar',
      question:
        '¿Reinstalar CosmioCraft de cero? Se vuelven a descargar todos los mods, y tarda unos minutos. Cerrá Minecraft y el launcher antes.',
      confirm: 'Reinstalar',
      cancel: 'Cancelar',
      stop: 'Parar',
      done: (version) => `CosmioCraft ${version} quedó instalado de cero, con tus cosas de vuelta.`,
      checkFirst:
        'La carpeta vieja del juego se queda hasta que juegues una vez y veas que están todos tus mundos.',
      oldFolders: (n) =>
        plural(
          n,
          'Sigue acá una carpeta vieja del juego, de una reinstalación:',
          `Siguen acá ${n} carpetas viejas del juego, de reinstalaciones:`,
        ),
      show: 'Mostrar en la carpeta',
      remove: {
        windows: 'Mandar a la Papelera de reciclaje',
        mac: 'Mandar a la Papelera',
        linux: 'Mandar a la Papelera',
      },
      removing: 'Moviendo',
    },
    uninstall: {
      name: 'Desinstalar CosmioCraft',
      about:
        'Saca el pack de esta computadora: sus mods y su instalación en el launcher. Minecraft, tus otras instalaciones y NeoForge se quedan.',
      notInstalled: 'El pack no está instalado, así que no hay nada que desinstalar.',
      start: 'Desinstalar',
      question:
        '¿Desinstalar CosmioCraft? Tus mundos se quedan en la carpeta del juego, salvo que los borres vos.',
      folderToo: {
        windows:
          'Mandar también toda la carpeta del juego a la Papelera de reciclaje. Tus mundos, capturas y configuración pasan antes a Documentos.',
        mac: 'Mandar también toda la carpeta del juego a la Papelera. Tus mundos, capturas y configuración pasan antes a Documentos.',
        linux:
          'Mandar también toda la carpeta del juego a la Papelera. Tus mundos, capturas y configuración pasan antes a Documentos.',
      },
      confirm: 'Desinstalar',
      cancel: 'Cancelar',
      working: 'Desinstalando',
      done: 'CosmioCraft está desinstalado.',
      worldsStay: 'Tus mundos siguen en la carpeta del juego.',
      keptIn: (path) => `Tus mundos, capturas y configuración están en ${path}.`,
      folderLeft: (path) => `No se pudo quitar la carpeta del juego, así que sigue en ${path}.`,
      modsLeft: (path) => `No se pudieron quitar los mods del pack; están en ${path}.`,
    },
  },

  help: {
    title: 'Ayuda',
    loading: 'Leyendo tu última partida',
    failed: 'No se pudo leer tu última partida.',
    tryAgain: 'Probar de nuevo',
    notInstalled:
      'Cuando el pack esté instalado, esta página explica por qué se cerró el juego apenas pasa.',
    neverPlayed:
      'El juego todavía no arrancó con el pack. Si se cierra solo, esta página explica por qué.',
    normal: 'Tu última partida se cerró bien.',
    running: 'Parece que el juego está abierto ahora.',
    unfinished:
      'Tu última partida terminó sin cerrarse: se colgó y la cerraron, o se apagó la computadora.',
    crashed: 'Tu última partida se cerró sola',
    today: (time) => `Hoy a las ${time}`,
    yesterday: (time) => `Ayer a las ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `Minecraft se quedó sin memoria: el pack necesita más que los ${gb} GB que tenía.`,
      outOfMemoryUnknown: 'Minecraft se quedó sin memoria: el pack necesita más de la que tenía.',
      computerOutOfMemory:
        'La computadora se quedó sin memoria mientras el juego estaba abierto. Cerrá otros programas, como el navegador, antes de jugar.',
      modMissing: (names) =>
        `Faltan mods, o tienen una versión que otro mod no acepta: ${list(names)}.`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? 'NeoForge no pudo cargar los mods.'
          : `NeoForge no pudo cargar ${list(names)}.`,
      modFilesHint:
        'Pasa con un archivo dañado, o con un mod agregado a mano que no va con las versiones del pack.',
      wrongJava: (found, needed) =>
        `El juego arrancó con Java ${found}, pero el pack necesita Java ${needed}.`,
      wrongJavaUnknown: (needed) =>
        `El juego arrancó con el Java equivocado. El pack necesita Java ${needed}.`,
      graphicsDriver: 'El juego se cerró dentro del driver de la placa de video.',
      graphicsDriverNamed: (driver) =>
        `El juego se cerró dentro del driver de la placa de video, en ${driver}.`,
      modError: (names) =>
        names.length === 0 ? 'Un mod tuvo un error.' : `El juego se cerró en ${list(names)}.`,
      modChangeFailed: (names) =>
        names.length === 0
          ? 'Un mod no pudo cambiar el código del juego. Pasa cuando un mod no va con las versiones del pack.'
          : `${list(names)} no pudo cambiar el código del juego. Pasa cuando un mod no va con las versiones del pack.`,
      unknown: 'Lo que escribió el juego no dice por qué.',
    },
    javaFix: {
      official:
        'En el Minecraft Launcher, editá la instalación CosmioCraft, abrí Más opciones y vaciá el campo del ejecutable de Java, así el launcher usa su propio Java.',
      sklauncher:
        'En SKlauncher, abrí la configuración del perfil CosmioCraft y poné Java en automático.',
      other: 'Configurá tu launcher para que use Java 21 en la instancia CosmioCraft.',
    },
    driverFix: {
      nvidia: 'Instalá el driver más nuevo de NVIDIA y reiniciá la computadora.',
      amd: 'Instalá el driver más nuevo de AMD y reiniciá la computadora.',
      intel: 'Instalá el driver más nuevo de Intel y reiniciá la computadora.',
      apple: 'Instalá la actualización de macOS más nueva desde Configuración del Sistema.',
    },
    driverFixUnknown:
      'Instalá el driver más nuevo de la placa de video desde la página de su fabricante y reiniciá la computadora.',
    driverPage: {
      nvidia: 'Página de drivers de NVIDIA',
      amd: 'Página de drivers de AMD',
      intel: 'Página de drivers de Intel',
    },
    memorySuits: (computerGb, gb) =>
      `Esta computadora tiene ${computerGb} GB, así que el juego puede tener ${gb} GB sin problema.`,
    memoryRaised: (gb) => `El juego tiene ${gb} GB ahora, más que cuando se cerró.`,
    memoryAtMost:
      'Ya tenía todo lo que esta computadora puede darle. Cerrá otros programas antes de jugar, o elegí un nivel de gráficos más bajo.',
    memoryInLauncher: (gb) =>
      `Dale ${gb} GB en la configuración de tu launcher para la instancia CosmioCraft.`,
    memoryLess: (gb, computerGb) =>
      `Además, el juego está configurado para tomar ${gb} GB de los ${computerGb} GB de esta computadora.`,
    giveMemory: (gb) => `Darle ${gb} GB al juego`,
    memoryDone: (gb) => `Listo. El juego tiene ${gb} GB desde la próxima vez que arranque.`,
    sendReport:
      'Si vuelve a pasar, hacé un informe de problemas acá abajo y mandáselo a quien maneja el servidor.',
    showDetails: 'Ver lo que escribió el juego',
    hideDetails: 'Ocultar lo que escribió el juego',
    from: (file) => `De ${file}`,
    tools: 'Herramientas',
    repairHint:
      'Revisar y reparar, acá abajo, repone cualquier archivo del pack que falte o esté dañado.',
    repair: {
      heading: 'Revisar y reparar',
      about:
        'Revisa cada archivo del pack y la instalación del launcher, y repone lo que falte o esté dañado.',
      start: 'Revisar y reparar',
    },
    report: {
      heading: 'Informe de problemas',
      about:
        'Un archivo con tus registros, informes de errores y datos del pack, para mandarle a quien maneja el servidor. Tu token de inicio de sesión, tu nombre de usuario y los nombres de tus carpetas se sacan.',
      make: 'Hacer un informe',
      making: 'Haciendo el informe',
      saved: {
        desktop: 'Guardado en tu Escritorio como',
        downloads: 'Guardado en tu carpeta de Descargas como',
      },
      show: 'Mostrar en la carpeta',
    },
    common: {
      heading: 'Problemas comunes',
      wontStart: {
        question: 'El juego no arranca',
        answer:
          'Si se cierra mientras carga, esta página explica por qué apenas pasa. Si no explica nada, usá Revisar y reparar, más arriba: repone cualquier archivo del pack que falte o esté dañado. Si eso no alcanza, hacé un informe de problemas y mandáselo a quien maneja el servidor.',
      },
      cantJoin: {
        question: 'No puedo entrar al servidor',
        answer: [
          { page: 'home', text: 'Inicio' },
          ' muestra si el servidor está en línea y si hay un pack más nuevo. Un mensaje en el juego sobre mods o versiones que no coinciden quiere decir que tu pack está desactualizado. Si el servidor no responde, puede estar reiniciándose.',
        ],
      },
      slow: {
        question: 'Anda lento o se traba',
        answer: (gb) => [
          'Elegí Bajo o Medio en ',
          { page: 'extras', text: 'Extras y gráficos' },
          `. Si el juego tiene menos de ${gb} GB de memoria, dale más en `,
          { page: 'settings', text: 'Configuración' },
          '.',
        ],
      },
      crosshair: {
        question: 'Hay un símbolo trabado al lado de la mira',
        answer: (key) =>
          `Es el bloqueo de rotación de Quark: mientras está activo, cada bloque que ponés mira para el mismo lado. ${key} lo activa y lo desactiva.`,
        noKey: [
          'Es el bloqueo de rotación de Quark: mientras está activo, cada bloque que ponés mira para el mismo lado. Ahora no tiene tecla. En ',
          { page: 'controls', text: 'Controles' },
          ', usá la tecla del pack para esa acción y después apretala.',
        ],
      },
      looks: {
        question: 'El juego de repente se ve distinto',
        answer: (key) =>
          `${key} activa y desactiva los shaders de Iris. Apretá ${key} de nuevo para volver.`,
      },
    },
  },

  server: {
    heading: 'El servidor',
    askAddress: 'Escribí su dirección una sola vez. Quien maneja el servidor te la puede pasar.',
    addressLabel: 'Dirección del servidor',
    save: 'Guardar',
    cancel: 'Cancelar',
    change: 'Cambiar',
    checkAgain: 'Volver a revisar',
    checking: 'Revisando',
    invalid:
      'Eso no es una dirección de servidor. Una se parece a play.example.com o 203.0.113.5:25565.',
    saveFailed: 'No se pudo guardar la dirección. Probá de nuevo.',
    checkFailed: 'No se pudo revisar el servidor. Probá de nuevo.',
    online: (n) =>
      n === 0
        ? 'En línea, no hay nadie jugando'
        : plural(n, 'En línea, 1 jugando', `En línea, ${n} jugando`),
    morePlayers: (n) => `y ${n} más`,
    problem: {
      'not-found': 'Esa dirección no lleva a ningún servidor. Fijate si está bien escrita.',
      'no-answer': 'No responde. Puede estar reiniciándose.',
      refused: 'Apagado. La computadora está, pero el servidor no está funcionando.',
      'bad-reply': 'Respondió algo, pero no es un servidor de Minecraft.',
    },
  },
};
