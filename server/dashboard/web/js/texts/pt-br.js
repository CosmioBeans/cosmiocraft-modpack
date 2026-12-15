// The dashboard's texts in Brazilian Portuguese (pt-BR), as en.js has them in English; a text missing here
// shows in English.
// Wording: short, neutral and technical; instructions in the imperative (você form), buttons in the infinitive, as
// Microsoft's Brazilian Portuguese style guide does. Game terms follow Minecraft's pt_br.json.
// Glossary (keep later texts consistent with it):
//   dashboard: o painel ... whitelist: a lista-branca (Minecraft's spelling) ... operator: o operador
//   ban / unban: banir / desbanir ... kick: expulsar ... advancement: o progresso ... challenge: o desafio
//   goal: o objetivo ... mob: a criatura ... tick: o tique ... crash: "fechou com um erro"; crash report: o relatório
//   de erro ... backup: o backup ... pack: o modpack ... the CosmioCraft app: o aplicativo CosmioCraft
//   server folder: a pasta do servidor ... log: o log ... online, offline: as Brazilian players write them
//   quest / chapter / party: missão / capítulo / grupo (FTB Quests and FTB Teams)
//   pages: Diário de bordo, Jogadores, Console, Backups, Integridade
// Counts: 0 takes the plural ("0 jogadores"), as the app's pt-BR does; Intl's pt rules would give the singular.

const rules = new Intl.PluralRules('pt-BR');
const plural = (n, forms) => forms[n === 0 ? 'other' : rules.select(n)] ?? forms.other;
const num = (n) => new Intl.NumberFormat('pt-BR').format(n);
const list = (items) => new Intl.ListFormat('pt-BR', { type: 'conjunction' }).format(items);

export default {
  languageName: 'Português (Brasil)',
  /** For numbers, dates and lists, by Intl. */
  locale: 'pt-BR',

  app: {
    title: 'Painel do servidor',
    loading: 'Carregando…',
    unreachable: 'O painel não está respondendo. Ele pode estar reiniciando.',
    httpError: (status) => `O painel retornou HTTP ${status}.`,
  },

  login: {
    password: 'Senha',
    signIn: 'Entrar',
    noPassword: 'Nenhuma senha do painel foi definida. No servidor, na pasta do servidor, execute:',
    noPasswordRoot: 'Nenhuma senha do painel foi definida. No servidor, como root, execute:',
    reload: 'Depois, recarregue esta página.',
  },

  nav: {
    label: 'Páginas',
    logbook: 'Diário de bordo',
    players: 'Jogadores',
    console: 'Console',
    world: 'Mundo',
    health: 'Integridade',
    server: 'Servidor',
    attention: (n) => `${num(n)} ${plural(n, { one: 'item requer', other: 'itens requerem' })} atenção`,
    language: 'Idioma',
    signOut: 'Sair',
  },

  state: {
    running: 'Em execução',
    starting: 'Iniciando',
    stopping: 'Parando',
    stopped: 'Parado',
    failed: 'Parado após uma falha',
    checking: 'Verificando…',
    unreachable: 'Painel sem resposta',
  },

  common: {
    cancel: 'Cancelar',
    retry: 'Tentar novamente',
    refresh: 'Recarregar',
    viewReport: 'Ver relatório',
    hideReport: 'Ocultar relatório',
    reasonPlaceholder: 'Motivo (opcional)',
    reason: 'Motivo',
    serverReply: 'Resposta do servidor',
    times: (n) => `${num(n)} ${plural(n, { one: 'vez', other: 'vezes' })}`,
    attempts: (n) => `${num(n)} ${plural(n, { one: 'tentativa', other: 'tentativas' })}`,
    players: (n) => `${num(n)} ${plural(n, { one: 'jogador', other: 'jogadores' })}`,
    list,
    set: 'Definir',
  },

  dimensions: {
    'minecraft:overworld': 'Superfície',
    'minecraft:the_nether': 'Nether',
    'minecraft:the_end': 'End',
    'aether:the_aether': 'Aether',
    'deeperdarker:otherside': 'Otherside',
    'northstar:earth_orbit': 'Órbita da Terra',
    'northstar:moon': 'Lua',
    'northstar:mars': 'Marte',
    'northstar:mars_orbit': 'Órbita de Marte',
    'northstar:mercury': 'Mercúrio',
    'northstar:mercury_orbit': 'Órbita de Mercúrio',
    'northstar:venus': 'Vênus',
    'northstar:venus_orbit': 'Órbita de Vênus',
  },

  control: {
    start: 'Iniciar',
    stop: 'Parar',
    restart: 'Reiniciar',
    cancel: 'Cancelar',
    confirmStop: 'Parar o servidor?',
    confirmRestart: 'Reiniciar o servidor?',
    warning: (seconds) =>
      `Os jogadores recebem um aviso no chat ${num(seconds)} ${plural(seconds, { one: 'segundo', other: 'segundos' })} antes.`,
    noStartAgain: 'O painel não consegue iniciar este servidor novamente.',
    stoppingIn: (seconds) => `Parando em ${num(seconds)} s`,
    restartingIn: (seconds) => `Reiniciando em ${num(seconds)} s`,
    starting: 'Iniciando…',
    stopping: 'Parando…',
    restarting: 'Reiniciando…',
    updating: 'Uma atualização do servidor está em andamento. Inicialização, parada, reinicialização e backups aguardam o fim dela.',
    failed: 'A última inicialização, parada ou reinicialização falhou:',
    // Sent to the game's chat before a stop or restart. {seconds} is replaced with the number.
    notices: {
      stopSoon: 'O servidor vai parar em {seconds} segundos.',
      restartSoon: 'O servidor vai reiniciar em {seconds} segundos.',
      stopCancelled: 'Parada do servidor cancelada.',
      restartCancelled: 'Reinicialização do servidor cancelada.',
    },
  },

  logbook: {
    title: 'Diário de bordo',
    backingUp: 'Backup em andamento',

    needs: 'Requer atenção',
    needsNone: 'Nada requer atenção.',
    online: 'Online',
    onlineNone: 'Nenhum jogador online.',
    serverStopped: 'O servidor está parado.',
    events: 'Eventos',
    chat: 'Chat',
    eventsNone:
      'Nenhum evento ainda. Inicializações, paradas, entradas, saídas e conexões recusadas ficam registradas aqui.',
    earlier: 'Carregar dias anteriores',
    noEarlier: 'Não há eventos anteriores.',

    // What needs attention: a title, then details.
    refused: {
      whitelist: (name) => `Um cliente usou o nome ${name}, que não está na lista-branca`,
      neoforge: (name) => `Um cliente sem NeoForge usou o nome ${name}`,
      mods: (name) => `Um cliente com outros mods usou o nome ${name}`,
      version: (name) => `Um cliente com outra versão do Minecraft usou o nome ${name}`,
      banned: (name) => `Um cliente usou o nome banido ${name}`,
      verify: (name) => `Um cliente usou o nome ${name} sem uma conta verificada`,
      other: (name) => `Conexão recusada para um cliente com o nome ${name}`,
    },
    address: (address, notes) => (notes.length ? `${address} (${notes.join(', ')})` : address),
    joinedFrom: 'este nome já entrou deste endereço',
    neoforgeDetail:
      'O jogo foi iniciado sem o NeoForge. O jogador precisa abrir o perfil CosmioCraft; Verificar e reparar, no aplicativo CosmioCraft, restaura um perfil ausente.',
    modsDetail: (message) =>
      `Mensagem do cliente: “${message}”. Atualizar ou reparar o modpack no aplicativo CosmioCraft deixa os mods iguais aos do servidor.`,
    serverMessage: (message) => `Mensagem do servidor: “${message}”`,
    verifyDetail:
      'Os servidores de sessão da Mojang não verificaram a conta: ou estão indisponíveis, ou um jogador offline está usando o nome de uma conta Microsoft. Nesse caso, ele pode ser adicionado como jogador offline.',
    addToWhitelist: (name) => `Adicionar ${name} à lista-branca`,
    offlineWarning: 'Um nome offline na lista-branca pertence a quem o registrar primeiro no EasyAuth.',
    // A name's account type on this server, from the UUID the game's lists hold for it.
    newAddress: (name) => `Tentativa de login como ${name} de um endereço novo para este nome`,
    unban: 'Desbanir',
    down: 'O servidor parou inesperadamente',
    downDetail:
      'Normalmente, o servidor fechou com um erro ou houve uma queda de energia. As últimas linhas do log estão na página Console.',
    crash: (when, description) => `O servidor fechou com um erro (${when})${description ? `: ${description}` : ''}`,
    crashMods: (mods) => `Mods citados no relatório: ${list(mods)}.`,
    lag: (times, seconds) => `O servidor atrasou ${times} na última hora, em até ${seconds} s`,
    lagDetail: (start, stop) =>
      `O lag aparece como blocos que voltam e criaturas que pulam de lugar. Para achar a causa, execute ${start} na página Console e ${stop} alguns minutos depois.`,
    disk: (free, total) => `Pouco espaço em disco: ${free} livres de ${total}`,
    diskDetail:
      'O mundo e os backups dele precisam de espaço para crescer. Backups antigos e relatórios de erro são os primeiros arquivos a tirar do servidor.',
    backupFailed: 'O último backup do mundo falhou',
    backupOld: (ago) => `Último backup do mundo: ${ago}`,
    backupNone: 'Ainda não há backup do mundo',
    backupDetail: 'O painel faz backups programados do mundo enquanto o servidor está em execução.',
    backUpNow: 'Fazer backup agora',
    backupStarted: 'Backup iniciado. Ele aparece na página Mundo quando terminar.',
    update: (latest, installed) => `O CosmioCraft ${latest} está disponível (instalado: ${installed})`,
    rcon: 'O RCON está desativado',
    rconDetail: (command) =>
      `O console e as ações sobre jogadores usam o RCON. No servidor, na pasta do servidor, execute ${command} e depois reinicie o servidor.`,

    // The events list.
    joined: (name) => `${name} entrou no jogo`,
    left: (name) => `${name} saiu do jogo`,
    leftAfter: (name, duration) => `${name} saiu do jogo após ${duration}`,
    advancement: (name, title) => `${name} alcançou o progresso ${title}`,
    challenge: (name, title) => `${name} concluiu o desafio ${title}`,
    goal: (name, title) => `${name} atingiu o objetivo ${title}`,
    command: (name, command) => `${name} executou ${command}`,
    refusedEvent: (name, reason, address) => `Conexão recusada para um cliente com o nome ${name}: ${reason}${address ? ` (${address})` : ''}`,
    reasons: {
      whitelist: 'fora da lista-branca',
      neoforge: 'NeoForge ausente',
      mods: 'mods incompatíveis',
      version: 'versão do Minecraft incompatível',
      banned: 'jogador banido',
      verify: 'conta não verificada',
    },
    lagEvent: (seconds) => `O servidor atrasou ${seconds} s`,
    lagIn: (seconds, place) => `O servidor atrasou ${seconds} s; dimensão mais custosa: ${place}`,
    started: 'Servidor iniciado',
    startedIn: (seconds) => `Servidor iniciado em ${num(seconds)} s`,
    stopped: 'Servidor parado',
    stoppedUnexpectedly: 'O servidor parou inesperadamente',
    crashed: 'O servidor fechou com um erro',
    scanner: (count, addresses) =>
      `${count === 1 ? 'Conexão que não é do Minecraft' : `${num(count)} conexões que não são do Minecraft`}${addresses ? ` de ${addresses}` : ''} (varredura da internet)`,
    andMore: (n) => `mais ${num(n)}`,
    dashboard: {
      added: (name) => `Jogador ${name} adicionado à lista-branca`,
      addedOffline: (name) => `Jogador ${name} adicionado à lista-branca como offline`,
      removed: (name) => `Jogador ${name} removido da lista-branca`,
      op: (name) => `Status de operador concedido a ${name}`,
      deop: (name) => `Status de operador removido de ${name}`,
      kick: (name) => `Jogador ${name} expulso`,
      ban: (name) => `Jogador ${name} banido`,
      pardon: (name) => `Jogador ${name} desbanido`,
      passwordCleared: (name) => `Senha de ${name} apagada`,
      backup: (file) => `Backup do mundo criado: ${file}`,
      backupFailed: (problem) => `Falha no backup do mundo: ${problem}`,
      started: 'Servidor iniciado pelo painel',
      stopped: 'Servidor parado pelo painel',
      restarted: 'Servidor reiniciado pelo painel',
      signIn: (address) => `Login no painel de ${address}`,
      signInFailed: (address) => `Senha do painel incorreta de ${address}`,
      lockout: (address) => `Login de ${address} bloqueado após várias senhas incorretas`,
      banIp: (address) => `Endereço ${address} banido`,
      pardonIp: (address) => `Endereço ${address} desbanido`,
      motd: 'Mensagem da lista de servidores alterada',
      icon: 'Ícone da lista de servidores substituído',
      historyStart: (when) => `Início do histórico definido: ${when}`,
      historyCleared: 'Início do histórico removido',
      sessionEnded: 'Sessão conectada encerrada',
      sessionsEnded: (n) =>
        `${plural(n, { one: 'Outra sessão conectada encerrada', other: 'Outras sessões conectadas encerradas' })}: ${num(n)}`,
      tracking: 'Medição de entidades executada',
      certificate: (reason) =>
        reason === 'new'
          ? 'Certificado do painel emitido'
          : reason === 'ending'
            ? 'Certificado do painel renovado antes do vencimento'
            : 'Certificado do painel renovado para novos endereços',
      console: (command) => `Comando do console: ${command}`,
      startFailed: (problem) => `Falha ao iniciar pelo painel: ${problem}`,
      stopFailed: (problem) => `Falha ao parar pelo painel: ${problem}`,
      restartFailed: (problem) => `Falha ao reiniciar pelo painel: ${problem}`,
      stopCancelled: 'Parada cancelada pelo painel',
      restartCancelled: 'Reinicialização cancelada pelo painel',
      backupKept: 'Backup marcado para manter',
      backupUnkept: 'Backup não está mais marcado para manter',
      worldRestore: 'Restauração do mundo iniciada',
      worldRestored: 'Mundo restaurado de um backup',
      worldSettingsRestored: 'Mundo e configurações restaurados de um backup',
      worldRestoreFailed: 'A restauração do mundo falhou; nada foi substituído',
      worldStartFailed: 'O servidor não iniciou depois de uma troca de mundo',
      newWorld: 'Mundo novo iniciado',
      newWorldRetry: 'Mundo novo: outra seed',
      newWorldKept: 'Mundo novo mantido',
      newWorldFailed: 'O mundo novo falhou',
      pregenStart: 'Pré-geração iniciada',
      pregenPause: 'Pré-geração pausada',
      pregenContinue: 'Pré-geração retomada',
      pregenCancel: 'Pré-geração cancelada',
    },
  },

  players: {
    title: 'Jogadores',
    views: { label: 'Exibição', whitelist: 'Lista-branca', addresses: 'Endereços' },
    serverStopped: 'Servidor parado',

    add: 'Adicionar à lista-branca',
    name: 'Nome do jogador',
    account: 'Conta',
    microsoft: 'Conta Microsoft',
    offline: 'Offline (EasyAuth)',
    addButton: 'Adicionar',
    nameRule: 'Um nome do Minecraft tem de 3 a 16 letras, números ou sublinhados.',
    offlineHint: (register, login) =>
      `Jogadores offline definem uma senha com ${register} na primeira entrada e, depois disso, entram com ${login}.`,

    whitelist: 'Lista-branca',
    whitelistEmpty: 'A lista-branca está vazia.',
    columns: { name: 'Nome', status: 'Status', played: 'Tempo de jogo', account: 'Conta', party: 'Grupo' },
    operator: 'operador',
    banned: 'banido',
    onlineIn: (place) => `Online (${place})`,
    online: 'Online',
    neverJoined: 'Nunca entrou',
    accountMicrosoft: 'Microsoft',
    accountOffline: 'Offline',

    stats: {
      played: 'Tempo de jogo',
      distance: 'Distância',
      mobKills: 'Criaturas mortas',
      playerKills: 'Jogadores mortos',
      deaths: 'Mortes',
    },
    noStats: 'Ainda não há estatísticas.',
    position: 'Posição',
    lastPosition: 'Última posição',
    ban: 'Banir',
    banEntry: 'Banimento',
    banReason: (reason) => `Motivo: ${reason}`,
    banUntil: (until) => `Até ${until}`,
    kick: 'Expulsar',
    makeOperator: 'Tornar operador',
    removeOperator: 'Remover operador',
    unban: 'Desbanir',
    clearPassword: 'Apagar senha',
    remove: 'Remover da lista-branca',
    confirmKick: (name) => `Expulsar ${name}?`,
    confirmBan: (name) => `Banir ${name}?`,
    confirmClear: (name) =>
      `Apagar a senha de ${name}? Na próxima entrada, uma nova senha é definida com /register.`,
    confirmRemove: (name) =>
      `Remover ${name} da lista-branca? Só é possível entrar de novo após uma nova inclusão na lista.`,
    clear: 'Apagar',
    removeConfirm: 'Remover',
    stoppedNote: 'Com o servidor parado, só é possível remover jogadores da lista-branca.',

    done: {
      'whitelist.added': (name) => `Jogador ${name} adicionado à lista-branca.`,
      'whitelist.addedOnStart': (name) =>
        `Jogador ${name} adicionado à lista-branca. A mudança vale quando o servidor for iniciado.`,
      'whitelist.addedOffline': (name) =>
        `Jogador ${name} adicionado à lista-branca como offline. Na primeira entrada: /register <senha> <senha>.`,
      'whitelist.addedOfflineMarked': (name) =>
        `Jogador ${name} adicionado como offline. Uma conta Microsoft tem o mesmo nome, então o EasyAuth agora trata ${name} como offline. Na primeira entrada: /register <senha> <senha>.`,
      'whitelist.addedOfflineOnStart': (name) =>
        `Jogador ${name} adicionado à lista-branca como offline. A mudança vale quando o servidor for iniciado.`,
      'whitelist.removed': (name) => `Jogador ${name} removido da lista-branca.`,
      'player.op': (name) => `${name} agora tem status de operador.`,
      'player.deop': (name) => `${name} não tem mais status de operador.`,
      'player.kick': (name) => `Jogador ${name} expulso.`,
      'player.ban': (name) => `Jogador ${name} banido.`,
      'player.pardon': (name) => `Jogador ${name} desbanido.`,
      'player.passwordCleared': (name) => `Senha de ${name} apagada. Uma nova senha é definida com /register.`,
      'address.banned': (address) => `${address} banido. O jogo recusa toda conexão desse endereço.`,
      'address.pardoned': (address) => `${address} desbanido.`,
    },

    // The address view: the names and addresses of the log's connection attempts, the attempts, and the bans. The
    // log shows only the name a client gave: the texts say what a client did, never who it was.
    addressView: {
      names: 'Nomes',
      addresses: 'Endereços',
      attempts: 'Tentativas',
      bans: 'Banimentos',
      showAll: 'Mostrar tudo',
      showAttempts: 'Mostrar tentativas',
      hint: 'Selecionar um nome ou um endereço restringe a outra lista.',
      namesEmpty: 'Ainda não há tentativas de conexão no log.',
      addressesEmpty: 'Ainda não há endereços no log.',
      attemptsEmpty: 'Ainda não há tentativas de conexão no log.',
      noNamesFrom: 'Nenhum nome veio deste endereço, só conexões que não são do Minecraft.',
      noAddressesFor: 'O log não informa endereço para este nome.',
      noAttempts: 'Nenhuma tentativa corresponde.',
      notInLog: 'Não está no log.',
      flaggedMark: 'Endereço novo para este nome',
      nameLine: (profile, attempts, joins) =>
        `${num(attempts)} ${plural(attempts, { one: 'tentativa', other: 'tentativas' })}, ${num(joins)} ${plural(joins, { one: 'entrada', other: 'entradas' })}; ${profile}`,
      fromThisAddress: (attempts, joins) =>
        `Deste endereço: ${num(attempts)} ${plural(attempts, { one: 'tentativa', other: 'tentativas' })}, ${num(joins)} ${plural(joins, { one: 'entrada', other: 'entradas' })}`,
      asThisName: (attempts, joins) =>
        `Com este nome: ${num(attempts)} ${plural(attempts, { one: 'tentativa', other: 'tentativas' })}, ${num(joins)} ${plural(joins, { one: 'entrada', other: 'entradas' })}`,
      moreNames: (n) => `mais ${num(n)} ${plural(n, { one: 'nome', other: 'nomes' })}`,
      addressLine: (names, attempts) =>
        `${names}; ${num(attempts)} ${plural(attempts, { one: 'tentativa', other: 'tentativas' })}`,
      scansOnly: (n) =>
        `${num(n)} ${plural(n, { one: 'conexão que não é do Minecraft', other: 'conexões que não são do Minecraft' })}`,
      // A name's account type on this server, inside a sentence.
      profiles: {
        microsoft: 'conta Microsoft',
        none: 'conta offline',
        unknown: 'conta de tipo desconhecido',
        missing: 'nenhuma conta neste servidor',
      },
      // One attempt. address may be null: the log gives none for some refusals.
      facts: {
        profile: 'Conta',
        attempts: 'Tentativas',
        joins: 'Entradas',
        refused: 'Recusadas',
        ended: 'Encerradas no login',
        scans: 'Não Minecraft',
        names: 'Nomes usados',
        first: 'Primeira vez',
        last: 'Última vez',
        joinedFrom: 'Entrou de',
      },
      noName: 'Nenhum, só conexões que não são do Minecraft',
      ban: 'Banir endereço',
      confirmBan: (address, joined) =>
        `Banir ${address}? O jogo recusa toda conexão desse endereço, com qualquer nome, e desconecta os jogadores conectados por ele.${joined.length ? ` Nomes que já entraram desse endereço: ${list(joined)}.` : ''}`,
      ipv6Note: 'Os banimentos de endereço do jogo valem só para endereços IPv4.',
      stoppedNote: 'Com o servidor parado, não é possível adicionar nem remover banimentos.',
      updatingNote: 'Uma atualização do servidor está em andamento. Os banimentos aguardam o fim dela.',
      bannedPlayers: 'Jogadores',
      bannedAddresses: 'Endereços',
      bansEmpty: 'Nenhum banimento.',
    },

    former: 'Jogadores anteriores',
    formerHint: 'Jogaram neste servidor e não estão mais na lista-branca.',
    addAgain: 'Adicionar de novo',

    quests: 'Progresso das missões',
    questsShared: 'Os grupos compartilham o progresso.',
    noQuestBook: 'Este servidor não tem livro de missões.',
    noQuests: 'Nenhuma missão concluída ainda.',
    solo: 'Sem grupo',
    progress: (done, total) => `${num(done)} / ${num(total)}`,
    percentDone: (percent) => `${num(percent)}% concluído`,
    byChapter: 'Por capítulo',
  },

  console: {
    title: 'Console',
    filters: 'Mostrar',
    all: 'Tudo',
    problems: 'Avisos e erros',
    chat: 'Chat',
    find: 'Filtrar',
    findLabel: 'Filtrar o log',
    log: 'Log do servidor',
    lines: (n) => `${num(n)} ${plural(n, { one: 'linha', other: 'linhas' })}`,
    empty: 'O log está vazio. Ele é preenchido quando o servidor inicia.',
    noMatch: (count, query) => `Nenhuma das últimas ${num(count)} linhas contém “${query}”.`,
    noProblems: 'Nenhum aviso ou erro desde que o servidor iniciou.',
    noChat: 'Nenhuma mensagem no chat desde que o servidor iniciou.',
    command: 'Comando',
    placeholder: 'Comando, sem a barra',
    send: 'Enviar',
    you: 'enviado',
    noAnswer: 'Sem resposta. Muitos comandos não exibem nada aqui; o efeito deles aparece no log.',
    confirmStop:
      'stop desliga o servidor na hora, sem avisar os jogadores. Parar, na página Diário de bordo, dá a eles um tempo de aviso.',
    stopNow: 'Parar agora',
    rconOff: (command) =>
      `Os comandos precisam do RCON, que está desativado. No servidor, na pasta do servidor, execute ${command} e depois reinicie o servidor.`,
    stopped: 'O servidor está parado. Os comandos ficam disponíveis enquanto ele está em execução.',
  },

  world: {
    title: 'Mundo',
    backUpNow: 'Fazer backup agora',
    backingUp: 'Fazendo backup…',
    busy: 'Backup em andamento. O servidor continua em execução; o salvamento fica pausado até a cópia terminar.',
    failed: (problem) => `O último backup falhou: ${problem}`,

    // The world's facts, from its level.dat.
    seed: 'Seed',
    spawn: 'Ponto de nascimento',
    folder: 'Pasta',
    difficulty: { peaceful: 'Pacífico', easy: 'Fácil', normal: 'Normal', hard: 'Difícil' },
    locked: 'travada',
    hardcore: 'Hardcore',
    measuring: 'Medindo o tamanho',
    noWorld: (folder) => `Ainda não há uma pasta de mundo chamada ${folder}. O servidor a cria na próxima inicialização.`,
    noLevel: (folder) => `A pasta de mundo ${folder} não tem um level.dat legível.`,

    // Backups, by the world they hold.
    columns: { made: 'Criado em', world: 'Mundo', by: 'Feito por', size: 'Tamanho', rule: 'Regra', value: 'Valor' },
    by: { dashboard: 'Painel', updater: 'Atualizador' },
    keep: 'Manter',
    unkeep: 'Deixar de manter',
    download: 'Baixar',
    reasons: {
      seed: 'outra seed',
      id: 'mesma seed, outro mundo',
      later: 'mesma seed, jogado por mais tempo que este mundo',
      noWorld: 'não há mundo atual',
    },
    reading: 'Lendo o mundo de dentro…',
    noArchive: 'Não há cópia do mundo neste backup de atualização',
    noWorldInside: 'Nenhum mundo dentro',
    unreadable: (problem) => `Ilegível: ${problem}`,
    fields: { version: 'Versão', lastPlayed: 'Jogado pela última vez', file: 'Arquivo' },

    // Restoring.
    restoreSteps:
      'A restauração para o servidor, faz backup do mundo atual e mantém esse backup, verifica e extrai este backup, coloca o mundo dele no lugar e inicia o servidor de novo se ele estava em execução.',
    restoreOther: (name, seed) => `Este backup contém outro mundo: ${name}, seed ${seed}.`,
    withSettings: 'Restaurar também server.properties, a whitelist, os operadores, os banimentos e as contas do EasyAuth',
    settingsWarning:
      'Eles substituem os atuais: jogadores adicionados, removidos ou banidos desde este backup voltam a ficar como estavam.',

    // The job under way.
    jobs: { restore: 'Restauração', newWorld: 'Mundo novo' },
    close: 'Fechar',
    stepStates: { doing: 'Em andamento', done: 'Concluído', failed: 'Falhou', skipped: 'Pulado' },
    steps: {
      stop: 'Parar o servidor',
      backup: 'Fazer backup do mundo atual',
      verify: 'Verificar o backup',
      unpack: 'Extrair o backup',
      swap: 'Colocar o mundo no lugar',
      settings: 'Colocar as configurações no lugar',
      start: 'Iniciar o servidor',
      up: 'Esperar o servidor terminar de iniciar',
      aside: 'Guardar à parte a pasta do mundo antigo',
      properties: 'Gravar a seed e o nome do nível',
      spawn: 'Definir o ponto de nascimento',
      rules: 'Definir as regras do jogo',
      save: 'Salvar o mundo',
      remove: 'Apagar o mundo de teste',
    },
    skipped: { noWorld: 'não há mundo atual' },
    setAside: (folder) => `a pasta que estava lá agora é ${folder}`,
    jobDone: { restore: 'Mundo restaurado.', newWorld: 'Mundo novo mantido.' },
    keepWorld: 'Manter este mundo',
    tryAnother: 'Tentar outra seed',
    anotherSeed: 'Seed, vazia para uma aleatória',
    trialNote: 'Outra seed apaga este mundo de teste e cria um novo. O mundo anterior continua no backup mantido dele.',

    // A new world.
    newWorldNote: (folder) =>
      `O servidor para, o mundo atual recebe um backup que é mantido, e a pasta dele é guardada à parte como ${folder}-before- com a data. Depois o servidor inicia no mundo novo.`,
    seedHint: 'A seed atual, a menos que seja alterada. Vazia para uma aleatória.',
    levelName: 'Nome do nível (a pasta do mundo)',
    keepSpawn: (position) => `Manter o ponto de nascimento em ${position}`,
    makeWorld: 'Criar o mundo novo',
    confirmNew: 'Substituir o mundo atual?',

    // Pregeneration with Chunky.
    noChunky: 'O Chunky não está na pasta de mods do servidor, e a pré-geração precisa dele.',
    pregenStopped: 'A pré-geração roda enquanto o servidor está em execução.',
    pregenEmpty: 'Nenhuma pré-geração no log atual do servidor.',
    dimension: 'Dimensão',
    radius: 'Raio em blocos',
    startPregen: 'Iniciar',
    pregenCenter:
      'Um quadrado em volta do ponto de nascimento na Superfície, em volta de 0, 0 nas outras dimensões. O progresso vem das linhas do Chunky no log do servidor.',
    task: { running: 'Em execução', paused: 'Pausada', stopped: 'Parada', done: 'Concluída', cancelled: 'Cancelada' },
    pause: 'Pausar',
    resume: 'Continuar',
    cancelTask: 'Cancelar a tarefa',
    confirmCancel: (dimension) =>
      `Cancelar a tarefa em ${dimension}? Os chunks gerados ficam; o progresso da tarefa é descartado.`,

    // Game rules.
    rulesEmpty: 'Nenhuma regra do jogo no level.dat.',
  },

  health: {
    title: 'Integridade',
    noTicks: 'Sem dados de tiques: o painel os lê com neoforge tps, que precisa do RCON.',

    dimensions: 'Tempo de tique por dimensão',
    dimensionsEmpty: 'Ainda não há dados de tiques. O painel os lê uma vez por minuto enquanto o servidor está em execução.',
    overall: 'Todas as dimensões',
    columns: {
      dimension: 'Dimensão',
      now: 'Agora',
      worst: 'Pior, última hora',
      worstSince: (time) => `Pior desde ${time}`,
      type: 'Tipo',
      where: 'Local',
      time: 'Por tique',
      source: 'Origem',
      warnings: 'Avisos',
      errors: 'Erros',
    },

    day: 'Últimas 24 horas',
    tickChart: 'Tempo por tique, todas as dimensões',
    tickChartOf: (name) => `Tempo por tique: ${name}`,
    since: (when) => `Registrado desde: ${when}`,
    budget: 'Limite de 50 ms',
    chartEmpty: 'Ainda não há amostras. O painel registra uma por minuto enquanto o servidor está em execução.',
    chartKeys: 'As teclas de seta percorrem as leituras.',
    perTick: (ms) => `${ms} por tique`,

    tracking: 'Entidades e entidades de bloco mais custosas',
    track: (seconds) => `Medir por ${num(seconds)} s`,
    trackingAbout: (seconds) =>
      `Uma medição registra por ${num(seconds)} s quais entidades e entidades de bloco usam mais tempo de tique, e onde estão.`,
    trackingOps: 'A medição usa neoforge track pelo RCON; os operadores online veem as mensagens dela no chat.',
    trackingRunning: (time) => `Medindo até ${time}…`,
    trackingStopped: 'A medição precisa do servidor em execução.',
    trackingFrom: (when) => `Medido até: ${when}`,
    trackingFailed: (problem) => `Falha na medição: ${problem}`,
    trackingNone: 'Nada medido.',
    entities: 'Entidades',
    blockEntities: 'Entidades de bloco',

    crashes: 'Relatórios de erro',
    crashesNone: 'Nenhum relatório de erro.',
    crashMods: (mods) => `Mods citados: ${list(mods)}`,

    problems: 'Avisos e erros por origem',
    problemsSince: 'Desde a última inicialização',
    problemsNone: 'Nenhum desde que o servidor iniciou.',

  },

  server: {
    title: 'Servidor',

    listing: 'Lista de servidores',
    line: (n) => `Linha ${num(n)}`,
    codes: 'Códigos de formatação',
    colours: {
      0: 'Preto',
      1: 'Azul-escuro',
      2: 'Verde-escuro',
      3: 'Ciano-escuro',
      4: 'Vermelho-escuro',
      5: 'Roxo-escuro',
      6: 'Dourado',
      7: 'Cinza',
      8: 'Cinza-escuro',
      9: 'Azul',
      a: 'Verde',
      b: 'Ciano',
      c: 'Vermelho',
      d: 'Roxo-claro',
      e: 'Amarelo',
      f: 'Branco',
    },
    styles: { l: 'Negrito', o: 'Itálico', n: 'Sublinhado', m: 'Tachado', k: 'Ofuscado', r: 'Redefinir' },
    long: (line, count, max) =>
      `A linha ${num(line)} mostra ${num(count)} caracteres; a lista de servidores pode cortar linhas com mais de ${num(max)}.`,
    preview: 'Prévia',
    token: (token) => `A cada atualização, o script de atualização do modpack grava a nova versão em ${token}.`,
    noToken: (token) => `Com ${token} na mensagem, o script de atualização do modpack mantém a versão em dia a cada atualização.`,
    save: 'Salvar mensagem',
    saved: 'Salva em server.properties.',
    icon: 'Ícone',
    iconRule: 'PNG de 64 × 64 pixels.',
    noIcon: 'Sem ícone.',
    chooseIcon: 'Escolher um arquivo PNG',
    iconSaved: 'Salvo como server-icon.png.',
    nextStart: 'O servidor lê a mensagem e o ícone ao iniciar: as alterações aparecem a partir da próxima inicialização.',

    certificate: 'Certificado do painel',
    plainHttp: 'O painel usa HTTP simples (--http): nenhum certificado está em uso.',
    facts: {
      valid: 'Válido até',
      renewal: 'Renovação',
    },
    ownFile: (file) => `Certificado do dono, de ${file}`,
    ownPending: (file) => `${file} está pronto e substitui este certificado na próxima inicialização do painel.`,
    ownRenewal: 'Por conta de quem criou o arquivo; o painel o lê ao iniciar.',
    renews: (when) => `Automática (próxima: ${when}); antes se o computador ganhar um novo endereço`,
    renewFailed: (problem) => `Falha ao emitir um novo certificado: ${problem}`,

    history: 'Início do histórico',
    startNow: 'Começar agora',
    confirmNow: 'Ocultar o histórico anterior a agora? Nenhum arquivo é excluído.',
    hide: 'Ocultar',
    date: 'Começar em',
    showAll: 'Mostrar tudo',
    historyScope:
      'Vale para tudo o que as páginas leem dos logs e das medições, exceto as tentativas de conexão em Jogadores. Nenhum arquivo é excluído: um início anterior mostra de novo o histórico mais antigo.',

    sessions: 'Sessões conectadas',
    sessionsNone: 'Nenhuma sessão.',
    columns: { started: 'Login', used: 'Último uso', address: 'Endereço' },
    current: 'Esta sessão',
    notRecorded: 'não registrado',
    end: 'Encerrar',
    endOthers: 'Encerrar todas as outras',
    confirmEndOthers: (n) =>
      `Encerrar ${plural(n, { one: 'a outra sessão', other: `as outras ${num(n)} sessões` })}?`,
    pack: 'Modpack',
    available: (version, ago) => `A versão ${version} está disponível${ago ? `, lançada ${ago}` : ''}.`,
    updateHow: (command) =>
      `Atualize o servidor com ${command}; depois, os jogadores atualizam no aplicativo CosmioCraft.`,
    notes: 'Notas da versão',
    upToDate: 'Atualizado.',
    checkFailed: (problem) => `Falha ao verificar atualizações: ${problem}`,
  },

  // Errors from the dashboard, by their code. args holds the values named in each.
  problems: {
    io: (a) => a.detail,
    internal: (a) => `Erro interno: ${a.detail}`,
    interrupted: 'Interrompido.',
    'request.origin': 'A solicitação não veio da página do painel.',
    'request.incomplete': 'A solicitação precisa de um nome e de uma ação.',
    'request.json': 'A solicitação precisa estar em JSON.',
    'request.large': 'A solicitação é grande demais.',
    'request.route': (a) => `Solicitação desconhecida: ${a.route}`,
    'login.required': 'Sessão expirada. Entre novamente.',
    'login.wait': (a) => `Muitas tentativas sem sucesso. Tente novamente em ${a.seconds} s.`,
    'login.noPassword': 'Nenhuma senha do painel foi definida.',
    'login.wrong': 'Senha incorreta.',
    'login.busy': 'Outra tentativa de login ainda está sendo verificada. Nova tentativa possível em instantes.',
    'session.current': 'Esta sessão termina com Sair.',
    'session.missing': 'A sessão já foi encerrada.',
    'motd.invalid': 'A mensagem contém um caractere de controle.',
    'motd.lines': 'A lista de servidores mostra no máximo duas linhas.',
    'motd.long': (a) => `Uma linha tem mais de ${num(a.max)} caracteres.`,
    'icon.notPng': 'O arquivo não é uma imagem PNG.',
    'icon.size': (a) => `A imagem tem ${num(a.width)} × ${num(a.height)} pixels; a lista de servidores precisa de 64 × 64.`,
    'icon.large': (a) => `O arquivo tem mais de ${num(a.max)} KB.`,
    'history.invalid': 'O início do histórico precisa ser um momento no passado.',
    'tracking.busy': 'Já há uma medição em andamento.',
    'crash.missing': 'Relatório de erro não encontrado.',
    'backup.missing': 'Backup não encontrado.',
    'command.empty': 'Digite um comando.',
    'command.tooLong': 'O comando excede o limite de 1446 bytes do RCON.',
    'command.failed': (a) => `O comando falhou: ${a.detail}`,
    'rcon.noAnswer': (a) => `O RCON não está respondendo: ${a.detail}`,
    'rcon.unknown': (a) => `O RCON parou de responder depois do envio do comando: ${a.detail}. O comando pode ter sido executado.`,
    'rcon.off': 'O RCON está desativado no server.properties.',
    'rcon.closed': 'O RCON não está disponível: o servidor está parado ou ainda iniciando.',
    'rcon.password': 'O servidor recusou a senha do RCON definida no server.properties.',
    'name.invalid': 'Um nome do Minecraft tem de 3 a 16 letras, números ou sublinhados.',
    'account.missing': (a) =>
      `Nenhuma conta Microsoft tem o nome ${a.name}. Para adicionar um jogador sem conta, escolha Offline.`,
    'lookup.status': (a) =>
      `A consulta de nomes da Mojang retornou HTTP ${a.status}. Tente novamente mais tarde.`,
    'lookup.unreachable': (a) => `Não foi possível acessar a consulta de nomes da Mojang: ${a.detail}`,
    'easyauth.missing': 'O EasyAuth não está instalado no servidor.',
    'name.taken': (a) =>
      `${a.name} também é o nome de uma conta Microsoft. Inicie o servidor para adicionar esse nome como jogador offline.`,
    'whitelist.absent': (a) => `${a.name} não está na lista-branca.`,
    'whitelist.present': (a) => `${a.name} já está na lista-branca.`,
    'address.invalid': (a) => `Não é um endereço IP: ${a.address}`,
    'address.ipv6': 'Os banimentos de endereço do jogo valem só para endereços IPv4.',
    'address.alreadyBanned': (a) => `${a.address} já está banido.`,
    'address.notBanned': (a) => `${a.address} não está banido.`,
    'server.stopped': 'O servidor não está em execução.',
    'action.unknown': 'Ação desconhecida.',
    'file.write': (a) => `Falha ao gravar ${a.file}: ${a.detail}`,
    'control.busy': 'Já há uma inicialização, parada ou reinicialização em andamento.',
    'control.stopTimeout': 'O servidor ainda estava em execução dez minutos após a parada.',
    'update.running': 'Uma atualização do servidor está em andamento. Inicialização, parada, reinicialização e backups aguardam o fim dela.',
    'control.running': 'O servidor já está em execução.',
    'control.noStart':
      'Não há nenhuma forma configurada de iniciar este servidor: não há serviço do sistema, e START_COMMAND em cosmiocraft/settings.conf está vazio.',
    'control.noRestart':
      'Não há nenhuma forma configurada de iniciar este servidor novamente: não há serviço do sistema, e START_COMMAND em cosmiocraft/settings.conf está vazio.',
    'systemd.denied': (a) =>
      `O systemd negou a operação ${a.verb} de ${a.service}. A regra do polkit do instalador permite essa operação; consulte o guia do servidor.`,
    'systemd.failed': (a) => `systemctl ${a.verb} ${a.service} falhou: ${a.detail}`,
    'backup.busy': 'Já há um backup em andamento.',
    'backup.exists': 'Já existe um backup deste minuto.',
    'backup.notSaved': (a) => `O servidor não confirmou o salvamento: ${a.detail}`,
    'backup.noWorld': (a) => `Nenhuma pasta de mundo chamada ${a.name}.`,
    'world.busy': 'Há uma restauração ou um mundo novo em andamento na página Mundo.',
    'world.noConsole': 'O servidor está em execução, mas o console não responde, então não se sabe quem está online.',
    'world.online': (a) =>
      `Jogadores online: ${num(a.count)}. Restaurações e mundos novos esperam até não haver ninguém online.`,
    'world.notRunning': 'O servidor não está em execução.',
    'world.unreadable': 'Nenhum mundo foi encontrado neste backup.',
    'world.noSettings': 'Este backup não contém configurações do servidor.',
    'world.reading': 'O backup ainda está sendo lido. Ele pode ser restaurado daqui a pouco.',
    'world.confirm': 'O nome digitado não é o nome do backup.',
    'world.levelName':
      'Um nome de nível tem de 1 a 64 letras, dígitos, espaços, pontos, hifens ou sublinhados, e não começa nem termina com espaço ou ponto.',
    'world.exists': (a) => `Já existe uma pasta chamada ${a.name}.`,
    'world.noSpawn': 'O ponto de nascimento do mundo atual não pode ser lido.',
    'world.seed': 'Uma seed tem até 64 caracteres, sem caracteres de controle.',
    'world.rule': (a) => `Regra do jogo desconhecida: ${a.rule}`,
    'world.ruleValue': (a) => `Não é um valor para ${a.rule}.`,
    'world.noTrial': 'Nenhum mundo novo está esperando uma resposta.',
    'world.notTrial': (a) => `A pasta ${a.name} não é o mundo de teste, por isso fica.`,
    'world.stillUp': 'O servidor ainda estava em execução depois da parada.',
    'world.notStarted': 'O servidor parou de novo durante a inicialização. O log do servidor diz o motivo.',
    'world.startTimeout': (a) => `O servidor não terminou de iniciar em ${num(a.minutes)} min.`,
    'world.noLevel': 'O mundo novo não tem um level.dat legível.',
    'world.seedDiffers': (a) => `A seed do mundo novo é ${a.seed}, não ${a.expected}.`,
    'world.answer': (a) => `O jogo respondeu: ${a.answer}`,
    'pregen.dimension': 'Dimensão desconhecida.',
    'pregen.radius': 'O raio é um número inteiro de blocos de 16 a 100000.',
    'pregen.saved': (a) => `O Chunky tem uma tarefa salva para ${a.dimension}, para continuar ou cancelar antes.`,
    'pregen.missing': 'O servidor não conhece o comando chunky: o Chunky não está carregado.',
    'pregen.none': (a) => `O Chunky não tem tarefa para ${a.dimension}.`,
    'pregen.running': (a) => `Já há uma tarefa em execução para ${a.dimension}.`,
    'pregen.answer': (a) => `O Chunky respondeu: ${a.answer}`,
    'github.status': (a) => `O GitHub retornou HTTP ${a.status}.`,
    'github.unreachable': 'Não foi possível acessar o GitHub.',
  },
};
