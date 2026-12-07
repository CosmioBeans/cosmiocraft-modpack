// Every text a player sees, in neutral Latin American Spanish (es-419), as en.ts has them in English.
// Address: tú, never vos or vosotros, as Minecraft's own Spanish and Microsoft's Spanish (Neutral) style guide do.
// Words every Spanish speaker reads the same way, following that guide: "equipo" for the computer (never
// computadora or ordenador), "selecciona" for pressing a button, "aplicación" (not "app"), "aquí", "dentro".
// Glossary (keep later texts consistent with it):
//   pack: el pack (the modpack; players say it so) ... mod: el mod, los mods ... launcher: el launcher
//   world: el mundo ... server: el servidor ... game folder: la carpeta del juego ... key: la tecla
//   key layout: la distribución de teclas ... optional mods: los mods opcionales ... extras: los extras
//   crash: el juego se cierra inesperadamente (not "falla": the guide avoids "fallo/falló")
//   graphics card: la tarjeta gráfica; driver: el controlador ... video settings: la configuración de video
//   to start (the game): iniciar; to press (a key): presionar ... problem report: el informe de problemas
//   whoever runs the server: quien administra el servidor ... Recycle Bin: la Papelera de reciclaje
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
  locale: 'es-419',
  startFailed: 'CosmioCraft no pudo iniciarse. Ciérralo y vuelve a abrirlo.',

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
      'Primero cierra Minecraft. El juego guarda su propia configuración al cerrarse, encima de cualquier cambio.',
    'launcher-running':
      'Primero cierra el launcher. Guarda su propia configuración al cerrarse, encima de cualquier cambio.',
    busy: 'Espera a que termine la instalación o actualización que está en curso.',
    'not-installed': 'El pack no está instalado en esta carpeta del juego.',
    offline: 'No se pudo conectar con GitHub. Revisa la conexión a internet e inténtalo de nuevo.',
    damaged: 'Una descarga llegó dañada todas las veces. Inténtalo de nuevo más tarde.',
    'read-only': 'No se puede cambiar la carpeta del juego. Revisa que no sea de solo lectura.',
    'disk-full': 'El disco está lleno. Libera espacio e inténtalo de nuevo.',
    disk: 'No se pudo cambiar un archivo de la carpeta del juego. Inténtalo de nuevo.',
    cancelled: 'Se detuvo. No se cambió nada.',
    'no-minecraft-folder':
      'Minecraft todavía no se abrió en este equipo. Abre el launcher una vez, inicia sesión e inténtalo de nuevo.',
    'launcher-not-set-up':
      'El Minecraft Launcher todavía no terminó de prepararse. Ábrelo una vez, inicia sesión, ciérralo e inténtalo de nuevo.',
    'launcher-file':
      'No se pudo leer ni cambiar la lista de instalaciones del launcher. Cierra el launcher e inténtalo de nuevo.',
    'missing-requirement': 'Un extra que elegiste necesita otro. Elige los dos, o ninguno.',
    'not-enough-space':
      'El disco no tiene espacio suficiente para el pack. Libera espacio e inténtalo de nuevo.',
    'java-download':
      'No se pudo descargar Java 21, que necesita el instalador de NeoForge. Revisa la conexión a internet e inténtalo de nuevo.',
    neoforge:
      'El instalador de NeoForge no terminó bien. Inténtalo de nuevo y, si vuelve a pasar, crea un informe de problemas en Ayuda.',
    'shared-folder':
      'La carpeta del juego también contiene los archivos propios de Minecraft, así que no se puede apartar. Usa Revisar y reparar en Ayuda.',
    'reinstall-stuck':
      'La reinstalación no terminó y la carpeta anterior del juego no pudo volver a su lugar. No se perdió nada: está en la lista de abajo.',
    'reinstall-copy-back':
      'El pack se instaló desde cero, pero algunas de tus cosas no se pudieron copiar de vuelta. Siguen todas en la carpeta anterior del juego, en la lista de abajo.',
    unknown:
      'Algo salió mal. Inténtalo de nuevo y, si vuelve a pasar, crea un informe de problemas en Ayuda.',
  },

  sidebar: {
    packVersion: (version) => `Pack ${version}`,
    appVersion: (version) => `Aplicación ${version}`,
  },

  appUpdate: {
    ready: (version) => `La versión ${version} de la aplicación está lista.`,
    restart: 'Reiniciar para actualizar',
    out: (version) => `Ya está disponible la versión ${version} de la aplicación.`,
    download: 'Descargarla',
  },

  launcher,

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
    modifiers: { alt: 'Alt', control: 'Ctrl', shift: 'Mayús' },
  },

  gameActions: {
    names: {
      'key.forward': 'Avanzar',
      'key.back': 'Retroceder',
      'key.left': 'Moverse a la izquierda',
      'key.right': 'Moverse a la derecha',
      'key.jump': 'Saltar',
      'key.sneak': 'Agacharse',
      'key.sprint': 'Correr',
      'key.attack': 'Atacar/destruir',
      'key.use': 'Usar objeto/colocar bloque',
      'key.pickItem': 'Elegir bloque',
      'key.inventory': 'Abrir/cerrar inventario',
      'key.drop': 'Soltar el objeto seleccionado',
      'key.swapOffhand': 'Pasar el objeto a la otra mano',
      'key.chat': 'Abrir el chat',
      'key.command': 'Abrir un comando',
      'key.playerlist': 'Lista de jugadores',
      'key.screenshot': 'Captura de pantalla',
      'key.togglePerspective': 'Cambiar perspectiva',
      'key.smoothCamera': 'Cámara cinemática',
      'key.fullscreen': 'Pantalla completa',
      'key.spectatorOutlines': 'Resaltar jugadores (espectador)',
      'key.advancements': 'Progresos',
      'key.socialInteractions': 'Interacciones sociales',
      'key.saveToolbarActivator': 'Guardar la barra rápida',
      'key.loadToolbarActivator': 'Cargar la barra rápida',
    },
    hotbar: (slot) => `Casilla ${slot}`,
  },

  home: {
    checking: 'Revisando tu pack',
    failed: 'No se pudo revisar tu pack',
    failedLead: 'Algo salió mal al leer la carpeta del juego.',
    tryAgain: 'Intentar de nuevo',
    title: {
      ready: 'Listo para jugar',
      update: 'Primero actualiza',
      'not-installed': 'Todavía no está instalado',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} está instalado. Para jugar, inicia su instancia en tu launcher.`
        : `CosmioCraft ${version} está instalado. Para jugar, abre ${launcher[name ?? 'official']}, elige CosmioCraft y selecciona Jugar.`,
    updateLead: (installed, latest) =>
      `Ya está disponible CosmioCraft ${latest} y tienes la ${installed}. El servidor puede rechazar un pack anterior.`,
    notInstalledLead:
      'El pack se instala en el launcher que ya usas. Tarda unos minutos, y tus mundos y tu configuración no se tocan.',
    setUp: 'Instalarlo',
    updateNow: 'Actualizar ahora',
    crashed: 'Tu última partida se cerró inesperadamente.',
    seeWhy: 'Ver qué hacer',
    offline: 'No se pudo conectar con GitHub, así que puede haber un pack más reciente.',
    noRelease: 'GitHub todavía no tiene ninguna versión del pack.',
    whatsNew: (version) => `Novedades de la versión ${version}`,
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
    tryAgain: 'Intentar de nuevo',
    notInstalled: 'El pack trae su propia distribución de teclas. Primero instálalo desde Inicio.',
    noPackData:
      'No se pudo obtener de GitHub la distribución de teclas del pack. Revisa la conexión a internet e inténtalo de nuevo.',
    notPlayed:
      'El juego todavía no se inició con el pack. Estas son las teclas con las que empieza.',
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
      'Todas las teclas vuelven a las del pack, también las que cambiaste. Se guarda una copia de tu configuración anterior en la carpeta backups del juego.',
    resetConfirm: 'Volver a las del pack',
    cancel: 'Cancelar',
    resetDone:
      'Listo. Todas las teclas vuelven a ser las del pack a partir de la próxima vez que se inicie el juego.',
    groups: 'Grupos de teclas',
    allGroups: 'Todas las teclas',
    find: 'Buscar una tecla',
    findHint: 'Un nombre, o una tecla como Alt+J',
    count: (n) => plural(n, '1 tecla', `${n} teclas`),
    noMatch: (query) =>
      `Ninguna tecla coincide con “${query}”. Prueba con parte de un nombre, como “map” o “voice”.`,
    notSet: 'Sin asignar',
    packKey: (name) => `La tecla del pack es ${name}.`,
    usePackKey: 'Usar la tecla del pack',
    sameKeyAs: (labels) => `Misma tecla que ${labels.join(', ')}.`,
  },

  install: {
    preparing: 'Viendo qué hay que hacer',
    steps: {
      'pack-data': 'Obteniendo el pack',
      checking: 'Revisando los archivos',
      java: 'Descargando Java 21',
      neoforge: 'Instalando NeoForge',
      mods: 'Descargando mods',
      settings: 'Preparando las teclas y la configuración',
      profile: 'Agregando CosmioCraft al launcher',
      moving: 'Apartando archivos antiguos',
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
        '1 archivo antiguo del pack se mueve a una carpeta de copia de seguridad.',
        `${n} archivos antiguos del pack se mueven a una carpeta de copia de seguridad.`,
      ),
    foreign: (n) =>
      plural(
        n,
        'Esta carpeta ya tiene 1 archivo de mod. Muévelo primero a una carpeta de copia de seguridad para que el juego cargue solo el pack.',
        `Esta carpeta ya tiene ${n} archivos de mods. Muévelos primero a una carpeta de copia de seguridad para que el juego cargue solo el pack.`,
      ),
    newExtras: 'El pack tiene mods opcionales nuevos. ¿Quieres agregar alguno?',
    extras: 'Mods opcionales',
    needs: (names) => `Necesita ${list(names)}.`,
    noLauncherFolder:
      'Minecraft todavía no se abrió en este equipo. Abre el launcher una vez, inicia sesión y después vuelve aquí.',
    launcherNotSetUp:
      'El Minecraft Launcher todavía no terminó de prepararse. Ábrelo una vez, inicia sesión, ciérralo y después vuelve aquí.',
    missing: (names) => `${list(names)} necesita otro mod opcional. Elige los dos, o ninguno.`,
    space: (need, free) =>
      `El pack necesita ${mb(need)} MB en este disco, y hay ${mb(free)} MB libres.`,
    start: {
      install: 'Instalar',
      update: 'Actualizar',
      repair: 'Reparar',
    },
    cancel: 'Cancelar',
    tryAgain: 'Intentar de nuevo',
    installed: (version) => `CosmioCraft ${version} está instalado.`,
    updated: (version) => `Se actualizó a CosmioCraft ${version}.`,
    repaired: (n) =>
      n === 0
        ? 'Todos los archivos del pack ya estaban bien. No hubo que arreglar nada.'
        : plural(
            n,
            'Se repuso 1 archivo que faltaba o estaba dañado.',
            `Se repusieron ${n} archivos que faltaban o estaban dañados.`,
          ),
    extrasDone: 'Guardado. Los mods opcionales cambian la próxima vez que se inicie el juego.',
    theirs: (n) =>
      plural(n, '1 mod tuyo se quedó en su lugar.', `${n} mods tuyos se quedaron en su lugar.`),
  },

  setup: {
    steps: { launcher: 'Tu launcher', server: 'El servidor', install: 'Instalar' },
    stepsLabel: 'Preparación',
    looking: 'Buscando launchers',
    launcherTitle: '¿Dónde juegas Minecraft?',
    launcherLead:
      'CosmioCraft instala el pack en el launcher que ya usas. Ahí sigues iniciando sesión y seleccionando Jugar.',
    launcherLabel: 'Launcher',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Otro launcher',
    },
    foundAt: (folder) => `Encontrado. Carpeta del juego: ${folder}`,
    found: 'Está en este equipo',
    notFound: 'No está en este equipo',
    otherDetail:
      'Prism, CurseForge, MultiMC u otro: elige la carpeta de su instancia y CosmioCraft la llena con el pack.',
    noneFound: {
      before: 'No se encontró ningún launcher en este equipo. Instala el Minecraft Launcher desde ',
      link: 'minecraft.net',
      after: ' y vuelve aquí, o elige la carpeta de otro launcher.',
    },
    notThere: (name) => `${name} no está en este equipo. Instálalo primero o elige otro.`,
    ownProfile:
      'El pack tiene su propio perfil o instancia. Tus otros mundos, packs y configuración se quedan como están.',
    pickFolder: 'Elegir la carpeta de la instancia',
    pickAnother: 'Elegir otra carpeta',
    picked: (folder) => `El pack se instala en ${folder}`,
    instances: 'O usa una instancia que está en este equipo:',
    folderProblems: {
      'not-found': 'Esa carpeta no existe.',
      'not-a-folder': 'Eso es un archivo, no una carpeta.',
      'not-absolute': 'Esa no es la ruta completa de una carpeta.',
      empty: 'No se eligió ninguna carpeta.',
    },
    needFolder: 'Primero elige la carpeta de la instancia.',
    continue: 'Continuar',
    back: 'Atrás',
    serverTitle: 'El servidor',
    serverSet: (address) => `Inicio muestra si ${address} está en línea.`,
    skip: 'Omitir por ahora',
    installTitle: 'Instalar',
    installLead: 'Elige los mods opcionales que quieras y después instala. Tarda unos minutos.',
    goHome: 'Ir a Inicio',
  },

  extras: {
    title: 'Extras y gráficos',
    loading: 'Leyendo tu configuración de video',
    failed: 'No se pudo leer tu configuración de video.',
    tryAgain: 'Intentar de nuevo',
    notInstalled:
      'Primero instala el pack desde Inicio. Después elige aquí cuánto dibuja el juego.',
    graphics: 'Gráficos',
    level: 'Nivel de gráficos',
    levels: { low: 'Bajo', medium: 'Medio', high: 'Alto' },
    levelNotes: {
      low: 'Para equipos portátiles antiguos: poca distancia de visión, hojas planas, sin nubes ni sombras.',
      medium:
        'Para la mayoría de los equipos: todo lo que muestra el servidor, con una tasa de fotogramas estable.',
      high: 'Para equipos para juegos: mucha distancia de visión, nubes en 3D y todos los efectos.',
    },
    ownMix:
      'Tu configuración de video es una combinación propia. Elegir un nivel reemplaza la distancia de renderizado, las hojas, las partículas, las sombras, las nubes y la iluminación.',
    suits: (level) =>
      `${level} es adecuado para este equipo. Cada opción se puede seguir cambiando en la configuración de video del juego.`,
    apply: 'Aplicar',
    undo: 'Deshacer',
    saving: 'Guardando',
    saved: 'Guardado. Se aplica la próxima vez que se inicie el juego.',
    mods: 'Mods opcionales',
    modsFailed: 'No se pudieron leer los mods opcionales.',
    modsOffline:
      'No se pudo obtener de GitHub la lista de mods opcionales del pack. Revisa la conexión a internet.',
    applyMods: (n) => plural(n, 'Aplicar 1 cambio', `Aplicar ${n} cambios`),
  },

  settings: {
    title: 'Configuración',
    game: 'Juego',
    launcher: 'Launcher',
    launcherNames: {
      official: 'Minecraft Launcher, instalación “CosmioCraft”',
      sklauncher: 'SKlauncher, perfil “CosmioCraft”',
      other: 'Otro launcher, con su propia instancia de CosmioCraft',
    },
    noLauncher: 'Todavía no se eligió. Al instalar el pack se pregunta.',
    gameFolder: 'Carpeta del juego',
    noGameFolder: 'Todavía no hay ninguna. Al instalar el pack se crea una.',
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
      `Adecuada para este pack en este equipo, que tiene ${computerGb} GB.`,
    memoryLow: 'Muy poca para tantos mods: el juego puede trabarse o cerrarse inesperadamente.',
    memoryHigh: 'Más de la que necesita el pack, y le queda menos al resto del equipo.',
    memoryElsewhere: (gb, computerGb) =>
      `Configúrala en tu launcher, para la instancia de CosmioCraft. ${gb} GB es adecuado para este equipo, que tiene ${computerGb} GB.`,
    memoryNoProfile:
      'El launcher todavía no tiene una instalación de CosmioCraft. Al instalar el pack se crea una.',
    save: 'Guardar',
    saving: 'Guardando',
    undo: 'Deshacer',
    memorySaved: (gb) =>
      `Guardado. El juego tendrá ${gb} GB a partir de la próxima vez que se inicie.`,
    server: 'Servidor',
    serverAddress: 'Dirección del servidor',
    noServer: 'Todavía no hay ninguna. Quien administra el servidor te la puede dar.',
    change: 'Cambiar',
    app: 'Aplicación',
    language: 'Idioma',
    version: 'Versión',
    fix: 'Arreglar o quitar',
    cleanup: {
      name: 'Limpiar archivos antiguos',
      about:
        'Busca lo que dejaron las instalaciones anteriores: versiones descargadas, scripts de ayuda, archivos temporales, el antiguo menú de PowerShell e instalaciones de más en el launcher.',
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
        'old-menu': 'Antiguo menú de PowerShell',
        'launcher-profile': 'Instalación del launcher',
        'other-game-folder': 'Otra carpeta del juego',
      },
      worlds: (n) => plural(n, 'contiene 1 mundo', `contiene ${n} mundos`),
      folderWarning: 'Si marcas una carpeta del juego, se van con ella sus mundos y capturas.',
      move: {
        windows: 'Mover lo marcado a la Papelera de reciclaje',
        mac: 'Mover lo marcado a la Papelera',
        linux: 'Mover lo marcado a la Papelera',
      },
      moving: 'Quitando',
      removed: (n) => plural(n, 'Se quitó 1 elemento.', `Se quitaron ${n} elementos.`),
      failed: (names) =>
        `No se pudo quitar ${list(names)}. Cierra cualquier programa que lo esté usando e inténtalo de nuevo.`,
    },
    reinstall: {
      name: 'Reinstalación limpia',
      about:
        'Para una instalación que Revisar y reparar no arregla. La carpeta del juego se aparta, el pack se instala desde cero y vuelven tus mundos, capturas, configuración y teclas.',
      notInstalled: 'El pack no está instalado, así que no hay nada que reinstalar.',
      sharedFolder:
        'La carpeta del juego también contiene los archivos propios de Minecraft, así que no se puede apartar. Revisar y reparar, en Ayuda, arregla los archivos del pack.',
      start: 'Reinstalar',
      question:
        '¿Reinstalar CosmioCraft desde cero? Se vuelven a descargar todos los mods, lo que tarda unos minutos. Primero cierra Minecraft y el launcher.',
      confirm: 'Reinstalar',
      cancel: 'Cancelar',
      stop: 'Detener',
      done: (version) => `CosmioCraft ${version} se instaló desde cero, con tus cosas de vuelta.`,
      checkFirst:
        'La carpeta anterior del juego se queda hasta que juegues una vez y compruebes que están todos tus mundos.',
      oldFolders: (n) =>
        plural(
          n,
          'Todavía hay una carpeta anterior del juego, de una reinstalación limpia:',
          `Todavía hay ${n} carpetas anteriores del juego, de reinstalaciones limpias:`,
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
        'Quita el pack de este equipo: sus mods y su instalación en el launcher. Minecraft, tus otras instalaciones y NeoForge se quedan.',
      notInstalled: 'El pack no está instalado, así que no hay nada que desinstalar.',
      start: 'Desinstalar',
      question:
        '¿Desinstalar CosmioCraft? Tus mundos se quedan en la carpeta del juego, a menos que los borres tú.',
      folderToo: {
        windows:
          'Mover también toda la carpeta del juego a la Papelera de reciclaje. Antes, tus mundos, capturas y configuración se mueven a Documentos.',
        mac: 'Mover también toda la carpeta del juego a la Papelera. Antes, tus mundos, capturas y configuración se mueven a Documentos.',
        linux:
          'Mover también toda la carpeta del juego a la Papelera. Antes, tus mundos, capturas y configuración se mueven a Documentos.',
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
    tryAgain: 'Intentar de nuevo',
    notInstalled:
      'Cuando el pack esté instalado, esta página explica por qué se cerró el juego en cuanto ocurre.',
    neverPlayed:
      'El juego todavía no se inició con el pack. Si se cierra inesperadamente, esta página explica por qué.',
    normal: 'Tu última partida se cerró con normalidad.',
    running: 'Parece que el juego está abierto ahora.',
    unfinished:
      'Tu última partida terminó sin cerrarse: se congeló y se cerró a la fuerza, o el equipo se apagó.',
    crashed: 'Tu última partida se cerró inesperadamente',
    today: (time) => `Hoy a las ${time}`,
    yesterday: (time) => `Ayer a las ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `Minecraft se quedó sin memoria: el pack necesita más de los ${gb} GB que tenía.`,
      outOfMemoryUnknown: 'Minecraft se quedó sin memoria: el pack necesita más de la que tenía.',
      computerOutOfMemory:
        'El equipo se quedó sin memoria mientras el juego estaba abierto. Antes de jugar, cierra otros programas, como el navegador web.',
      modMissing: (names) =>
        `Faltan mods, o tienen una versión que otro mod no acepta: ${list(names)}.`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? 'NeoForge no pudo cargar los mods.'
          : `NeoForge no pudo cargar ${list(names)}.`,
      modFilesHint:
        'Esto pasa con un archivo dañado, o con un mod agregado a mano que no corresponde a las versiones del pack.',
      wrongJava: (found, needed) =>
        `El juego se inició con Java ${found}, pero el pack necesita Java ${needed}.`,
      wrongJavaUnknown: (needed) =>
        `El juego se inició con una versión incorrecta de Java. El pack necesita Java ${needed}.`,
      graphicsDriver: 'El juego se cerró en el controlador de la tarjeta gráfica.',
      graphicsDriverNamed: (driver) =>
        `El juego se cerró en el controlador de la tarjeta gráfica, en ${driver}.`,
      modError: (names) =>
        names.length === 0
          ? 'Un mod tuvo un error.'
          : `El juego se cerró inesperadamente en ${list(names)}.`,
      modChangeFailed: (names) =>
        names.length === 0
          ? 'Un mod no pudo cambiar el código del juego. Esto pasa cuando un mod no corresponde a las versiones del pack.'
          : `${list(names)} no pudo cambiar el código del juego. Esto pasa cuando un mod no corresponde a las versiones del pack.`,
      unknown: 'Lo que escribió el juego no dice por qué.',
    },
    javaFix: {
      official:
        'En el Minecraft Launcher, edita la instalación CosmioCraft, abre Más opciones y vacía el campo del ejecutable de Java, para que el launcher use su propio Java.',
      sklauncher:
        'En SKlauncher, abre la configuración del perfil CosmioCraft y vuelve a poner Java en automático.',
      other: 'Configura tu launcher para que use Java 21 en la instancia de CosmioCraft.',
    },
    driverFix: {
      nvidia: 'Instala el controlador más reciente de NVIDIA y reinicia el equipo.',
      amd: 'Instala el controlador más reciente de AMD y reinicia el equipo.',
      intel: 'Instala el controlador más reciente de Intel y reinicia el equipo.',
      apple: 'Instala la actualización más reciente de macOS desde Configuración del Sistema.',
    },
    driverFixUnknown:
      'Instala el controlador más reciente de la tarjeta gráfica desde el sitio web de su fabricante y reinicia el equipo.',
    driverPage: {
      nvidia: 'Página de controladores de NVIDIA',
      amd: 'Página de controladores de AMD',
      intel: 'Página de controladores de Intel',
    },
    memorySuits: (computerGb, gb) =>
      `Este equipo tiene ${computerGb} GB, así que el juego puede usar ${gb} GB sin problemas.`,
    memoryRaised: (gb) => `Ahora el juego tiene ${gb} GB, más que cuando se cerró.`,
    memoryAtMost:
      'Ya tenía toda la memoria que este equipo puede darle. Cierra otros programas antes de jugar o elige un nivel de gráficos más bajo.',
    memoryInLauncher: (gb) =>
      `Asígnale ${gb} GB en la configuración de tu launcher para la instancia de CosmioCraft.`,
    memoryLess: (gb, computerGb) =>
      `Además, el juego está configurado para usar ${gb} GB de los ${computerGb} GB de este equipo.`,
    giveMemory: (gb) => `Asignar ${gb} GB al juego`,
    memoryDone: (gb) => `Listo. El juego tendrá ${gb} GB a partir de la próxima vez que se inicie.`,
    sendReport:
      'Si vuelve a pasar, crea un informe de problemas aquí abajo y envíaselo a quien administra el servidor.',
    showDetails: 'Ver lo que escribió el juego',
    hideDetails: 'Ocultar lo que escribió el juego',
    from: (file) => `De ${file}`,
    tools: 'Herramientas',
    repairHint:
      'Revisar y reparar, aquí abajo, repone cualquier archivo del pack que falte o esté dañado.',
    repair: {
      heading: 'Revisar y reparar',
      about:
        'Revisa cada archivo del pack y la instalación del launcher, y repone lo que falte o esté dañado.',
      start: 'Revisar y reparar',
    },
    report: {
      heading: 'Informe de problemas',
      about:
        'Un archivo con tus registros, informes de errores y datos del pack, para enviárselo a quien administra el servidor. Se quitan tu token de inicio de sesión, tu nombre de usuario y los nombres de tus carpetas.',
      make: 'Crear un informe',
      making: 'Creando el informe',
      saved: {
        desktop: 'Se guardó en tu Escritorio como',
        downloads: 'Se guardó en tu carpeta Descargas como',
      },
      show: 'Mostrar en la carpeta',
    },
    common: {
      heading: 'Problemas frecuentes',
      wontStart: {
        question: 'El juego no se inicia',
        answer:
          'Si se cierra mientras carga, esta página explica por qué en cuanto ocurre. Si no explica nada, usa Revisar y reparar, más arriba: repone cualquier archivo del pack que falte o esté dañado. Si eso no ayuda, crea un informe de problemas y envíaselo a quien administra el servidor.',
      },
      cantJoin: {
        question: 'No puedo entrar al servidor',
        answer: [
          { page: 'home', text: 'Inicio' },
          ' muestra si el servidor está en línea y si hay un pack más reciente. Si un mensaje del juego habla de mods o versiones que no coinciden, tu pack está desactualizado. Si el servidor no responde, puede estar reiniciándose.',
        ],
      },
      slow: {
        question: 'Va lento o se congela',
        answer: (gb) => [
          'Elige Bajo o Medio en ',
          { page: 'extras', text: 'Extras y gráficos' },
          `. Si el juego tiene menos de ${gb} GB de memoria, asígnale más en `,
          { page: 'settings', text: 'Configuración' },
          '.',
        ],
      },
      crosshair: {
        question: 'Hay un símbolo fijo junto a la mira',
        answer: (key) =>
          `Es el bloqueo de rotación de Quark: mientras está activo, cada bloque que colocas queda orientado hacia el mismo lado. ${key} lo activa y lo desactiva.`,
        noKey: [
          'Es el bloqueo de rotación de Quark: mientras está activo, cada bloque que colocas queda orientado hacia el mismo lado. Ahora no tiene ninguna tecla. En ',
          { page: 'controls', text: 'Controles' },
          ', usa la tecla del pack para esa acción y después presiónala.',
        ],
      },
      looks: {
        question: 'El juego de repente se ve diferente',
        answer: (key) =>
          `${key} activa y desactiva los shaders de Iris. Presiona ${key} otra vez para volver.`,
      },
    },
  },

  server: {
    heading: 'El servidor',
    askAddress: 'Escribe su dirección una sola vez. Quien administra el servidor te la puede dar.',
    addressLabel: 'Dirección del servidor',
    save: 'Guardar',
    cancel: 'Cancelar',
    change: 'Cambiar',
    checkAgain: 'Volver a revisar',
    checking: 'Revisando',
    invalid:
      'Eso no es una dirección de servidor. Una dirección se parece a play.example.com o 203.0.113.5:25565.',
    saveFailed: 'No se pudo guardar la dirección. Inténtalo de nuevo.',
    checkFailed: 'No se pudo revisar el servidor. Inténtalo de nuevo.',
    online: (n) =>
      n === 0
        ? 'En línea, no hay nadie jugando'
        : plural(n, 'En línea, 1 jugando', `En línea, ${n} jugando`),
    morePlayers: (n) => `y ${n} más`,
    problem: {
      'not-found': 'Esa dirección no lleva a ningún servidor. Revisa que esté bien escrita.',
      'no-answer': 'No responde. Puede estar reiniciándose.',
      refused: 'Sin conexión. El equipo responde, pero el servidor no está en marcha.',
      'bad-reply': 'Algo respondió, pero no es un servidor de Minecraft.',
    },
  },
};
