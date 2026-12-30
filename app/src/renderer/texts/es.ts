// Every text a player sees, in Argentine Spanish (es-AR), as en.ts has them in English.
// Register: neutral and technical, as en.ts. Instructions in the infinitive ("Cerrar el launcher y volver a
// intentar"), descriptions with impersonal "se"; where a direct instruction can't be avoided, vos (cerrá, abrí,
// elegí), never tú or usted. No "tu" or "tus": "la configuración", not "tu configuración".
// Game terms follow Minecraft's es_ar.json: the Controls screen names below, "Opciones de gráficos",
// "distancia de renderizado". Argentine words: "computadora", "placa de video", "acá".
// Glossary (keep later texts consistent with it):
//   pack: el pack (the modpack; players say it so) ... mod: el mod, los mods ... launcher: el launcher
//   world: el mundo ... server: el servidor ... game folder: la carpeta del juego ... key: la tecla
//   key layout: la distribución de teclas ... optional mods: los mods opcionales ... computer: la computadora
//   game session: la sesión de juego ... crash: cierre inesperado ("se cerró inesperadamente")
//   graphics driver: el controlador de video ... Video Settings: Opciones de gráficos (the game's screen)
//   to start (the game): iniciar; to press (a key): presionar ... Retry: Reintentar (button), volver a intentar
//   problem report: el informe de problemas ... Check and repair: Revisar y reparar
//   the server operator: el administrador del servidor ... Recycle Bin: la Papelera de reciclaje
//   quest: la misión ... quest book: el libro de misiones ... screenshot: la captura (de pantalla)
//   performance check: el análisis (de rendimiento) ... readings: las lecturas ... frame rate: tasa de fotogramas
//   backup: la copia de seguridad (as the server dashboard) ... log: el registro ... app: la aplicación
//   to turn on/off: activar/desactivar ... to upload: subir
import type { Texts } from './en.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const list = (names: string[]) =>
  new Intl.ListFormat('es-AR', { type: 'conjunction' }).format(names);
/** Whole megabytes, at least 1: a size the screen can't read shows as 1 MB, never as NaN. */
const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1024 / 1024) || 1);

const launcher: Texts['launcher'] = {
  official: 'el Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: 'el launcher',
};

/** Los mismos nombres al comienzo de una oración. */
const launcherOpens: Texts['launcher'] = {
  official: 'El Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: 'El launcher',
};

export const es: Texts = {
  languageName: 'Español',
  locale: 'es-AR',
  startFailed: 'CosmioCraft no pudo iniciarse. Cerrar la aplicación y volver a abrirla.',

  nav: {
    label: 'Páginas',
    home: 'Inicio',
    guide: 'Guía del pack',
    screenshots: 'Capturas de pantalla',
    controls: 'Controles',
    extras: 'Extras y gráficos',
    performance: 'Rendimiento',
    settings: 'Configuración',
    help: 'Ayuda',
  },

  problems: {
    'rate-limited':
      'GitHub está limitando por ahora las solicitudes desde esta conexión. Volver a intentar más tarde; el límite se levanta en menos de una hora.',
    'needs-newer-app':
      'Esta versión del pack requiere una versión más reciente de la aplicación. Actualizar primero la aplicación y volver a intentar.',
    'bad-release':
      'La versión del pack en GitHub está incompleta o dañada, así que no se puede instalar. Volver a intentar más tarde.',
    'cant-tell':
      'La aplicación no puede saber si Minecraft está abierto. Cerrar el juego y después confirmar que está cerrado.',
    'game-running':
      'Minecraft está abierto. Cerrarlo primero: el juego sobrescribe su configuración al cerrarse.',
    'launcher-running':
      'El launcher está abierto. Cerrarlo primero: sobrescribe su configuración al cerrarse.',
    busy: 'Hay una instalación o actualización en curso. Esperar a que termine.',
    'not-installed': 'El pack no está instalado en esta carpeta del juego.',
    offline: 'No se puede acceder a GitHub. Revisar la conexión a internet y volver a intentar.',
    damaged: 'Una descarga llegó dañada varias veces. Volver a intentar más tarde.',
    'read-only': 'No se puede modificar la carpeta del juego. Revisar que no sea de solo lectura.',
    'disk-full': 'El disco está lleno. Liberar espacio y volver a intentar.',
    disk: 'No se pudo modificar un archivo de la carpeta del juego. Volver a intentar.',
    cancelled: 'Detenido. No se hicieron cambios.',
    'no-minecraft-folder':
      'Minecraft todavía no se inició en esta computadora. Abrir el launcher una vez e iniciar sesión; después, volver a intentar.',
    'launcher-not-set-up':
      'La configuración inicial del Minecraft Launcher está incompleta. Abrirlo una vez, iniciar sesión y cerrarlo; después, volver a intentar.',
    'launcher-file':
      'No se pudo leer ni modificar la lista de instalaciones del launcher. Cerrar el launcher y volver a intentar.',
    'launcher-start':
      'No se pudo iniciar el launcher desde la aplicación. Abrirlo desde el menú del sistema.',
    'missing-requirement':
      'Un mod opcional seleccionado requiere otro. Seleccionar los dos, o ninguno.',
    'not-enough-space':
      'No hay espacio suficiente en el disco para el pack. Liberar espacio y volver a intentar.',
    'java-download':
      'No se pudo descargar Java 21, que requiere el instalador de NeoForge. Revisar la conexión a internet y volver a intentar.',
    neoforge:
      'El instalador de NeoForge falló. Volver a intentar; si vuelve a fallar, crear un informe de problemas en la página Ayuda.',
    'shared-folder':
      'La carpeta del juego también contiene archivos propios de Minecraft y no se puede apartar. En su lugar, usar Revisar y reparar, en la página Ayuda.',
    'reinstall-stuck':
      'La reinstalación falló y no se pudo restaurar la carpeta anterior del juego. No se perdieron datos: la carpeta figura abajo.',
    'reinstall-copy-back':
      'El pack está reinstalado, pero algunos archivos no se pudieron copiar de vuelta. Todos siguen en la carpeta anterior del juego, que figura abajo.',
    unknown:
      'Ocurrió un error inesperado. Volver a intentar; si persiste, crear un informe de problemas en la página Ayuda.',
  },

  sidebar: {
    packVersion: (version) => `Pack ${version}`,
    appVersion: (version) => `Aplicación ${version}`,
  },

  appUpdate: {
    check: 'Buscar actualizaciones',
    checkAgain: 'Volver a buscar',
    checking: 'Buscando actualizaciones de la aplicación',
    current: 'La aplicación está actualizada.',
    downloading: (version, percent) => `Descargando la aplicación ${version}: ${percent}\u00a0%`,
    downloadingAny: (version) => `Descargando la aplicación ${version}`,
    failed: {
      offline: 'No se pudo buscar actualizaciones de la aplicación: no se puede acceder a GitHub.',
      'rate-limited':
        'No se pudo buscar actualizaciones de la aplicación: GitHub está limitando las solicitudes por ahora.',
      damaged:
        'La actualización de la aplicación llegó dañada. Se vuelve a descargar en la próxima búsqueda.',
      unsigned:
        'La versión más nueva de la aplicación en GitHub no está firmada con la clave del pack. No se instaló.',
      disk: 'No se pudo guardar la actualización de la aplicación. Revisar el espacio libre en el disco.',
      unknown:
        'La actualización de la aplicación falló. La aplicación vuelve a intentar más tarde.',
    },
    limitedUntil: (time) =>
      `No se pudo buscar actualizaciones de la aplicación: GitHub limita las solicitudes hasta las ${time}.`,
    ready: (version) => `La aplicación ${version} está lista para instalarse.`,
    restart: 'Reiniciar para actualizar',
    out: (version) => `La aplicación ${version} está disponible.`,
    download: 'Descargar',
  },

  launcher,
  /** The window's title: the page, then the app. */
  windowTitle: (page) => `${page} - CosmioCraft`,
  tray: {
    open: 'Abrir CosmioCraft',
    quit: 'Salir',
  },
  notices: {
    back: {
      title: 'El servidor está en línea',
      body: (address, players) => {
        if (players === 0) return `${address} responde de nuevo. Todavía no hay nadie en línea.`;
        return `${address} responde de nuevo. Hay ${players === 1 ? '1 jugador' : `${players} jugadores`} en línea.`;
      },
    },
    joined: {
      title: (names, others) => {
        if (names.length === 0) {
          return others === 1
            ? 'Entró un jugador al servidor'
            : `Entraron ${others} jugadores al servidor`;
        }
        if (others > 0) return `${names.join(', ')} y ${others} más entraron al servidor`;
        const last = names.at(-1) ?? '';
        if (names.length === 1) return `${last} entró al servidor`;
        return `${names.slice(0, -1).join(', ')} y ${last} entraron al servidor`;
      },
      body: (address, players) =>
        `Hay ${players === 1 ? '1 jugador' : `${players} jugadores`} en línea en ${address}.`,
    },
  },
  jobs: {
    kinds: {
      install: 'Instalando el pack',
      update: 'Actualizando el pack',
      repair: 'Reparando el pack',
      reinstall: 'Reinstalando el pack',
      extras: 'Cambiando los extras',
      uninstall: 'Desinstalando el pack',
      cleanup: 'Limpiando archivos antiguos',
      settings: 'Guardando un cambio en el juego',
      check: 'Revisando los archivos del pack',
    },
    withPercent: (name, percent) => `${name}, ${percent}\u00a0%`,
    closeStops: (job) => `${job}. Cerrar la aplicación ahora lo detiene.`,
    closeWaits: (job) =>
      `${job}. Ya no se puede detener, así que la aplicación se cierra cuando termine.`,
    stopAndClose: 'Detener y cerrar',
    closeWhenDone: 'Cerrar cuando termine',
    keepOpen: 'Dejar la aplicación abierta',
    closing: 'La aplicación se cierra apenas termine esto.',
  },
  broken: {
    title: 'Esta página dejó de funcionar',
    about: 'Ocurrió un error al mostrar esta página. El resto de la aplicación sigue funcionando.',
    home: 'Ir a Inicio',
    again: 'Reintentar',
  },
  gameCheck: {
    closed: 'Minecraft está cerrado',
    retryNow: 'Volver a intentar el cambio ahora.',
  },
  gamePlace: {
    loading: 'durante la carga',
    titleScreen: 'en la pantalla de título o en un menú',
    joining: 'al entrar a un mundo',
    joiningServer: (server) => `al entrar a ${server}`,
    inWorld: 'en un mundo',
    inServer: (server) => `en un mundo de ${server}`,
    singleplayer: 'en un mundo de un jugador',
    closed: 'después de cerrarse normalmente',
  },

  keyNames: {
    notSet: 'Sin asignar',
    words: {
      space: 'Espacio',
      tab: 'Tab',
      enter: 'Enter',
      escape: 'Esc',
      backspace: 'Retroceso',
      insert: 'Insert',
      delete: 'Supr',
      home: 'Inicio',
      end: 'Fin',
      'page.up': 'Re Pág',
      'page.down': 'Av Pág',
      up: 'Flecha arriba',
      down: 'Flecha abajo',
      left: 'Flecha izquierda',
      right: 'Flecha derecha',
      'caps.lock': 'Bloq Mayús',
      'num.lock': 'Bloq Num',
      'scroll.lock': 'Bloq Despl',
      'print.screen': 'Impr Pant',
      pause: 'Pausa',
      menu: 'Menú',
      'left.shift': 'Shift izquierdo',
      'right.shift': 'Shift derecho',
      'left.control': 'Ctrl izquierdo',
      'right.control': 'Ctrl derecho',
      'left.alt': 'Alt izquierdo',
      'right.alt': 'Alt derecho',
      'left.win': 'Win/Cmd izquierdo',
      'right.win': 'Win/Cmd derecho',
      'world.1': 'Mundo 1',
      'world.2': 'Mundo 2',
      'keypad.add': 'Num +',
      'keypad.subtract': 'Num -',
      'keypad.multiply': 'Num *',
      'keypad.divide': 'Num /',
      'keypad.decimal': 'Num .',
      'keypad.enter': 'Num Enter',
      'keypad.equal': 'Num =',
    },
    mouse: {
      left: 'Clic izquierdo',
      right: 'Clic derecho',
      middle: 'Clic de la rueda',
      '4': 'Mouse 4 (atrás)',
      '5': 'Mouse 5 (adelante)',
      '6': 'Mouse 6',
      '7': 'Mouse 7',
      '8': 'Mouse 8',
    },
    keypad: (key) => `Num ${key}`,
    numbered: (n) => `Tecla ${n}`,
    mouseButton: (n) => `Mouse ${n}`,
    modifiers: { alt: 'Alt', control: 'Ctrl', shift: 'Shift' },
  },

  // As Minecraft's es_ar.json names them on the Controls screen.
  gameActions: {
    names: {
      'key.forward': 'Caminar hacia delante',
      'key.back': 'Caminar hacia atrás',
      'key.left': 'Caminar para la izquierda',
      'key.right': 'Caminar para la derecha',
      'key.jump': 'Saltar',
      'key.sneak': 'Agacharse',
      'key.sprint': 'Correr',
      'key.attack': 'Atacar/Romper',
      'key.use': 'Usar ítem/Poner bloque',
      'key.pickItem': 'Copiar bloque',
      'key.inventory': 'Abrir/Cerrar inventario',
      'key.drop': 'Tirar ítem seleccionado',
      'key.swapOffhand': 'Cambiar ítem a la mano secundaria',
      'key.chat': 'Abrir chat',
      'key.command': 'Abrir comando',
      'key.playerlist': 'Lista de jugadores',
      'key.screenshot': 'Sacar captura de pantalla',
      'key.togglePerspective': 'Cambiar de perspectiva',
      'key.smoothCamera': 'Cámara cinemática',
      'key.fullscreen': 'Pantalla completa',
      'key.spectatorOutlines': 'Destacar jugadores (espectadores)',
      'key.advancements': 'Progresos',
      'key.socialInteractions': 'Pantalla de interacciones sociales',
      'key.saveToolbarActivator': 'Guardar barra de ítems',
      'key.loadToolbarActivator': 'Cargar barra de ítems',
    },
    hotbar: (slot) => `Acceso ${slot} de la barra de ítems`,
  },

  home: {
    rateLimited:
      'GitHub está limitando por ahora las solicitudes desde esta conexión; puede haber un pack más reciente. La aplicación vuelve a revisar más tarde.',
    rateLimitedUntil: (time) =>
      `GitHub limita las solicitudes desde esta conexión hasta las ${time}; puede haber un pack más reciente.`,
    needsNewerApp: (version, app) =>
      `CosmioCraft ${version} requiere la aplicación ${app} o posterior. Actualizar primero la aplicación; la barra lateral avisa cuando la actualización está lista.`,
    needsNewerAppAny: (version) =>
      `CosmioCraft ${version} requiere una versión más reciente de esta aplicación. Actualizar primero la aplicación; la barra lateral avisa cuando la actualización está lista.`,
    badRelease: (version) =>
      `CosmioCraft ${version} está en GitHub, pero sus archivos están incompletos o dañados, así que todavía no se puede instalar.`,
    badReleaseAny:
      'La versión más reciente del pack en GitHub está incompleta o dañada, así que todavía no se puede instalar.',
    cacheDisk:
      'No se puede escribir en la carpeta de caché de la aplicación, así que no se puede leer el pack más reciente. Revisar el espacio libre en el disco.',
    checking: 'Revisando el pack',
    failed: 'Falló la revisión del pack',
    failedLead: 'No se pudo leer la carpeta del juego.',
    tryAgain: 'Reintentar',
    title: {
      ready: 'Listo para jugar',
      update: 'Actualización disponible',
      'not-installed': 'No instalado',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} está instalado. Para jugar, iniciar su instancia en el launcher.`
        : `CosmioCraft ${version} está instalado. Para jugar, abrir ${launcher[name ?? 'official']}, seleccionar CosmioCraft y presionar Jugar.`,
    openLead: (version, name) =>
      `CosmioCraft ${version} está instalado. ${launcherOpens[name ?? 'official']} se abre con CosmioCraft seleccionado; Jugar inicia el juego.`,
    openLauncher: 'Abrir el launcher',
    openingLauncher: 'Abriendo el launcher',
    updateLead: (installed, latest) =>
      `Está disponible CosmioCraft ${latest} (versión instalada: ${installed}). El servidor puede rechazar un pack anterior.`,
    notInstalledLead:
      'El pack se instala en el launcher de Minecraft existente. La instalación tarda unos minutos; los mundos y la configuración existentes no se modifican.',
    setUp: 'Configurar',
    updateNow: 'Actualizar ahora',
    crashed: 'La última sesión de juego se cerró inesperadamente.',
    seeWhy: 'Ver detalles',
    offline: 'No se puede acceder a GitHub; puede haber un pack más reciente.',
    noRelease: 'Todavía no hay versiones del pack en GitHub.',
    whatsNew: (version) => `Cambios en ${version}`,
    allReleases: 'Todas las versiones',
    releasePage: 'Página de la versión',
    noNotes: 'Esta versión no tiene notas.',
    serverTitle: 'El servidor usa otra versión',
    serverLead: (server, installed) =>
      `El servidor usa CosmioCraft ${server}; esta computadora tiene ${installed}. El servidor puede rechazar una versión distinta.`,
    versions: { installed: 'Instalada', newest: 'Versión más reciente', server: 'Servidor' },
    installVersion: (version) => `Instalar ${version}`,
    serverReason: (version) => `El servidor usa ${version}.`,
    serverNotPublished: (version) =>
      `El servidor indica CosmioCraft ${version}, que no es una versión publicada, así que no se instala nada para ella.`,
    back: (version) => `Volver a ${version}`,
    backReason: (version) => `${version} es la versión anterior a la última actualización.`,
    cancel: 'Cancelar',
    changes: {
      heading: (from, to) => `De ${from} a ${to}`,
      added: (names) => `Mods nuevos: ${list(names)}`,
      removed: (names) => `Mods quitados: ${list(names)}`,
      updated: (names) => `Mods actualizados: ${list(names)}`,
      chaptersAdded: (titles) => `Capítulos de misiones nuevos: ${list(titles)}`,
      chaptersRemoved: (titles) => `Capítulos de misiones quitados: ${list(titles)}`,
      keysAdded: (labels) => `Teclas nuevas: ${list(labels)}`,
      more: (n) => `${n} más`,
      none: 'Los mods, los capítulos de misiones y las teclas no cambian.',
    },
  },

  controls: {
    title: 'Controles',
    loading: 'Leyendo las asignaciones de teclas',
    failed: 'No se pudieron leer las asignaciones de teclas.',
    tryAgain: 'Reintentar',
    notInstalled:
      'El pack incluye su propia distribución de teclas. Primero, instalar el pack desde Inicio.',
    noPackData:
      'No se pudo descargar de GitHub la distribución de teclas del pack. Revisar la conexión a internet y volver a intentar.',
    notPlayed: 'El juego todavía no se inició con el pack. Estas son las teclas predeterminadas.',
    allPack: 'Todas las teclas coinciden con la distribución del pack.',
    yours: (n) =>
      plural(
        n,
        '1 tecla difiere de la distribución del pack.',
        `${n} teclas difieren de la distribución del pack.`,
      ),
    clashes: (n) =>
      plural(
        n,
        '1 tecla está asignada a dos acciones.',
        `${n} teclas están asignadas a dos acciones cada una.`,
      ),
    reset: 'Restablecer todas las teclas a la distribución del pack',
    resetQuestion:
      'Todas las teclas vuelven a la distribución del pack, incluidas las modificadas. Se guarda una copia de la configuración actual en la carpeta backups del juego.',
    resetConfirm: 'Restablecer teclas',
    cancel: 'Cancelar',
    resetDone:
      'Teclas restablecidas a la distribución del pack. El cambio se aplica la próxima vez que se inicie el juego.',
    groups: 'Grupos de teclas',
    allGroups: 'Todas las teclas',
    find: 'Buscar una tecla',
    findHint: 'Nombre o tecla, p. ej. Alt+Y',
    noMatch: (query) => `Ninguna tecla coincide con “${query}”.`,
    notSet: 'Sin asignar',
    packKey: (name) => `Predeterminada del pack: ${name}.`,
    usePackKey: 'Usar la predeterminada del pack',
    sameKeyAs: (labels) => `Misma tecla que ${labels.join(', ')}.`,
    changeHint: 'Una tecla se cambia al seleccionarla. El juego tiene que estar cerrado.',
    changeKey: (label, key) => `${label}: ${key}. Cambiar`,
    recording: (label) => `Nueva tecla para ${label}`,
    pressKey: 'Presionar una tecla o hacer clic acá',
    noKey: 'Sin tecla',
    keyUnusable: 'El juego no puede usar esa tecla.',
    keySet: 'Tecla cambiada. El cambio se aplica la próxima vez que se inicie el juego.',
    sheet: {
      print: 'Imprimir teclas',
      save: 'Guardar como PDF',
      saving: 'Guardando',
      saved: {
        desktop: 'Guardado en el Escritorio como',
        downloads: 'Guardado en la carpeta Descargas como',
      },
      show: 'Mostrar en la carpeta',
      title: 'Teclas de CosmioCraft',
      listed: (n) => plural(n, '1 tecla', `${n} teclas`),
      leftOut: (n) =>
        plural(
          n,
          '1 acción no tiene tecla y no figura en la hoja.',
          `${n} acciones no tienen tecla y no figuran en la hoja.`,
        ),
    },
  },

  install: {
    removedBackups: {
      windows: (names) =>
        `Las copias de seguridad más antiguas de la carpeta de mods se movieron a la Papelera de reciclaje: ${list(names)}.`,
      mac: (names) =>
        `Las copias de seguridad más antiguas de la carpeta de mods se movieron a la Papelera: ${list(names)}.`,
      linux: (names) =>
        `Las copias de seguridad más antiguas de la carpeta de mods se movieron a la Papelera: ${list(names)}.`,
    },
    preparing: 'Revisando los cambios necesarios',
    steps: {
      'pack-data': 'Descargando los datos del pack',
      checking: 'Revisando archivos',
      java: 'Descargando Java 21',
      neoforge: 'Instalando NeoForge',
      mods: 'Descargando mods',
      settings: 'Aplicando teclas y configuración',
      profile: 'Agregando CosmioCraft al launcher',
      moving: 'Moviendo archivos antiguos',
      removing: 'Quitando archivos',
    },
    filesDone: (done, total) => `${done} de ${total} archivos`,
    bytesDone: (done, total) => `${mb(done)} de ${mb(total)} MB`,
    stop: 'Detener',
    download: (files, bytes) =>
      plural(
        files,
        `1 archivo para descargar (${mb(bytes)} MB).`,
        `${files} archivos para descargar (${mb(bytes)} MB).`,
      ),
    nothingToDownload: 'Todos los archivos están presentes.',
    javaToo: 'El instalador de NeoForge requiere Java 21, que también se descarga (unos 50 MB).',
    neoForgeToo: 'NeoForge también se agrega al launcher.',
    moveOld: (n) =>
      plural(
        n,
        '1 archivo antiguo del pack se mueve a una carpeta de copia de seguridad.',
        `${n} archivos antiguos del pack se mueven a una carpeta de copia de seguridad.`,
      ),
    foreign: (n) =>
      plural(
        n,
        'Mover a una carpeta de copia de seguridad el archivo de mod ajeno al pack que hay en esta carpeta, para que el juego cargue solo el pack.',
        `Mover a una carpeta de copia de seguridad los ${n} archivos de mods ajenos al pack que hay en esta carpeta, para que el juego cargue solo el pack.`,
      ),
    newExtras: 'Mods opcionales nuevos',
    extras: 'Mods opcionales',
    needs: (names) => `Requiere ${list(names)}.`,
    comesWith: (names) => `Viene con ${list(names)}.`,
    noLauncherFolder:
      'Minecraft todavía no se inició en esta computadora. Abrir el launcher una vez e iniciar sesión; después, volver acá.',
    launcherNotSetUp:
      'La configuración inicial del Minecraft Launcher está incompleta. Abrirlo una vez, iniciar sesión y cerrarlo; después, volver acá.',
    missing: (names) =>
      `${list(names)} requiere otro mod opcional. Seleccionar los dos, o ninguno.`,
    space: (need, free) =>
      `El pack requiere ${mb(need)} MB en este disco; hay ${mb(free)} MB libres.`,
    start: {
      install: 'Instalar',
      update: 'Actualizar',
      repair: 'Reparar',
    },
    cancel: 'Cancelar',
    tryAgain: 'Reintentar',
    installed: (version) => `CosmioCraft ${version} está instalado.`,
    updated: (version) => `Actualizado a CosmioCraft ${version}.`,
    repaired: (n) =>
      n === 0
        ? 'Todos los archivos del pack están intactos. No hizo falta reparar nada.'
        : plural(
            n,
            'Se restauró 1 archivo que faltaba o estaba dañado.',
            `Se restauraron ${n} archivos que faltaban o estaban dañados.`,
          ),
    extrasDone: 'Guardado. Los mods opcionales cambian la próxima vez que se inicie el juego.',
    theirs: (n) =>
      plural(
        n,
        '1 mod que no forma parte del pack quedó en su lugar.',
        `${n} mods que no forman parte del pack quedaron en su lugar.`,
      ),
    check: {
      allMatch: (n, version) =>
        plural(
          n,
          `El archivo del pack coincide con CosmioCraft ${version}.`,
          `Los ${n} archivos del pack coinciden con CosmioCraft ${version}.`,
        ),
      differ: (n, version) =>
        plural(
          n,
          `1 diferencia con CosmioCraft ${version}:`,
          `${n} diferencias con CosmioCraft ${version}:`,
        ),
      missing: 'Falta',
      changed: 'Modificado: dañado o de otra compilación',
      disabled: 'Desactivado',
      extra: 'No es parte del pack',
      neoForgeOther: (found, needed) => `Versión ${found}; el pack necesita ${needed}`,
      neoForgeMissing: (needed) => `La versión ${needed} no está instalada`,
      more: (n) => `y ${n} más`,
    },
    movedAdded: (n, folder) =>
      plural(
        n,
        `1 mod que no forma parte del pack se movió a backups/${folder} en la carpeta del juego.`,
        `${n} mods que no forman parte del pack se movieron a backups/${folder} en la carpeta del juego.`,
      ),
  },

  setup: {
    existing: {
      installed: (version) => `CosmioCraft ${version} ya está instalado en esta computadora.`,
      folder: (folder) => `Carpeta del juego: ${folder}`,
      launcher: (name) => `Launcher: ${name}`,
      use: 'Usar esta instalación',
      orAgain:
        'La aplicación pasa a administrarla en su carpeta actual. Para configurarla de nuevo, usar los pasos de abajo.',
      played: 'Carpetas donde se jugó el pack',
      playedNote: 'Instalar en una de ellas conserva sus mundos y su configuración.',
    },
    instanceLaunchers: {
      prism: 'Prism Launcher',
      curseforge: 'CurseForge',
      modrinth: 'Modrinth App',
      sklauncher4: 'SKlauncher 4',
    },
    loader: {
      right: (version) =>
        `Esta instancia tiene NeoForge ${version}, que es el que necesita el pack.`,
      missing: (neoForge, minecraft) =>
        `Esta instancia no tiene NeoForge. Primero hay que agregarle NeoForge ${neoForge} para Minecraft ${minecraft} en el launcher.`,
      wrong: (has, neoForge) =>
        `Esta instancia tiene NeoForge ${has}, pero el pack necesita NeoForge ${neoForge}. Primero hay que cambiarlo en el launcher.`,
      needs: (neoForge, minecraft) =>
        `La instancia necesita Minecraft ${minecraft} con NeoForge ${neoForge}.`,
      listVersion: (launcher, version) => `${launcher}, NeoForge ${version}`,
      listNone: (launcher) => `${launcher}, sin NeoForge`,
    },
    steps: { launcher: 'Launcher', server: 'Servidor', install: 'Instalación' },
    stepsLabel: 'Pasos de la configuración',
    settingsSetAside: (file: string) =>
      `No se pudo leer el archivo de configuración de la aplicación; se conservó como ${file}. La configuración inicial empieza de nuevo.`,
    looking: 'Buscando launchers',
    launcherTitle: 'Launcher de Minecraft',
    launcherLead:
      'CosmioCraft instala el pack en un launcher existente. Para iniciar sesión y jugar se sigue usando ese launcher.',
    launcherLabel: 'Launcher',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Otro launcher',
    },
    foundAt: (folder) => `Encontrado. Carpeta del juego: ${folder}`,
    found: 'Encontrado en esta computadora',
    notFound: 'No se encontró en esta computadora',
    otherDetail:
      'Prism, CurseForge, MultiMC u otro launcher: seleccionar la carpeta de su instancia y CosmioCraft instala el pack ahí.',
    noneFound: {
      before:
        'No se encontró ningún launcher en esta computadora. Instalar el Minecraft Launcher desde ',
      link: 'minecraft.net',
      after: ' y volver acá, o seleccionar la carpeta de otro launcher.',
    },
    notThere: (name) =>
      `${name} no está instalado en esta computadora. Instalarlo primero o seleccionar otro launcher.`,
    ownProfile:
      'El pack tiene su propio perfil o instancia. Los demás mundos, packs y configuraciones no se modifican.',
    pickFolder: 'Seleccionar la carpeta de la instancia',
    pickAnother: 'Seleccionar otra carpeta',
    picked: (folder) => `Ubicación de la instalación: ${folder}`,
    select: 'Seleccionar',
    instances: 'Instancias encontradas en esta computadora',
    folderProblems: {
      'not-found': 'La carpeta no existe.',
      'not-a-folder': 'La ruta es un archivo, no una carpeta.',
      'not-absolute': 'La ruta no es la ruta completa de una carpeta.',
      empty: 'No se seleccionó ninguna carpeta.',
    },
    needFolder: 'Primero, seleccionar la carpeta de la instancia.',
    continue: 'Continuar',
    back: 'Atrás',
    serverTitle: 'Servidor',
    serverSet: (address) => `Inicio muestra el estado de ${address}.`,
    skip: 'Omitir',
    skipNote:
      'El pack también se juega sin servidor. La dirección se puede ingresar después en Inicio.',
    installTitle: 'Instalación',
    installLead:
      'Seleccionar los mods opcionales y después instalar. La instalación tarda unos minutos.',
    goHome: 'Ir a Inicio',
    firstStart: 'El primer inicio del juego tarda más que los siguientes.',
  },

  extras: {
    title: 'Extras y gráficos',
    loading: 'Leyendo las opciones de gráficos',
    failed: 'No se pudieron leer las opciones de gráficos.',
    tryAgain: 'Reintentar',
    notInstalled:
      'Primero, instalar el pack desde Inicio. Después, el nivel de gráficos se configura acá.',
    graphics: 'Gráficos',
    level: 'Nivel de gráficos',
    levels: { low: 'Bajo', medium: 'Medio', high: 'Alto' },
    levelNotes: {
      low: 'Para notebooks antiguas: poca distancia de renderizado, hojas rápidas, efectos livianos, sin nubes ni sombras.',
      medium:
        'Para la mayoría de las computadoras: la distancia de renderizado completa del servidor, con una tasa de fotogramas estable.',
      high: 'Para computadoras para juegos: mucha distancia de renderizado, nubes 3D y todos los efectos.',
    },
    ownMix:
      'Hay opciones de gráficos personalizadas en uso. Al seleccionar un nivel se reemplazan la distancia de renderizado, las hojas, las partículas, las sombras, las nubes y la iluminación.',
    suits: (level) =>
      `Recomendado para esta computadora: ${level}. Cada opción se puede seguir ajustando en Opciones de gráficos, dentro del juego.`,
    apply: 'Aplicar',
    undo: 'Deshacer',
    saving: 'Guardando',
    saved: 'Guardado. Se aplica la próxima vez que se inicie el juego.',
    mods: 'Mods opcionales',
    modsFailed: 'No se pudieron leer los mods opcionales.',
    shaders: {
      title: 'Packs de shaders',
      count: (n) => plural(n, '1 pack de shaders', `${n} packs de shaders`),
      note: (extra) =>
        `Se instalan con ${extra}. Cada imagen muestra el mismo lugar del mundo normal con ese pack de shaders y sus propios ajustes. El pack de shaders se elige en el juego, en el menú de packs de shaders de Iris.`,
      choose: 'Pack de shaders',
      off: 'Sin pack de shaders',
      offDetail: 'El juego como lo dibuja el pack.',
      noPicture: 'Todavía no hay una imagen de este pack de shaders.',
    },
    modsOffline:
      'No se pudo descargar de GitHub la lista de mods opcionales del pack. Revisar la conexión a internet.',
    applyMods: (n) => plural(n, 'Aplicar 1 cambio', `Aplicar ${n} cambios`),
  },

  settings: {
    title: 'Configuración',
    game: 'Juego',
    launcher: 'Launcher',
    launcherNames: {
      official: 'Minecraft Launcher, instalación “CosmioCraft”',
      sklauncher: 'SKlauncher, perfil “CosmioCraft”',
      other: 'Otro launcher, con una instancia propia de CosmioCraft',
    },
    noLauncher: 'Sin seleccionar. Se pide al instalar el pack.',
    gameFolder: 'Carpeta del juego',
    noGameFolder: 'Ninguna. Instalar el pack crea una.',
    openFolder: 'Abrir carpeta',
    opened: {
      windows: 'Abierta en el Explorador de archivos.',
      mac: 'Abierta en el Finder.',
      linux: 'Abierta en el administrador de archivos.',
    },
    memory: 'Memoria del juego',
    memoryLoading: 'Leyendo la configuración del launcher',
    gb: (gb) => `${gb} GB`,
    memoryRight: (computerGb) =>
      `Recomendada para este pack en esta computadora (${computerGb} GB instalados).`,
    memoryLow: 'Muy poca para este pack: el juego puede trabarse o cerrarse inesperadamente.',
    memoryHigh: 'Más de lo que necesita el pack; queda menos memoria para otros programas.',
    memoryElsewhere: (gb, computerGb) =>
      `Se configura en el launcher, para la instancia de CosmioCraft. Recomendado: ${gb} GB (esta computadora tiene ${computerGb} GB).`,
    memoryNoProfile:
      'El launcher todavía no tiene una instalación de CosmioCraft. Instalar el pack crea una.',
    save: 'Guardar',
    saving: 'Guardando',
    undo: 'Deshacer',
    memorySaved: (gb) => `Guardado. El juego usa ${gb} GB a partir del próximo inicio.`,
    server: 'Servidor',
    serverAddress: 'Dirección del servidor',
    notices: 'Avisos del servidor',
    noticesDetail: {
      windows:
        'Un aviso del sistema cuando el servidor vuelve a estar en línea o entra un jugador, salvo mientras el juego está abierto en esta computadora. Con los avisos activados, la aplicación queda en el área de notificaciones al cerrar la ventana; su ícono ahí tiene Salir.',
      mac: 'Un aviso del sistema cuando el servidor vuelve a estar en línea o entra un jugador, salvo mientras el juego está abierto en esta computadora. Con los avisos activados, la aplicación queda abierta en el Dock al cerrar la ventana.',
      linux:
        'Un aviso del sistema cuando el servidor vuelve a estar en línea o entra un jugador, salvo mientras el juego está abierto en esta computadora. Con los avisos activados, la aplicación queda en la bandeja del sistema al cerrar la ventana; su ícono ahí tiene Salir.',
    },
    change: 'Cambiar',
    app: 'Aplicación',
    language: 'Idioma',
    version: 'Versión',
    fix: 'Mantenimiento',
    cleanup: {
      listTitle: 'Elementos sobrantes',
      name: 'Limpiar archivos antiguos',
      about:
        'Busca archivos que dejaron instalaciones anteriores: versiones descargadas, scripts auxiliares, archivos temporales, el antiguo menú de PowerShell e instalaciones de más en el launcher.',
      look: 'Buscar',
      looking: 'Buscando',
      nothing: 'No se encontraron archivos sobrantes.',
      found: (n) =>
        plural(n, 'Se encontró 1 elemento sobrante.', `Se encontraron ${n} elementos sobrantes.`),
      kinds: {
        'release-download': 'Versión descargada',
        'helper-script': 'Script auxiliar',
        'temp-files': 'Archivos temporales',
        'old-menu': 'Antiguo menú de PowerShell',
        'launcher-profile': 'Instalación del launcher',
        'other-game-folder': 'Otra carpeta del juego',
      },
      worlds: (n) => plural(n, 'contiene 1 mundo', `contiene ${n} mundos`),
      folderWarning:
        'Quitar una carpeta del juego seleccionada también quita sus mundos y capturas de pantalla.',
      move: {
        windows: 'Mover lo seleccionado a la Papelera de reciclaje',
        mac: 'Mover lo seleccionado a la Papelera',
        linux: 'Mover lo seleccionado a la Papelera',
      },
      moving: 'Moviendo',
      removed: (n) => plural(n, 'Se quitó 1 elemento.', `Se quitaron ${n} elementos.`),
      failed: (names) =>
        plural(
          names.length,
          `No se pudo quitar ${list(names)}. Cerrar el programa que lo esté usando y volver a intentar.`,
          `No se pudieron quitar ${list(names)}. Cerrar los programas que los estén usando y volver a intentar.`,
        ),
    },
    reinstall: {
      name: 'Reinstalación limpia',
      about:
        'Para una instalación que Revisar y reparar no puede arreglar. La carpeta del juego se aparta, el pack se instala desde cero y se restauran los mundos, las capturas, la configuración y las teclas.',
      notInstalled: 'El pack no está instalado.',
      sharedFolder:
        'La carpeta del juego también contiene archivos propios de Minecraft y no se puede apartar. Revisar y reparar, en la página Ayuda, arregla los archivos del pack.',
      start: 'Reinstalar',
      question:
        '¿Reinstalar CosmioCraft desde cero? Todos los mods se vuelven a descargar, y también Java 21 (unos 50 MB) si NeoForge lo necesita, lo que tarda unos minutos. Primero, cerrar Minecraft y el launcher.',
      confirm: 'Reinstalar',
      cancel: 'Cancelar',
      stop: 'Detener',
      done: (version) =>
        `CosmioCraft ${version} está reinstalado; se restauraron los mundos, las capturas, la configuración y las teclas.`,
      checkFirst:
        'La carpeta anterior del juego se conserva. Quitarla después de iniciar el juego una vez y revisar los mundos.',
      oldFolders: (n) =>
        plural(
          n,
          'Queda una carpeta anterior del juego, de una reinstalación limpia:',
          `Quedan ${n} carpetas anteriores del juego, de reinstalaciones limpias:`,
        ),
      show: 'Mostrar en la carpeta',
      remove: {
        windows: 'Mover a la Papelera de reciclaje',
        mac: 'Mover a la Papelera',
        linux: 'Mover a la Papelera',
      },
      removing: 'Moviendo',
    },
    uninstall: {
      name: 'Desinstalar CosmioCraft',
      about:
        'Quita el pack de esta computadora: sus mods y su instalación en el launcher. Minecraft, las demás instalaciones y NeoForge se conservan.',
      notInstalled: 'El pack no está instalado.',
      start: 'Desinstalar',
      question:
        '¿Desinstalar CosmioCraft? Los mundos se conservan en la carpeta del juego, salvo que se borren a mano.',
      setAside: {
        windows: (count) =>
          count === 1
            ? 'La carpeta que apartó una reinstalación limpia también va a la Papelera de reciclaje.'
            : `Las ${String(count)} carpetas que apartaron las reinstalaciones limpias también van a la Papelera de reciclaje.`,
        mac: (count) =>
          count === 1
            ? 'La carpeta que apartó una reinstalación limpia también va a la Papelera.'
            : `Las ${String(count)} carpetas que apartaron las reinstalaciones limpias también van a la Papelera.`,
        linux: (count) =>
          count === 1
            ? 'La carpeta que apartó una reinstalación limpia también va a la Papelera.'
            : `Las ${String(count)} carpetas que apartaron las reinstalaciones limpias también van a la Papelera.`,
      },
      folderToo: {
        windows:
          'Mover también toda la carpeta del juego a la Papelera de reciclaje. Antes, los mundos, las capturas y la configuración se mueven a Documentos.',
        mac: 'Mover también toda la carpeta del juego a la Papelera. Antes, los mundos, las capturas y la configuración se mueven a Documentos.',
        linux:
          'Mover también toda la carpeta del juego a la Papelera. Antes, los mundos, las capturas y la configuración se mueven a Documentos.',
      },
      confirm: 'Desinstalar',
      cancel: 'Cancelar',
      working: 'Desinstalando',
      done: 'CosmioCraft está desinstalado.',
      worldsStay: 'Los mundos siguen en la carpeta del juego.',
      keptIn: (path) => `Los mundos, las capturas y la configuración se movieron a ${path}.`,
      folderLeft: (path) => `No se pudo quitar la carpeta del juego; sigue en ${path}.`,
      modsLeft: (path) => `No se pudieron quitar los mods del pack; siguen en ${path}.`,
      setAsideLeft: (paths) =>
        `No se pudo quitar una carpeta que apartó una reinstalación limpia; sigue en ${paths.join(', ')}.`,
    },
    appData: {
      name: 'Datos de la aplicación',
      about:
        'La configuración, las descargas, los análisis de rendimiento y el registro, que quedan después de borrar la aplicación. El pack instalado y los mundos no se modifican.',
      start: 'Borrar',
      question: '¿Borrar los datos de la aplicación? La aplicación se cierra.',
      confirm: 'Borrar y cerrar',
      cancel: 'Cancelar',
      working: 'Cerrando',
    },
  },

  help: {
    title: 'Ayuda',
    loading: 'Leyendo la última sesión de juego',
    failed: 'No se pudo leer la última sesión de juego.',
    tryAgain: 'Reintentar',
    notInstalled:
      'Una vez instalado el pack, esta página muestra la causa de cualquier cierre inesperado del juego.',
    neverPlayed:
      'El juego todavía no se inició con el pack. Esta página muestra la causa de cualquier cierre inesperado.',
    normal: 'La última sesión de juego terminó con normalidad.',
    running: 'El juego parece estar abierto.',
    unfinished:
      'La última sesión de juego terminó sin cerrarse: el juego se congeló y se forzó su cierre, o la computadora se apagó.',
    crashed: 'La última sesión de juego se cerró inesperadamente',
    stoppedAt: (place) => `El juego se detuvo ${place}.`,
    today: (time) => `Hoy a las ${time}`,
    yesterday: (time) => `Ayer a las ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `Minecraft se quedó sin memoria: el pack necesita más de los ${gb} GB asignados.`,
      outOfMemoryUnknown: 'Minecraft se quedó sin memoria: el pack necesita más de la asignada.',
      computerOutOfMemory:
        'La computadora se quedó sin memoria mientras el juego estaba abierto. Antes de jugar, cerrar otros programas, como los navegadores web.',
      modMissing: (names) =>
        `Faltan mods, o tienen una versión que otro mod rechaza: ${list(names)}.`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? 'NeoForge no pudo cargar los mods.'
          : `NeoForge no pudo cargar ${list(names)}.`,
      modFilesHint:
        'Causas habituales: un archivo dañado, o un mod agregado a mano que no corresponde a las versiones del pack.',
      wrongJava: (found, needed) =>
        `El juego se inició con Java ${found}; el pack requiere Java ${needed}.`,
      wrongJavaUnknown: (needed) =>
        `El juego se inició con una versión de Java incompatible. El pack requiere Java ${needed}.`,
      graphicsDriver: 'El juego se cerró inesperadamente en el controlador de video.',
      graphicsDriverNamed: (driver) =>
        `El juego se cerró inesperadamente en el controlador de video (${driver}).`,
      modError: (names) =>
        names.length === 0
          ? 'Un mod tuvo un error.'
          : `El juego se cerró inesperadamente en ${list(names)}.`,
      modChangeFailed: (names) =>
        names.length === 0
          ? 'Un mod no pudo modificar el código del juego. Esto ocurre cuando un mod no corresponde a las versiones del pack.'
          : `${list(names)} no pudo modificar el código del juego. Esto ocurre cuando un mod no corresponde a las versiones del pack.`,
      unknown: 'El registro del juego no indica una causa.',
    },
    javaFix: {
      official:
        'En el Minecraft Launcher, editar la instalación CosmioCraft, abrir Más opciones y vaciar el campo del ejecutable de Java, para que el launcher use su Java incluido.',
      sklauncher:
        'En SKlauncher, abrir la configuración del perfil CosmioCraft y poner Java en automático.',
      other: 'Configurar el launcher para que use Java 21 en la instancia de CosmioCraft.',
    },
    driverFix: {
      nvidia: 'Instalar el controlador más reciente de NVIDIA y después reiniciar la computadora.',
      amd: 'Instalar el controlador más reciente de AMD y después reiniciar la computadora.',
      intel: 'Instalar el controlador más reciente de Intel y después reiniciar la computadora.',
      apple: 'Instalar la actualización más reciente de macOS desde Configuración del Sistema.',
    },
    driverFixUnknown:
      'Instalar el controlador de video más reciente desde el sitio web del fabricante y después reiniciar la computadora.',
    driverPage: {
      nvidia: 'Página de controladores de NVIDIA',
      amd: 'Página de controladores de AMD',
      intel: 'Página de controladores de Intel',
    },
    memorySuits: (computerGb, gb) =>
      `Esta computadora tiene ${computerGb} GB; el juego puede usar ${gb} GB.`,
    memoryRaised: (gb) => `El juego ahora tiene ${gb} GB, más que en el momento del cierre.`,
    memoryAtMost:
      'El juego ya tenía el máximo que esta computadora puede ceder. Antes de jugar, cerrar otros programas o seleccionar un nivel de gráficos más bajo.',
    memoryInLauncher: (gb) =>
      `Asignar ${gb} GB en la configuración del launcher para la instancia de CosmioCraft.`,
    memoryLess: (gb, computerGb) =>
      `Además, el juego está configurado para usar ${gb} GB de los ${computerGb} GB de esta computadora.`,
    giveMemory: (gb) => `Asignar ${gb} GB al juego`,
    memoryDone: (gb) => `Guardado. El juego usa ${gb} GB a partir del próximo inicio.`,
    sendReport:
      'Si el problema se repite, crear un informe de problemas acá abajo y enviarlo al administrador del servidor.',
    showDetails: 'Mostrar extracto del registro del juego',
    hideDetails: 'Ocultar extracto del registro del juego',
    from: (file) => `De ${file}`,
    tools: 'Herramientas',
    repairHint:
      'Revisar y reparar, acá abajo, restaura cualquier archivo del pack que falte o esté dañado.',
    rule: {
      jars: 'Archivos',
      moveJars: (n) =>
        plural(
          n,
          'Mover a una carpeta de copia de seguridad',
          `Mover ${n} archivos a una carpeta de copia de seguridad`,
        ),
      shadersOff: 'Desactivar los shaders',
      shadersAreOff: 'Los shaders están desactivados.',
      moved: (n, folder) =>
        plural(
          n,
          `1 archivo movido a backups/${folder} en la carpeta del juego.`,
          `${n} archivos movidos a backups/${folder} en la carpeta del juego.`,
        ),
      restored: 'Los archivos del pack están restaurados.',
      undo: 'Deshacer',
      undone: 'El cambio se deshizo.',
    },
    upload: {
      heading: 'Subir registro',
      about:
        'Limpia el registro del juego y lo muestra antes de subir nada. Se quitan los nombres de jugadores, la carpeta del usuario, las direcciones, los tokens y los ids de sesión.',
      prepare: 'Limpiar registro',
      cleaning: 'Limpiando el registro',
      none: 'Todavía no hay registro del juego: el juego no se inició con el pack.',
      notice:
        'Al subirlo, este texto queda en mclo.gs, un servicio externo, y se crea un enlace que puede abrir cualquiera que lo tenga.',
      preview: (file) => `${file} limpio`,
      lines: (n) => plural(n, '1 línea.', `${n} líneas.`),
      linesCut: (n) =>
        `${n} líneas. El registro es más largo de lo que guarda mclo.gs; se incluyen el principio y el final.`,
      send: 'Subir a mclo.gs',
      sending: 'Subiendo',
      cancel: 'Cancelar',
      sent: 'Registro subido.',
      sentNote:
        'El enlace abre el registro en mclo.gs. Cualquiera que tenga el enlace puede leerlo.',
    },
    startTime: {
      last: (seconds, version) => `Último inicio: ${seconds} s (versión ${version}).`,
      lastNoVersion: (seconds) => `Último inicio: ${seconds} s.`,
      previous: (seconds, version) => `Versión ${version}: ${seconds} s.`,
      version: (version, start, join) =>
        `Versión ${version}: ${[start, join].filter((part) => part !== null).join(', ')}.`,
      versionStart: (seconds, count) =>
        `inicio ${seconds} s (${plural(count, '1 inicio', `mediana de ${count} inicios`)})`,
      versionJoin: (seconds, count) =>
        `entrada al servidor ${seconds} s (${plural(count, '1 entrada', `mediana de ${count} entradas`)})`,
      none: 'Tiempo de inicio: no figura en los registros del juego.',
    },
    repair: {
      heading: 'Revisar y reparar',
      about:
        'Verifica cada archivo del pack y la instalación del launcher, y restaura lo que falte o esté dañado.',
      check: 'Revisar archivos',
      checking: 'Revisando archivos',
      restore: 'Restaurar los archivos del pack',
      restoreNote:
        'Los archivos que faltan o están modificados se vuelven a descargar. Los mods que no forman parte del pack se mueven a una carpeta de copia de seguridad dentro de la carpeta del juego.',
      neoForgeElsewhere:
        'NeoForge se elige en la configuración de la instancia del launcher: elegir ahí la versión que necesita el pack.',
    },
    report: {
      heading: 'Informe de problemas',
      about:
        'Un único archivo con registros, informes de errores y datos del pack, para el administrador del servidor. Se quitan los tokens de inicio de sesión, los nombres de usuario y los nombres de carpetas.',
      make: 'Crear informe',
      making: 'Creando el informe',
      saved: {
        desktop: 'Guardado en el Escritorio como',
        downloads: 'Guardado en la carpeta Descargas como',
      },
      show: 'Mostrar en la carpeta',
    },
    common: {
      heading: 'Problemas frecuentes',
      wontStart: {
        question: 'El juego no se inicia',
        answer:
          'Un cierre inesperado durante la carga se explica en esta página en cuanto ocurre. Si no hay explicación, usar Revisar y reparar, más arriba, para restaurar los archivos del pack que falten o estén dañados. Si el problema persiste, crear un informe de problemas y enviarlo al administrador del servidor.',
      },
      cantJoin: {
        question: 'No se puede entrar al servidor',
        answer: [
          { page: 'home', text: 'Inicio' },
          ' muestra el estado del servidor y si hay un pack más reciente. Un mensaje del juego sobre mods o versiones que no coinciden indica un pack desactualizado. Un servidor que no responde puede estar reiniciándose.',
        ],
      },
      slow: {
        question: 'Baja tasa de fotogramas o trabas',
        answer: (gb) => [
          'Un análisis en ',
          { page: 'performance', text: 'Rendimiento' },
          ' indica qué parte limita la tasa de fotogramas. Seleccionar Bajo o Medio en ',
          { page: 'extras', text: 'Extras y gráficos' },
          `. Si el juego tiene menos de ${gb} GB de memoria, aumentarla en `,
          { page: 'settings', text: 'Configuración' },
          '.',
        ],
      },
      crosshair: {
        question: 'Símbolo junto a la mira',
        answer: (key) =>
          `El bloqueo de rotación de Quark está activado: cada bloque colocado queda orientado hacia el mismo lado. ${key} lo activa y lo desactiva.`,
        noKey: [
          'El bloqueo de rotación de Quark está activado: cada bloque colocado queda orientado hacia el mismo lado. No tiene ninguna tecla asignada. En ',
          { page: 'controls', text: 'Controles' },
          ', usar la tecla predeterminada del pack para esa acción y después presionarla.',
        ],
      },
      looks: {
        question: 'El juego se ve diferente',
        answer: (key) => `${key} activa y desactiva los shaders de Iris.`,
      },
    },
  },

  guide: {
    cached: (version) =>
      `CosmioCraft ${version}, tal como la aplicación lo descargó por última vez.`,
    title: 'Guía del pack',
    loading: 'Leyendo los datos del pack',
    offline:
      'No se pudieron descargar de GitHub los datos del pack. Revisar la conexión a internet y volver a intentar.',
    tryAgain: 'Reintentar',
    installed: (version) => `CosmioCraft ${version}, la versión instalada.`,
    latest: (version) =>
      `CosmioCraft ${version}, la versión más reciente. El pack todavía no está instalado.`,
    view: 'Vista',
    views: { mods: 'Mods', chapters: 'Capítulos de misiones', worlds: 'Mundos' },
    worlds: {
      title: 'Mundos',
      count: (n) => plural(n, '1 mundo', `${n} mundos`),
      note: 'Cada mundo como lo dibuja el pack, con la forma de llegar y el capítulo de misiones que lleva hasta él.',
      chapter: (title) => `Capítulo de misiones: ${title}`,
      list: {
        overworld: {
          name: 'El mundo normal',
          way: 'Todos los jugadores empiezan acá, y desde acá se llega a los demás mundos.',
        },
        nether: {
          name: 'El Nether',
          way: 'Un marco de obsidiana de 4 bloques por 5, encendido.',
        },
        end: {
          name: 'El End',
          way: 'Un ojo de ender lanzado vuela hacia la fortaleza más cercana. Los ojos de ender completan el marco del portal en su sala del portal.',
        },
        aether: {
          name: 'El Aether',
          way: 'Un marco de piedra luminosa con la misma forma que un portal del Nether, con agua vertida adentro.',
        },
        twilight_forest: {
          name: 'El Bosque Crepuscular',
          way: 'Un estanque de agua en el mundo normal, de dos bloques por dos y uno de profundidad, con flores u otras plantas en todo el borde. Un diamante arrojado al agua abre el portal.',
        },
        undergarden: {
          name: 'El Undergarden',
          way: 'Un marco de ladrillos de piedra o de pizarra profunda, armado como un portal del Nether y encendido con el catalizador.',
        },
        bumblezone: {
          name: 'La Bumblezone',
          way: 'Una perla de ender tirada a un nido de abejas o a una colmena.',
        },
        otherside: {
          name: 'El Más Allá',
          way: 'El Corazón de las profundidades, que suelta el Warden, usado en el marco del portal que hay en el centro de una ciudad antigua.',
        },
        moon: {
          name: 'La Luna',
          way: 'En cohete. La estación de cohetes ensambla el cohete, y el Space Atlas que guarda fija el destino. La Luna requiere 2 de ciencia en el atlas.',
        },
        mars: {
          name: 'Marte',
          way: 'En cohete, con 5 de ciencia en el Space Atlas.',
        },
        venus: {
          name: 'Venus',
          way: 'En cohete, con 6 de ciencia en el Space Atlas. Su aire es denso y abrasador.',
        },
        mercury: {
          name: 'Mercurio',
          way: 'En cohete, con 6 de ciencia en el Space Atlas. Abrasador de día, helado de noche.',
        },
      },
    },
    mods: 'Mods',
    libraries: 'Bibliotecas',
    find: 'Buscar un mod',
    findHint: 'Nombre o lo que agrega, p. ej. mochila',
    noMatch: (words) => `Ningún mod coincide con “${words}”.`,
    newIn: (version) => `Nuevo en ${version}`,
    otherMods: 'Otros mods',
    optional: 'Opcional: se activa y se desactiva en Extras y gráficos.',
    library: 'Biblioteca: otros mods la requieren; no agrega nada por sí sola.',
    shaderPack:
      'Pack de shaders: se elige en el menú de packs de shaders de Iris, dentro del juego.',
    gunPack: 'Pack de armas para Timeless and Classics Zero, en el servidor y en cada juego.',
    comesWith: (names) => `Se instala con ${list(names)}, desde Extras y gráficos.`,
    page: 'Página del mod',
    wiki: 'Wiki',
    chapters: 'Capítulos de misiones',
    chapterCount: (chapters, quests) =>
      `${plural(chapters, '1 capítulo', `${chapters} capítulos`)}, ${plural(quests, '1 misión', `${quests} misiones`)}`,
    questCount: (n) => plural(n, '1 misión', `${n} misiones`),
    bookNote: [
      'En el juego, el libro de misiones se abre con su tecla, que figura en ',
      { page: 'controls', text: 'Controles' },
      '. El servidor guarda el progreso de las misiones.',
    ],
    noBook: 'Esta versión del pack no tiene libro de misiones.',
    ungrouped: 'Capítulos',
    neededBy: (names) => `Necesaria para ${names.join(', ')}.`,
    findQuest: 'Buscar una misión',
    findQuestHint: 'Título o tarea, p. ej. Moon',
    questMatches: (n) => plural(n, '1 misión coincide', `${n} misiones coinciden`),
    noQuestMatch: (words) => `Ninguna misión coincide con “${words}”.`,
    questOptional: 'Opcional',
    questRepeatable: 'Repetible',
    questTasks: 'Tareas',
    questAfter: (titles) => `Requiere ${titles.map((title) => `“${title}”`).join(', ')}`,
    task: {
      item: (what, count) => (count > 1 ? `Conseguir ${what} × ${count}` : `Conseguir ${what}`),
      kill: (what, count) => (count > 1 ? `Derrotar ${what} × ${count}` : `Derrotar ${what}`),
      advancement: (what) => `Progreso: ${what}`,
      structure: (what) => `Encontrar: ${what}`,
      biome: (what) => `Visitar el bioma: ${what}`,
      dimension: (what) => `Viajar a: ${what}`,
      stat: (what, count) => `Estadística ${what}: ${count}`,
      checkmark: (what) => `Marcar en el libro: ${what}`,
      tick: 'Marcar en el libro',
      other: 'Una tarea que la guía no describe',
    },
  },

  screenshots: {
    title: 'Capturas de pantalla',
    loading: 'Leyendo las capturas',
    failed: 'No se pudieron leer las capturas.',
    tryAgain: 'Reintentar',
    notInstalled:
      'Primero, instalar el pack desde Inicio. Después, las capturas del juego se muestran acá.',
    openFolder: 'Abrir carpeta',
    empty: 'Todavía no hay capturas. En el juego, F2 saca una.',
    emptyKey: (key) => `Todavía no hay capturas. En el juego, ${key} saca una.`,
    picture: (when) => `Captura del ${when}`,
    position: (n, total) => `${n} de ${total}`,
    previous: 'Anterior',
    next: 'Siguiente',
    all: 'Todas las capturas',
    copy: 'Copiar',
    copied: 'Se copió al portapapeles.',
    open: 'Abrir',
    show: 'Mostrar en la carpeta',
    trash: {
      windows: 'Mover a la Papelera de reciclaje',
      mac: 'Mover a la Papelera',
      linux: 'Mover a la Papelera',
    },
    trashed: {
      windows: 'Se movió a la Papelera de reciclaje.',
      mac: 'Se movió a la Papelera.',
      linux: 'Se movió a la Papelera.',
    },
    unreadable: 'No se pudo leer esta captura.',
    megabytes: (amount) => `${amount} MB`,
    kilobytes: (amount) => `${amount} KB`,
    keys: 'Las teclas de flecha pasan a la captura anterior o a la siguiente; Esc vuelve a todas las capturas.',
  },

  performance: {
    title: 'Rendimiento',
    loading: 'Leyendo los datos del juego',
    failed: 'No se pudo leer el análisis de rendimiento.',
    tryAgain: 'Reintentar',
    notInstalled:
      'Primero, instalar el pack desde Inicio. Un análisis de rendimiento registra el juego mientras está abierto.',
    lead: 'Un análisis de rendimiento registra el procesador, la placa de video y la memoria mientras se juega como de costumbre, y después indica qué limita la tasa de fotogramas y qué cambio ayuda.',
    kind: 'Tipo',
    kinds: { play: 'Juego normal', fixed: 'Prueba fija' },
    fixedLead:
      'La prueba fija dura un minuto dentro del juego. La vista gira alrededor del jugador sin límite de fotogramas ni sincronización vertical, así que los resultados de un mismo lugar se pueden comparar, por ejemplo antes y después de cambiar las opciones.',
    fixedRunning:
      'El juego está abierto. La prueba fija empieza cuando la ventana del juego está activa y sin menús abiertos. Moverse, recibir daño o abrir un menú la detiene.',
    fixedWaiting:
      'Esperando la ventana del juego. La prueba empieza cuando está activa y sin menús abiertos.',
    fixedNote: 'Moverse, recibir daño o abrir un menú en el juego detiene la prueba sin resultado.',
    length: 'Duración',
    minutes: (n) => plural(n, '1 minuto', `${n} minutos`),
    gameRunning:
      'El juego está abierto. Durante el análisis, jugar como de costumbre en un lugar con mucha actividad: una base, una aldea, un combate. La aplicación puede quedar detrás del juego.',
    gameClosed: 'Primero, iniciar el juego: el análisis lo registra mientras está abierto.',
    gameUnknown:
      'La aplicación no puede determinar si el juego está abierto. Si no lo está, iniciarlo primero.',
    start: 'Iniciar análisis',
    starting: 'Iniciando',
    problems: {
      'game-not-running':
        'El juego no está abierto con el pack. Iniciarlo y después iniciar el análisis.',
      'cant-measure':
        'Esta computadora no informó datos sobre el funcionamiento del juego, así que el análisis no pudo registrarlo. Los detalles están en el registro de la aplicación.',
      'not-installed': 'El pack no está instalado en esta carpeta del juego.',
      busy: 'Ya hay un análisis en curso.',
      'too-short':
        'El análisis terminó antes de reunir medio minuto de lecturas, así que no tiene resultado.',
      'test-needs-mod':
        'El juego abierto no tiene la prueba fija. Está en la versión más nueva del mod CosmioCraft del pack: actualizar el pack y después volver a iniciar el juego.',
      'test-stopped':
        'La prueba fija no tiene resultado: la ventana del juego no estaba activa, se abrió un menú, o el jugador se movió o recibió daño.',
    },
    recording: 'Registrando',
    elapsed: (done, total) => `${done} de ${total}`,
    recordingNote:
      'El resultado aparece cuando termina el análisis. Cerrar el juego lo termina antes, con lo registrado hasta ese momento.',
    now: 'Ahora',
    stop: 'Detener análisis',
    stopping: 'Deteniendo',
    thread: 'Procesador (el hilo del juego con más carga)',
    graphics: 'Placa de video',
    gameMemory: 'Memoria del juego en uso',
    renderThread: 'Procesador (el hilo de renderizado del juego)',
    javaHeap: 'Memoria del juego en uso (heap de Java)',
    frameRate: 'Tasa de fotogramas',
    fps: (fps) => `${fps} FPS`,
    fpsRange: (average, lowest) => `promedio ${average}, mínimo ${lowest}`,
    computerMemory: 'Memoria de la computadora en uso',
    notRead: 'Esta computadora no lo informa',
    readFailed: 'No se pudo leer',
    graphicsEstimated: 'Placa de video (estimada a partir de los fotogramas del juego)',
    diskReads: 'Memoria leída de vuelta del disco',
    mbPerSecond: (mb) => `${mb} MB/s`,
    clock: 'Velocidad del procesador (respecto de su velocidad nominal)',
    waiting: 'Primera lectura en un momento',
    gb: (amount) => `${amount} GB`,
    gbOf: (used, total) => `${used} de ${total} GB`,
    limits: {
      processor: 'El procesador limita la tasa de fotogramas',
      graphics: 'La placa de video limita la tasa de fotogramas',
      'processor-or-graphics': 'El procesador o la placa de video limita la tasa de fotogramas',
      'computer-memory': 'A la computadora le falta memoria',
      freezes: 'El juego se congeló',
      'frame-limit': 'El juego alcanza la tasa de fotogramas máxima que permiten sus opciones',
      none: 'Ninguna parte funcionó al límite',
    },
    why: {
      processor: (share) =>
        `Durante el ${share} del análisis, el hilo del juego con más carga mantuvo un núcleo del procesador ocupado por completo: el juego tuvo que esperar al procesador.`,
      graphicsAverage: (average) => `El uso promedio de la placa de video fue del ${average}.`,
      graphics: (share) =>
        `Durante el ${share} del análisis, la placa de video estuvo al 90% o más: el juego tuvo que esperarla.`,
      threadAverage: (average) =>
        `El hilo del juego con más carga usó en promedio el ${average} de un núcleo del procesador.`,
      processorOrGraphics: (share) =>
        `Durante el ${share} del análisis, el hilo del juego con más carga mantuvo un núcleo del procesador ocupado por completo. Esta computadora no informa el uso de su placa de video, y una placa de video exigida al máximo se ve igual desde el lado del procesador.`,
      memory: (share) =>
        `Durante el ${share} del análisis, a la computadora le quedó poca memoria libre. En ese caso pasa memoria al disco, lo que hace que el juego se trabe.`,
      none: 'Ninguna parte se mantuvo al límite por mucho tiempo. La tasa de fotogramas la fijó el límite de fotogramas o la sincronización vertical de Opciones de gráficos, o a la computadora le sobraba capacidad.',
      noneMeasured:
        'Ninguna parte se mantuvo al límite por mucho tiempo y no se registraron congelamientos largos.',
      frameLimit: (share, fps) =>
        `Durante el ${share} del análisis, el juego funcionó a los ${fps} FPS fijados como límite de fotogramas en Opciones de gráficos.`,
      vsync: (share, fps) =>
        `Durante el ${share} del análisis, el juego funcionó a los ${fps} FPS de la pantalla: la sincronización vertical de Opciones de gráficos no permite más.`,
      freezes: (count, total, longest) =>
        plural(
          count,
          `La imagen se detuvo una vez, durante ${longest} s.`,
          `La imagen se detuvo ${count} veces, ${total} s en total; la más larga duró ${longest} s.`,
        ),
      slowest: (low, ms) =>
        `El 1% de fotogramas más lentos fue a ${low} FPS; el fotograma más lento tardó ${ms} ms.`,
      fixedTest: (average, low) =>
        `La prueba fija promedió ${average} FPS; el 1% de fotogramas más lentos fue a ${low} FPS.`,
      fixedBefore: (average, when) =>
        `La prueba fija anterior desde el mismo lugar, ${when}, promedió ${average} FPS.`,
      renderProcessor: (share) =>
        `Durante el ${share} del análisis, el hilo de renderizado del juego mantuvo un núcleo del procesador ocupado por completo: el juego tuvo que esperar al procesador.`,
      renderThreadAverage: (average) =>
        `El hilo de renderizado del juego usó en promedio el ${average} de un núcleo del procesador.`,
      renderProcessorOrGraphics: (share) =>
        `Durante el ${share} del análisis, el hilo de renderizado del juego mantuvo un núcleo del procesador ocupado por completo. Esta computadora no informa el uso de su placa de video, y una placa de video exigida al máximo se ve igual desde el lado del procesador.`,
      frameRate: (average, lowest) =>
        `La tasa de fotogramas promedió ${average} FPS; los 2 segundos más lentos fueron a ${lowest} FPS.`,
    },
    freezeCauses: {
      memory: 'computadora sin memoria libre',
      paused: 'computadora suspendida o en pausa',
      'garbage-collection': 'limpieza de memoria de Java',
      window: 'sistema de ventanas',
      'graphics-driver': 'controlador de video',
      waiting: 'espera de otra tarea',
      loading: 'carga del mundo',
      game: 'código del juego',
    },
    freezeWhy: {
      memory:
        'La computadora casi no tenía memoria libre y pasó memoria al disco. Cerrar otros programas deja más para el juego.',
      paused:
        'Se detuvo toda la computadora, como cuando se suspende. La configuración de energía del sistema fija cuándo ocurre.',
      'garbage-collection':
        'La mayor parte de ese tiempo se fue en la limpieza de la memoria del juego que hace Java.',
      window:
        'La mayor parte de ese tiempo, el juego esperó a las ventanas del sistema, como cuando se mueve una ventana o cambia una pantalla.',
      'graphics-driver':
        'La mayor parte de ese tiempo, el juego esperó al controlador de video. Un controlador más nuevo del fabricante de la placa de video puede ayudar.',
      waiting: 'La mayor parte de ese tiempo, el juego esperó a otra de sus propias tareas.',
      loading: 'La mayor parte de ese tiempo, el juego estaba cargando el mundo.',
      game: 'La mayor parte de ese tiempo, el juego estaba ocupado con su propio código.',
    },
    freezeMod: (mod) => `El mod con el que más probablemente estaba ocupado: ${mod}.`,
    freezes: 'Congelamientos',
    freezesTotal: (count, seconds) =>
      plural(count, `1, ${seconds} s`, `${count}, ${seconds} s en total`),
    noFreezes: 'Ninguno',
    freezeLength: (seconds) => `${seconds} s`,
    found: {
      title: 'También se encontró',
      freezes: (count, total, cause) =>
        plural(
          count,
          `1 congelamiento de ${total} s, causa: ${cause}.`,
          `${count} congelamientos, ${total} s en total, causa principal: ${cause}.`,
        ),
      slow: (seconds) =>
        `${seconds} s muy por debajo de la tasa de fotogramas habitual, sin ninguna parte al límite.`,
      slowPart: (seconds, part) =>
        `${seconds} s muy por debajo de la tasa de fotogramas habitual, sobre todo por: ${part}.`,
      slowParts: {
        processor: 'procesador',
        graphics: 'placa de video',
        'computer-memory': 'memoria de la computadora',
        'garbage-collection': 'limpieza de memoria de Java',
      },
      memoryLeft: (gb) => `La memoria libre de la computadora bajó hasta ${gb} GB.`,
      strongerCard: (used, other) =>
        `El juego usa ${used} y no ${other}. La configuración de gráficos del sistema elige la placa de cada programa.`,
      battery:
        'La computadora funcionó con la batería, lo que reduce la velocidad del procesador y de la placa de video.',
      clock: (percent) =>
        `El procesador bajó hasta el ${percent} de su velocidad nominal bajo carga: calor o un modo de ahorro de energía.`,
      serverTick: (ms) =>
        `Ticks del servidor de hasta ${ms} ms en promedio: por encima de 50 ms, el propio mundo se vuelve lento.`,
    },
    fixLevel: {
      low: 'El nivel de gráficos Bajo reduce la distancia de renderizado a 6 chunks y los efectos del clima y del aire, y desactiva las nubes, las sombras y la iluminación suave, lo que deja menos trabajo en cada fotograma.',
      medium:
        'El nivel de gráficos Medio reduce la distancia de renderizado a 10 chunks y muestra nubes planas, lo que deja menos trabajo en cada fotograma.',
      high: 'El nivel de gráficos Alto muestra más elementos en cada fotograma.',
    },
    fixClose: 'Primero, cerrar el juego: el cambio se aplica la próxima vez que se inicie.',
    alreadyLow:
      'El nivel de gráficos ya es Bajo. Cerrar otros programas que usen el procesador o la placa de video deja más recursos para el juego.',
    otherLevel: (level, fps, checks, more) =>
      `Con el nivel ${level}, ${plural(
        checks,
        'un análisis anterior en esta computadora promedió',
        `${checks} análisis anteriores en esta computadora promediaron`,
      )} ${fps} FPS, ${
        more > 0 ? `${more} más que` : more < 0 ? `${-more} menos que` : 'lo mismo que'
      } este análisis.`,
    shaders: [
      'Si los shaders están activados, desactivarlos en el juego es lo que más ayuda. La tecla figura en ',
      { page: 'controls', text: 'Controles' },
      '.',
    ],
    memoryHas: (gameGb, computerGb) =>
      `El juego tiene ${gameGb} GB de los ${computerGb} GB de esta computadora.`,
    memoryLeaves: (gb) => `Con ${gb} GB queda más memoria para el sistema y otros programas.`,
    memoryFull: (gameGb) =>
      `El juego usó casi todos sus ${gameGb} GB, así que Java tuvo que limpiar la memoria a menudo.`,
    memoryMore: (gb) => `${gb} GB es adecuado para esta computadora y deja más lugar a Java.`,
    closePrograms: 'Cerrar otros programas, como el navegador web, deja más memoria para el juego.',
    apply: (level) => `Aplicar nivel ${level}`,
    giveMemory: (gb) => `Asignar ${gb} GB al juego`,
    applied: 'Guardado. Se aplica la próxima vez que se inicie el juego.',
    newCheck: 'Nuevo análisis',
    readings: 'Lecturas',
    readingsCount: (minutes, seconds) =>
      plural(seconds, `${minutes}, una por segundo`, `${minutes}, una cada ${seconds} segundos`),
    lengthSeconds: (minutes, seconds) => `${minutes} min ${seconds} s`,
    average: (average, peak) => `promedio ${average}, máximo ${peak}`,
    at: (time, value) => `a los ${time}: ${value}`,
    noFigures: 'sin datos del juego',
    gaps: {
      'not-focused': 'juego en segundo plano',
      'screen-open': 'menú abierto',
      'no-world': 'fuera de un mundo',
    },
    saveReport: 'Guardar informe',
    saving: 'Guardando',
    saved: {
      desktop: 'Guardado en el Escritorio como',
      downloads: 'Guardado en la carpeta Descargas como',
    },
    showReport: 'Mostrar en la carpeta',
    separator: ', ',
    sentences: (parts) => parts.join(' '),
    foot: (span, facts) => `${span}. ${facts}.`,
    span: (from, to) => `${from} hasta ${to}`,
    pack: (version) => `CosmioCraft ${version}`,
    level: (level) => `nivel de gráficos ${level}`,
    customLevel: 'opciones de gráficos personalizadas',
    memoryOf: (gameGb, computerGb) => `${gameGb} GB de ${computerGb} GB`,
    computerMemoryOnly: (gb) => `${gb} GB de memoria`,
    threads: (n) => plural(n, '1 hilo de procesador', `${n} hilos de procesador`),
    endedEarly: 'terminado antes de tiempo',
    renderDistance: (chunks) =>
      plural(
        chunks,
        'distancia de renderizado 1 chunk',
        `distancia de renderizado ${chunks} chunks`,
      ),
    cap: {
      limit: (fps) => `límite ${fps} FPS`,
      vsync: (fps) => `sincronización vertical a ${fps} FPS`,
    },
    noCap: 'sin límite de fotogramas',
    shadersOn: 'shaders activados',
    earlier: 'Análisis anteriores',
    show: 'Ver',
    back: 'Atrás',
    view: 'Vista',
    views: { sessions: 'Sesiones de juego', check: 'Análisis de rendimiento' },
    sessions: {
      failed: 'No se pudieron leer las sesiones de juego.',
      title: 'Sesiones recientes',
      note: 'Los datos de fotogramas cuentan solo el tiempo en un mundo, con la ventana del juego activa y sin menús abiertos. La memoria es el heap de Java.',
      empty:
        'Todavía no hay sesiones de juego registradas. El mod CosmioCraft del pack registra cada sesión desde que se inicia el juego hasta que se cierra.',
      columns: {
        session: 'Sesión',
        fps: 'FPS promedio',
        low: 'FPS 1% más bajo',
        slowest: 'Fotograma más lento',
        freezes: 'Congelamientos',
        memory: 'Memoria máxima',
        join: 'Tiempo de entrada',
        tick: 'Tick del servidor',
        report: 'Informe',
      },
      save: 'Guardar',
      times: {
        version: 'Versión del pack',
        start: 'Inicio del juego, mediana',
        join: 'Entrada al servidor, mediana',
        starts: (count) => plural(count, '1 inicio', `${count} inicios`),
        joins: (count) => plural(count, '1 entrada', `${count} entradas`),
      },
      length: (hours, minutes) =>
        hours === 0
          ? minutes === 0
            ? 'menos de 1 min'
            : `${minutes} min`
          : `${hours} h ${minutes} min`,
      running: 'En curso',
      stopped: (place) => `Se detuvo ${place}`,
      stoppedUnknown: 'No se cerró normalmente',
      ms: (ms) => `${ms} ms`,
      seconds: (seconds) => `${seconds} s`,
      gbOf: (used, max) => `${used} de ${max} GB`,
      freezes: (count, seconds) => (count === 0 ? '0' : `${count} (${seconds} s)`),
    },
    live: {
      waiting: 'Los datos del juego empiezan cuando termina de cargar.',
      withoutMod: 'El juego abierto no envía datos: se ejecuta sin el mod CosmioCraft del pack.',
      slowest: (fps, ms) => `${fps} FPS, fotograma más lento ${ms} ms`,
      ago: (time, value) => `hace ${time}: ${value}`,
      noFrames: 'Sin fotogramas contados',
      gameMemory: 'Memoria del juego',
      renderThread: 'Hilo de renderizado',
      ofCore: (percent) => `${percent} de un núcleo`,
      processor: 'Procesador',
      ofAll: (percent) => `${percent} de todos los núcleos`,
      serverTick: 'Tick del servidor',
      notCounted: {
        'not-focused':
          'Los fotogramas no se cuentan mientras la ventana del juego está en segundo plano.',
        'screen-open': 'Los fotogramas no se cuentan mientras hay un menú o una pantalla abierta.',
        'no-world': 'Los fotogramas se cuentan solo en un mundo.',
      },
    },
  },

  server: {
    heading: 'Servidor',
    askAddress: 'Escribir la dirección del servidor. La proporciona el administrador del servidor.',
    noAddress: 'Sin dirección de servidor. La proporciona el administrador del servidor.',
    setAddress: 'Escribir dirección',
    addressLabel: 'Dirección del servidor',
    save: 'Guardar',
    cancel: 'Cancelar',
    change: 'Cambiar',
    checkAgain: 'Volver a revisar',
    checking: 'Revisando',
    invalid:
      'No es una dirección de servidor válida. Ejemplos: play.example.com, 203.0.113.5:25565.',
    saveFailed: 'No se pudo guardar la dirección. Volver a intentar.',
    checkFailed: 'No se pudo revisar el estado del servidor. Volver a intentar.',
    online: (n, max) =>
      n === 0
        ? 'En línea, sin jugadores'
        : max > 0
          ? `En línea, ${n} de ${max} jugadores`
          : plural(n, 'En línea, 1 jugador', `En línea, ${n} jugadores`),
    morePlayers: (n) => `y ${n} más`,
    problem: {
      'not-found':
        'La dirección no lleva a ningún servidor. Revisar que no tenga errores de tipeo.',
      'no-answer': 'Sin respuesta. El servidor puede estar reiniciándose.',
      refused: 'Fuera de línea. El host responde, pero el servidor no está en ejecución.',
      'bad-reply': 'La dirección respondió, pero no como un servidor de Minecraft.',
    },
    maintenance: 'En mantenimiento. Puede que no se pueda entrar hasta que termine.',
    restart: (when) => `Reinicio previsto: ${when}`,
    day: (day) => `Día ${day} en el mundo`,
    milestones: {
      heading: 'Hitos',
      none: 'Todavía no hay primeros ni metas.',
      firsts: 'Primeros del servidor',
      dimension: (world) => `Primero en ${world}`,
      advancement: (title) => `Primero en conseguir ${title}`,
      chapter: (title) => `Primero en completar ${title}`,
      works: 'Obras comunes',
      score: (score, next) => (next === null ? `${score}, todos superados` : `${score} de ${next}`),
    },
    firstIn: {
      'minecraft:overworld': 'Primero en el mundo normal',
      'minecraft:the_nether': 'Primero en el Nether',
      'minecraft:the_end': 'Primero en el End',
      'aether:the_aether': 'Primero en el Aether',
      'twilightforest:twilight_forest': 'Primero en el Bosque Crepuscular',
      'undergarden:undergarden': 'Primero en el Undergarden',
      'the_bumblezone:the_bumblezone': 'Primero en la Bumblezone',
      'deeperdarker:otherside': 'Primero en el Más Allá',
      'northstar:moon': 'Primero en la Luna',
      'northstar:mars': 'Primero en Marte',
      'northstar:venus': 'Primero en Venus',
      'northstar:mercury': 'Primero en Mercurio',
      'northstar:earth_orbit': 'Primero en la órbita terrestre',
      'northstar:mars_orbit': 'Primero en la órbita de Marte',
      'northstar:venus_orbit': 'Primero en la órbita de Venus',
      'northstar:mercury_orbit': 'Primero en la órbita de Mercurio',
    },
    voice: {
      checking: 'Chat de voz: revisando',
      failed: 'Chat de voz: no se pudo leer la configuración.',
      notInstalled: 'Chat de voz: Simple Voice Chat no está instalado.',
      disabled: 'Chat de voz: desactivado en su configuración.',
      connected: 'Chat de voz: conectado en la última sesión de juego.',
      noAnswer: 'Chat de voz: el servidor no respondió en la última sesión de juego.',
      noAnswerHint:
        'Suele indicar que el puerto UDP de voz del servidor está cerrado. Solo el administrador del servidor puede abrirlo.',
      notTried: 'Chat de voz: sin conexión en la última sesión de juego.',
      pushToTalk: (key) => `Presionar para hablar: ${key}`,
      noKey: 'Presionar para hablar: sin tecla asignada',
      voiceActivated: 'Activado por voz',
    },
  },
};
