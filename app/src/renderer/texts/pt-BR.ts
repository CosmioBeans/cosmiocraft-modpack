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
//   Check and repair: Verificar e reparar. Pages: Início, Guia do modpack, Capturas de tela, Controles, Extras e
//     gráficos, Desempenho, Configurações, Ajuda.
//   quest: a missão. quest book: o livro de missões. performance check: a análise (de desempenho). readings: as
//     leituras. frame rate: a taxa de quadros. thread: a thread.
//   the server operator: o administrador do servidor. Retry: Tentar novamente (button), tente novamente (sentence).
//   Select: Selecionar. online, offline: as Brazilian players write them.
//   CosmioCraft takes "o" inside a sentence (o CosmioCraft), as Brazilian Portuguese does with app names.
//   Counts: plural() gives the singular only for 1, so 0 reads "0 teclas", the way Brazilians say it; texts that
//     can show 0 have their own sentence.
//   Sizes: "12 MB", "2 GB", with a normal space.
import type { Texts, Translation } from './en.ts';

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

export const ptBR: Translation = {
  languageName: 'Português (Brasil)',
  locale: 'pt-BR',
  startFailed: 'Não foi possível iniciar o CosmioCraft. Feche o aplicativo e abra novamente.',

  nav: {
    label: 'Páginas',
    home: 'Início',
    guide: 'Guia do modpack',
    screenshots: 'Capturas de tela',
    controls: 'Controles',
    extras: 'Extras e gráficos',
    performance: 'Desempenho',
    settings: 'Configurações',
    help: 'Ajuda',
  },

  problems: {
    'rate-limited':
      'O GitHub está limitando as solicitações desta conexão por enquanto. Tente novamente mais tarde; o limite acaba em até uma hora.',
    'needs-newer-app':
      'Esta versão do modpack precisa de uma versão mais nova do aplicativo. Atualize o aplicativo primeiro e tente novamente.',
    'bad-release':
      'A versão do modpack no GitHub está incompleta ou danificada, então não pode ser instalada. Tente novamente mais tarde.',
    'cant-tell':
      'O aplicativo não consegue saber se o Minecraft está em execução. Feche o jogo e depois confirme que ele está fechado.',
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
    check: 'Procurar atualizações',
    checkAgain: 'Procurar de novo',
    checking: 'Procurando atualizações do aplicativo',
    current: 'O aplicativo está atualizado.',
    downloading: (version, percent) => `Baixando o aplicativo ${version}: ${percent}%`,
    downloadingAny: (version) => `Baixando o aplicativo ${version}`,
    failed: {
      offline: 'Não foi possível procurar atualizações: o GitHub está inacessível.',
      'rate-limited':
        'Não foi possível procurar atualizações: o GitHub está limitando as solicitações por enquanto.',
      damaged:
        'A atualização do aplicativo chegou danificada. Ela será baixada de novo na próxima busca.',
      disk: 'Não foi possível salvar a atualização do aplicativo. Verifique o espaço livre no disco.',
      unknown: 'A atualização do aplicativo falhou. O aplicativo tenta de novo mais tarde.',
    },
    limitedUntil: (time) =>
      `Não foi possível procurar atualizações: o GitHub está limitando as solicitações até ${time}.`,
    ready: (version) => `A versão ${version} do aplicativo está pronta para instalar.`,
    restart: 'Reiniciar para atualizar',
    out: (version) => `A versão ${version} do aplicativo está disponível.`,
    download: 'Baixar',
  },

  launcher,
  /** The window's title: the page, then the app. */
  windowTitle: (page) => `${page} - CosmioCraft`,
  jobs: {
    kinds: {
      install: 'Instalando o modpack',
      update: 'Atualizando o modpack',
      repair: 'Reparando o modpack',
      reinstall: 'Reinstalando o modpack',
      extras: 'Alterando os extras',
      uninstall: 'Desinstalando o modpack',
      cleanup: 'Limpando arquivos antigos',
      settings: 'Salvando uma alteração no jogo',
      check: 'Verificando os arquivos do modpack',
    },
    withPercent: (name, percent) => `${name}, ${percent}%`,
    closeStops: (job) => `${job}. Fechar o app agora interrompe a operação.`,
    closeWaits: (job) => `${job}. Não dá mais para interromper, então o app fecha quando terminar.`,
    stopAndClose: 'Interromper e fechar',
    closeWhenDone: 'Fechar quando terminar',
    keepOpen: 'Manter o app aberto',
    closing: 'O app fecha assim que isso terminar.',
  },
  broken: {
    title: 'Esta página parou de funcionar',
    about: 'Algo deu errado ao mostrá-la. O resto do app continua funcionando.',
    home: 'Ir para o Início',
    again: 'Mostrar de novo',
  },
  gameCheck: {
    closed: 'O Minecraft está fechado',
    retryNow: 'Tente a alteração de novo agora.',
  },

  gamePlace: {
    loading: 'durante o carregamento',
    titleScreen: 'na tela de título ou em um menu',
    joining: 'ao entrar em um mundo',
    joiningServer: (server) => `ao entrar em ${server}`,
    inWorld: 'em um mundo',
    inServer: (server) => `em um mundo em ${server}`,
    singleplayer: 'em um mundo de um jogador',
    closed: 'depois de fechar normalmente',
  },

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
    rateLimited:
      'O GitHub está limitando as solicitações desta conexão por enquanto; pode haver uma versão mais nova do modpack. O aplicativo verifica de novo mais tarde.',
    rateLimitedUntil: (time) =>
      `O GitHub está limitando as solicitações desta conexão até ${time}; pode haver uma versão mais nova do modpack.`,
    needsNewerApp: (version, app) =>
      `O CosmioCraft ${version} precisa do aplicativo ${app} ou mais recente. Atualize o aplicativo primeiro; a barra lateral avisa quando a atualização estiver pronta.`,
    needsNewerAppAny: (version) =>
      `O CosmioCraft ${version} precisa de uma versão mais nova deste aplicativo. Atualize o aplicativo primeiro; a barra lateral avisa quando a atualização estiver pronta.`,
    badRelease: (version) =>
      `O CosmioCraft ${version} está no GitHub, mas os arquivos estão incompletos ou danificados, então ainda não pode ser instalado.`,
    badReleaseAny:
      'A versão mais recente do modpack no GitHub está incompleta ou danificada, então ainda não pode ser instalada.',
    cacheDisk:
      'Não foi possível gravar na pasta de cache do aplicativo, então o modpack mais recente não pode ser lido. Verifique o espaço livre no disco.',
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
    allReleases: 'Todas as versões',
    releasePage: 'Página da versão',
    noNotes: 'Esta versão não tem notas.',
    serverTitle: 'O servidor usa outra versão',
    serverLead: (server, installed) =>
      `O servidor usa o CosmioCraft ${server}; este computador tem a ${installed}. O servidor pode recusar uma versão diferente.`,
    versions: { installed: 'Instalada', newest: 'Versão mais recente', server: 'Servidor' },
    installVersion: (version) => `Instalar a ${version}`,
    serverReason: (version) => `O servidor usa a ${version}.`,
    serverNotPublished: (version) =>
      `O servidor informa o CosmioCraft ${version}, que não é uma versão publicada; nada é instalado para ela.`,
    back: (version) => `Voltar para a ${version}`,
    backReason: (version) => `A ${version} é a versão anterior à última atualização.`,
    cancel: 'Cancelar',
    changes: {
      heading: (from, to) => `Da ${from} para a ${to}`,
      added: (names) => `Mods adicionados: ${list(names)}`,
      removed: (names) => `Mods removidos: ${list(names)}`,
      updated: (names) => `Mods atualizados: ${list(names)}`,
      chaptersAdded: (titles) => `Novos capítulos de missões: ${list(titles)}`,
      chaptersRemoved: (titles) => `Capítulos de missões removidos: ${list(titles)}`,
      keysAdded: (labels) => `Novas teclas: ${list(labels)}`,
      more: (n) => `mais ${n}`,
      none: 'Os mods, os capítulos de missões e as teclas continuam iguais.',
    },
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
    changeHint: 'Selecione uma tecla para alterá-la. O jogo precisa estar fechado.',
    changeKey: (label, key) => `${label}: ${key}. Alterar`,
    recording: (label) => `Nova tecla para ${label}`,
    pressKey: 'Pressione uma tecla ou clique aqui',
    noKey: 'Nenhuma tecla',
    keyUnusable: 'O jogo não pode usar essa tecla.',
    keySet: 'Tecla alterada. A alteração vale a partir do próximo início do jogo.',
  },

  install: {
    removedBackups: {
      windows: (names) =>
        `Os backups mais antigos da pasta de mods foram movidos para a Lixeira: ${list(names)}.`,
      mac: (names) =>
        `Os backups mais antigos da pasta de mods foram movidos para o Lixo: ${list(names)}.`,
      linux: (names) =>
        `Os backups mais antigos da pasta de mods foram movidos para o Lixo: ${list(names)}.`,
    },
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
    comesWith: (names) => `Vem com ${list(names)}.`,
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
    check: {
      allMatch: (n, version) =>
        plural(
          n,
          `O arquivo do modpack corresponde ao CosmioCraft ${version}.`,
          `Todos os ${n} arquivos do modpack correspondem ao CosmioCraft ${version}.`,
        ),
      differ: (n, version) =>
        plural(
          n,
          `1 diferença em relação ao CosmioCraft ${version}:`,
          `${n} diferenças em relação ao CosmioCraft ${version}:`,
        ),
      missing: 'Ausente',
      changed: 'Alterado: corrompido ou de outra build',
      disabled: 'Desativado',
      extra: 'Não faz parte do modpack',
      neoForgeOther: (found, needed) => `Versão ${found}; o modpack precisa da ${needed}`,
      neoForgeMissing: (needed) => `A versão ${needed} não está instalada`,
      more: (n) => `e mais ${n}`,
    },
    movedAdded: (n, folder) =>
      plural(
        n,
        `1 mod que não faz parte do modpack foi movido para backups/${folder} na pasta do jogo.`,
        `${n} mods que não fazem parte do modpack foram movidos para backups/${folder} na pasta do jogo.`,
      ),
  },

  setup: {
    existing: {
      installed: (version) => `O CosmioCraft ${version} já está instalado neste computador.`,
      folder: (folder) => `Pasta do jogo: ${folder}`,
      launcher: (name) => `Launcher: ${name}`,
      use: 'Usar esta instalação',
      orAgain: 'O app cuida dela onde ela está. Ou configure de novo abaixo.',
      played: 'Pastas em que o modpack foi jogado',
      playedNote: 'Instalar em uma delas mantém os mundos e as configurações dela.',
    },
    instanceLaunchers: {
      prism: 'Prism Launcher',
      curseforge: 'CurseForge',
      modrinth: 'Modrinth App',
      sklauncher4: 'SKlauncher 4',
    },
    loader: {
      right: (version) =>
        `Esta instância tem o NeoForge ${version}, que é o que o modpack precisa.`,
      missing: (neoForge, minecraft) =>
        `Esta instância não tem NeoForge. No launcher, adicione primeiro o NeoForge ${neoForge} para o Minecraft ${minecraft}.`,
      wrong: (has, neoForge) =>
        `Esta instância tem o NeoForge ${has}, mas o modpack precisa do NeoForge ${neoForge}. Mude isso primeiro no launcher.`,
      needs: (neoForge, minecraft) =>
        `A instância precisa do Minecraft ${minecraft} com o NeoForge ${neoForge}.`,
      listVersion: (launcher, version) => `${launcher}, NeoForge ${version}`,
      listNone: (launcher) => `${launcher}, sem NeoForge`,
    },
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
    select: 'Selecionar',
    instances: 'Instâncias encontradas neste computador',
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
      listTitle: 'Restos encontrados',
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
      setAside: {
        windows: (count) =>
          count === 1
            ? 'A pasta separada por uma reinstalação limpa também vai para a Lixeira.'
            : `As ${String(count)} pastas separadas por reinstalações limpas também vão para a Lixeira.`,
        mac: (count) =>
          count === 1
            ? 'A pasta separada por uma reinstalação limpa também vai para o Lixo.'
            : `As ${String(count)} pastas separadas por reinstalações limpas também vão para o Lixo.`,
        linux: (count) =>
          count === 1
            ? 'A pasta separada por uma reinstalação limpa também vai para a Lixeira.'
            : `As ${String(count)} pastas separadas por reinstalações limpas também vão para a Lixeira.`,
      },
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
      setAsideLeft: (paths) =>
        `Não foi possível remover uma pasta separada por uma reinstalação limpa; ela continua em ${paths.join(', ')}.`,
    },
    appData: {
      name: 'Dados do aplicativo',
      about:
        'Configurações, downloads, análises de desempenho e o registro, que permanecem depois que o aplicativo é excluído. O modpack instalado e os mundos não são afetados.',
      start: 'Excluir',
      question: 'Excluir os dados do aplicativo? O aplicativo será fechado.',
      confirm: 'Excluir e fechar',
      cancel: 'Cancelar',
      working: 'Fechando',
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
    stoppedAt: (place) => `O jogo parou ${place}.`,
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
    rule: {
      jars: 'Arquivos',
      moveJars: (n) =>
        plural(n, 'Mover para uma pasta de backup', `Mover ${n} arquivos para uma pasta de backup`),
      shadersOff: 'Desativar os shaders',
      shadersAreOff: 'Os shaders estão desativados.',
      moved: (n, folder) =>
        plural(
          n,
          `1 arquivo movido para backups/${folder} na pasta do jogo.`,
          `${n} arquivos movidos para backups/${folder} na pasta do jogo.`,
        ),
      restored: 'Os arquivos do modpack foram restaurados.',
      undo: 'Desfazer',
      undone: 'A alteração foi desfeita.',
    },
    upload: {
      heading: 'Enviar registro',
      about:
        'Limpa o registro do jogo e o mostra antes de qualquer envio. Os nomes de jogadores, a pasta do usuário, os endereços, os tokens e os ids de sessão são removidos.',
      prepare: 'Limpar registro',
      cleaning: 'Limpando o registro',
      none: 'Ainda não há registro do jogo: o jogo não foi iniciado com o modpack.',
      notice:
        'O envio coloca este texto no mclo.gs, um serviço externo, e cria um link que qualquer pessoa com ele pode abrir.',
      preview: (file) => `${file} limpo`,
      lines: (n) => plural(n, '1 linha.', `${n} linhas.`),
      linesCut: (n) =>
        `${n} linhas. O registro é mais longo do que o mclo.gs guarda; o início e o fim estão incluídos.`,
      send: 'Enviar para o mclo.gs',
      sending: 'Enviando',
      cancel: 'Cancelar',
      sent: 'Registro enviado.',
      sentNote: 'O link abre o registro no mclo.gs. Qualquer pessoa com o link pode lê-lo.',
    },
    startTime: {
      last: (seconds, version) => `Último início: ${seconds} s (versão ${version}).`,
      lastNoVersion: (seconds) => `Último início: ${seconds} s.`,
      previous: (seconds, version) => `Versão ${version}: ${seconds} s.`,
      none: 'Tempo de início: não consta nos registros do jogo.',
    },
    repair: {
      heading: 'Verificar e reparar',
      about:
        'Verifica todos os arquivos do modpack e a instalação no launcher, e restaura o que estiver ausente ou corrompido.',
      check: 'Verificar arquivos',
      checking: 'Verificando arquivos',
      restore: 'Restaurar os arquivos do modpack',
      restoreNote:
        'Arquivos ausentes ou alterados são baixados de novo. Mods que não fazem parte do modpack vão para uma pasta de backup dentro da pasta do jogo.',
      neoForgeElsewhere:
        'O NeoForge é escolhido nas configurações da instância no launcher: defina lá a versão que o modpack precisa.',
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
          'Uma análise em ',
          { page: 'performance', text: 'Desempenho' },
          ' indica qual parte limita a taxa de quadros. Selecione Baixo ou Médio em ',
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

  guide: {
    cached: (version) => `CosmioCraft ${version}, como o aplicativo baixou pela última vez.`,
    title: 'Guia do modpack',
    loading: 'Lendo os dados do modpack',
    offline:
      'Não foi possível baixar do GitHub os dados do modpack. Verifique a conexão com a internet e tente novamente.',
    tryAgain: 'Tentar novamente',
    installed: (version) => `CosmioCraft ${version}, a versão instalada.`,
    latest: (version) =>
      `CosmioCraft ${version}, a versão mais recente. O modpack ainda não está instalado.`,
    view: 'Mostrar',
    views: { mods: 'Mods', chapters: 'Capítulos de missões' },
    mods: 'Mods',
    modCount: (n) => plural(n, '1 mod', `${n} mods`),
    libraries: 'Bibliotecas',
    find: 'Procurar um mod',
    findHint: 'Nome ou o que adiciona, por exemplo mochila',
    noMatch: (words) => `Nenhum mod corresponde a “${words}”.`,
    newIn: (version) => `Novo na versão ${version}`,
    otherMods: 'Outros mods',
    optional: 'Opcional: ativado e desativado em Extras e gráficos.',
    library: 'Biblioteca: outros mods precisam dela; não adiciona nada por conta própria.',
    shaderPack:
      'Pacote de shaders: escolhido no menu de pacotes de shaders do Iris, dentro do jogo.',
    gunPack: 'Pacote de armas para o Timeless and Classics Zero, no servidor e em cada jogo.',
    comesWith: (names) => `Instalado com ${list(names)}, em Extras e gráficos.`,
    page: 'Página do mod',
    chapters: 'Capítulos de missões',
    chapterCount: (chapters, quests) =>
      `${plural(chapters, '1 capítulo', `${chapters} capítulos`)}, ${plural(quests, '1 missão', `${quests} missões`)}`,
    questCount: (n) => plural(n, '1 missão', `${n} missões`),
    bookNote: [
      'No jogo, o livro de missões é aberto com a tecla indicada em ',
      { page: 'controls', text: 'Controles' },
      '. O servidor guarda o progresso das missões.',
    ],
    noBook: 'Esta versão do modpack não tem livro de missões.',
    ungrouped: 'Capítulos',
    neededBy: (names) => `Necessária para ${names.join(', ')}.`,
    findQuest: 'Procurar uma missão',
    findQuestHint: 'Título ou tarefa, por exemplo Moon',
    questMatches: (n) => plural(n, '1 missão corresponde', `${n} missões correspondem`),
    noQuestMatch: (words) => `Nenhuma missão corresponde a “${words}”.`,
    questOptional: 'Opcional',
    questRepeatable: 'Repetível',
    questTasks: 'Tarefas',
    questAfter: (titles) => `Requer ${titles.map((title) => `“${title}”`).join(', ')}`,
    task: {
      item: (what, count) => (count > 1 ? `Obter ${what} × ${count}` : `Obter ${what}`),
      kill: (what, count) => (count > 1 ? `Derrotar ${what} × ${count}` : `Derrotar ${what}`),
      advancement: (what) => `Progresso: ${what}`,
      structure: (what) => `Encontrar: ${what}`,
      biome: (what) => `Visitar o bioma: ${what}`,
      dimension: (what) => `Viajar para: ${what}`,
      stat: (what, count) => `Estatística ${what}: ${count}`,
      checkmark: (what) => `Marcar no livro: ${what}`,
      tick: 'Marcar no livro',
      other: 'Uma tarefa que o guia não descreve',
    },
  },

  screenshots: {
    title: 'Capturas de tela',
    loading: 'Lendo as capturas de tela',
    failed: 'Não foi possível ler as capturas de tela.',
    tryAgain: 'Tentar novamente',
    notInstalled:
      'Primeiro, instale o modpack em Início. Depois, as capturas de tela do jogo aparecem aqui.',
    count: (n) => plural(n, '1 imagem', `${n} imagens`),
    openFolder: 'Abrir pasta',
    empty: 'Ainda não há capturas de tela. No jogo, F2 salva uma.',
    emptyKey: (key) => `Ainda não há capturas de tela. No jogo, ${key} salva uma.`,
    picture: (when) => `Captura de tela de ${when}`,
    position: (n, total) => `${n} de ${total}`,
    previous: 'Anterior',
    next: 'Próxima',
    all: 'Todas as capturas de tela',
    copy: 'Copiar imagem',
    copied: 'Copiada para a área de transferência.',
    open: 'Abrir',
    show: 'Mostrar na pasta',
    trash: {
      windows: 'Mover para a Lixeira',
      mac: 'Mover para o Lixo',
      linux: 'Mover para a Lixeira',
    },
    trashed: {
      windows: 'Movida para a Lixeira.',
      mac: 'Movida para o Lixo.',
      linux: 'Movida para a Lixeira.',
    },
    unreadable: 'Não foi possível ler esta imagem.',
    megabytes: (amount) => `${amount} MB`,
    kilobytes: (amount) => `${amount} KB`,
    keys: 'As teclas de seta passam para a imagem anterior ou a próxima; Esc volta para todas as capturas de tela.',
  },

  performance: {
    title: 'Desempenho',
    loading: 'Lendo os dados do jogo',
    failed: 'Não foi possível ler a análise de desempenho.',
    tryAgain: 'Tentar novamente',
    notInstalled:
      'Primeiro, instale o modpack em Início. Uma análise de desempenho registra o jogo enquanto ele está em execução.',
    lead: 'Uma análise de desempenho registra o processador, a placa de vídeo e a memória enquanto se joga normalmente e, depois, indica o que limita a taxa de quadros e qual alteração ajuda.',
    kind: 'Tipo',
    kinds: {
      play: 'Jogo normal',
      fixed: 'Teste fixo',
    },
    fixedLead:
      'O teste fixo dura um minuto no jogo. A visão gira em torno do jogador sem limite de quadros nem sincronização vertical, de modo que os resultados do mesmo lugar podem ser comparados, por exemplo antes e depois de uma mudança nas configurações.',
    fixedRunning:
      'O jogo está em execução. O teste fixo começa quando a janela do jogo está em primeiro plano sem nenhum menu aberto. Mover-se, sofrer dano ou abrir um menu o interrompe.',
    fixedWaiting:
      'Aguardando a janela do jogo. O teste começa quando ela está em primeiro plano sem nenhum menu aberto.',
    fixedNote: 'Mover-se, sofrer dano ou abrir um menu no jogo interrompe o teste sem resultado.',
    length: 'Duração',
    minutes: (n) => plural(n, '1 minuto', `${n} minutos`),
    gameRunning:
      'O jogo está em execução. Durante a análise, jogue normalmente em um lugar movimentado: uma base, uma vila, um combate. O aplicativo pode ficar atrás do jogo.',
    gameClosed: 'Inicie o jogo primeiro: a análise registra o jogo enquanto ele está em execução.',
    gameUnknown:
      'O aplicativo não consegue saber se o jogo está em execução. Se não estiver, inicie o jogo primeiro.',
    start: 'Iniciar análise',
    starting: 'Iniciando',
    problems: {
      'game-not-running':
        'O jogo não está em execução com o modpack. Inicie o jogo e depois a análise.',
      'cant-measure':
        'Este computador não informou dados sobre a execução do jogo, por isso a análise não conseguiu registrá-lo. Os detalhes estão no registro do aplicativo.',
      'not-installed': 'O modpack não está instalado nesta pasta do jogo.',
      busy: 'Já há uma análise em andamento.',
      'too-short':
        'A análise terminou antes de reunir meio minuto de leituras, por isso não tem resultado.',
      'test-needs-mod':
        'O jogo em execução não tem o teste fixo. Ele está na versão mais recente do mod CosmioCraft do modpack: atualize o modpack e inicie o jogo novamente.',
      'test-stopped':
        'O teste fixo não tem resultado: a janela do jogo não estava em primeiro plano, um menu foi aberto, ou o jogador se moveu ou sofreu dano.',
    },
    recording: 'Registrando',
    elapsed: (done, total) => `${done} de ${total}`,
    recordingNote:
      'O resultado aparece quando a análise termina. Fechar o jogo encerra a análise antes, com o que foi registrado até então.',
    now: 'Agora',
    stop: 'Parar análise',
    stopping: 'Parando',
    thread: 'Processador (a thread do jogo com mais carga)',
    graphics: 'Placa de vídeo',
    gameMemory: 'Memória do jogo em uso',
    renderThread: 'Processador (a thread de renderização do jogo)',
    javaHeap: 'Memória do jogo em uso (heap do Java)',
    frameRate: 'Taxa de quadros',
    fps: (fps) => `${fps} FPS`,
    fpsRange: (average, lowest) => `média ${average}, mínimo ${lowest}`,
    computerMemory: 'Memória do computador em uso',
    notRead: 'Não informado por este computador',
    readFailed: 'Não foi possível ler',
    graphicsEstimated: 'Placa de vídeo (estimada pelos quadros do jogo)',
    diskReads: 'Memória lida de volta do disco',
    mbPerSecond: (mb) => `${mb} MB/s`,
    clock: 'Velocidade do processador (parcela da velocidade nominal)',
    waiting: 'Primeira leitura em instantes',
    gb: (amount) => `${amount} GB`,
    gbOf: (used, total) => `${used} de ${total} GB`,
    limits: {
      processor: 'O processador limita a taxa de quadros',
      graphics: 'A placa de vídeo limita a taxa de quadros',
      'processor-or-graphics': 'O processador ou a placa de vídeo limita a taxa de quadros',
      'computer-memory': 'O computador fica com pouca memória',
      freezes: 'O jogo congelou',
      'frame-limit': 'O jogo atinge a maior taxa de quadros que as configurações permitem',
      none: 'Nenhuma parte funcionou no limite',
    },
    why: {
      processor: (share) =>
        `Durante ${share} da análise, a thread do jogo com mais carga manteve um núcleo do processador totalmente ocupado: o jogo teve que esperar pelo processador.`,
      graphicsAverage: (average) => `O uso médio da placa de vídeo foi de ${average}.`,
      graphics: (share) =>
        `Durante ${share} da análise, a placa de vídeo ficou em 90% ou mais: o jogo teve que esperar por ela.`,
      threadAverage: (average) =>
        `A thread do jogo com mais carga usou em média ${average} de um núcleo do processador.`,
      processorOrGraphics: (share) =>
        `Durante ${share} da análise, a thread do jogo com mais carga manteve um núcleo do processador totalmente ocupado. Este computador não informa o uso da placa de vídeo, e uma placa de vídeo sobrecarregada parece igual do ponto de vista do processador.`,
      memory: (share) =>
        `Durante ${share} da análise, o computador ficou com pouca memória livre. Nesse caso, ele passa memória para o disco, o que causa travamentos no jogo.`,
      none: 'Nenhuma parte ficou no limite por muito tempo. A taxa de quadros foi definida pelo limite de quadros ou pela sincronização vertical nos Ajustes gráficos, ou o computador tinha capacidade de sobra.',
      noneMeasured:
        'Nenhuma parte ficou no limite por muito tempo, e nenhum congelamento longo foi registrado.',
      frameLimit: (share, fps) =>
        `Durante ${share} da análise, o jogo rodou a ${fps} FPS, o limite de quadros definido nos Ajustes gráficos.`,
      vsync: (share, fps) =>
        `Durante ${share} da análise, o jogo rodou aos ${fps} FPS da tela: a sincronização vertical nos Ajustes gráficos não permite mais.`,
      freezes: (count, total, longest) =>
        plural(
          count,
          `A imagem ficou parada uma vez, por ${longest} s.`,
          `A imagem ficou parada ${count} vezes, por ${total} s no total, a mais longa por ${longest} s.`,
        ),
      slowest: (low, ms) =>
        `O 1% de quadros mais lentos rodou a ${low} FPS; o quadro mais lento levou ${ms} ms.`,
      fixedTest: (average, low) =>
        `O teste fixo teve média de ${average} FPS; o 1% de quadros mais lentos rodou a ${low} FPS.`,
      fixedBefore: (average, when) =>
        `O teste fixo anterior no mesmo lugar, ${when}, teve média de ${average} FPS.`,
      renderProcessor: (share) =>
        `Durante ${share} da análise, a thread de renderização do jogo manteve um núcleo do processador totalmente ocupado: o jogo teve que esperar pelo processador.`,
      renderThreadAverage: (average) =>
        `A thread de renderização do jogo usou em média ${average} de um núcleo do processador.`,
      renderProcessorOrGraphics: (share) =>
        `Durante ${share} da análise, a thread de renderização do jogo manteve um núcleo do processador totalmente ocupado. Este computador não informa o uso da placa de vídeo, e uma placa de vídeo sobrecarregada parece igual do ponto de vista do processador.`,
      frameRate: (average, lowest) =>
        `A taxa de quadros teve média de ${average} FPS; os 2 segundos mais lentos ficaram em ${lowest} FPS.`,
    },
    freezeCauses: {
      memory: 'computador sem memória',
      paused: 'computador suspenso ou pausado',
      'garbage-collection': 'limpeza de memória do Java',
      window: 'sistema de janelas',
      'graphics-driver': 'driver de vídeo',
      waiting: 'espera por outra tarefa',
      loading: 'carregamento do mundo',
      game: 'código do jogo',
    },
    freezeWhy: {
      memory:
        'O computador quase não tinha memória livre e passou memória para o disco. Fechar outros programas deixa mais para o jogo.',
      paused:
        'O computador inteiro parou, como quando entra em suspensão. As configurações de energia do sistema definem quando isso acontece.',
      'garbage-collection':
        'A maior parte desse tempo foi gasta na limpeza da memória do jogo pelo Java.',
      window:
        'Na maior parte desse tempo, o jogo esperou pelo sistema de janelas, como quando uma janela é movida ou uma tela muda.',
      'graphics-driver':
        'Na maior parte desse tempo, o jogo esperou pelo driver de vídeo. Um driver mais recente do fabricante da placa de vídeo pode ajudar.',
      waiting: 'Na maior parte desse tempo, o jogo esperou por outra de suas próprias tarefas.',
      loading: 'Na maior parte desse tempo, o jogo estava carregando o mundo.',
      game: 'Na maior parte desse tempo, o jogo estava ocupado com o próprio código.',
    },
    freezeMod: (mod) => `Mod mais provavelmente envolvido: ${mod}.`,
    freezes: 'Congelamentos',
    freezesTotal: (count, seconds) =>
      plural(count, `1, ${seconds} s`, `${count}, ${seconds} s no total`),
    noFreezes: 'Nenhum',
    freezeLength: (seconds) => `${seconds} s`,
    found: {
      title: 'Também encontrado',
      freezes: (count, total, cause) =>
        plural(
          count,
          `1 congelamento de ${total} s, causa: ${cause}`,
          `${count} congelamentos, ${total} s no total, causa principal: ${cause}`,
        ),
      slow: (seconds) =>
        `${seconds} s bem abaixo da taxa de quadros habitual, sem nenhuma parte no limite`,
      slowPart: (seconds, part) =>
        `${seconds} s bem abaixo da taxa de quadros habitual, causa principal: ${part}`,
      slowParts: {
        processor: 'processador',
        graphics: 'placa de vídeo',
        'computer-memory': 'memória do computador',
        'garbage-collection': 'limpeza de memória do Java',
      },
      memoryLeft: (gb) => `Memória livre do computador caiu para ${gb} GB`,
      strongerCard: (used, other) =>
        `O jogo usa ${used}, e não ${other}. As configurações gráficas do sistema definem a placa de cada programa.`,
      battery:
        'O computador funcionou na bateria, o que reduz a velocidade do processador e da placa de vídeo',
      clock: (percent) =>
        `Processador caiu para ${percent} da velocidade nominal sob carga: calor ou um modo de economia de energia`,
      serverTick: (ms) =>
        `Tiques do servidor de até ${ms} ms em média: acima de 50 ms, o próprio mundo fica lento`,
    },
    fixLevel: {
      low: 'O nível gráfico Baixo reduz a distância de renderização para 6 chunks e desativa nuvens, sombras e iluminação suave, o que deixa menos trabalho para cada quadro.',
      medium:
        'O nível gráfico Médio reduz a distância de renderização para 10 chunks e desenha nuvens planas, o que deixa menos trabalho para cada quadro.',
      high: 'O nível gráfico Alto desenha mais elementos em cada quadro.',
    },
    fixClose: 'Feche o jogo primeiro: a alteração vale a partir do próximo início.',
    alreadyLow:
      'O nível gráfico já está em Baixo. Fechar outros programas que usam o processador ou a placa de vídeo deixa mais recursos para o jogo.',
    shaders: [
      'Se os shaders estiverem ativados, desativá-los no jogo é o que mais ajuda. A tecla está em ',
      { page: 'controls', text: 'Controles' },
      '.',
    ],
    memoryHas: (gameGb, computerGb) =>
      `O jogo tem ${gameGb} GB dos ${computerGb} GB deste computador.`,
    memoryLeaves: (gb) => `Com ${gb} GB, sobra mais memória para o sistema e outros programas.`,
    memoryFull: (gameGb) =>
      `O jogo usou quase todos os seus ${gameGb} GB, por isso o Java teve que limpar a memória com frequência.`,
    memoryMore: (gb) =>
      `${gb} GB são adequados para este computador e deixam mais espaço para o Java.`,
    closePrograms: 'Fechar outros programas, como o navegador, deixa mais memória para o jogo.',
    apply: (level) => `Aplicar nível ${level}`,
    giveMemory: (gb) => `Atribuir ${gb} GB ao jogo`,
    applied: 'Salvo. Vale a partir do próximo início do jogo.',
    newCheck: 'Nova análise',
    readings: 'Leituras',
    readingsCount: (minutes, seconds) =>
      plural(seconds, `${minutes}, uma por segundo`, `${minutes}, uma a cada ${seconds} segundos`),
    lengthSeconds: (minutes, seconds) => `${minutes} min ${seconds} s`,
    average: (average, peak) => `média ${average}, pico ${peak}`,
    at: (time, value) => `aos ${time}: ${value}`,
    noFigures: 'sem dados do jogo',
    gaps: {
      'not-focused': 'jogo em segundo plano',
      'screen-open': 'menu aberto',
      'no-world': 'fora de um mundo',
    },
    saveReport: 'Salvar relatório',
    saving: 'Salvando',
    saved: {
      desktop: 'Salvo na Área de Trabalho como',
      downloads: 'Salvo na pasta Downloads como',
    },
    showReport: 'Mostrar na pasta',
    separator: ', ',
    sentences: (parts) => parts.join(' '),
    foot: (span, facts) => `${span}. ${facts}.`,
    span: (from, to) => `${from} até ${to}`,
    pack: (version) => `CosmioCraft ${version}`,
    level: (level) => `nível gráfico ${level}`,
    customLevel: 'ajustes gráficos personalizados',
    memoryOf: (gameGb, computerGb) => `${gameGb} GB de ${computerGb} GB`,
    computerMemoryOnly: (gb) => `${gb} GB de memória`,
    threads: (n) => plural(n, '1 thread de processador', `${n} threads de processador`),
    endedEarly: 'encerrada antes do fim',
    renderDistance: (chunks) =>
      plural(
        chunks,
        'distância de renderização de 1 chunk',
        `distância de renderização de ${chunks} chunks`,
      ),
    cap: {
      limit: (fps) => `limite de ${fps} FPS`,
      vsync: (fps) => `sincronização vertical a ${fps} FPS`,
    },
    noCap: 'sem limite de quadros',
    shadersOn: 'shaders ativados',
    earlier: 'Análises anteriores',
    show: 'Ver',
    back: 'Voltar',
    view: 'Mostrar',
    views: { sessions: 'Sessões de jogo', check: 'Análise de desempenho' },
    sessions: {
      failed: 'Não foi possível ler as sessões de jogo.',
      title: 'Sessões recentes',
      note: 'Os dados de quadros contam só o tempo em um mundo, com a janela do jogo em foco e nenhum menu aberto. A memória é o heap do Java.',
      empty:
        'Ainda não há sessões de jogo registradas. O mod CosmioCraft do modpack registra cada sessão, do início do jogo até o fechamento.',
      columns: {
        session: 'Sessão',
        fps: 'FPS médio',
        low: 'FPS 1% mais baixo',
        slowest: 'Quadro mais lento',
        freezes: 'Congelamentos',
        memory: 'Pico de memória',
        join: 'Tempo de entrada',
        tick: 'Tique do servidor',
      },
      length: (hours, minutes) =>
        hours === 0
          ? minutes === 0
            ? 'menos de 1 min'
            : `${minutes} min`
          : `${hours} h ${minutes} min`,
      saveNewest: 'Salvar sessão mais recente',
      running: 'Em execução',
      stopped: (place) => `Parou ${place}`,
      stoppedUnknown: 'Não fechou normalmente',
      ms: (ms) => `${ms} ms`,
      seconds: (seconds) => `${seconds} s`,
      gbOf: (used, max) => `${used} de ${max} GB`,
      freezes: (count, seconds) => (count === 0 ? '0' : `${count} (${seconds} s)`),
    },
    live: {
      waiting: 'Os dados do jogo começam quando o carregamento termina.',
      withoutMod: 'O jogo em execução não envia dados: ele roda sem o mod CosmioCraft do modpack.',
      slowest: (fps, ms) => `${fps} FPS, quadro mais lento ${ms} ms`,
      ago: (time, value) => `há ${time}: ${value}`,
      noFrames: 'Nenhum quadro contado',
      gameMemory: 'Memória do jogo',
      renderThread: 'Thread de renderização',
      ofCore: (percent) => `${percent} de um núcleo`,
      processor: 'Processador',
      ofAll: (percent) => `${percent} de todos os núcleos`,
      serverTick: 'Tique do servidor',
      notCounted: {
        'not-focused':
          'Os quadros não são contados enquanto a janela do jogo está em segundo plano.',
        'screen-open': 'Os quadros não são contados enquanto um menu ou uma tela está aberta.',
        'no-world': 'Os quadros só são contados em um mundo.',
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
    maintenance: 'Em manutenção. Pode não ser possível entrar até o fim.',
    restart: (when) => `Reinício previsto: ${when}`,
    day: (day) => `Dia ${day} no mundo`,
    voice: {
      checking: 'Chat de voz: verificando',
      failed: 'Chat de voz: não foi possível ler as configurações.',
      notInstalled: 'Chat de voz: o Simple Voice Chat não está instalado.',
      disabled: 'Chat de voz: desativado nas configurações dele.',
      connected: 'Chat de voz: conectado na última sessão de jogo.',
      noAnswer: 'Chat de voz: o servidor não respondeu na última sessão de jogo.',
      noAnswerHint:
        'Isso costuma indicar que a porta UDP de voz do servidor está fechada. Só o administrador do servidor pode abri-la.',
      notTried: 'Chat de voz: sem conexão na última sessão de jogo.',
      pushToTalk: (key) => `Apertar para falar: ${key}`,
      noKey: 'Apertar para falar: nenhuma tecla definida',
      voiceActivated: 'Ativado por voz',
    },
  },
};
