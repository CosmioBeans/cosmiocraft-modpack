// Every text a player sees, in Brazilian Portuguese, as en.ts has them in English.
// Address: você, as Minecraft's own Brazilian Portuguese does. Game terms follow Minecraft's pt_br.json; UI
// conventions follow Microsoft's Brazilian Portuguese style guide (buttons in the infinitive, sentence case).
// Glossary (keep later texts consistent with it):
//   pack: o modpack. Not "o pacote": the game's pt_br uses "pacote" for resource packs ("pacotes de recursos"), and
//     Brazilian players call a modpack a modpack.
//   mod: o mod, os mods. launcher: o launcher (what Brazilian players say). world: o mundo. server: o servidor.
//   installation (Minecraft Launcher): a instalação, as the launcher's "Instalações" tab. profile (SKlauncher): o
//     perfil. instance (Prism and others): a instância.
//   game folder: a pasta do jogo. screenshots: capturas de tela (game). backup folder: pasta de backup.
//   key: a tecla. key layout: a configuração de teclas. Reset keys: "Redefinir teclas" (game's Controls screen).
//   Video Settings: os ajustes gráficos (the game's screen is "Ajustes gráficos"). graphics level: o nível gráfico
//     (Baixo, Médio, Alto). render distance: distância de renderização (game).
//   crash: "fechar com um erro". Plain words a young player gets at once; "crashar" is slang, and "travar" is kept
//     for stutter ("Está lento ou travando"). froze: congelou.
//   sign in: entrar na conta. download: baixar (verb), o download (noun). damaged: corrompido.
//   release (on GitHub): a versão. problem report: o relatório de problema, made with "gerar".
//   Check and repair: Verificar e reparar. Pages: Início, Controles, Extras e gráficos, Configurações, Ajuda.
//   whoever runs the server: quem cuida do servidor. Try again: Tentar novamente (button), tente novamente (sentence).
//   online, offline: as Brazilian players write them.
//   CosmioCraft takes "o" inside a sentence (o CosmioCraft), as Brazilian Portuguese does with app names.
//   Counts: plural() gives the singular only for 1, so 0 reads "0 teclas", the way Brazilians say it; texts that
//     can show 0 have their own sentence.
//   Sizes: "12 MB", "2 GB", with a normal space.
import type { Texts } from './en.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const list = (names: string[]) =>
  new Intl.ListFormat('pt-BR', { type: 'conjunction' }).format(names);
/** Whole megabytes, at least 1: a size the screen can't read shows as 1 MB, never as NaN. */
const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1024 / 1024) || 1);

const launcher: Texts['launcher'] = {
  official: 'o Minecraft Launcher',
  sklauncher: 'o SKlauncher',
  other: 'o seu launcher',
};

export const ptBR: Texts = {
  languageName: 'Português (Brasil)',
  locale: 'pt-BR',
  startFailed: 'O CosmioCraft não conseguiu abrir. Feche e abra de novo.',

  nav: {
    label: 'Páginas',
    home: 'Início',
    controls: 'Controles',
    extras: 'Extras e gráficos',
    settings: 'Configurações',
    help: 'Ajuda',
  },

  problems: {
    'game-running':
      'Feche o Minecraft antes. Ao fechar, o jogo salva as próprias configurações por cima de qualquer mudança.',
    'launcher-running':
      'Feche o launcher antes. Ao fechar, ele salva as próprias configurações por cima de qualquer mudança.',
    busy: 'Espere a instalação ou atualização em andamento terminar.',
    'not-installed': 'O modpack não está instalado nesta pasta do jogo.',
    offline:
      'Não foi possível acessar o GitHub. Verifique a conexão com a internet e tente novamente.',
    damaged: 'Um download chegou corrompido várias vezes. Tente novamente mais tarde.',
    'read-only':
      'Não é possível alterar a pasta do jogo. Verifique se ela não está marcada como somente leitura.',
    'disk-full': 'O disco está cheio. Libere espaço e tente novamente.',
    disk: 'Não foi possível alterar um arquivo da pasta do jogo. Tente novamente.',
    cancelled: 'Interrompido. Nada foi alterado.',
    'no-minecraft-folder':
      'O Minecraft ainda não foi aberto neste computador. Abra o launcher uma vez, entre na sua conta e tente novamente.',
    'launcher-not-set-up':
      'O Minecraft Launcher ainda não terminou a configuração inicial. Abra o launcher uma vez, entre na sua conta, feche e tente novamente.',
    'launcher-file':
      'Não foi possível ler ou alterar a lista de instalações do launcher. Feche o launcher e tente novamente.',
    'missing-requirement':
      'Um extra que você escolheu precisa de outro. Escolha os dois ou nenhum.',
    'not-enough-space':
      'Não há espaço suficiente no disco para o modpack. Libere espaço e tente novamente.',
    'java-download':
      'Não foi possível baixar o Java 21, necessário para o instalador do NeoForge. Verifique a conexão com a internet e tente novamente.',
    neoforge:
      'O instalador do NeoForge falhou. Tente novamente e, se acontecer de novo, gere um relatório de problema em Ajuda.',
    'shared-folder':
      'A pasta do jogo também contém os arquivos do próprio Minecraft, então não pode ser guardada à parte. Use Verificar e reparar, em Ajuda.',
    'reinstall-stuck':
      'A reinstalação falhou, e a pasta antiga do jogo não pôde voltar para o lugar dela. Nada se perdeu: ela está na lista abaixo.',
    'reinstall-copy-back':
      'O modpack foi instalado do zero, mas algumas das suas coisas não puderam ser copiadas de volta. Todas continuam na pasta antiga do jogo, na lista abaixo.',
    unknown:
      'Algo deu errado. Tente novamente e, se acontecer de novo, gere um relatório de problema em Ajuda.',
  },

  sidebar: {
    packVersion: (version) => `Modpack ${version}`,
    appVersion: (version) => `Aplicativo ${version}`,
  },

  appUpdate: {
    ready: (version) => `A versão ${version} do aplicativo está pronta.`,
    restart: 'Reiniciar para atualizar',
    out: (version) => `A versão ${version} do aplicativo já está disponível.`,
    download: 'Baixar',
  },

  launcher,

  keyNames: {
    notSet: 'Não definida',
    words: {
      space: 'Espaço',
      tab: 'Tab',
      enter: 'Enter',
      escape: 'Esc',
      backspace: 'Backspace',
      insert: 'Insert',
      delete: 'Delete',
      home: 'Home',
      end: 'End',
      'page.up': 'Page Up',
      'page.down': 'Page Down',
      up: 'Seta para cima',
      down: 'Seta para baixo',
      left: 'Seta para a esquerda',
      right: 'Seta para a direita',
      'caps.lock': 'Caps Lock',
      'num.lock': 'Num Lock',
      'scroll.lock': 'Scroll Lock',
      'print.screen': 'Print Screen',
      pause: 'Pause Break',
      menu: 'Menu',
      'left.shift': 'Shift esquerdo',
      'right.shift': 'Shift direito',
      'left.control': 'Ctrl esquerdo',
      'right.control': 'Ctrl direito',
      // As the game and a Brazilian keyboard name them: the right one is Alt Gr.
      'left.alt': 'Alt',
      'right.alt': 'Alt Gr',
      'left.win': 'Win/Cmd esquerdo',
      'right.win': 'Win/Cmd direito',
      'world.1': 'Mundo 1',
      'world.2': 'Mundo 2',
      'keypad.add': 'Numérico +',
      'keypad.subtract': 'Numérico -',
      'keypad.multiply': 'Numérico *',
      'keypad.divide': 'Numérico /',
      'keypad.decimal': 'Numérico Decimal',
      'keypad.enter': 'Numérico Enter',
      'keypad.equal': 'Numérico =',
    },
    mouse: {
      left: 'Botão esquerdo',
      right: 'Botão direito',
      middle: 'Botão do meio',
      '4': 'Botão 4 (voltar)',
      '5': 'Botão 5 (avançar)',
      '6': 'Botão 6',
      '7': 'Botão 7',
      '8': 'Botão 8',
    },
    keypad: (key) => `Numérico ${key}`,
    numbered: (n) => `Tecla ${n}`,
    mouseButton: (n) => `Botão ${n}`,
    modifiers: { alt: 'Alt', control: 'Ctrl', shift: 'Shift' },
  },

  gameActions: {
    names: {
      'key.forward': 'Andar em frente',
      'key.back': 'Andar para trás',
      'key.left': 'Andar para a esquerda',
      'key.right': 'Andar para a direita',
      'key.jump': 'Saltar',
      'key.sneak': 'Agachar',
      'key.sprint': 'Correr',
      'key.attack': 'Atacar/destruir',
      'key.use': 'Usar item/colocar bloco',
      'key.pickItem': 'Escolher bloco',
      'key.inventory': 'Abrir/fechar inventário',
      'key.drop': 'Largar item selecionado',
      'key.swapOffhand': 'Trocar item com a mão secundária',
      'key.chat': 'Abrir chat',
      'key.command': 'Digitar comando',
      'key.playerlist': 'Lista de jogadores',
      'key.screenshot': 'Capturar tela',
      'key.togglePerspective': 'Alternar perspectiva',
      'key.smoothCamera': 'Alternar câmera cinematográfica',
      'key.fullscreen': 'Alternar tela cheia',
      'key.spectatorOutlines': 'Destacar jogadores',
      'key.advancements': 'Progressos',
      'key.socialInteractions': 'Menu de interações sociais',
      'key.saveToolbarActivator': 'Salvar barra rápida',
      'key.loadToolbarActivator': 'Carregar barra rápida',
    },
    hotbar: (slot) => `Espaço ${slot} da barra rápida`,
  },

  home: {
    checking: 'Verificando seu modpack',
    failed: 'Não foi possível verificar seu modpack',
    failedLead: 'Algo deu errado ao ler a pasta do jogo.',
    tryAgain: 'Tentar novamente',
    title: {
      ready: 'Pronto para jogar',
      update: 'Atualize primeiro',
      'not-installed': 'Ainda não instalado',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `O CosmioCraft ${version} está instalado. Para jogar, inicie a instância dele no seu launcher.`
        : `O CosmioCraft ${version} está instalado. Para jogar, abra ${launcher[name ?? 'official']}, escolha CosmioCraft e clique em Jogar.`,
    updateLead: (installed, latest) =>
      `Saiu o CosmioCraft ${latest}, e você tem a versão ${installed}. O servidor pode recusar um modpack mais antigo.`,
    notInstalledLead:
      'O modpack vai para o launcher que você já usa. Leva alguns minutos, e seus mundos e configurações ficam como estão.',
    setUp: 'Configurar',
    updateNow: 'Atualizar agora',
    crashed: 'Sua última partida fechou com um erro.',
    seeWhy: 'Ver o que fazer',
    offline: 'Não foi possível acessar o GitHub, então pode haver uma versão mais nova do modpack.',
    noRelease: 'O GitHub ainda não tem nenhuma versão do modpack.',
    whatsNew: (version) => `Novidades da versão ${version}`,
    moreChanges: (n) =>
      plural(n, 'Mais 1 mudança na página da versão', `Mais ${n} mudanças na página da versão`),
    allReleases: 'Todas as versões',
  },

  controls: {
    title: 'Controles',
    loading: 'Lendo suas teclas',
    failed: 'Não foi possível ler suas teclas.',
    tryAgain: 'Tentar novamente',
    notInstalled:
      'O modpack traz uma configuração de teclas própria. Primeiro, instale o modpack em Início.',
    noPackData:
      'Não foi possível baixar do GitHub a configuração de teclas do modpack. Verifique a conexão com a internet e tente novamente.',
    notPlayed: 'O jogo ainda não foi aberto com o modpack. Estas são as teclas com que ele começa.',
    allPack: 'Todas as teclas são as do modpack.',
    yours: (n) =>
      plural(
        n,
        '1 tecla é sua. As outras são as do modpack.',
        `${n} teclas são suas. As outras são as do modpack.`,
      ),
    clashes: (n) =>
      plural(
        n,
        '1 tecla faz duas coisas ao mesmo tempo.',
        `${n} teclas fazem duas coisas ao mesmo tempo.`,
      ),
    reset: 'Redefinir todas as teclas para as do modpack',
    resetQuestion:
      'Todas as teclas voltam a ser as do modpack, inclusive as que você mudou. Uma cópia das suas configurações antigas vai para a pasta backups, dentro da pasta do jogo.',
    resetConfirm: 'Redefinir teclas',
    cancel: 'Cancelar',
    resetDone:
      'Pronto. Todas as teclas voltam a ser as do modpack na próxima vez que o jogo abrir.',
    groups: 'Grupos de teclas',
    allGroups: 'Todas as teclas',
    find: 'Procurar uma tecla',
    findHint: 'Um nome ou uma tecla, como Alt+J',
    count: (n) => plural(n, '1 tecla', `${n} teclas`),
    // The pack's key list is in English, so the examples stay in English.
    noMatch: (query) =>
      `Nenhuma tecla corresponde a "${query}". Tente parte de um nome, como "map" ou "voice".`,
    notSet: 'Não definida',
    packKey: (name) => `A tecla do modpack é ${name}.`,
    usePackKey: 'Usar a tecla do modpack',
    sameKeyAs: (labels) => `Mesma tecla que ${labels.join(', ')}.`,
  },

  install: {
    preparing: 'Vendo o que precisa ser feito',
    steps: {
      'pack-data': 'Baixando o modpack',
      checking: 'Verificando os arquivos',
      java: 'Baixando o Java 21',
      neoforge: 'Instalando o NeoForge',
      mods: 'Baixando os mods',
      settings: 'Configurando teclas e opções',
      profile: 'Adicionando o CosmioCraft ao launcher',
      moving: 'Guardando arquivos antigos à parte',
      removing: 'Removendo arquivos',
    },
    filesDone: (done, total) => `${done} de ${total} arquivos`,
    bytesDone: (done, total) => `${mb(done)} de ${mb(total)} MB`,
    stop: 'Parar',
    download: (files, bytes) =>
      plural(
        files,
        `1 arquivo para baixar, ${mb(bytes)} MB.`,
        `${files} arquivos para baixar, ${mb(bytes)} MB.`,
      ),
    nothingToDownload: 'Todos os arquivos já estão aqui.',
    javaToo: 'O instalador do NeoForge precisa do Java 21, que também é baixado: cerca de 50 MB.',
    neoForgeToo: 'O NeoForge também é instalado no launcher.',
    moveOld: (n) =>
      plural(
        n,
        '1 arquivo antigo do modpack vai para uma pasta de backup.',
        `${n} arquivos antigos do modpack vão para uma pasta de backup.`,
      ),
    foreign: (n) =>
      plural(
        n,
        'Esta pasta já tem 1 arquivo de mod. Mova esse arquivo antes para uma pasta de backup, para o jogo carregar só o modpack.',
        `Esta pasta já tem ${n} arquivos de mods. Mova esses arquivos antes para uma pasta de backup, para o jogo carregar só o modpack.`,
      ),
    newExtras: 'O modpack tem novos mods opcionais. Quer adicionar algum?',
    extras: 'Mods opcionais',
    needs: (names) => `Precisa de ${list(names)}.`,
    noLauncherFolder:
      'O Minecraft ainda não foi aberto neste computador. Abra o launcher uma vez e entre na sua conta. Depois, volte aqui.',
    launcherNotSetUp:
      'O Minecraft Launcher ainda não terminou a configuração inicial. Abra o launcher uma vez, entre na sua conta e feche. Depois, volte aqui.',
    missing: (names) =>
      names.length === 1
        ? `${list(names)} precisa de outro mod opcional. Escolha os dois ou nenhum.`
        : `${list(names)} precisam de outro mod opcional. Escolha os dois ou nenhum.`,
    space: (need, free) =>
      `O modpack precisa de ${mb(need)} MB neste disco, e o espaço livre é de ${mb(free)} MB.`,
    start: {
      install: 'Instalar',
      update: 'Atualizar',
      repair: 'Reparar',
    },
    cancel: 'Cancelar',
    tryAgain: 'Tentar novamente',
    installed: (version) => `O CosmioCraft ${version} está instalado.`,
    updated: (version) => `Atualizado para o CosmioCraft ${version}.`,
    repaired: (n) =>
      n === 0
        ? 'Todos os arquivos do modpack já estavam certos. Nada precisou ser consertado.'
        : plural(
            n,
            '1 arquivo que estava faltando ou corrompido foi restaurado.',
            `${n} arquivos que estavam faltando ou corrompidos foram restaurados.`,
          ),
    extrasDone: 'Salvo. Os mods opcionais mudam na próxima vez que o jogo abrir.',
    theirs: (n) =>
      plural(n, '1 mod seu continuou no lugar.', `${n} mods seus continuaram no lugar.`),
  },

  setup: {
    steps: { launcher: 'Seu launcher', server: 'O servidor', install: 'Instalar' },
    stepsLabel: 'Configuração',
    looking: 'Procurando launchers',
    launcherTitle: 'Onde você joga Minecraft?',
    launcherLead:
      'O CosmioCraft coloca o modpack no launcher que você já usa. Você continua entrando na sua conta e clicando em Jogar por lá.',
    launcherLabel: 'Launcher',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Outro launcher',
    },
    foundAt: (folder) => `Encontrado. Pasta do jogo: ${folder}`,
    found: 'Encontrado neste computador',
    notFound: 'Não está neste computador',
    otherDetail:
      'Prism, CurseForge, MultiMC ou outro: escolha a pasta da instância, e o CosmioCraft coloca o modpack nela.',
    noneFound: {
      before:
        'Nenhum launcher foi encontrado neste computador. Instale o Minecraft Launcher pelo site ',
      link: 'minecraft.net',
      after: ' e volte aqui, ou escolha a pasta de outro launcher.',
    },
    notThere: (name) => `O ${name} não está neste computador. Instale primeiro ou escolha outro.`,
    ownProfile:
      'O modpack ganha um perfil ou uma instância só dele. Seus outros mundos, modpacks e configurações continuam como estão.',
    pickFolder: 'Escolher a pasta da instância',
    pickAnother: 'Escolher outra pasta',
    picked: (folder) => `O modpack vai para ${folder}`,
    instances: 'Ou use uma instância encontrada neste computador:',
    folderProblems: {
      'not-found': 'Essa pasta não existe.',
      'not-a-folder': 'Isso é um arquivo, não uma pasta.',
      'not-absolute': 'Esse não é o caminho completo de uma pasta.',
      empty: 'Nenhuma pasta foi escolhida.',
    },
    needFolder: 'Escolha a pasta da instância primeiro.',
    continue: 'Continuar',
    back: 'Voltar',
    serverTitle: 'O servidor',
    serverSet: (address) => `A página Início mostra se ${address} está online.`,
    skip: 'Pular por enquanto',
    installTitle: 'Instalar',
    installLead: 'Escolha os mods opcionais que quiser e instale. Leva alguns minutos.',
    goHome: 'Ir para Início',
  },

  extras: {
    title: 'Extras e gráficos',
    loading: 'Lendo seus ajustes gráficos',
    failed: 'Não foi possível ler seus ajustes gráficos.',
    tryAgain: 'Tentar novamente',
    notInstalled:
      'Primeiro, instale o modpack em Início. Depois, escolha aqui o nível de detalhe dos gráficos.',
    graphics: 'Gráficos',
    level: 'Nível gráfico',
    levels: { low: 'Baixo', medium: 'Médio', high: 'Alto' },
    levelNotes: {
      low: 'Para notebooks mais antigos: visão curta, folhas simples, sem nuvens nem sombras.',
      medium:
        'Para a maioria dos computadores: toda a distância de visão do servidor, com FPS estável.',
      high: 'Para computadores gamer: visão longa, nuvens 3D e todos os efeitos ligados.',
    },
    ownMix:
      'Seus ajustes gráficos são uma combinação só sua. Escolher um nível substitui a distância de renderização, as folhas, as partículas, as sombras, as nuvens e a iluminação.',
    suits: (level) =>
      `${level} é o ideal para este computador. Cada ajuste ainda pode ser mudado nos Ajustes gráficos do jogo.`,
    apply: 'Aplicar',
    undo: 'Desfazer',
    saving: 'Salvando',
    saved: 'Salvo. Vale a partir da próxima vez que o jogo abrir.',
    mods: 'Mods opcionais',
    modsFailed: 'Não foi possível ler os mods opcionais.',
    modsOffline:
      'Não foi possível baixar do GitHub a lista de mods opcionais do modpack. Verifique a conexão com a internet.',
    applyMods: (n) => plural(n, 'Aplicar 1 mudança', `Aplicar ${n} mudanças`),
  },

  settings: {
    title: 'Configurações',
    game: 'Jogo',
    launcher: 'Launcher',
    launcherNames: {
      official: 'Minecraft Launcher, instalação "CosmioCraft"',
      sklauncher: 'SKlauncher, perfil "CosmioCraft"',
      other: 'Outro launcher, com uma instância CosmioCraft só dele',
    },
    noLauncher: 'Ainda não foi escolhido. Você escolhe ao instalar o modpack.',
    gameFolder: 'Pasta do jogo',
    noGameFolder: 'Nenhuma ainda. Ela é criada quando você instala o modpack.',
    openFolder: 'Abrir pasta',
    opened: {
      windows: 'Aberta no Explorador de Arquivos.',
      mac: 'Aberta no Finder.',
      linux: 'Aberta no gerenciador de arquivos.',
    },
    memory: 'Memória para o jogo',
    memoryLoading: 'Lendo o launcher',
    gb: (gb) => `${gb} GB`,
    memoryRight: (computerGb) =>
      `Ideal para este modpack neste computador, que tem ${computerGb} GB.`,
    memoryLow: 'Pouca memória para tantos mods: o jogo pode travar ou fechar com um erro.',
    memoryHigh: 'Mais do que o modpack precisa, e sobra menos para o resto do computador.',
    memoryElsewhere: (gb, computerGb) =>
      `Ajuste isso no seu launcher, na instância CosmioCraft. ${gb} GB é o ideal para este computador, que tem ${computerGb} GB.`,
    memoryNoProfile:
      'O launcher ainda não tem uma instalação CosmioCraft. Ela é criada quando você instala o modpack.',
    save: 'Salvar',
    saving: 'Salvando',
    undo: 'Desfazer',
    memorySaved: (gb) => `Salvo. O jogo recebe ${gb} GB a partir da próxima vez que abrir.`,
    server: 'Servidor',
    serverAddress: 'Endereço do servidor',
    noServer: 'Ainda não definido. Quem cuida do servidor pode dizer qual é.',
    change: 'Alterar',
    app: 'Aplicativo',
    language: 'Idioma',
    version: 'Versão',
    fix: 'Consertar ou remover',
    cleanup: {
      name: 'Limpar arquivos antigos',
      about:
        'Procura o que instalações anteriores deixaram para trás: versões baixadas, scripts auxiliares, arquivos temporários, o antigo menu do PowerShell e instalações a mais no launcher.',
      look: 'Procurar arquivos',
      looking: 'Procurando',
      nothing: 'Nada ficou para trás.',
      found: (n) =>
        plural(
          n,
          'Instalações anteriores deixaram 1 item para trás.',
          `Instalações anteriores deixaram ${n} itens para trás.`,
        ),
      kinds: {
        'release-download': 'Versão baixada',
        'helper-script': 'Script auxiliar',
        'temp-files': 'Arquivos temporários',
        'old-menu': 'Menu antigo do PowerShell',
        'launcher-profile': 'Instalação do launcher',
        'other-game-folder': 'Outra pasta do jogo',
      },
      worlds: (n) => plural(n, 'tem 1 mundo', `tem ${n} mundos`),
      folderWarning:
        'Se você marcar uma pasta do jogo, os mundos e as capturas de tela dela vão junto.',
      move: {
        windows: 'Mover os itens marcados para a Lixeira',
        mac: 'Mover os itens marcados para o Lixo',
        linux: 'Mover os itens marcados para a Lixeira',
      },
      moving: 'Removendo',
      removed: (n) => plural(n, '1 item removido.', `${n} itens removidos.`),
      failed: (names) =>
        names.length === 1
          ? `Não foi possível remover ${list(names)}. Feche os programas que estiverem usando esse item e tente novamente.`
          : `Não foi possível remover ${list(names)}. Feche os programas que estiverem usando esses itens e tente novamente.`,
    },
    reinstall: {
      name: 'Reinstalação limpa',
      about:
        'Para uma instalação que Verificar e reparar não resolve. A pasta do jogo é guardada à parte, o modpack é instalado do zero, e seus mundos, capturas de tela, configurações e teclas voltam.',
      notInstalled: 'O modpack não está instalado, então não há nada para reinstalar.',
      sharedFolder:
        'A pasta do jogo também contém os arquivos do próprio Minecraft, então não pode ser guardada à parte. Verificar e reparar, em Ajuda, conserta os arquivos do modpack.',
      start: 'Reinstalar',
      question:
        'Reinstalar o CosmioCraft do zero? Todos os mods são baixados de novo, o que leva alguns minutos. Feche o Minecraft e o launcher antes.',
      confirm: 'Reinstalar',
      cancel: 'Cancelar',
      stop: 'Parar',
      done: (version) =>
        `O CosmioCraft ${version} foi instalado do zero, com suas coisas de volta.`,
      checkFirst:
        'A pasta antiga do jogo fica aqui até você jogar uma vez e conferir se todos os seus mundos estão lá.',
      oldFolders: (n) =>
        plural(
          n,
          'Uma pasta antiga do jogo, de uma reinstalação limpa, ainda está aqui:',
          `${n} pastas antigas do jogo, de reinstalações limpas, ainda estão aqui:`,
        ),
      show: 'Mostrar na pasta',
      remove: {
        windows: 'Mover para a Lixeira',
        mac: 'Mover para o Lixo',
        linux: 'Mover para a Lixeira',
      },
      removing: 'Movendo',
    },
    uninstall: {
      name: 'Desinstalar o CosmioCraft',
      about:
        'Remove o modpack deste computador: os mods e a instalação dele no launcher. O Minecraft, suas outras instalações e o NeoForge ficam.',
      notInstalled: 'O modpack não está instalado, então não há nada para desinstalar.',
      start: 'Desinstalar',
      question:
        'Desinstalar o CosmioCraft? Seus mundos ficam na pasta do jogo, a menos que você os apague.',
      folderToo: {
        windows:
          'Enviar também a pasta do jogo inteira para a Lixeira. Seus mundos, capturas de tela e configurações vão antes para Documentos.',
        mac: 'Enviar também a pasta do jogo inteira para o Lixo. Seus mundos, capturas de tela e configurações vão antes para Documentos.',
        linux:
          'Enviar também a pasta do jogo inteira para a Lixeira. Seus mundos, capturas de tela e configurações vão antes para Documentos.',
      },
      confirm: 'Desinstalar',
      cancel: 'Cancelar',
      working: 'Desinstalando',
      done: 'O CosmioCraft foi desinstalado.',
      worldsStay: 'Seus mundos continuam na pasta do jogo.',
      keptIn: (path) => `Seus mundos, capturas de tela e configurações estão em ${path}.`,
      folderLeft: (path) =>
        `Não foi possível remover a pasta do jogo, então ela continua em ${path}.`,
      modsLeft: (path) => `Não foi possível remover os mods do modpack; eles estão em ${path}.`,
    },
  },

  help: {
    title: 'Ajuda',
    loading: 'Lendo sua última partida',
    failed: 'Não foi possível ler sua última partida.',
    tryAgain: 'Tentar novamente',
    notInstalled:
      'Quando o modpack estiver instalado, esta página explica na hora por que o jogo fechou com um erro, se isso acontecer.',
    neverPlayed:
      'O jogo ainda não foi aberto com o modpack. Se ele fechar com um erro, esta página explica por quê.',
    normal: 'Sua última partida fechou normalmente.',
    running: 'Parece que o jogo está aberto agora.',
    unfinished:
      'Sua última partida parou sem fechar: o jogo congelou e foi fechado, ou o computador desligou.',
    crashed: 'Sua última partida fechou com um erro',
    today: (time) => `Hoje às ${time}`,
    yesterday: (time) => `Ontem às ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `O Minecraft ficou sem memória: o modpack precisa de mais do que os ${gb} GB que tinha.`,
      outOfMemoryUnknown: 'O Minecraft ficou sem memória: o modpack precisa de mais do que tinha.',
      computerOutOfMemory:
        'Este computador ficou sem memória enquanto o jogo estava aberto. Feche outros programas, como o navegador, antes de jogar.',
      modMissing: (names) =>
        `Alguns mods estão faltando ou têm uma versão que outro mod recusa: ${list(names)}.`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? 'O NeoForge não conseguiu carregar os mods.'
          : `O NeoForge não conseguiu carregar ${list(names)}.`,
      modFilesHint:
        'Isso acontece com um arquivo corrompido ou com um mod adicionado à mão que não combina com as versões do modpack.',
      wrongJava: (found, needed) =>
        `O jogo abriu com o Java ${found}, mas o modpack precisa do Java ${needed}.`,
      wrongJavaUnknown: (needed) =>
        `O jogo abriu com o Java errado. O modpack precisa do Java ${needed}.`,
      graphicsDriver: 'O jogo fechou com um erro no driver de vídeo.',
      graphicsDriverNamed: (driver) =>
        `O jogo fechou com um erro no driver de vídeo, em ${driver}.`,
      modError: (names) =>
        names.length === 0
          ? 'Um mod teve um erro.'
          : `O jogo fechou com um erro em ${list(names)}.`,
      modChangeFailed: (names) =>
        names.length === 0
          ? 'Um mod não conseguiu alterar o código do jogo. Isso acontece quando um mod não combina com as versões do modpack.'
          : names.length === 1
            ? `${list(names)} não conseguiu alterar o código do jogo. Isso acontece quando um mod não combina com as versões do modpack.`
            : `${list(names)} não conseguiram alterar o código do jogo. Isso acontece quando um mod não combina com as versões do modpack.`,
      unknown: 'O que o jogo escreveu não diz o motivo.',
    },
    javaFix: {
      official:
        'No Minecraft Launcher, edite a instalação CosmioCraft, abra Mais opções e deixe vazio o campo Executável do Java, para o launcher usar o próprio Java.',
      sklauncher:
        'No SKlauncher, abra as configurações do perfil CosmioCraft e coloque o Java de volta no automático.',
      other: 'Configure seu launcher para usar o Java 21 na instância CosmioCraft.',
    },
    driverFix: {
      nvidia: 'Instale o driver mais recente da NVIDIA e reinicie o computador.',
      amd: 'Instale o driver mais recente da AMD e reinicie o computador.',
      intel: 'Instale o driver mais recente da Intel e reinicie o computador.',
      apple: 'Instale a atualização mais recente do macOS em Ajustes do Sistema.',
    },
    driverFixUnknown:
      'Instale o driver mais recente da placa de vídeo pelo site do fabricante e reinicie o computador.',
    driverPage: {
      nvidia: 'Página de drivers da NVIDIA',
      amd: 'Página de drivers da AMD',
      intel: 'Página de drivers da Intel',
    },
    memorySuits: (computerGb, gb) =>
      `Este computador tem ${computerGb} GB, então o jogo pode usar ${gb} GB com segurança.`,
    memoryRaised: (gb) => `O jogo tem ${gb} GB agora, mais do que quando fechou com o erro.`,
    memoryAtMost:
      'Ele já tinha o máximo que este computador pode dar. Feche outros programas antes de jogar ou escolha um nível gráfico mais baixo.',
    memoryInLauncher: (gb) =>
      `Dê ${gb} GB ao jogo nas configurações do seu launcher, na instância CosmioCraft.`,
    memoryLess: (gb, computerGb) =>
      `O jogo também está configurado para usar ${gb} GB dos ${computerGb} GB deste computador.`,
    giveMemory: (gb) => `Dar ${gb} GB ao jogo`,
    memoryDone: (gb) => `Pronto. O jogo recebe ${gb} GB a partir da próxima vez que abrir.`,
    sendReport:
      'Se acontecer de novo, gere um relatório de problema abaixo e envie para quem cuida do servidor.',
    showDetails: 'Mostrar o que o jogo escreveu',
    hideDetails: 'Ocultar o que o jogo escreveu',
    from: (file) => `Do arquivo ${file}`,
    tools: 'Ferramentas',
    repairHint:
      'Verificar e reparar, abaixo, restaura qualquer arquivo do modpack que esteja faltando ou corrompido.',
    repair: {
      heading: 'Verificar e reparar',
      about:
        'Verifica todos os arquivos do modpack e a instalação no launcher, e restaura o que estiver faltando ou corrompido.',
      start: 'Verificar e reparar',
    },
    report: {
      heading: 'Relatório de problema',
      about:
        'Um arquivo com seus logs, relatórios de erro e detalhes do modpack, para enviar a quem cuida do servidor. Seu token de login, seu nome de usuário e os nomes das suas pastas são removidos.',
      make: 'Gerar relatório',
      making: 'Gerando o relatório',
      saved: {
        desktop: 'Salvo na sua Área de Trabalho como',
        downloads: 'Salvo na sua pasta Downloads como',
      },
      show: 'Mostrar na pasta',
    },
    common: {
      heading: 'Problemas comuns',
      wontStart: {
        question: 'O jogo não abre',
        answer:
          'Se ele fechar com um erro enquanto carrega, esta página explica o motivo na hora. Se nada for explicado, use Verificar e reparar, acima: ele restaura qualquer arquivo do modpack que esteja faltando ou corrompido. Se não resolver, gere um relatório de problema e envie para quem cuida do servidor.',
      },
      cantJoin: {
        question: 'Não consigo entrar no servidor',
        answer: [
          'A página ',
          { page: 'home', text: 'Início' },
          ' mostra se o servidor está online e se há uma versão mais nova do modpack. Uma mensagem no jogo sobre mods ou versões que não batem quer dizer que seu modpack está desatualizado. Se o servidor não responde, ele pode estar reiniciando.',
        ],
      },
      slow: {
        question: 'Está lento ou travando',
        answer: (gb) => [
          'Escolha Baixo ou Médio em ',
          { page: 'extras', text: 'Extras e gráficos' },
          `. Se o jogo tem menos de ${gb} GB de memória, dê mais em `,
          { page: 'settings', text: 'Configurações' },
          '.',
        ],
      },
      crosshair: {
        question: 'Tem um símbolo preso ao lado da minha mira',
        answer: (key) =>
          `É a trava de rotação do Quark: enquanto ela está ligada, todo bloco que você coloca fica virado para o mesmo lado. ${key} liga e desliga a trava.`,
        noKey: [
          'É a trava de rotação do Quark: enquanto ela está ligada, todo bloco que você coloca fica virado para o mesmo lado. Agora ela está sem tecla. Em ',
          { page: 'controls', text: 'Controles' },
          ', use a tecla do modpack para ela e depois aperte essa tecla.',
        ],
      },
      looks: {
        question: 'De repente, o jogo ficou com outra cara',
        answer: (key) =>
          `${key} liga e desliga os shaders do Iris. Aperte ${key} de novo para voltar ao normal.`,
      },
    },
  },

  server: {
    heading: 'O servidor',
    askAddress: 'Digite o endereço uma vez. Quem cuida do servidor pode dizer qual é.',
    addressLabel: 'Endereço do servidor',
    save: 'Salvar',
    cancel: 'Cancelar',
    change: 'Alterar',
    checkAgain: 'Verificar de novo',
    checking: 'Verificando',
    invalid:
      'Isso não é um endereço de servidor. Um endereço é assim: play.example.com ou 203.0.113.5:25565.',
    saveFailed: 'Não foi possível salvar o endereço. Tente novamente.',
    checkFailed: 'Não foi possível verificar o servidor. Tente novamente.',
    online: (n) =>
      n === 0
        ? 'Online, ninguém jogando'
        : plural(n, 'Online, 1 jogador', `Online, ${n} jogadores`),
    morePlayers: (n) => `e mais ${n}`,
    problem: {
      'not-found': 'Esse endereço não leva a nenhum servidor. Veja se ele está escrito certo.',
      'no-answer': 'Sem resposta. Ele pode estar reiniciando.',
      refused: 'Offline. O computador está lá, mas o servidor não está rodando.',
      'bad-reply': 'Algo respondeu, mas não é um servidor de Minecraft.',
    },
  },
};
