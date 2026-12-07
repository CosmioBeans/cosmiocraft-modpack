// Every text a player sees, in Brazilian Portuguese, as en.ts has them in English.
// Register: neutral and technical, as en.ts. Statements are impersonal (passive voice or "se"); instructions use the
// imperative without "você", "seu" or "sua" ("Feche o launcher e tente novamente"). Buttons, switches and labels are
// in the infinitive or a noun, in sentence case, per Microsoft's Brazilian Portuguese style guide. Game terms follow
// Minecraft's pt_br.json.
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
//   crash: "fechar com um erro"; "crashar" is slang. stutter: travamento. froze: congelou.
//   game session: a sessão de jogo. game log: o registro do jogo.
//   sign in: entrar na conta. download: baixar (verb), o download (noun). damaged: corrompido.
//   release (on GitHub): a versão. problem report: o relatório de problema, made with "gerar".
//   Check and repair: Verificar e reparar. Pages: Início, Controles, Extras e gráficos, Configurações, Ajuda.
//   the server operator: o administrador do servidor. Retry: Tentar novamente (button), tente novamente (sentence).
//   Select: Selecionar. online, offline: as Brazilian players write them.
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
  other: 'o launcher',
};

export const ptBR: Texts = {
  languageName: 'Português (Brasil)',
  locale: 'pt-BR',
  startFailed: 'Não foi possível iniciar o CosmioCraft. Feche o aplicativo e abra novamente.',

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
      'O Minecraft está em execução. Feche o jogo primeiro: ao fechar, ele sobrescreve as próprias configurações.',
    'launcher-running':
      'O launcher está em execução. Feche o launcher primeiro: ao fechar, ele sobrescreve as próprias configurações.',
    busy: 'Há uma instalação ou atualização em andamento. Aguarde a conclusão.',
    'not-installed': 'O modpack não está instalado nesta pasta do jogo.',
    offline:
      'Não foi possível acessar o GitHub. Verifique a conexão com a internet e tente novamente.',
    damaged: 'Um download chegou corrompido várias vezes. Tente novamente mais tarde.',
    'read-only':
      'Não é possível alterar a pasta do jogo. Verifique se ela não está marcada como somente leitura.',
    'disk-full': 'O disco está cheio. Libere espaço e tente novamente.',
    disk: 'Não foi possível alterar um arquivo da pasta do jogo. Tente novamente.',
    cancelled: 'Interrompido. Nenhuma alteração foi feita.',
    'no-minecraft-folder':
      'O Minecraft ainda não foi iniciado neste computador. Abra o launcher uma vez, entre na conta e tente novamente.',
    'launcher-not-set-up':
      'A configuração inicial do Minecraft Launcher está incompleta. Abra o launcher uma vez, entre na conta, feche-o e tente novamente.',
    'launcher-file':
      'Não foi possível ler ou alterar a lista de instalações do launcher. Feche o launcher e tente novamente.',
    'missing-requirement': 'Um mod opcional selecionado requer outro. Selecione os dois ou nenhum.',
    'not-enough-space':
      'Não há espaço suficiente no disco para o modpack. Libere espaço e tente novamente.',
    'java-download':
      'Não foi possível baixar o Java 21, necessário para o instalador do NeoForge. Verifique a conexão com a internet e tente novamente.',
    neoforge:
      'O instalador do NeoForge falhou. Tente novamente; se falhar de novo, gere um relatório de problema na página Ajuda.',
    'shared-folder':
      'A pasta do jogo também contém arquivos do próprio Minecraft e não pode ser separada. Em vez disso, use Verificar e reparar, na página Ajuda.',
    'reinstall-stuck':
      'A reinstalação falhou, e não foi possível restaurar a pasta anterior do jogo. Nenhum dado foi perdido: a pasta está na lista abaixo.',
    'reinstall-copy-back':
      'O modpack foi reinstalado, mas alguns arquivos não puderam ser copiados de volta. Todos continuam na pasta anterior do jogo, na lista abaixo.',
    unknown:
      'Ocorreu um erro inesperado. Tente novamente; se persistir, gere um relatório de problema na página Ajuda.',
  },

  sidebar: {
    packVersion: (version) => `Modpack ${version}`,
    appVersion: (version) => `Aplicativo ${version}`,
  },

  appUpdate: {
    ready: (version) => `A versão ${version} do aplicativo está pronta para instalar.`,
    restart: 'Reiniciar para atualizar',
    out: (version) => `A versão ${version} do aplicativo está disponível.`,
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
    checking: 'Verificando o modpack',
    failed: 'Falha na verificação do modpack',
    failedLead: 'Não foi possível ler a pasta do jogo.',
    tryAgain: 'Tentar novamente',
    title: {
      ready: 'Pronto para jogar',
      update: 'Atualização disponível',
      'not-installed': 'Não instalado',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `O CosmioCraft ${version} está instalado. Para jogar, inicie a instância dele no launcher.`
        : `O CosmioCraft ${version} está instalado. Para jogar, abra ${launcher[name ?? 'official']}, selecione CosmioCraft e clique em Jogar.`,
    updateLead: (installed, latest) =>
      `O CosmioCraft ${latest} está disponível (versão instalada: ${installed}). O servidor pode recusar um modpack mais antigo.`,
    notInstalledLead:
      'O modpack é instalado no launcher do Minecraft existente. A instalação leva alguns minutos; os mundos e as configurações existentes não são alterados.',
    setUp: 'Configurar',
    updateNow: 'Atualizar agora',
    crashed: 'A última sessão de jogo fechou com um erro.',
    seeWhy: 'Ver detalhes',
    offline: 'Não foi possível acessar o GitHub; pode haver uma versão mais nova do modpack.',
    noRelease: 'Ainda não há versões do modpack no GitHub.',
    whatsNew: (version) => `Mudanças na versão ${version}`,
    moreChanges: (n) =>
      plural(n, 'Mais 1 mudança na página da versão', `Mais ${n} mudanças na página da versão`),
    allReleases: 'Todas as versões',
  },

  controls: {
    title: 'Controles',
    loading: 'Lendo as teclas',
    failed: 'Não foi possível ler as teclas.',
    tryAgain: 'Tentar novamente',
    notInstalled:
      'O modpack inclui uma configuração de teclas própria. Primeiro, instale o modpack em Início.',
    noPackData:
      'Não foi possível baixar do GitHub a configuração de teclas do modpack. Verifique a conexão com a internet e tente novamente.',
    notPlayed: 'O jogo ainda não foi iniciado com o modpack. Estas são as teclas padrão.',
    allPack: 'Todas as teclas correspondem à configuração do modpack.',
    yours: (n) =>
      plural(
        n,
        '1 tecla difere da configuração do modpack.',
        `${n} teclas diferem da configuração do modpack.`,
      ),
    clashes: (n) =>
      plural(
        n,
        '1 tecla está atribuída a duas ações.',
        `${n} teclas estão atribuídas a duas ações cada.`,
      ),
    reset: 'Redefinir todas as teclas para a configuração do modpack',
    resetQuestion:
      'Todas as teclas voltam à configuração do modpack, inclusive as alteradas. Uma cópia das configurações atuais é salva na pasta backups do jogo.',
    resetConfirm: 'Redefinir teclas',
    cancel: 'Cancelar',
    resetDone:
      'Teclas redefinidas para a configuração do modpack. A alteração vale a partir do próximo início do jogo.',
    groups: 'Grupos de teclas',
    allGroups: 'Todas as teclas',
    find: 'Procurar uma tecla',
    findHint: 'Nome ou tecla, por exemplo Alt+J',
    count: (n) => plural(n, '1 tecla', `${n} teclas`),
    noMatch: (query) => `Nenhuma tecla corresponde a “${query}”.`,
    notSet: 'Não definida',
    packKey: (name) => `Padrão do modpack: ${name}.`,
    usePackKey: 'Usar o padrão do modpack',
    sameKeyAs: (labels) => `Mesma tecla que ${labels.join(', ')}.`,
  },

  install: {
    preparing: 'Verificando as alterações necessárias',
    steps: {
      'pack-data': 'Baixando os dados do modpack',
      checking: 'Verificando os arquivos',
      java: 'Baixando o Java 21',
      neoforge: 'Instalando o NeoForge',
      mods: 'Baixando os mods',
      settings: 'Aplicando teclas e configurações',
      profile: 'Adicionando o CosmioCraft ao launcher',
      moving: 'Movendo arquivos antigos',
      removing: 'Removendo arquivos',
    },
    filesDone: (done, total) => `${done} de ${total} arquivos`,
    bytesDone: (done, total) => `${mb(done)} de ${mb(total)} MB`,
    stop: 'Parar',
    download: (files, bytes) =>
      plural(
        files,
        `1 arquivo para baixar (${mb(bytes)} MB).`,
        `${files} arquivos para baixar (${mb(bytes)} MB).`,
      ),
    nothingToDownload: 'Todos os arquivos estão presentes.',
    javaToo: 'O instalador do NeoForge requer o Java 21, que também é baixado (cerca de 50 MB).',
    neoForgeToo: 'O NeoForge também é adicionado ao launcher.',
    moveOld: (n) =>
      plural(
        n,
        '1 arquivo antigo do modpack é movido para uma pasta de backup.',
        `${n} arquivos antigos do modpack são movidos para uma pasta de backup.`,
      ),
    foreign: (n) =>
      plural(
        n,
        'Mover para uma pasta de backup o outro arquivo de mod desta pasta, para que o jogo carregue apenas o modpack.',
        `Mover para uma pasta de backup os ${n} outros arquivos de mod desta pasta, para que o jogo carregue apenas o modpack.`,
      ),
    newExtras: 'Novos mods opcionais',
    extras: 'Mods opcionais',
    needs: (names) => `Requer ${list(names)}.`,
    noLauncherFolder:
      'O Minecraft ainda não foi iniciado neste computador. Abra o launcher uma vez e entre na conta; depois, volte aqui.',
    launcherNotSetUp:
      'A configuração inicial do Minecraft Launcher está incompleta. Abra o launcher uma vez, entre na conta e feche-o; depois, volte aqui.',
    missing: (names) =>
      names.length === 1
        ? `${list(names)} requer outro mod opcional. Selecione os dois ou nenhum.`
        : `${list(names)} requerem outro mod opcional. Selecione os dois ou nenhum.`,
    space: (need, free) => `O modpack requer ${mb(need)} MB neste disco; há ${mb(free)} MB livres.`,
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
        ? 'Todos os arquivos do modpack estão intactos. Nenhum reparo foi necessário.'
        : plural(
            n,
            '1 arquivo ausente ou corrompido foi restaurado.',
            `${n} arquivos ausentes ou corrompidos foram restaurados.`,
          ),
    extrasDone: 'Salvo. Os mods opcionais mudam no próximo início do jogo.',
    theirs: (n) =>
      plural(
        n,
        '1 mod que não faz parte do modpack foi mantido no lugar.',
        `${n} mods que não fazem parte do modpack foram mantidos no lugar.`,
      ),
  },

  setup: {
    steps: { launcher: 'Launcher', server: 'Servidor', install: 'Instalação' },
    stepsLabel: 'Etapas da configuração',
    looking: 'Procurando launchers',
    launcherTitle: 'Launcher do Minecraft',
    launcherLead:
      'O CosmioCraft instala o modpack em um launcher existente. O login e o início do jogo continuam nesse launcher.',
    launcherLabel: 'Launcher',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Outro launcher',
    },
    foundAt: (folder) => `Encontrado. Pasta do jogo: ${folder}`,
    found: 'Encontrado neste computador',
    notFound: 'Não encontrado neste computador',
    otherDetail:
      'Prism, CurseForge, MultiMC ou outro launcher: selecione a pasta da instância, e o CosmioCraft instala o modpack nela.',
    noneFound: {
      before:
        'Nenhum launcher foi encontrado neste computador. Instale o Minecraft Launcher pelo site ',
      link: 'minecraft.net',
      after: ' e volte aqui, ou selecione a pasta de outro launcher.',
    },
    notThere: (name) =>
      `O ${name} não está instalado neste computador. Instale-o primeiro ou selecione outro launcher.`,
    ownProfile:
      'O modpack recebe um perfil ou uma instância próprios. Os outros mundos, modpacks e configurações não são alterados.',
    pickFolder: 'Selecionar a pasta da instância',
    pickAnother: 'Selecionar outra pasta',
    picked: (folder) => `Local de instalação: ${folder}`,
    instances: 'Instâncias encontradas neste computador:',
    folderProblems: {
      'not-found': 'A pasta não existe.',
      'not-a-folder': 'O caminho é um arquivo, não uma pasta.',
      'not-absolute': 'O caminho não é o caminho completo de uma pasta.',
      empty: 'Nenhuma pasta selecionada.',
    },
    needFolder: 'Selecione a pasta da instância primeiro.',
    continue: 'Continuar',
    back: 'Voltar',
    serverTitle: 'Servidor',
    serverSet: (address) => `A página Início mostra o status de ${address}.`,
    skip: 'Pular',
    installTitle: 'Instalação',
    installLead: 'Selecione os mods opcionais e depois instale. A instalação leva alguns minutos.',
    goHome: 'Ir para Início',
  },

  extras: {
    title: 'Extras e gráficos',
    loading: 'Lendo os ajustes gráficos',
    failed: 'Não foi possível ler os ajustes gráficos.',
    tryAgain: 'Tentar novamente',
    notInstalled: 'Primeiro, instale o modpack em Início. Depois, o nível gráfico é definido aqui.',
    graphics: 'Gráficos',
    level: 'Nível gráfico',
    levels: { low: 'Baixo', medium: 'Médio', high: 'Alto' },
    levelNotes: {
      low: 'Para notebooks mais antigos: distância de renderização curta, folhas simples, sem nuvens nem sombras.',
      medium:
        'Para a maioria dos computadores: a distância de renderização completa do servidor, com taxa de quadros estável.',
      high: 'Para computadores para jogos: distância de renderização longa, nuvens 3D e todos os efeitos.',
    },
    ownMix:
      'Há ajustes gráficos personalizados em uso. Selecionar um nível substitui a distância de renderização, as folhas, as partículas, as sombras, as nuvens e a iluminação.',
    suits: (level) =>
      `Recomendado para este computador: ${level}. As opções individuais continuam podendo ser alteradas nos Ajustes gráficos do jogo.`,
    apply: 'Aplicar',
    undo: 'Desfazer',
    saving: 'Salvando',
    saved: 'Salvo. Vale a partir do próximo início do jogo.',
    mods: 'Mods opcionais',
    modsFailed: 'Não foi possível ler os mods opcionais.',
    modsOffline:
      'Não foi possível baixar do GitHub a lista de mods opcionais do modpack. Verifique a conexão com a internet.',
    applyMods: (n) => plural(n, 'Aplicar 1 alteração', `Aplicar ${n} alterações`),
  },

  settings: {
    title: 'Configurações',
    game: 'Jogo',
    launcher: 'Launcher',
    launcherNames: {
      official: 'Minecraft Launcher, instalação “CosmioCraft”',
      sklauncher: 'SKlauncher, perfil “CosmioCraft”',
      other: 'Outro launcher, com uma instância própria do CosmioCraft',
    },
    noLauncher: 'Não selecionado. A instalação do modpack solicita essa escolha.',
    gameFolder: 'Pasta do jogo',
    noGameFolder: 'Nenhuma. A instalação do modpack cria uma.',
    openFolder: 'Abrir pasta',
    opened: {
      windows: 'Aberta no Explorador de Arquivos.',
      mac: 'Aberta no Finder.',
      linux: 'Aberta no gerenciador de arquivos.',
    },
    memory: 'Memória do jogo',
    memoryLoading: 'Lendo as configurações do launcher',
    gb: (gb) => `${gb} GB`,
    memoryRight: (computerGb) =>
      `Recomendado para este modpack neste computador (${computerGb} GB instalados).`,
    memoryLow: 'Pouca memória para este modpack: o jogo pode travar ou fechar com um erro.',
    memoryHigh: 'Mais do que o modpack precisa; sobra menos memória para outros programas.',
    memoryElsewhere: (gb, computerGb) =>
      `Definido no launcher, na instância CosmioCraft. Recomendado: ${gb} GB (este computador tem ${computerGb} GB).`,
    memoryNoProfile:
      'O launcher ainda não tem uma instalação CosmioCraft. A instalação do modpack cria uma.',
    save: 'Salvar',
    saving: 'Salvando',
    undo: 'Desfazer',
    memorySaved: (gb) => `Salvo. O jogo usa ${gb} GB a partir do próximo início.`,
    server: 'Servidor',
    serverAddress: 'Endereço do servidor',
    noServer: 'Não definido. O administrador do servidor fornece o endereço.',
    change: 'Alterar',
    app: 'Aplicativo',
    language: 'Idioma',
    version: 'Versão',
    fix: 'Manutenção',
    cleanup: {
      name: 'Limpar arquivos antigos',
      about:
        'Procura arquivos deixados por instalações anteriores: versões baixadas, scripts auxiliares, arquivos temporários, o antigo menu do PowerShell e instalações extras no launcher.',
      look: 'Procurar',
      looking: 'Procurando',
      nothing: 'Nenhum arquivo restante encontrado.',
      found: (n) => plural(n, '1 item restante encontrado.', `${n} itens restantes encontrados.`),
      kinds: {
        'release-download': 'Versão baixada',
        'helper-script': 'Script auxiliar',
        'temp-files': 'Arquivos temporários',
        'old-menu': 'Menu antigo do PowerShell',
        'launcher-profile': 'Instalação do launcher',
        'other-game-folder': 'Outra pasta do jogo',
      },
      worlds: (n) => plural(n, 'contém 1 mundo', `contém ${n} mundos`),
      folderWarning:
        'Remover uma pasta do jogo selecionada também remove os mundos e as capturas de tela dela.',
      move: {
        windows: 'Mover os itens selecionados para a Lixeira',
        mac: 'Mover os itens selecionados para o Lixo',
        linux: 'Mover os itens selecionados para a Lixeira',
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
        'Para uma instalação que Verificar e reparar não resolve. A pasta do jogo é separada, o modpack é instalado do zero, e os mundos, as capturas de tela, as configurações e as teclas são restaurados.',
      notInstalled: 'O modpack não está instalado.',
      sharedFolder:
        'A pasta do jogo também contém arquivos do próprio Minecraft e não pode ser separada. Verificar e reparar, na página Ajuda, corrige os arquivos do modpack.',
      start: 'Reinstalar',
      question:
        'Reinstalar o CosmioCraft do zero? Todos os mods são baixados novamente, o que leva alguns minutos. Feche o Minecraft e o launcher primeiro.',
      confirm: 'Reinstalar',
      cancel: 'Cancelar',
      stop: 'Parar',
      done: (version) =>
        `O CosmioCraft ${version} foi reinstalado; os mundos, as capturas de tela, as configurações e as teclas foram restaurados.`,
      checkFirst:
        'A pasta anterior do jogo é mantida. Remova-a depois de iniciar o jogo uma vez e verificar os mundos.',
      oldFolders: (n) =>
        plural(
          n,
          'Resta uma pasta anterior do jogo, de uma reinstalação limpa:',
          `Restam ${n} pastas anteriores do jogo, de reinstalações limpas:`,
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
        'Remove o modpack deste computador: os mods e a instalação dele no launcher. O Minecraft, as outras instalações e o NeoForge são mantidos.',
      notInstalled: 'O modpack não está instalado.',
      start: 'Desinstalar',
      question:
        'Desinstalar o CosmioCraft? Os mundos permanecem na pasta do jogo, a menos que sejam apagados manualmente.',
      folderToo: {
        windows:
          'Mover também a pasta do jogo inteira para a Lixeira. Antes, os mundos, as capturas de tela e as configurações são movidos para Documentos.',
        mac: 'Mover também a pasta do jogo inteira para o Lixo. Antes, os mundos, as capturas de tela e as configurações são movidos para Documentos.',
        linux:
          'Mover também a pasta do jogo inteira para a Lixeira. Antes, os mundos, as capturas de tela e as configurações são movidos para Documentos.',
      },
      confirm: 'Desinstalar',
      cancel: 'Cancelar',
      working: 'Desinstalando',
      done: 'O CosmioCraft foi desinstalado.',
      worldsStay: 'Os mundos continuam na pasta do jogo.',
      keptIn: (path) =>
        `Os mundos, as capturas de tela e as configurações foram movidos para ${path}.`,
      folderLeft: (path) => `Não foi possível remover a pasta do jogo; ela continua em ${path}.`,
      modsLeft: (path) => `Não foi possível remover os mods do modpack; eles continuam em ${path}.`,
    },
  },

  help: {
    title: 'Ajuda',
    loading: 'Lendo a última sessão de jogo',
    failed: 'Não foi possível ler a última sessão de jogo.',
    tryAgain: 'Tentar novamente',
    notInstalled:
      'Depois que o modpack for instalado, esta página mostra a causa de qualquer erro que feche o jogo.',
    neverPlayed:
      'O jogo ainda não foi iniciado com o modpack. Esta página mostra a causa de qualquer erro que feche o jogo.',
    normal: 'A última sessão de jogo terminou normalmente.',
    running: 'O jogo parece estar em execução.',
    unfinished:
      'A última sessão de jogo terminou sem fechar: o jogo congelou e foi encerrado, ou o computador desligou.',
    crashed: 'A última sessão de jogo fechou com um erro',
    today: (time) => `Hoje às ${time}`,
    yesterday: (time) => `Ontem às ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `O Minecraft ficou sem memória: o modpack precisa de mais do que os ${gb} GB atribuídos.`,
      outOfMemoryUnknown:
        'O Minecraft ficou sem memória: o modpack precisa de mais do que foi atribuído.',
      computerOutOfMemory:
        'O computador ficou sem memória enquanto o jogo estava em execução. Feche outros programas, como navegadores, antes de jogar.',
      modMissing: (names) =>
        `Há mods ausentes ou com uma versão que outro mod recusa: ${list(names)}.`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? 'O NeoForge não conseguiu carregar os mods.'
          : `O NeoForge não conseguiu carregar ${list(names)}.`,
      modFilesHint:
        'Causas comuns: um arquivo corrompido ou um mod adicionado manualmente que não corresponde às versões do modpack.',
      wrongJava: (found, needed) =>
        `O jogo foi iniciado com o Java ${found}; o modpack requer o Java ${needed}.`,
      wrongJavaUnknown: (needed) =>
        `O jogo foi iniciado com uma versão incompatível do Java. O modpack requer o Java ${needed}.`,
      graphicsDriver: 'O jogo fechou com um erro no driver de vídeo.',
      graphicsDriverNamed: (driver) => `O jogo fechou com um erro no driver de vídeo (${driver}).`,
      modError: (names) =>
        names.length === 0
          ? 'Um mod encontrou um erro.'
          : `O jogo fechou com um erro em ${list(names)}.`,
      modChangeFailed: (names) =>
        names.length === 0
          ? 'Um mod não conseguiu alterar o código do jogo. Isso ocorre quando um mod não corresponde às versões do modpack.'
          : names.length === 1
            ? `${list(names)} não conseguiu alterar o código do jogo. Isso ocorre quando um mod não corresponde às versões do modpack.`
            : `${list(names)} não conseguiram alterar o código do jogo. Isso ocorre quando um mod não corresponde às versões do modpack.`,
      unknown: 'O registro do jogo não indica uma causa.',
    },
    javaFix: {
      official:
        'No Minecraft Launcher, edite a instalação CosmioCraft, abra Mais opções e deixe vazio o campo Executável do Java, para que o launcher use o Java incluído.',
      sklauncher:
        'No SKlauncher, abra as configurações do perfil CosmioCraft e defina o Java como automático.',
      other: 'Configure o launcher para usar o Java 21 na instância CosmioCraft.',
    },
    driverFix: {
      nvidia: 'Instale o driver mais recente da NVIDIA e depois reinicie o computador.',
      amd: 'Instale o driver mais recente da AMD e depois reinicie o computador.',
      intel: 'Instale o driver mais recente da Intel e depois reinicie o computador.',
      apple: 'Instale a atualização mais recente do macOS em Ajustes do Sistema.',
    },
    driverFixUnknown:
      'Instale o driver de vídeo mais recente pelo site do fabricante e depois reinicie o computador.',
    driverPage: {
      nvidia: 'Página de drivers da NVIDIA',
      amd: 'Página de drivers da AMD',
      intel: 'Página de drivers da Intel',
    },
    memorySuits: (computerGb, gb) =>
      `Este computador tem ${computerGb} GB; o jogo pode usar ${gb} GB.`,
    memoryRaised: (gb) => `O jogo agora tem ${gb} GB, mais do que no momento do erro.`,
    memoryAtMost:
      'O jogo já tinha o máximo que este computador pode ceder. Feche outros programas antes de jogar ou selecione um nível gráfico mais baixo.',
    memoryInLauncher: (gb) =>
      `Atribua ${gb} GB nas configurações do launcher, na instância CosmioCraft.`,
    memoryLess: (gb, computerGb) =>
      `O jogo também está configurado para usar ${gb} GB dos ${computerGb} GB deste computador.`,
    giveMemory: (gb) => `Atribuir ${gb} GB ao jogo`,
    memoryDone: (gb) => `Salvo. O jogo usa ${gb} GB a partir do próximo início.`,
    sendReport:
      'Se o problema se repetir, gere um relatório de problema abaixo e envie ao administrador do servidor.',
    showDetails: 'Mostrar trecho do registro do jogo',
    hideDetails: 'Ocultar trecho do registro do jogo',
    from: (file) => `De ${file}`,
    tools: 'Ferramentas',
    repairHint:
      'Verificar e reparar, abaixo, restaura qualquer arquivo do modpack ausente ou corrompido.',
    repair: {
      heading: 'Verificar e reparar',
      about:
        'Verifica todos os arquivos do modpack e a instalação no launcher, e restaura o que estiver ausente ou corrompido.',
      start: 'Verificar e reparar',
    },
    report: {
      heading: 'Relatório de problema',
      about:
        'Um único arquivo com logs, relatórios de erro e detalhes do modpack, para o administrador do servidor. Tokens de login, nomes de usuário e nomes de pastas são removidos.',
      make: 'Gerar relatório',
      making: 'Gerando o relatório',
      saved: {
        desktop: 'Salvo na Área de Trabalho como',
        downloads: 'Salvo na pasta Downloads como',
      },
      show: 'Mostrar na pasta',
    },
    common: {
      heading: 'Problemas comuns',
      wontStart: {
        question: 'O jogo não inicia',
        answer:
          'Um erro que fecha o jogo durante o carregamento é explicado nesta página assim que ocorre. Sem explicação, use Verificar e reparar, acima, para restaurar arquivos do modpack ausentes ou corrompidos. Se o problema persistir, gere um relatório de problema e envie ao administrador do servidor.',
      },
      cantJoin: {
        question: 'Não é possível entrar no servidor',
        answer: [
          'A página ',
          { page: 'home', text: 'Início' },
          ' mostra o status do servidor e se há uma versão mais nova do modpack. Uma mensagem no jogo sobre mods ou versões incompatíveis indica um modpack desatualizado. Um servidor que não responde pode estar reiniciando.',
        ],
      },
      slow: {
        question: 'Taxa de quadros baixa ou travamentos',
        answer: (gb) => [
          'Selecione Baixo ou Médio em ',
          { page: 'extras', text: 'Extras e gráficos' },
          `. Se o jogo tiver menos de ${gb} GB de memória, aumente a memória em `,
          { page: 'settings', text: 'Configurações' },
          '.',
        ],
      },
      crosshair: {
        question: 'Símbolo ao lado da mira',
        answer: (key) =>
          `A trava de rotação do Quark está ativada: todo bloco colocado fica virado para o mesmo lado. ${key} ativa e desativa a trava.`,
        noKey: [
          'A trava de rotação do Quark está ativada: todo bloco colocado fica virado para o mesmo lado. Ela não tem tecla atribuída. Em ',
          { page: 'controls', text: 'Controles' },
          ', use o padrão do modpack para ela e depois pressione essa tecla.',
        ],
      },
      looks: {
        question: 'O jogo está com aparência diferente',
        answer: (key) =>
          `${key} ativa e desativa os shaders do Iris. Pressione ${key} novamente para voltar.`,
      },
    },
  },

  server: {
    heading: 'Servidor',
    askAddress: 'Digite o endereço do servidor. O administrador do servidor fornece o endereço.',
    addressLabel: 'Endereço do servidor',
    save: 'Salvar',
    cancel: 'Cancelar',
    change: 'Alterar',
    checkAgain: 'Verificar novamente',
    checking: 'Verificando',
    invalid: 'Endereço de servidor inválido. Exemplos: play.example.com, 203.0.113.5:25565.',
    saveFailed: 'Não foi possível salvar o endereço. Tente novamente.',
    checkFailed: 'Não foi possível verificar o status do servidor. Tente novamente.',
    online: (n) =>
      n === 0 ? 'Online, sem jogadores' : plural(n, 'Online, 1 jogador', `Online, ${n} jogadores`),
    morePlayers: (n) => `e mais ${n}`,
    problem: {
      'not-found': 'O endereço não leva a nenhum servidor. Verifique se há erros de digitação.',
      'no-answer': 'Sem resposta. O servidor pode estar reiniciando.',
      refused: 'Offline. O host está acessível, mas o servidor não está em execução.',
      'bad-reply': 'O endereço respondeu, mas não como um servidor de Minecraft.',
    },
  },
};
