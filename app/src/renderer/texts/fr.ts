// Every text a player sees, in French (France), as en.ts has them in English.
// Address: vous, as Minecraft's own French does. Game terms follow Minecraft's fr_fr.json; UI conventions follow
// Microsoft's French style guide: buttons in the infinitive, sentence case, a no-break space (U+00A0) before : ; ? and
// inside « », sizes in Mo and Go.
// Glossary (keep later texts consistent with it):
//   pack: le pack (the modpack). mod: le mod, les mods; optional mods: les mods optionnels.
//   launcher: le launcher, as French players say it (not "lanceur"). Minecraft Launcher's profile: l'installation
//     (its own word); SKlauncher's: le profil; Prism and others: l'instance, le dossier de l'instance.
//   game folder: le dossier du jeu. backup: la sauvegarde, un dossier de sauvegarde.
//   world: le monde. server address: l'adresse du serveur. crosshair: le viseur (all Minecraft).
//   key: la touche; key layout: l'assignation des touches (Minecraft's "Key Binds"); not set: Non assignée (Minecraft).
//   video settings: les options graphiques (the title of Minecraft's screen); view distance: la distance
//     d'affichage; leaves: les feuilles; particles, shadows, clouds, lighting: particules, ombres, nuages, éclairage.
//   graphics level: le niveau graphique: Bas, Moyen, Élevé.
//   memory: la mémoire (RAM). disk: le disque.
//   crash: planter, le plantage; crash report: le rapport de plantage. problem report: le rapport de problème.
//   game session: la partie ("Votre dernière partie a planté").
//   update: mettre à jour, la mise à jour. GitHub release: la version ("Toutes les versions").
//   settings in general: les réglages (Minecraft's word); the app's page: Paramètres (Microsoft's word for it).
//   Pages, as the nav names them inside sentences: Accueil, Contrôles, Extras et graphismes, Paramètres, Aide.
//     Sentences name a page as "la page Aide", "depuis la page Accueil".
//   The repair tool: « Vérifier et réparer », quoted when a sentence names it.
//   Recycle Bin and Trash: la Corbeille (the French name on Windows and macOS). File Explorer: l'Explorateur de
//     fichiers. System Settings: Réglages Système.
//   The launcher's Play button: Jouer. whoever runs the server: la personne qui gère le serveur.
//   Plurals: 0 and 1 are singular in French, so a singular form prints its count rather than a fixed "1".
import type { Texts } from './en.ts';

const plural = (n: number, one: string, many: string) => (n <= 1 ? one : many);
const list = (names: string[]) => new Intl.ListFormat('fr', { type: 'conjunction' }).format(names);
/** Whole megabytes, at least 1: a size the screen can't read shows as 1 MB, never as NaN. */
const mb = (bytes: number) => Math.max(1, Math.round(bytes / 1024 / 1024) || 1);
/** A size in megabytes, the French way: "12 Mo", with a no-break space. */
const mo = (bytes: number) => `${mb(bytes)}\u00a0Mo`;
/** Gigabytes the French way: "8 Go", with a no-break space. */
const go = (gb: number) => `${gb}\u00a0Go`;
/** The verb for one name or several: "a"/"ont", "nécessite"/"nécessitent". */
const verb = (names: string[], one: string, many: string) => (names.length === 1 ? one : many);

// As home.readyLead uses them: "ouvrez le Minecraft Launcher".
const launcher: Texts['launcher'] = {
  official: 'le Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: 'votre launcher',
};

export const fr: Texts = {
  languageName: 'Français',
  locale: 'fr',
  startFailed: "CosmioCraft n'a pas pu démarrer. Fermez l'application et rouvrez-la.",

  nav: {
    label: 'Pages',
    home: 'Accueil',
    controls: 'Contrôles',
    extras: 'Extras et graphismes',
    settings: 'Paramètres',
    help: 'Aide',
  },

  problems: {
    'game-running':
      "Fermez d'abord Minecraft. En se fermant, le jeu enregistre ses propres réglages par-dessus toute modification.",
    'launcher-running':
      "Fermez d'abord le launcher. En se fermant, il enregistre ses propres réglages par-dessus toute modification.",
    busy: "Attendez la fin de l'installation ou de la mise à jour en cours.",
    'not-installed': "Le pack n'est pas installé dans ce dossier du jeu.",
    offline: 'Impossible de joindre GitHub. Vérifiez la connexion Internet et réessayez.',
    damaged: 'Un téléchargement arrive endommagé à chaque fois. Réessayez plus tard.',
    'read-only':
      "Le dossier du jeu ne peut pas être modifié. Vérifiez qu'il n'est pas en lecture seule.",
    'disk-full': "Le disque est plein. Libérez de l'espace et réessayez.",
    disk: "Un fichier du dossier du jeu n'a pas pu être modifié. Réessayez.",
    cancelled: "Arrêté. Rien n'a été modifié.",
    'no-minecraft-folder':
      "Minecraft n'a encore jamais été lancé sur cet ordinateur. Ouvrez une fois le launcher, connectez-vous, puis réessayez.",
    'launcher-not-set-up':
      "Le Minecraft Launcher n'a pas fini de se configurer. Ouvrez-le une fois, connectez-vous, fermez-le, puis réessayez.",
    'launcher-file':
      "La liste des installations du launcher n'a pas pu être lue ou modifiée. Fermez le launcher et réessayez.",
    'missing-requirement':
      'Un extra que vous avez choisi en demande un autre. Choisissez les deux, ou aucun.',
    'not-enough-space': "Le disque est trop plein pour le pack. Libérez de l'espace et réessayez.",
    'java-download':
      "Java 21, dont l'installateur de NeoForge a besoin, n'a pas pu être téléchargé. Vérifiez la connexion Internet et réessayez.",
    neoforge:
      "L'installateur de NeoForge a échoué. Réessayez, et si cela se reproduit, créez un rapport de problème sur la page Aide.",
    'shared-folder':
      'Le dossier du jeu contient aussi les fichiers de Minecraft lui-même, il ne peut donc pas être mis de côté. Utilisez plutôt «\u00a0Vérifier et réparer\u00a0» sur la page Aide.',
    'reinstall-stuck':
      "La réinstallation a échoué, et l'ancien dossier du jeu n'a pas pu reprendre sa place. Rien n'est perdu\u00a0: il est indiqué ci-dessous.",
    'reinstall-copy-back':
      "Le pack est réinstallé à neuf, mais certaines de vos affaires n'ont pas pu être recopiées. Elles sont toutes encore dans l'ancien dossier du jeu, indiqué ci-dessous.",
    unknown:
      'Un problème est survenu. Réessayez, et si cela se reproduit, créez un rapport de problème sur la page Aide.',
  },

  sidebar: {
    packVersion: (version) => `Pack ${version}`,
    appVersion: (version) => `Application ${version}`,
  },

  appUpdate: {
    ready: (version) => `La version ${version} de l'application est prête.`,
    restart: 'Redémarrer pour mettre à jour',
    out: (version) => `La version ${version} de l'application est disponible.`,
    download: 'La télécharger',
  },

  launcher,

  keyNames: {
    notSet: 'Non assignée',
    words: {
      space: 'Espace',
      tab: 'Tab',
      enter: 'Entrée',
      escape: 'Échap',
      backspace: 'Retour arrière',
      insert: 'Inser',
      delete: 'Suppr',
      home: 'Début',
      end: 'Fin',
      'page.up': 'Page préc.',
      'page.down': 'Page suiv.',
      up: 'Flèche haut',
      down: 'Flèche bas',
      left: 'Flèche gauche',
      right: 'Flèche droite',
      'caps.lock': 'Ver. maj.',
      'num.lock': 'Ver. num.',
      'scroll.lock': 'Arrêt défil.',
      'print.screen': 'Impr. écran',
      pause: 'Pause',
      menu: 'Menu',
      'left.shift': 'Maj. gauche',
      'right.shift': 'Maj. droite',
      'left.control': 'Ctrl gauche',
      'right.control': 'Ctrl droite',
      // A French keyboard prints Alt and Alt Gr, and Minecraft names them so.
      'left.alt': 'Alt',
      'right.alt': 'Alt Gr',
      // The Windows key, which is Command on a Mac and Super on Linux.
      'left.win': 'Win/Cmd gauche',
      'right.win': 'Win/Cmd droite',
      'world.1': 'Monde 1',
      'world.2': 'Monde 2',
      'keypad.add': '+ pavé num.',
      'keypad.subtract': '- pavé num.',
      'keypad.multiply': '* pavé num.',
      'keypad.divide': '/ pavé num.',
      'keypad.decimal': 'Point pavé num.',
      'keypad.enter': 'Entrée pavé num.',
      'keypad.equal': '= pavé num.',
    },
    mouse: {
      left: 'Clic gauche',
      right: 'Clic droit',
      middle: 'Clic molette',
      '4': 'Bouton 4 (précédent)',
      '5': 'Bouton 5 (suivant)',
      '6': 'Bouton 6',
      '7': 'Bouton 7',
      '8': 'Bouton 8',
    },
    keypad: (key) => `${key} pavé num.`,
    numbered: (n) => `Touche ${n}`,
    mouseButton: (n) => `Bouton ${n}`,
    modifiers: { alt: 'Alt', control: 'Ctrl', shift: 'Maj' },
  },

  gameActions: {
    names: {
      'key.forward': 'Avancer',
      'key.back': 'Reculer',
      'key.left': 'Aller à gauche',
      'key.right': 'Aller à droite',
      'key.jump': 'Sauter',
      'key.sneak': "S'accroupir",
      'key.sprint': 'Courir',
      'key.attack': 'Attaquer/détruire',
      'key.use': 'Utiliser un objet/placer un bloc',
      'key.pickItem': 'Choisir le bloc',
      'key.inventory': "Ouvrir/fermer l'inventaire",
      'key.drop': "Jeter l'objet sélectionné",
      'key.swapOffhand': 'Échanger avec la main secondaire',
      'key.chat': 'Ouvrir le tchat',
      'key.command': 'Entrer une commande',
      'key.playerlist': 'Afficher la liste des joueurs',
      'key.screenshot': "Prendre une capture d'écran",
      'key.togglePerspective': 'Changer de point de vue',
      'key.smoothCamera': 'Mode cinématique',
      'key.fullscreen': 'Plein écran',
      'key.spectatorOutlines': 'Mettre en évidence les joueurs',
      'key.advancements': 'Progrès',
      'key.socialInteractions': 'Interactions sociales',
      'key.saveToolbarActivator': "Sauvegarder la barre d'action",
      'key.loadToolbarActivator': "Charger une barre d'action",
    },
    hotbar: (slot) => `Case ${slot} de la barre d'action`,
  },

  home: {
    checking: 'Vérification de votre pack',
    failed: 'Impossible de vérifier votre pack',
    failedLead: 'Un problème est survenu pendant la lecture du dossier du jeu.',
    tryAgain: 'Réessayer',
    title: {
      ready: 'Prêt à jouer',
      update: 'Mise à jour nécessaire',
      'not-installed': 'Pas encore installé',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} est installé. Pour jouer, lancez l'instance CosmioCraft dans votre launcher.`
        : `CosmioCraft ${version} est installé. Pour jouer, ouvrez ${launcher[name ?? 'official']}, choisissez CosmioCraft et cliquez sur Jouer.`,
    updateLead: (installed, latest) =>
      `CosmioCraft ${latest} est sorti, et vous avez la ${installed}. Le serveur peut refuser un pack plus ancien.`,
    notInstalledLead:
      "Le pack s'installe dans le launcher que vous utilisez déjà. Cela prend quelques minutes, et vos propres mondes et réglages restent tels quels.",
    setUp: 'Configurer',
    updateNow: 'Mettre à jour',
    crashed: 'Votre dernière partie a planté.',
    seeWhy: 'Voir la solution',
    offline: 'Impossible de joindre GitHub\u00a0: il existe peut-être un pack plus récent.',
    noRelease: "GitHub n'a encore aucune version du pack.",
    whatsNew: (version) => `Nouveautés de la ${version}`,
    moreChanges: (n) =>
      plural(
        n,
        `${n} autre changement sur la page de la version`,
        `${n} autres changements sur la page de la version`,
      ),
    allReleases: 'Toutes les versions',
  },

  controls: {
    title: 'Contrôles',
    loading: 'Lecture de vos touches',
    failed: 'Impossible de lire vos touches.',
    tryAgain: 'Réessayer',
    notInstalled:
      "Le pack a sa propre assignation des touches. Installez-le d'abord depuis la page Accueil.",
    noPackData:
      "Impossible de récupérer l'assignation des touches du pack sur GitHub. Vérifiez la connexion Internet et réessayez.",
    notPlayed:
      "Le jeu n'a pas encore été lancé avec le pack. Voici les touches avec lesquelles il démarre.",
    allPack: 'Toutes les touches sont celles du pack.',
    yours: (n) =>
      plural(
        n,
        `Vous avez changé ${n} touche. Les autres sont celles du pack.`,
        `Vous avez changé ${n} touches. Les autres sont celles du pack.`,
      ),
    clashes: (n) =>
      plural(
        n,
        `${n} touche fait deux choses à la fois.`,
        `${n} touches font deux choses à la fois.`,
      ),
    reset: "Rétablir l'assignation des touches du pack",
    resetQuestion:
      "Toutes les touches reviennent à l'assignation du pack, y compris celles que vous avez changées. Une copie de vos anciens réglages va dans les sauvegardes du dossier du jeu.",
    resetConfirm: 'Réinitialiser les touches',
    cancel: 'Annuler',
    resetDone:
      'Terminé. Toutes les touches redeviennent celles du pack au prochain lancement du jeu.',
    groups: 'Groupes de touches',
    allGroups: 'Toutes les touches',
    find: 'Chercher une touche',
    findHint: 'Un nom, ou une touche comme Alt+J',
    count: (n) => plural(n, `${n} touche`, `${n} touches`),
    // The pack's key names are in English, so the examples stay English too.
    noMatch: (query) =>
      `Aucune touche ne correspond à «\u00a0${query}\u00a0». Essayez une partie d'un nom, comme «\u00a0map\u00a0» ou «\u00a0voice\u00a0».`,
    notSet: 'Non assignée',
    // A label, not a sentence: some key names end in a full stop ("Page préc.").
    packKey: (name) => `Touche du pack\u00a0: ${name}`,
    usePackKey: 'Utiliser la touche du pack',
    sameKeyAs: (labels) => `Touche partagée avec ${labels.join(', ')}.`,
  },

  install: {
    preparing: 'Vérification de ce qui est à faire',
    steps: {
      'pack-data': 'Récupération du pack',
      checking: 'Vérification des fichiers',
      java: 'Téléchargement de Java 21',
      neoforge: 'Installation de NeoForge',
      mods: 'Téléchargement des mods',
      settings: 'Configuration des touches et des réglages',
      profile: 'Ajout de CosmioCraft au launcher',
      moving: 'Mise de côté des anciens fichiers',
      removing: 'Suppression des fichiers',
    },
    filesDone: (done, total) => `Fichiers\u00a0: ${done} sur ${total}`,
    bytesDone: (done, total) => `${mb(done)} sur ${mo(total)}`,
    stop: 'Arrêter',
    download: (files, bytes) =>
      plural(
        files,
        `${files} fichier à télécharger, ${mo(bytes)}.`,
        `${files} fichiers à télécharger, ${mo(bytes)}.`,
      ),
    nothingToDownload: 'Tous les fichiers sont déjà là.',
    javaToo:
      "L'installateur de NeoForge a besoin de Java 21, qui est donc téléchargé aussi, environ 50\u00a0Mo.",
    neoForgeToo: "NeoForge s'installe aussi dans le launcher.",
    moveOld: (n) =>
      plural(
        n,
        `${n} ancien fichier du pack va dans un dossier de sauvegarde.`,
        `${n} anciens fichiers du pack vont dans un dossier de sauvegarde.`,
      ),
    foreign: (n) =>
      plural(
        n,
        `Ce dossier contient déjà ${n} fichier de mod. Déplacez-le d'abord dans un dossier de sauvegarde, pour que le jeu ne charge que le pack.`,
        `Ce dossier contient déjà ${n} fichiers de mods. Déplacez-les d'abord dans un dossier de sauvegarde, pour que le jeu ne charge que le pack.`,
      ),
    newExtras: 'Le pack a de nouveaux mods optionnels. En ajouter\u00a0?',
    extras: 'Mods optionnels',
    needs: (names) => `Nécessite ${list(names)}.`,
    noLauncherFolder:
      "Minecraft n'a encore jamais été lancé sur cet ordinateur. Ouvrez une fois le launcher et connectez-vous, puis revenez ici.",
    launcherNotSetUp:
      "Le Minecraft Launcher n'a pas fini de se configurer. Ouvrez-le une fois, connectez-vous et fermez-le, puis revenez ici.",
    missing: (names) =>
      `${list(names)} ${verb(names, 'nécessite', 'nécessitent')} un autre mod optionnel. Choisissez les deux, ou aucun.`,
    space: (need, free) =>
      `Le pack a besoin de ${mo(need)} sur ce disque, et l'espace libre est de ${mo(free)}.`,
    start: {
      install: 'Installer',
      update: 'Mettre à jour',
      repair: 'Réparer',
    },
    cancel: 'Annuler',
    tryAgain: 'Réessayer',
    installed: (version) => `CosmioCraft ${version} est installé.`,
    updated: (version) => `Mis à jour vers CosmioCraft ${version}.`,
    repaired: (n) =>
      n === 0
        ? 'Tous les fichiers du pack étaient déjà corrects. Rien à réparer.'
        : plural(
            n,
            `${n} fichier manquant ou endommagé a été remis en place.`,
            `${n} fichiers manquants ou endommagés ont été remis en place.`,
          ),
    extrasDone: 'Enregistré. Les mods optionnels changent au prochain lancement du jeu.',
    theirs: (n) =>
      plural(
        n,
        `${n} mod ajouté par vous est resté en place.`,
        `${n} mods ajoutés par vous sont restés en place.`,
      ),
  },

  setup: {
    steps: { launcher: 'Votre launcher', server: 'Le serveur', install: 'Installation' },
    stepsLabel: 'Configuration',
    looking: 'Recherche des launchers',
    launcherTitle: 'Où jouez-vous à Minecraft\u00a0?',
    launcherLead:
      'CosmioCraft installe le pack dans le launcher que vous utilisez déjà. Vous continuez à vous y connecter et à cliquer sur Jouer.',
    launcherLabel: 'Launcher',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Un autre launcher',
    },
    foundAt: (folder) => `Trouvé. Dossier du jeu\u00a0: ${folder}`,
    found: 'Trouvé sur cet ordinateur',
    notFound: 'Absent de cet ordinateur',
    otherDetail:
      'Prism, CurseForge, MultiMC ou un autre\u00a0: choisissez le dossier de son instance, et CosmioCraft y installe le pack.',
    noneFound: {
      before:
        "Aucun launcher n'a été trouvé sur cet ordinateur. Installez le Minecraft Launcher depuis ",
      link: 'minecraft.net',
      after: ", puis revenez ici, ou choisissez le dossier d'un autre launcher.",
    },
    notThere: (name) =>
      `${name} n'est pas sur cet ordinateur. Installez-le d'abord, ou choisissez-en un autre.`,
    ownProfile:
      'Le pack a son propre profil ou sa propre instance. Vos autres mondes, packs et réglages restent tels quels.',
    pickFolder: "Choisir le dossier de l'instance",
    pickAnother: 'Choisir un autre dossier',
    picked: (folder) => `Le pack s'installe dans ${folder}`,
    instances: 'Ou utilisez une instance trouvée sur cet ordinateur\u00a0:',
    folderProblems: {
      'not-found': "Ce dossier n'existe pas.",
      'not-a-folder': "C'est un fichier, pas un dossier.",
      'not-absolute': "Ce n'est pas un chemin de dossier complet.",
      empty: "Aucun dossier n'a été choisi.",
    },
    needFolder: "Choisissez d'abord le dossier de l'instance.",
    continue: 'Continuer',
    back: 'Retour',
    serverTitle: 'Le serveur',
    serverSet: (address) => `La page Accueil indique si ${address} est en ligne.`,
    skip: "Passer pour l'instant",
    installTitle: 'Installation',
    installLead:
      'Choisissez des mods optionnels si vous le souhaitez, puis installez. Cela prend quelques minutes.',
    goHome: "Aller à l'Accueil",
  },

  extras: {
    title: 'Extras et graphismes',
    loading: 'Lecture de vos options graphiques',
    failed: 'Impossible de lire vos options graphiques.',
    tryAgain: 'Réessayer',
    notInstalled:
      "Installez d'abord le pack depuis la page Accueil. Ensuite, choisissez ici le niveau de détail du jeu.",
    graphics: 'Graphismes',
    level: 'Niveau graphique',
    levels: { low: 'Bas', medium: 'Moyen', high: 'Élevé' },
    levelNotes: {
      low: 'Pour les vieux portables\u00a0: une vue courte, des feuilles simples, ni nuages ni ombres.',
      medium:
        "Pour la plupart des ordinateurs\u00a0: toute la distance d'affichage du serveur, avec des FPS stables.",
      high: 'Pour les PC gamer\u00a0: une vue lointaine, des nuages en 3D et tous les effets.',
    },
    ownMix:
      "Vos options graphiques sont un mélange personnel. Choisir un niveau remplace la distance d'affichage, les feuilles, les particules, les ombres, les nuages et l'éclairage.",
    suits: (level) =>
      `Le niveau ${level} convient à cet ordinateur. Vous pouvez toujours changer chaque réglage dans les options graphiques du jeu.`,
    apply: 'Appliquer',
    undo: 'Annuler',
    saving: 'Enregistrement',
    saved: "Enregistré. Le changement s'applique au prochain lancement du jeu.",
    mods: 'Mods optionnels',
    modsFailed: 'Impossible de lire les mods optionnels.',
    modsOffline:
      'Impossible de récupérer sur GitHub la liste des mods optionnels du pack. Vérifiez la connexion Internet.',
    applyMods: (n) => plural(n, `Appliquer ${n} changement`, `Appliquer ${n} changements`),
  },

  settings: {
    title: 'Paramètres',
    game: 'Jeu',
    launcher: 'Launcher',
    launcherNames: {
      official: 'Minecraft Launcher, installation «\u00a0CosmioCraft\u00a0»',
      sklauncher: 'SKlauncher, profil «\u00a0CosmioCraft\u00a0»',
      other: 'Un autre launcher, avec sa propre instance CosmioCraft',
    },
    noLauncher: "Pas encore choisi. L'installation du pack vous le demande.",
    gameFolder: 'Dossier du jeu',
    noGameFolder: "Aucun pour l'instant. L'installation du pack en crée un.",
    openFolder: 'Ouvrir le dossier',
    opened: {
      windows: "Ouvert dans l'Explorateur de fichiers.",
      mac: 'Ouvert dans le Finder.',
      linux: 'Ouvert dans le gestionnaire de fichiers.',
    },
    memory: 'Mémoire pour le jeu',
    memoryLoading: 'Lecture du launcher',
    gb: (gb) => go(gb),
    memoryRight: (computerGb) => `Adapté à ce pack sur cet ordinateur, qui a ${go(computerGb)}.`,
    memoryLow: 'Trop peu pour autant de mods\u00a0: le jeu peut saccader ou planter.',
    memoryHigh:
      "Plus que ce dont le pack a besoin, et il en reste moins pour le reste de l'ordinateur.",
    memoryElsewhere: (gb, computerGb) =>
      `Réglez la mémoire dans votre launcher, pour l'instance CosmioCraft. Pour cet ordinateur, qui a ${go(computerGb)}, la bonne valeur est ${go(gb)}.`,
    memoryNoProfile:
      "Le launcher n'a pas encore d'installation CosmioCraft. L'installation du pack en crée une.",
    save: 'Enregistrer',
    saving: 'Enregistrement',
    undo: 'Annuler',
    memorySaved: (gb) => `Enregistré. Le jeu aura ${go(gb)} dès son prochain lancement.`,
    server: 'Serveur',
    serverAddress: 'Adresse du serveur',
    noServer: 'Pas encore définie. La personne qui gère le serveur peut vous la donner.',
    change: 'Modifier',
    app: 'Application',
    language: 'Langue',
    version: 'Version',
    fix: 'Réparer ou supprimer',
    cleanup: {
      name: 'Nettoyer les anciens fichiers',
      about:
        "Cherche ce que les installations précédentes ont laissé\u00a0: versions téléchargées, scripts d'aide, fichiers temporaires, l'ancien menu PowerShell et installations du launcher en trop.",
      look: 'Chercher des fichiers',
      looking: 'Recherche',
      nothing: 'Aucun reste trouvé.',
      found: (n) =>
        plural(
          n,
          `Les installations précédentes ont laissé ${n} élément.`,
          `Les installations précédentes ont laissé ${n} éléments.`,
        ),
      kinds: {
        'release-download': 'Version téléchargée',
        'helper-script': "Script d'aide",
        'temp-files': 'Fichiers temporaires',
        'old-menu': 'Ancien menu PowerShell',
        'launcher-profile': 'Installation du launcher',
        'other-game-folder': 'Autre dossier du jeu',
      },
      worlds: (n) => plural(n, `contient ${n} monde`, `contient ${n} mondes`),
      folderWarning:
        "Un dossier du jeu coché est supprimé avec ses mondes et ses captures d'écran.",
      move: {
        windows: 'Mettre les éléments cochés à la Corbeille',
        mac: 'Mettre les éléments cochés à la Corbeille',
        linux: 'Mettre les éléments cochés à la Corbeille',
      },
      moving: 'Suppression',
      removed: (n) => plural(n, `${n} élément supprimé.`, `${n} éléments supprimés.`),
      failed: (names) =>
        `Impossible de supprimer ${list(names)}. Fermez les programmes qui ${verb(names, "l'utilisent", 'les utilisent')} et réessayez.`,
    },
    reinstall: {
      name: 'Réinstallation propre',
      about:
        "Pour une installation que «\u00a0Vérifier et réparer\u00a0» ne peut pas corriger. Le dossier du jeu est mis de côté, le pack est installé à neuf, et vos mondes, captures d'écran, réglages et touches reviennent.",
      notInstalled: "Le pack n'est pas installé, il n'y a donc rien à réinstaller.",
      sharedFolder:
        'Le dossier du jeu contient aussi les fichiers de Minecraft lui-même, il ne peut donc pas être mis de côté. «\u00a0Vérifier et réparer\u00a0», sur la page Aide, répare les fichiers du pack.',
      start: 'Réinstaller',
      question:
        "Réinstaller CosmioCraft à partir de zéro\u00a0? Tous les mods sont téléchargés à nouveau, ce qui prend quelques minutes. Fermez d'abord Minecraft et le launcher.",
      confirm: 'Réinstaller',
      cancel: 'Annuler',
      stop: 'Arrêter',
      done: (version) =>
        `CosmioCraft ${version} est réinstallé à neuf, et vos affaires sont de retour.`,
      checkFirst:
        "L'ancien dossier du jeu est conservé jusqu'à ce que vous ayez joué une fois et vérifié que tous vos mondes sont bien là.",
      oldFolders: (n) =>
        plural(
          n,
          "Un ancien dossier du jeu, issu d'une réinstallation propre, est encore là\u00a0:",
          `${n} anciens dossiers du jeu, issus de réinstallations propres, sont encore là\u00a0:`,
        ),
      show: 'Afficher dans le dossier',
      remove: {
        windows: 'Mettre à la Corbeille',
        mac: 'Mettre à la Corbeille',
        linux: 'Mettre à la Corbeille',
      },
      removing: 'Déplacement',
    },
    uninstall: {
      name: 'Désinstaller CosmioCraft',
      about:
        'Retire le pack de cet ordinateur\u00a0: ses mods et son installation dans le launcher. Minecraft, vos autres installations et NeoForge restent.',
      notInstalled: "Le pack n'est pas installé, il n'y a donc rien à désinstaller.",
      start: 'Désinstaller',
      question:
        'Désinstaller CosmioCraft\u00a0? Vos mondes restent dans le dossier du jeu, sauf si vous les supprimez vous-même.',
      folderToo: {
        windows:
          "Mettre aussi tout le dossier du jeu à la Corbeille. Vos mondes, captures d'écran et réglages sont d'abord déplacés dans Documents.",
        mac: "Mettre aussi tout le dossier du jeu à la Corbeille. Vos mondes, captures d'écran et réglages sont d'abord déplacés dans Documents.",
        linux:
          "Mettre aussi tout le dossier du jeu à la Corbeille. Vos mondes, captures d'écran et réglages sont d'abord déplacés dans Documents.",
      },
      confirm: 'Désinstaller',
      cancel: 'Annuler',
      working: 'Désinstallation',
      done: 'CosmioCraft est désinstallé.',
      worldsStay: 'Vos mondes sont toujours dans le dossier du jeu.',
      keptIn: (path) => `Vos mondes, captures d'écran et réglages sont dans ${path}.`,
      folderLeft: (path) =>
        `Le dossier du jeu n'a pas pu être supprimé\u00a0: il est toujours dans ${path}.`,
      modsLeft: (path) =>
        `Les mods du pack n'ont pas pu être supprimés\u00a0; ils sont dans ${path}.`,
    },
  },

  help: {
    title: 'Aide',
    loading: 'Lecture de votre dernière partie',
    failed: 'Impossible de lire votre dernière partie.',
    tryAgain: 'Réessayer',
    notInstalled:
      'Une fois le pack installé, cette page explique pourquoi le jeu a planté, dès que cela arrive.',
    neverPlayed:
      "Le jeu n'a pas encore été lancé avec le pack. S'il plante, cette page explique pourquoi.",
    normal: "Votre dernière partie s'est fermée normalement.",
    running: 'Le jeu semble tourner en ce moment.',
    unfinished:
      "Votre dernière partie s'est arrêtée sans se fermer\u00a0: le jeu s'est figé et a été fermé, ou l'ordinateur s'est éteint.",
    crashed: 'Votre dernière partie a planté',
    today: (time) => `Aujourd'hui à ${time}`,
    yesterday: (time) => `Hier à ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `Minecraft a manqué de mémoire\u00a0: le pack a besoin de plus que les ${go(gb)} qu'il avait.`,
      outOfMemoryUnknown:
        "Minecraft a manqué de mémoire\u00a0: le pack a besoin de plus que ce qu'il avait.",
      computerOutOfMemory:
        'Cet ordinateur a manqué de mémoire pendant que le jeu tournait. Fermez les autres programmes, comme le navigateur web, avant de jouer.',
      modMissing: (names) =>
        `Certains mods manquent ou ont une version qu'un autre mod refuse\u00a0: ${list(names)}.`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? "NeoForge n'a pas pu charger les mods."
          : `NeoForge n'a pas pu charger ${list(names)}.`,
      modFilesHint:
        'Un fichier endommagé, ou un mod ajouté à la main qui ne correspond pas aux versions du pack, peut causer cela.',
      wrongJava: (found, needed) =>
        `Le jeu a démarré avec Java ${found}, mais le pack a besoin de Java ${needed}.`,
      wrongJavaUnknown: (needed) =>
        `Le jeu a démarré avec la mauvaise version de Java. Le pack a besoin de Java ${needed}.`,
      graphicsDriver: 'Le jeu a planté dans le pilote graphique.',
      graphicsDriverNamed: (driver) => `Le jeu a planté dans le pilote graphique, dans ${driver}.`,
      modError: (names) =>
        names.length === 0
          ? 'Un mod a rencontré une erreur.'
          : `Le jeu a planté dans ${list(names)}.`,
      modChangeFailed: (names) =>
        names.length === 0
          ? "Un mod n'a pas pu modifier le code du jeu. Cela arrive quand un mod ne correspond pas aux versions du pack."
          : `${list(names)} n'${verb(names, 'a', 'ont')} pas pu modifier le code du jeu. Cela arrive quand un mod ne correspond pas aux versions du pack.`,
      unknown: "Ce que le jeu a écrit n'explique pas pourquoi.",
    },
    javaFix: {
      official:
        "Dans le Minecraft Launcher, modifiez l'installation CosmioCraft, ouvrez «\u00a0Plus d'options\u00a0» et videz le champ de l'exécutable Java, pour que le launcher utilise son propre Java.",
      sklauncher:
        'Dans SKlauncher, ouvrez les réglages du profil CosmioCraft et remettez Java en automatique.',
      other: "Réglez votre launcher pour qu'il utilise Java 21 pour l'instance CosmioCraft.",
    },
    driverFix: {
      nvidia: "Installez le dernier pilote de NVIDIA, puis redémarrez l'ordinateur.",
      amd: "Installez le dernier pilote d'AMD, puis redémarrez l'ordinateur.",
      intel: "Installez le dernier pilote d'Intel, puis redémarrez l'ordinateur.",
      apple: 'Installez la dernière mise à jour de macOS depuis Réglages Système.',
    },
    driverFixUnknown:
      "Installez le dernier pilote de la carte graphique depuis le site de son fabricant, puis redémarrez l'ordinateur.",
    driverPage: {
      nvidia: 'Page des pilotes NVIDIA',
      amd: 'Page des pilotes AMD',
      intel: 'Page des pilotes Intel',
    },
    memorySuits: (computerGb, gb) =>
      `Cet ordinateur a ${go(computerGb)}, le jeu peut donc avoir ${go(gb)} sans risque.`,
    memoryRaised: (gb) => `Le jeu a maintenant ${go(gb)}, plus qu'au moment du plantage.`,
    memoryAtMost:
      'Il avait déjà tout ce que cet ordinateur peut lui donner. Fermez les autres programmes avant de jouer, ou choisissez un niveau graphique plus bas.',
    memoryInLauncher: (gb) =>
      `Donnez-lui ${go(gb)} dans les réglages de votre launcher, pour l'instance CosmioCraft.`,
    memoryLess: (gb, computerGb) =>
      `Le jeu est aussi réglé pour prendre ${go(gb)} sur les ${go(computerGb)} de cet ordinateur.`,
    giveMemory: (gb) => `Donner ${go(gb)} au jeu`,
    memoryDone: (gb) => `Terminé. Le jeu aura ${go(gb)} dès son prochain lancement.`,
    sendReport:
      'Si cela se reproduit, créez un rapport de problème ci-dessous et envoyez-le à la personne qui gère le serveur.',
    showDetails: 'Afficher ce que le jeu a écrit',
    hideDetails: 'Masquer ce que le jeu a écrit',
    from: (file) => `Extrait de ${file}`,
    tools: 'Outils',
    repairHint:
      '«\u00a0Vérifier et réparer\u00a0», ci-dessous, remet en place tout fichier du pack manquant ou endommagé.',
    repair: {
      heading: 'Vérifier et réparer',
      about:
        "Vérifie chaque fichier du pack et l'installation du launcher, et remet en place tout ce qui manque ou est endommagé.",
      start: 'Vérifier et réparer',
    },
    report: {
      heading: 'Rapport de problème',
      about:
        "Un seul fichier avec vos journaux, rapports de plantage et détails du pack, à envoyer à la personne qui gère le serveur. Votre jeton de connexion, votre nom d'utilisateur et les noms de vos dossiers en sont retirés.",
      make: 'Créer un rapport',
      making: 'Création du rapport',
      saved: {
        desktop: 'Enregistré sur le Bureau\u00a0:',
        downloads: 'Enregistré dans Téléchargements\u00a0:',
      },
      show: 'Afficher dans le dossier',
    },
    common: {
      heading: 'Problèmes fréquents',
      wontStart: {
        question: 'Le jeu ne démarre pas',
        answer:
          "S'il plante pendant le chargement, cette page explique pourquoi dès que cela arrive. Si rien n'est expliqué, utilisez «\u00a0Vérifier et réparer\u00a0» ci-dessus\u00a0: cet outil remet en place tout fichier du pack manquant ou endommagé. Si cela ne suffit pas, créez un rapport de problème et envoyez-le à la personne qui gère le serveur.",
      },
      cantJoin: {
        question: 'Je ne peux pas rejoindre le serveur',
        answer: [
          'La page ',
          { page: 'home', text: 'Accueil' },
          " indique si le serveur est en ligne et s'il existe un pack plus récent. Un message dans le jeu à propos de mods ou de versions qui ne correspondent pas signifie que votre pack n'est plus à jour. Si le serveur ne répond pas, il est peut-être en train de redémarrer.",
        ],
      },
      slow: {
        question: 'Le jeu est lent ou saccade',
        answer: (gb) => [
          'Choisissez Bas ou Moyen dans ',
          { page: 'extras', text: 'Extras et graphismes' },
          `. Si le jeu a moins de ${go(gb)} de mémoire, augmentez-la dans `,
          { page: 'settings', text: 'Paramètres' },
          '.',
        ],
      },
      crosshair: {
        question: 'Un symbole reste collé à côté de mon viseur',
        answer: (key) =>
          `Il s'agit du verrouillage de rotation de Quark\u00a0: tant qu'il est actif, chaque bloc que vous placez est orienté dans le même sens. ${key} l'active et le désactive.`,
        noKey: [
          "Il s'agit du verrouillage de rotation de Quark\u00a0: tant qu'il est actif, chaque bloc que vous placez est orienté dans le même sens. Il n'a pas de touche pour le moment. Dans ",
          { page: 'controls', text: 'Contrôles' },
          ', choisissez «\u00a0Utiliser la touche du pack\u00a0» pour ce verrouillage, puis appuyez sur cette touche.',
        ],
      },
      looks: {
        question: 'Le jeu a soudain un autre aspect',
        answer: (key) =>
          `${key} active et désactive les shaders d'Iris. Appuyez de nouveau sur ${key} pour revenir comme avant.`,
      },
    },
  },

  server: {
    heading: 'Le serveur',
    askAddress:
      'Saisissez son adresse une seule fois. La personne qui gère le serveur peut vous la donner.',
    addressLabel: 'Adresse du serveur',
    save: 'Enregistrer',
    cancel: 'Annuler',
    change: 'Modifier',
    checkAgain: 'Vérifier à nouveau',
    checking: 'Vérification',
    invalid:
      "Ce n'est pas une adresse de serveur. Une adresse ressemble à play.example.com ou à 203.0.113.5:25565.",
    saveFailed: "Impossible d'enregistrer l'adresse. Réessayez.",
    checkFailed: 'Impossible de vérifier le serveur. Réessayez.',
    online: (n) =>
      n === 0
        ? 'En ligne, personne ne joue'
        : plural(n, `En ligne, ${n} joueur`, `En ligne, ${n} joueurs`),
    morePlayers: (n) => plural(n, `et ${n} autre`, `et ${n} autres`),
    problem: {
      'not-found':
        "Cette adresse ne mène à aucun serveur. Vérifiez qu'elle ne contient pas de faute de frappe.",
      'no-answer': 'Ne répond pas. Il est peut-être en train de redémarrer.',
      refused: "Hors ligne. L'ordinateur est joignable, mais le serveur ne tourne pas.",
      'bad-reply': 'Quelque chose a répondu, mais pas un serveur Minecraft.',
    },
  },
};
