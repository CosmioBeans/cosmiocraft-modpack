// The dashboard's texts in Argentine Spanish (es-AR), as en.js has them in English. Same keys, same functions.
// Wording: short, neutral and technical. Instructions in the infinitive ("Ejecutar ..."), descriptions impersonal
// ("se agregó a ..."); voseo only where the reader must be addressed. Game terms follow Minecraft's es_ar.json.
// Glossary (keep later texts consistent with it):
//   dashboard: el panel ... whitelist: la lista blanca ... operator: administrador ("permisos de administrador")
//   ban / unban: bloquear / desbloquear ... kick: expulsar ... advancement: el progreso ... challenge: el desafío
//   goal: el objetivo ... mob: la criatura ... tick: el tick ... crash: cierre por un error; crash report: informe
//   de errores ... backup: la copia de seguridad ... pack: el pack ... the CosmioCraft app: la aplicación CosmioCraft
//   server folder: la carpeta del servidor ... log: el registro ... offline player: jugador offline
//   quest / chapter / party: misión / capítulo / grupo (FTB Quests and FTB Teams)
//   pages: Bitácora, Jugadores, Consola, Copias de seguridad, Estado

const plural = (n, forms) => forms[new Intl.PluralRules('es-AR').select(n)] ?? forms.other;
const num = (n) => new Intl.NumberFormat('es-AR').format(n);
const list = (items) => new Intl.ListFormat('es-AR', { type: 'conjunction' }).format(items);

export default {
  languageName: 'Español',
  /** For numbers, dates and lists, by Intl. */
  locale: 'es-AR',

  app: {
    title: 'Panel del servidor',
    loading: 'Cargando…',
    unreachable: 'El panel no responde. Puede estar reiniciándose.',
    httpError: (status) => `El panel devolvió HTTP ${status}.`,
  },

  login: {
    password: 'Contraseña',
    signIn: 'Iniciar sesión',
    noPassword: 'El panel no tiene contraseña. En el servidor, en la carpeta del servidor, ejecutar:',
    noPasswordRoot: 'El panel no tiene contraseña. En el servidor, como root, ejecutar:',
    reload: 'Después, volver a cargar esta página.',
  },

  nav: {
    label: 'Páginas',
    logbook: 'Bitácora',
    players: 'Jugadores',
    console: 'Consola',
    backups: 'Copias de seguridad',
    health: 'Estado',
    attention: (n) =>
      `${num(n)} ${plural(n, { one: 'elemento requiere', other: 'elementos requieren' })} atención`,
    language: 'Idioma',
    signOut: 'Cerrar sesión',
  },

  state: {
    running: 'En ejecución',
    starting: 'Iniciando',
    stopping: 'Deteniendo',
    stopped: 'Detenido',
    failed: 'Detenido tras una falla',
    checking: 'Verificando…',
    unreachable: 'El panel no responde',
  },

  common: {
    cancel: 'Cancelar',
    retry: 'Reintentar',
    refresh: 'Recargar',
    viewReport: 'Ver informe',
    hideReport: 'Ocultar informe',
    reasonPlaceholder: 'Motivo (opcional)',
    reason: 'Motivo',
    serverReply: 'Respuesta del servidor',
    times: (n) => `${num(n)} ${plural(n, { one: 'vez', other: 'veces' })}`,
    attempts: (n) => `${num(n)} ${plural(n, { one: 'intento', other: 'intentos' })}`,
    players: (n) => `${num(n)} ${plural(n, { one: 'jugador', other: 'jugadores' })}`,
    list,
  },

  dimensions: {
    'minecraft:overworld': 'Superficie',
    'minecraft:the_nether': 'Nether',
    'minecraft:the_end': 'End',
    'aether:the_aether': 'Aether',
    'deeperdarker:otherside': 'Más Allá',
    'northstar:earth_orbit': 'Órbita terrestre',
    'northstar:moon': 'Luna',
    'northstar:mars': 'Marte',
    'northstar:mars_orbit': 'Órbita de Marte',
    'northstar:mercury': 'Mercurio',
    'northstar:mercury_orbit': 'Órbita de Mercurio',
    'northstar:venus': 'Venus',
    'northstar:venus_orbit': 'Órbita de Venus',
  },

  control: {
    start: 'Iniciar',
    stop: 'Detener',
    restart: 'Reiniciar',
    cancel: 'Cancelar',
    confirmStop: '¿Detener el servidor?',
    confirmRestart: '¿Reiniciar el servidor?',
    warning: (seconds) =>
      `Los jugadores reciben un aviso en el chat ${num(seconds)} ${plural(seconds, { one: 'segundo', other: 'segundos' })} antes.`,
    noStartAgain: 'El panel no puede volver a iniciar este servidor.',
    stoppingIn: (seconds) => `Detención en ${num(seconds)} s`,
    restartingIn: (seconds) => `Reinicio en ${num(seconds)} s`,
    starting: 'Iniciando…',
    stopping: 'Deteniendo…',
    restarting: 'Reiniciando…',
    updating: 'Hay una actualización del servidor en curso. El inicio, la detención, el reinicio y las copias de seguridad esperan a que termine.',
    failed: 'Falló el último inicio, detención o reinicio:',
    // Sent to the game's chat before a stop or restart. {seconds} is replaced with the number.
    notices: {
      stopSoon: 'El servidor se detiene en {seconds} segundos.',
      restartSoon: 'El servidor se reinicia en {seconds} segundos.',
      stopCancelled: 'Se canceló la detención del servidor.',
      restartCancelled: 'Se canceló el reinicio del servidor.',
    },
  },

  logbook: {
    title: 'Bitácora',
    upSince: (when) => `En ejecución desde ${when}`,
    downSince: (when) => `Detenido desde ${when}`,
    slots: (count, max) => `${num(count)} de ${num(max)} jugadores conectados`,
    backingUp: 'Copia de seguridad en curso',
    nextBackup: (when) => `Próxima copia de seguridad: ${when}`,

    needs: 'Requiere atención',
    needsNone: 'Nada requiere atención.',
    online: 'En línea',
    onlineNone: 'Ningún jugador en línea.',
    serverStopped: 'El servidor está detenido.',
    events: 'Eventos',
    chat: 'Chat',
    eventsNone:
      'Todavía no hay eventos. Acá se registran los inicios, las detenciones, las entradas, las salidas y las conexiones rechazadas.',
    earlier: 'Cargar días anteriores',
    noEarlier: 'No hay eventos anteriores.',

    // What needs attention: a title, then details.
    refused: {
      whitelist: (name) => `Un cliente usó el nombre ${name}, que no está en la lista blanca`,
      neoforge: (name) => `Un cliente sin NeoForge usó el nombre ${name}`,
      mods: (name) => `Un cliente con otros mods usó el nombre ${name}`,
      version: (name) => `Un cliente con otra versión de Minecraft usó el nombre ${name}`,
      banned: (name) => `Un cliente usó el nombre bloqueado ${name}`,
      verify: (name) => `Un cliente usó el nombre ${name} sin una cuenta verificada`,
      other: (name) => `Se rechazó a un cliente que usó el nombre ${name}`,
    },
    from: (addresses) => `Desde ${addresses}.`,
    address: (address, notes) => (notes.length ? `${address} (${notes.join(', ')})` : address),
    joinedFrom: 'este nombre ya entró desde ahí',
    neoforgeDetail:
      'El juego se inició sin NeoForge. Hay que iniciar el perfil CosmioCraft; Revisar y reparar, en la aplicación CosmioCraft, restaura un perfil que falta.',
    modsDetail: (message) =>
      `Mensaje del cliente: “${message}”. Actualizar o reparar el pack en la aplicación CosmioCraft deja los mods iguales a los del servidor.`,
    serverMessage: (message) => `Mensaje del servidor: “${message}”`,
    verifyDetail:
      'Los servidores de sesión de Mojang no verificaron la cuenta: o no están disponibles, o un jugador offline usa el nombre de una cuenta de Microsoft. En ese caso, se lo puede agregar como jugador offline.',
    addToWhitelist: (name) => `Agregar a ${name} a la lista blanca`,
    attemptFrom: (address) => `Último intento desde ${address}.`,
    attemptNoAddress: 'El registro no da una dirección para el intento.',
    offlineWarning: 'Un nombre offline en la lista blanca queda para quien lo registre primero en EasyAuth.',
    // A name's account type on this server, from the UUID the game's lists hold for it.
    profileLine: {
      microsoft: 'Cuenta de Microsoft en este servidor.',
      none: 'Cuenta offline en este servidor.',
      unknown: 'Cuenta de tipo desconocido en este servidor.',
      missing: 'Sin cuenta en este servidor.',
    },
    newAddress: (name) => `Intento de conexión como ${name} desde una dirección nueva para este nombre`,
    newAddressJoins: (n) => `${num(n)} ${plural(n, { one: 'conexión entró', other: 'conexiones entraron' })} al juego.`,
    newAddressRefused: (reasons) => `Rechazados: ${reasons}.`,
    unban: 'Desbloquear',
    down: 'El servidor se detuvo inesperadamente',
    downDetail:
      'Suele deberse a un cierre por un error o a un corte de luz. Las últimas líneas del registro están en la página Consola.',
    crash: (when, description) => `Cierre del servidor por un error (${when})${description ? `: ${description}` : ''}`,
    crashMods: (mods) => `Mods mencionados en el informe: ${list(mods)}.`,
    lag: (times, seconds) => `El servidor se retrasó ${times} en la última hora, hasta ${seconds} s`,
    lagDetail: (start, stop) =>
      `El lag se nota en bloques que reaparecen y criaturas que saltan de lugar. Para encontrar la causa: ejecutar ${start} en la página Consola y ${stop} unos minutos después.`,
    disk: (free, total) => `Poco espacio en disco: ${free} libres de ${total}`,
    diskDetail:
      'El mundo y sus copias de seguridad necesitan espacio para crecer. Las copias antiguas y los informes de errores son los primeros archivos que conviene sacar del servidor.',
    backupFailed: 'Falló la última copia de seguridad del mundo',
    backupOld: (ago) => `La copia de seguridad más reciente del mundo es de ${ago}`,
    backupNone: 'Todavía no hay copias de seguridad del mundo',
    backupDetail: 'El panel hace copias de seguridad programadas del mundo mientras el servidor está en ejecución.',
    backUpNow: 'Hacer copia de seguridad ahora',
    backupStarted: 'Copia de seguridad iniciada. Aparece en la página Copias de seguridad cuando termina.',
    update: (latest, installed) => `Está disponible CosmioCraft ${latest} (versión instalada: ${installed})`,
    updateDetail: (command) =>
      `Actualizar el servidor con ${command}; después, cada jugador actualiza el pack en la aplicación CosmioCraft. Las notas de la versión están en la página Estado.`,
    rcon: 'RCON está desactivado',
    rconDetail: (command) =>
      `La consola y las acciones sobre jugadores usan RCON. En el servidor, en la carpeta del servidor: ejecutar ${command} y después reiniciar el servidor.`,

    // The events list.
    joined: (name) => `${name} se conectó`,
    left: (name) => `${name} se desconectó`,
    leftAfter: (name, duration) => `${name} se desconectó tras ${duration}`,
    advancement: (name, title) => `${name} consiguió el progreso ${title}`,
    challenge: (name, title) => `${name} completó el desafío ${title}`,
    goal: (name, title) => `${name} alcanzó el objetivo ${title}`,
    command: (name, command) => `${name} ejecutó ${command}`,
    refusedEvent: (name, reason, address) => `Se rechazó a un cliente con el nombre ${name}: ${reason}${address ? ` (${address})` : ''}`,
    reasons: {
      whitelist: 'no está en la lista blanca',
      neoforge: 'falta NeoForge',
      mods: 'los mods no coinciden',
      version: 'la versión de Minecraft no coincide',
      banned: 'jugador bloqueado',
      verify: 'cuenta no verificada',
    },
    lagEvent: (seconds) => `El servidor se retrasó ${seconds} s`,
    started: 'Servidor iniciado',
    startedIn: (seconds) => `Servidor iniciado en ${num(seconds)} s`,
    stopped: 'Servidor detenido',
    stoppedUnexpectedly: 'El servidor se detuvo inesperadamente',
    crashed: 'El servidor se cerró por un error',
    scanner: (count, addresses) =>
      `${count === 1 ? 'Conexión ajena a Minecraft' : `${num(count)} conexiones ajenas a Minecraft`}${addresses ? ` desde ${addresses}` : ''} (escaneo de internet)`,
    andMore: (n) => `${num(n)} más`,
    dashboard: {
      added: (name) => `Se agregó a ${name} a la lista blanca`,
      addedOffline: (name) => `Se agregó a ${name} a la lista blanca como jugador offline`,
      removed: (name) => `Se quitó a ${name} de la lista blanca`,
      op: (name) => `Se dieron permisos de administrador a ${name}`,
      deop: (name) => `Se quitaron los permisos de administrador a ${name}`,
      kick: (name) => `Se expulsó a ${name}`,
      ban: (name) => `Se bloqueó a ${name}`,
      pardon: (name) => `Se desbloqueó a ${name}`,
      passwordCleared: (name) => `Se borró la contraseña de ${name}`,
      backup: (file) => `Copia de seguridad del mundo creada: ${file}`,
      backupFailed: (problem) => `Falló la copia de seguridad del mundo: ${problem}`,
      started: 'Servidor iniciado desde el panel',
      stopped: 'Servidor detenido desde el panel',
      restarted: 'Servidor reiniciado desde el panel',
      signIn: (address) => `Inicio de sesión en el panel desde ${address}`,
      signInFailed: (address) => `Contraseña del panel incorrecta desde ${address}`,
      lockout: (address) => `Inicio de sesión desde ${address} bloqueado tras varias contraseñas incorrectas`,
      banIp: (address) => `Se bloqueó la dirección ${address}`,
      pardonIp: (address) => `Se desbloqueó la dirección ${address}`,
      console: (command) => `Comando de consola: ${command}`,
      startFailed: (problem) => `Falló el inicio desde el panel: ${problem}`,
      stopFailed: (problem) => `Falló la detención desde el panel: ${problem}`,
      restartFailed: (problem) => `Falló el reinicio desde el panel: ${problem}`,
      stopCancelled: 'Detención cancelada desde el panel',
      restartCancelled: 'Reinicio cancelado desde el panel',
    },
  },

  players: {
    title: 'Jugadores',
    views: { label: 'Vista', whitelist: 'Lista blanca', addresses: 'Direcciones' },
    onWhitelist: (n) => `${num(n)} en la lista blanca`,
    whitelistOff: 'Lista blanca desactivada: cualquier jugador que tenga la dirección puede entrar',
    onlineNow: (n) => `${num(n)} en línea`,
    serverStopped: 'Servidor detenido',

    add: 'Agregar a la lista blanca',
    name: 'Nombre del jugador',
    account: 'Cuenta',
    microsoft: 'Cuenta de Microsoft',
    offline: 'Offline (EasyAuth)',
    addButton: 'Agregar',
    nameRule: 'Un nombre de Minecraft tiene de 3 a 16 letras, números o guiones bajos.',
    offlineHint: (register, login) =>
      `Los jugadores offline definen una contraseña con ${register} la primera vez que entran y, después, inician sesión con ${login}.`,

    whitelist: 'Lista blanca',
    whitelistEmpty: 'La lista blanca está vacía.',
    columns: { name: 'Nombre', status: 'Estado', played: 'Tiempo jugado', account: 'Cuenta', party: 'Grupo' },
    operator: 'administrador',
    banned: 'bloqueado',
    onlineIn: (place) => `En línea (${place})`,
    online: 'En línea',
    neverJoined: 'Nunca entró',
    accountMicrosoft: 'Microsoft',
    accountOffline: 'Offline',

    stats: {
      played: 'Tiempo jugado',
      distance: 'Distancia',
      mobKills: 'Criaturas matadas',
      playerKills: 'Jugadores asesinados',
      deaths: 'Muertes',
    },
    noStats: 'Todavía no hay estadísticas.',
    position: 'Posición',
    lastPosition: 'Última posición',
    ban: 'Bloquear',
    banEntry: 'Bloqueo',
    banReason: (reason) => `Motivo: ${reason}`,
    banUntil: (until) => `Hasta ${until}`,
    kick: 'Expulsar',
    makeOperator: 'Hacer administrador',
    removeOperator: 'Quitar administrador',
    unban: 'Desbloquear',
    clearPassword: 'Borrar contraseña',
    remove: 'Quitar de la lista blanca',
    confirmKick: (name) => `¿Expulsar a ${name}?`,
    confirmBan: (name) => `¿Bloquear a ${name}?`,
    confirmClear: (name) =>
      `¿Borrar la contraseña de ${name}? La próxima vez que entre, define una nueva con /register.`,
    confirmRemove: (name) =>
      `¿Quitar a ${name} de la lista blanca? No puede entrar hasta que se lo vuelva a agregar.`,
    clear: 'Borrar',
    removeConfirm: 'Quitar',
    stoppedNote: 'Con el servidor detenido, solo se pueden quitar jugadores de la lista blanca.',

    done: {
      'whitelist.added': (name) => `Se agregó a ${name} a la lista blanca.`,
      'whitelist.addedOnStart': (name) =>
        `Se agregó a ${name} a la lista blanca. El cambio se aplica cuando se inicie el servidor.`,
      'whitelist.addedOffline': (name) =>
        `Se agregó a ${name} a la lista blanca como jugador offline. Al entrar por primera vez: /register <contraseña> <contraseña>.`,
      'whitelist.addedOfflineMarked': (name) =>
        `Se agregó a ${name} como jugador offline. Una cuenta de Microsoft tiene el mismo nombre, así que EasyAuth ahora trata a ${name} como offline. Al entrar por primera vez: /register <contraseña> <contraseña>.`,
      'whitelist.addedOfflineOnStart': (name) =>
        `Se agregó a ${name} a la lista blanca como jugador offline. El cambio se aplica cuando se inicie el servidor.`,
      'whitelist.removed': (name) => `Se quitó a ${name} de la lista blanca.`,
      'player.op': (name) => `${name} ahora tiene permisos de administrador.`,
      'player.deop': (name) => `${name} ya no tiene permisos de administrador.`,
      'player.kick': (name) => `Se expulsó a ${name}.`,
      'player.ban': (name) => `Se bloqueó a ${name}.`,
      'player.pardon': (name) => `Se desbloqueó a ${name}.`,
      'player.passwordCleared': (name) => `Se borró la contraseña de ${name}. La nueva se define con /register.`,
      'address.banned': (address) => `Se bloqueó ${address}. El juego rechaza toda conexión desde ahí.`,
      'address.pardoned': (address) => `Se desbloqueó ${address}.`,
    },

    // The address view: the names and addresses of the log's connection attempts, the attempts, and the bans. The
    // log shows only the name a client gave: the texts say what a client did, never who it was.
    addressView: {
      names: 'Nombres',
      addresses: 'Direcciones',
      attempts: 'Intentos',
      bans: 'Bloqueos',
      span: (names, addresses) =>
        `${num(names)} ${plural(names, { one: 'nombre', other: 'nombres' })} desde ${num(addresses)} ${plural(addresses, { one: 'dirección', other: 'direcciones' })} en el registro`,
      showAll: 'Mostrar todo',
      showAttempts: 'Mostrar intentos',
      hint: 'Al elegir un nombre o una dirección, la otra lista se acota.',
      namesEmpty: 'Todavía no hay intentos de conexión en el registro.',
      addressesEmpty: 'Todavía no hay direcciones en el registro.',
      attemptsEmpty: 'Todavía no hay intentos de conexión en el registro.',
      noNamesFrom: 'Desde esta dirección no llegó ningún nombre, solo conexiones ajenas a Minecraft.',
      noAddressesFor: 'El registro no da ninguna dirección para este nombre.',
      noAttempts: 'Ningún intento coincide.',
      notInLog: 'No está en el registro.',
      flaggedMark: 'Dirección nueva para este nombre',
      nameLine: (profile, attempts, joins) =>
        `${num(attempts)} ${plural(attempts, { one: 'intento', other: 'intentos' })}, ${num(joins)} ${plural(joins, { one: 'entrada', other: 'entradas' })}; ${profile}`,
      fromThisAddress: (attempts, joins) =>
        `Desde esta dirección: ${num(attempts)} ${plural(attempts, { one: 'intento', other: 'intentos' })}, ${num(joins)} ${plural(joins, { one: 'entrada', other: 'entradas' })}`,
      asThisName: (attempts, joins) =>
        `Con este nombre: ${num(attempts)} ${plural(attempts, { one: 'intento', other: 'intentos' })}, ${num(joins)} ${plural(joins, { one: 'entrada', other: 'entradas' })}`,
      moreNames: (n) => `${num(n)} ${plural(n, { one: 'nombre más', other: 'nombres más' })}`,
      addressLine: (names, attempts) => `${names}; ${num(attempts)} ${plural(attempts, { one: 'intento', other: 'intentos' })}`,
      scansOnly: (n) => `${num(n)} ${plural(n, { one: 'conexión ajena', other: 'conexiones ajenas' })} a Minecraft`,
      // A name's account type on this server, inside a sentence.
      profiles: {
        microsoft: 'cuenta de Microsoft',
        none: 'cuenta offline',
        unknown: 'cuenta de tipo desconocido',
        missing: 'sin cuenta en este servidor',
      },
      about: (profile, isNew) => (isNew ? `${profile}, dirección nueva para este nombre` : profile),
      // One attempt. address may be null: the log gives none for some refusals.
      sentence: {
        joined: (address, name, about) =>
          `${address ? `Un cliente desde ${address}` : 'Un cliente'} usó el nombre ${name} (${about}) y entró al juego.`,
        refused: (address, name, about, reason) =>
          `${address ? `Un cliente desde ${address}` : 'Un cliente'} usó el nombre ${name} (${about}) y fue rechazado: ${reason}.`,
        disconnected: (address, name, about) =>
          `${address ? `Un cliente desde ${address}` : 'Un cliente'} usó el nombre ${name} (${about}); la conexión terminó durante el inicio de sesión.`,
      },
      facts: {
        profile: 'Cuenta',
        attempts: 'Intentos',
        joins: 'Entradas',
        refused: 'Rechazados',
        ended: 'Cortados al iniciar sesión',
        scans: 'Ajenas a Minecraft',
        names: 'Nombres usados',
        first: 'Primera vez',
        last: 'Última vez',
        joinedFrom: 'Entró desde',
      },
      timesFrom: (address, n) => `${address} (${num(n)} ${plural(n, { one: 'vez', other: 'veces' })})`,
      noName: 'Ninguno, solo conexiones ajenas a Minecraft',
      ban: 'Bloquear dirección',
      confirmBan: (address, joined) =>
        `¿Bloquear ${address}? El juego rechaza toda conexión desde ahí, con cualquier nombre, y desconecta a los jugadores conectados desde ahí.${joined.length ? ` Nombres que entraron desde ahí: ${list(joined)}.` : ''}`,
      ipv6Note: 'Los bloqueos por dirección del juego solo se aplican a direcciones IPv4.',
      stoppedNote: 'Con el servidor detenido no se pueden agregar ni quitar bloqueos.',
      updatingNote: 'Hay una actualización del servidor en curso. Los bloqueos esperan a que termine.',
      bannedPlayers: 'Jugadores',
      bannedAddresses: 'Direcciones',
      bansEmpty: 'No hay bloqueos.',
      banFacts: (created, source, until) =>
        `${created ? `Bloqueo: ${created}` : 'Bloqueo'}${source ? `, por ${source}` : ''}, ${until ? `hasta ${until}` : 'sin vencimiento'}`,
    },

    former: 'Jugadores anteriores',
    formerHint: 'Jugaron en este servidor y ya no están en la lista blanca.',
    lastSeen: (ago) => `Última conexión: ${ago}`,
    addAgain: 'Volver a agregar',

    quests: 'Progreso de misiones',
    questsSize: (quests, chapters) =>
      `${num(quests)} ${plural(quests, { one: 'misión', other: 'misiones' })} en ${num(chapters)} ${plural(chapters, { one: 'capítulo', other: 'capítulos' })}`,
    questsShared: 'Los grupos comparten el progreso.',
    noQuestBook: 'Este servidor no tiene libro de misiones.',
    noQuests: 'Todavía no hay misiones completadas.',
    solo: 'Sin grupo',
    progress: (done, total) => `${num(done)} / ${num(total)}`,
    percentDone: (percent) => `${num(percent)} % completado`,
    byChapter: 'Por capítulo',
  },

  console: {
    title: 'Consola',
    filters: 'Mostrar',
    all: 'Todo',
    problems: 'Advertencias y errores',
    chat: 'Chat',
    find: 'Filtrar',
    findLabel: 'Filtrar el registro',
    log: 'Registro del servidor',
    lines: (n) => `${num(n)} ${plural(n, { one: 'línea', other: 'líneas' })}`,
    empty: 'El registro está vacío. Se completa cuando se inicia el servidor.',
    noMatch: (count, query) => `Ninguna de las últimas ${num(count)} líneas contiene “${query}”.`,
    noProblems: 'Sin advertencias ni errores desde que se inició el servidor.',
    noChat: 'Sin mensajes de chat desde que se inició el servidor.',
    command: 'Comando',
    placeholder: 'Comando, sin la barra',
    send: 'Enviar',
    you: 'enviado',
    noAnswer: 'Sin respuesta. Muchos comandos no muestran nada acá; su efecto aparece en el registro.',
    confirmStop:
      'stop apaga el servidor de inmediato, sin avisar a los jugadores. Detener, en la página Bitácora, les da un tiempo de aviso.',
    stopNow: 'Detener ahora',
    rconOff: (command) =>
      `Los comandos requieren RCON, que está desactivado. En el servidor, en la carpeta del servidor: ejecutar ${command} y después reiniciar el servidor.`,
    stopped: 'El servidor está detenido. Los comandos están disponibles mientras está en ejecución.',
  },

  backups: {
    title: 'Copias de seguridad',
    backUpNow: 'Hacer copia de seguridad ahora',
    backingUp: 'Haciendo la copia de seguridad…',
    schedule: (hours, keep) =>
      `Cada ${num(hours)} h mientras el servidor está en ejecución; ${plural(keep, {
        one: `se conserva ${num(keep)}, la más reciente`,
        other: `se conservan las ${num(keep)} más recientes`,
      })}`,
    next: (when) => `Próxima: ${when}`,
    scheduleOff: (setting, file) => `Las copias de seguridad programadas están desactivadas (${setting} en ${file}).`,
    busy: 'Copia de seguridad en curso. El servidor sigue en ejecución; el guardado queda en pausa hasta que termine la copia.',
    failed: (problem) => `Falló la última copia de seguridad: ${problem}`,

    world: 'Copias de seguridad del mundo',
    worldEmpty: 'Todavía no hay copias de seguridad del mundo.',
    folder: (folder) => `Carpeta: ${folder}`,
    inServerFolder: 'en la carpeta del servidor',
    columns: { made: 'Creada', size: 'Tamaño', file: 'Archivo', update: 'Actualización', folder: 'Carpeta' },
    download: 'Descargar',

    updates: 'Copias de seguridad de actualizaciones',
    updatesHint:
      'Antes de cada actualización, el actualizador guarda todos los archivos que reemplaza en una carpeta con la hora de la actualización como nombre. Salvo que cosmiocraft/settings.conf tenga BACKUP_WORLD=no, esa carpeta también guarda una copia del mundo.',
    updatesEmpty: 'Todavía no hubo actualizaciones.',

    restore: 'Restaurar una copia de seguridad',
    stepStop: 'Detener el servidor con Detener, en la página Bitácora.',
    stepStopService: (command) => `Detener el servidor con Detener, en la página Bitácora, o con ${command}.`,
    stepMove: (command) => `En la carpeta del servidor, apartar el mundo actual: ${command}`,
    stepExtract: (command) =>
      `Extraer la copia de seguridad en la carpeta del servidor: ${command}. Esto restaura el mundo, server.properties, la lista blanca, los administradores y los bloqueos.`,
    stepStart: (folder) => `Iniciar el servidor y revisar el mundo; después, borrar ${folder}.`,
    checksum: (file) => `Cada copia de seguridad tiene al lado un archivo ${file}.`,
    checksumWindows: (command) => `Para verificar una copia descargada: compararla con ${command}.`,
    checksumUnix: (command) => `Para verificar una copia: ejecutar ${command} en su carpeta.`,
  },

  health: {
    title: 'Estado',
    keepingUp: (tps, ms) => `${tps} TPS, ${ms} por tick`,
    withinBudget: 'dentro del límite de 50 ms',
    overBudget: 'por encima del límite de 50 ms',
    noTicks: 'Sin datos de ticks: el panel los obtiene con neoforge tps, que requiere RCON.',
    stopped: 'Servidor detenido. Los gráficos muestran las últimas 24 horas.',

    dimensions: 'Tiempo de tick por dimensión',
    columns: {
      dimension: 'Dimensión',
      mspt: 'Tiempo por tick',
      tps: 'TPS',
      hour: 'Hora',
      peakPlayers: 'Máximo de jugadores',
      slowest: 'Tick más lento',
      source: 'Origen',
      warnings: 'Advertencias',
      errors: 'Errores',
      latest: 'Más reciente',
    },

    day: 'Últimas 24 horas',
    noLag: 'Sin retrasos en las últimas 24 horas',
    lagSummary: (times, seconds, when) => `Se retrasó ${times}, hasta ${seconds} s; último: ${when}`,
    playersChart: 'Jugadores en línea',
    tickChart: 'Tiempo por tick',
    budget: 'Límite de 50 ms',
    chartEmpty: 'Todavía no hay muestras. El panel registra una por minuto mientras el servidor está en ejecución.',
    chartKeys: 'Las teclas de flecha recorren las lecturas.',
    perTick: (ms) => `${ms} por tick`,
    hourly: 'Tabla por hora',

    machine: 'Equipo',
    memory: 'Memoria',
    memoryServer: (used, heap) => (heap ? `Servidor: ${used} (límite del heap: ${heap})` : `Servidor: ${used}`),
    memoryMachine: (free, total) => `Equipo: ${free} libres de ${total}`,
    processor: 'Procesador',
    cores: (n) => `${num(n)} ${plural(n, { one: 'núcleo', other: 'núcleos' })}`,
    cpuServer: (percent) => `servidor: ${percent}`,
    cpuMachine: (percent) => `equipo: ${percent}`,
    disk: 'Disco',
    diskFree: (free, total) => `${free} libres de ${total} (carpeta del servidor)`,
    process: 'Proceso del servidor',
    processStarted: (when) => `Iniciado: ${when}`,
    system: 'Sistema',

    crashes: 'Informes de errores',
    crashesNone: 'No hay informes de errores.',
    crashMods: (mods) => `Mods mencionados: ${list(mods)}`,

    problems: 'Advertencias y errores por origen',
    problemsSince: 'Desde el último inicio',
    problemsNone: 'Ninguno desde que se inició el servidor.',

    pack: 'Pack',
    installed: (name, version) => `${name} ${version}`,
    unknownVersion: (name) => `${name}, versión desconocida`,
    minecraft: (version) => `Minecraft ${version}`,
    neoforge: (version) => `NeoForge ${version}`,
    available: (version, ago) => `Está disponible la versión ${version}${ago ? `, publicada ${ago}` : ''}.`,
    updateHow: (command) =>
      `Actualizar el servidor con ${command}; después, cada jugador actualiza el pack en la aplicación CosmioCraft.`,
    notes: 'Notas de la versión',
    upToDate: 'Actualizado.',
    checkFailed: (problem) => `Falló la búsqueda de actualizaciones: ${problem}`,
  },

  // Errors from the dashboard, by their code. args holds the values named in each.
  problems: {
    io: (a) => a.detail,
    internal: (a) => `Error interno: ${a.detail}`,
    interrupted: 'Interrumpido.',
    'request.origin': 'La solicitud no vino de la página del panel.',
    'request.incomplete': 'La solicitud necesita un nombre y una acción.',
    'request.json': 'La solicitud tiene que estar en JSON.',
    'request.large': 'La solicitud es demasiado grande.',
    'request.route': (a) => `Solicitud desconocida: ${a.route}`,
    'login.required': 'La sesión expiró. Volver a iniciar sesión.',
    'login.wait': (a) => `Demasiados intentos fallidos. Volver a intentar en ${a.seconds} s.`,
    'login.noPassword': 'El panel no tiene contraseña.',
    'login.wrong': 'Contraseña incorrecta.',
    'login.busy': 'Todavía se está comprobando otro intento de inicio de sesión. Volver a intentar en un momento.',
    'crash.missing': 'No se encontró el informe de errores.',
    'backup.missing': 'No se encontró la copia de seguridad.',
    'command.empty': 'Falta el comando.',
    'command.tooLong': 'El comando supera el límite de RCON de 1446 bytes.',
    'command.failed': (a) => `El comando falló: ${a.detail}`,
    'rcon.noAnswer': (a) => `RCON no responde: ${a.detail}`,
    'rcon.unknown': (a) => `RCON dejó de responder después de enviar el comando: ${a.detail}. Puede que el comando se haya ejecutado.`,
    'rcon.off': 'RCON está desactivado en server.properties.',
    'rcon.closed': 'RCON no está disponible: el servidor está detenido o todavía se está iniciando.',
    'rcon.password': 'El servidor rechazó la contraseña de RCON de server.properties.',
    'name.invalid': 'Un nombre de Minecraft tiene de 3 a 16 letras, números o guiones bajos.',
    'account.missing': (a) =>
      `Ninguna cuenta de Microsoft tiene el nombre ${a.name}. Para agregar un jugador sin cuenta: elegir Offline.`,
    'lookup.status': (a) =>
      `La búsqueda de nombres de Mojang devolvió HTTP ${a.status}. Volver a intentar más tarde.`,
    'lookup.unreachable': (a) => `No se puede acceder a la búsqueda de nombres de Mojang: ${a.detail}`,
    'easyauth.missing': 'EasyAuth no está instalado en el servidor.',
    'name.taken': (a) =>
      `${a.name} también es el nombre de una cuenta de Microsoft. Para agregarlo como jugador offline: iniciar el servidor.`,
    'whitelist.absent': (a) => `${a.name} no está en la lista blanca.`,
    'whitelist.present': (a) => `${a.name} ya está en la lista blanca.`,
    'address.invalid': (a) => `No es una dirección IP: ${a.address}`,
    'address.ipv6': 'Los bloqueos por dirección del juego solo se aplican a direcciones IPv4.',
    'address.alreadyBanned': (a) => `${a.address} ya está bloqueada.`,
    'address.notBanned': (a) => `${a.address} no está bloqueada.`,
    'server.stopped': 'El servidor no está en ejecución.',
    'action.unknown': 'Acción desconocida.',
    'file.write': (a) => `No se pudo escribir ${a.file}: ${a.detail}`,
    'control.busy': 'Ya hay un inicio, una detención o un reinicio en curso.',
    'control.stopTimeout': 'El servidor seguía en ejecución diez minutos después de la detención.',
    'update.running': 'Hay una actualización del servidor en curso. El inicio, la detención, el reinicio y las copias de seguridad esperan a que termine.',
    'control.running': 'El servidor ya está en ejecución.',
    'control.noStart':
      'No hay ninguna forma configurada de iniciar este servidor: no hay servicio del sistema y START_COMMAND en cosmiocraft/settings.conf está vacío.',
    'control.noRestart':
      'No hay ninguna forma configurada de volver a iniciar este servidor: no hay servicio del sistema y START_COMMAND en cosmiocraft/settings.conf está vacío.',
    'systemd.denied': (a) =>
      `systemd denegó la operación ${a.verb} de ${a.service}. La regla de polkit del instalador la permite; ver la guía del servidor.`,
    'systemd.failed': (a) => `systemctl ${a.verb} ${a.service} falló: ${a.detail}`,
    'backup.busy': 'Ya hay una copia de seguridad en curso.',
    'backup.exists': 'Ya existe una copia de seguridad de este minuto.',
    'backup.notSaved': (a) => `El servidor no confirmó el guardado: ${a.detail}`,
    'backup.noWorld': (a) => `No hay ninguna carpeta de mundo llamada ${a.name}.`,
    'github.status': (a) => `GitHub devolvió HTTP ${a.status}.`,
    'github.unreachable': 'No se puede acceder a GitHub.',
  },
};
