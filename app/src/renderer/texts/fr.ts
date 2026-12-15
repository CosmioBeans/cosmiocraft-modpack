// Every text a player sees, in French (France), as en.ts has them in English.
// Tone: neutral, technical and impersonal. No "vous" where it can be avoided: instructions are infinitives ("Fermer
// le launcher et réessayer"), states are plain statements or the passive. Game terms follow Minecraft's fr_fr.json;
// UI conventions follow Microsoft's French style guide: buttons in the infinitive, sentence case, a no-break space
// (U+00A0) before : ; ? and inside « », sizes in Mo and Go.
// Glossary (keep later texts consistent with it, and with the server dashboard's fr.js):
//   pack: le pack (the modpack). mod: le mod, les mods; optional mods: les mods optionnels.
//   launcher: le launcher, as French players say it (not "lanceur"). Minecraft Launcher's profile: l'installation
//     (its own word); SKlauncher's: le profil; Prism and others: l'instance, le dossier de l'instance.
//   game folder: le dossier du jeu. backup: la sauvegarde, un dossier de sauvegarde. previous: ancien.
//   world: le monde. server address: l'adresse du serveur. crosshair: le viseur (all Minecraft).
//   key: la touche; key layout: l'assignation des touches (Minecraft's "Key Binds"); not set: Non assignée (Minecraft).
//     pack default: la touche par défaut du pack.
//   video settings: les options graphiques (the title of Minecraft's screen); view distance: la distance
//     d'affichage; leaves: les feuilles; particles, shadows, clouds, lighting: particules, ombres, nuages, éclairage.
//   graphics level: le niveau graphique: Bas, Moyen, Élevé.
//   memory: la mémoire (RAM). disk: le disque.
//   crash: planter, le plantage; crash report: le rapport de plantage. problem report: le rapport de problème.
//   game session: la session de jeu. game log: le journal du jeu.
//   update: mettre à jour, la mise à jour. GitHub release: la version ("Toutes les versions").
//   Retry: Réessayer. Select: sélectionner.
//   settings in general: les réglages (Minecraft's word); the app's page: Paramètres (Microsoft's word for it).
//   Pages, as the nav names them inside sentences: Accueil, Guide du pack, Captures d'écran, Contrôles, Extras et
//     graphismes, Performances, Paramètres, Aide. Sentences name a page as "la page Aide", "depuis la page Accueil".
//   performance check: l'analyse (des performances); readings: les relevés. thread: le thread. chunks: tronçons
//     (Minecraft). quest: la quête; quest book: le livre de quêtes; quest chapter: le chapitre.
//   The repair tool: « Vérifier et réparer », quoted when a sentence names it.
//   Recycle Bin and Trash: la Corbeille (the French name on Windows and macOS). File Explorer: l'Explorateur de
//     fichiers. System Settings: Réglages Système.
//   The launcher's Play button: Jouer. server operator: l'administrateur du serveur.
//   Plurals: 0 and 1 are singular in French, so a singular form prints its count rather than a fixed "1".
import type { Texts, Translation } from './en.ts';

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

// As home.readyLead uses them: "ouvrir le Minecraft Launcher".
const launcher: Texts['launcher'] = {
  official: 'le Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: 'le launcher',
};

export const fr: Translation = {
  languageName: 'Français',
  locale: 'fr',
  startFailed: "CosmioCraft n'a pas pu démarrer. Fermer l'application et la rouvrir.",

  nav: {
    label: 'Pages',
    home: 'Accueil',
    guide: 'Guide du pack',
    screenshots: "Captures d'écran",
    controls: 'Contrôles',
    extras: 'Extras et graphismes',
    performance: 'Performances',
    settings: 'Paramètres',
    help: 'Aide',
  },

  problems: {
    'rate-limited':
      "GitHub limite pour le moment les requêtes de cette connexion. Réessayer plus tard\u00a0; la limite est levée en moins d'une heure.",
    'needs-newer-app':
      "Cette version du pack nécessite une version plus récente de l'application. Mettre d'abord l'application à jour, puis réessayer.",
    'bad-release':
      'La version du pack sur GitHub est incomplète ou endommagée et ne peut pas être installée. Réessayer plus tard.',
    'cant-tell':
      "L'application ne peut pas savoir si Minecraft est en cours d'exécution. Fermer le jeu, puis confirmer qu'il est fermé.",
    'game-running':
      "Minecraft est en cours d'exécution. Le fermer d'abord\u00a0: le jeu écrase ses réglages en se fermant.",
    'launcher-running':
      "Le launcher est en cours d'exécution. Le fermer d'abord\u00a0: il écrase ses réglages en se fermant.",
    busy: "Une installation ou une mise à jour est en cours. Attendre la fin de l'opération.",
    'not-installed': "Le pack n'est pas installé dans ce dossier du jeu.",
    offline: 'GitHub est injoignable. Vérifier la connexion Internet et réessayer.',
    damaged: 'Un téléchargement est arrivé endommagé à plusieurs reprises. Réessayer plus tard.',
    'read-only':
      "Le dossier du jeu ne peut pas être modifié. Vérifier qu'il n'est pas en lecture seule.",
    'disk-full': "Le disque est plein. Libérer de l'espace et réessayer.",
    disk: "Un fichier du dossier du jeu n'a pas pu être modifié. Réessayer.",
    cancelled: "Arrêté. Aucune modification n'a été effectuée.",
    'no-minecraft-folder':
      "Minecraft n'a encore jamais été lancé sur cet ordinateur. Ouvrir une fois le launcher et se connecter, puis réessayer.",
    'launcher-not-set-up':
      "La configuration du Minecraft Launcher est incomplète. L'ouvrir une fois, se connecter et le fermer, puis réessayer.",
    'launcher-file':
      "La liste des installations du launcher n'a pas pu être lue ou modifiée. Fermer le launcher et réessayer.",
    'missing-requirement':
      'Un mod optionnel sélectionné en nécessite un autre. Sélectionner les deux, ou aucun.',
    'not-enough-space': "Espace disque insuffisant pour le pack. Libérer de l'espace et réessayer.",
    'java-download':
      "Java 21, requis par l'installateur de NeoForge, n'a pas pu être téléchargé. Vérifier la connexion Internet et réessayer.",
    neoforge:
      "L'installateur de NeoForge a échoué. Réessayer\u00a0; en cas de nouvel échec, créer un rapport de problème sur la page Aide.",
    'shared-folder':
      'Le dossier du jeu contient aussi les fichiers de Minecraft lui-même et ne peut pas être mis de côté. Utiliser plutôt «\u00a0Vérifier et réparer\u00a0» sur la page Aide.',
    'reinstall-stuck':
      "La réinstallation a échoué, et l'ancien dossier du jeu n'a pas pu être rétabli. Aucune donnée n'est perdue\u00a0: le dossier est indiqué ci-dessous.",
    'reinstall-copy-back':
      "Le pack est réinstallé, mais certains fichiers n'ont pas pu être recopiés. Ils se trouvent tous encore dans l'ancien dossier du jeu, indiqué ci-dessous.",
    unknown:
      "Une erreur inattendue s'est produite. Réessayer\u00a0; si elle persiste, créer un rapport de problème sur la page Aide.",
  },

  sidebar: {
    packVersion: (version) => `Pack ${version}`,
    appVersion: (version) => `Application ${version}`,
  },

  appUpdate: {
    check: 'Rechercher les mises à jour',
    checkAgain: 'Rechercher à nouveau',
    checking: "Recherche de mises à jour de l'application",
    current: "L'application est à jour.",
    downloading: (version, percent) =>
      `Téléchargement de la version ${version} de l'application\u00a0: ${percent}\u00a0%`,
    downloadingAny: (version) => `Téléchargement de la version ${version} de l'application`,
    failed: {
      offline: 'Échec de la recherche de mise à jour\u00a0: GitHub est injoignable.',
      'rate-limited':
        'Échec de la recherche de mise à jour\u00a0: GitHub limite les requêtes pour le moment.',
      damaged:
        "La mise à jour de l'application est arrivée endommagée. Elle sera téléchargée à nouveau à la prochaine recherche.",
      disk: "La mise à jour de l'application n'a pas pu être enregistrée. Vérifier l'espace disque libre.",
      unknown: "La mise à jour de l'application a échoué. L'application réessaiera plus tard.",
    },
    limitedUntil: (time) =>
      `Échec de la recherche de mise à jour\u00a0: GitHub limite les requêtes jusqu'à ${time}.`,
    ready: (version) => `La version ${version} de l'application est prête à être installée.`,
    restart: 'Redémarrer pour mettre à jour',
    out: (version) => `La version ${version} de l'application est disponible.`,
    download: 'Télécharger',
  },

  launcher,
  /** The window's title: the page, then the app. */
  windowTitle: (page) => `${page} - CosmioCraft`,
  jobs: {
    kinds: {
      install: 'Installation du pack',
      update: 'Mise à jour du pack',
      repair: 'Réparation du pack',
      reinstall: 'Réinstallation du pack',
      extras: 'Modification des extras',
      uninstall: 'Désinstallation du pack',
      cleanup: 'Nettoyage des anciens fichiers',
      settings: "Enregistrement d'une modification du jeu",
      check: 'Vérification des fichiers du pack',
    },
    withPercent: (name, percent) => `${name}, ${percent}\u00a0%`,
    closeStops: (job) => `${job}. Fermer l'application maintenant l'arrête.`,
    closeWaits: (job) =>
      `${job}. Ce n'est plus possible de l'arrêter\u00a0: l'application se ferme une fois terminé.`,
    stopAndClose: 'Arrêter et fermer',
    closeWhenDone: 'Fermer une fois terminé',
    keepOpen: "Garder l'application ouverte",
    closing: "L'application se ferme dès que c'est terminé.",
  },
  broken: {
    title: 'Cette page ne fonctionne plus',
    about: "Un problème est survenu en l'affichant. Le reste de l'application fonctionne toujours.",
    home: "Aller à l'accueil",
    again: "L'afficher à nouveau",
  },
  gameCheck: {
    closed: 'Minecraft est fermé',
    retryNow: 'Réessayer la modification maintenant.',
  },
  gamePlace: {
    loading: 'pendant le chargement',
    titleScreen: "sur l'écran titre ou dans un menu",
    joining: 'pendant la connexion à un monde',
    joiningServer: (server) => `pendant la connexion à ${server}`,
    inWorld: 'dans un monde',
    inServer: (server) => `dans un monde sur ${server}`,
    singleplayer: 'dans un monde solo',
    closed: 'après une fermeture normale',
  },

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
    rateLimited:
      "GitHub limite pour le moment les requêtes de cette connexion\u00a0; un pack plus récent est peut-être disponible. L'application vérifiera plus tard.",
    rateLimitedUntil: (time) =>
      `GitHub limite les requêtes de cette connexion jusqu'à ${time}\u00a0; un pack plus récent est peut-être disponible.`,
    needsNewerApp: (version, app) =>
      `CosmioCraft ${version} nécessite l'application ${app} ou plus récente. Mettre d'abord l'application à jour\u00a0; la barre latérale indique quand la mise à jour est prête.`,
    needsNewerAppAny: (version) =>
      `CosmioCraft ${version} nécessite une version plus récente de cette application. Mettre d'abord l'application à jour\u00a0; la barre latérale indique quand la mise à jour est prête.`,
    badRelease: (version) =>
      `CosmioCraft ${version} est sur GitHub, mais ses fichiers sont incomplets ou endommagés\u00a0: il ne peut pas encore être installé.`,
    badReleaseAny:
      'La dernière version du pack sur GitHub est incomplète ou endommagée et ne peut pas encore être installée.',
    cacheDisk:
      "Impossible d'écrire dans le dossier de cache de l'application\u00a0: le pack le plus récent ne peut pas être lu. Vérifier l'espace disque libre.",
    checking: 'Vérification du pack',
    failed: 'Échec de la vérification du pack',
    failedLead: "Le dossier du jeu n'a pas pu être lu.",
    tryAgain: 'Réessayer',
    title: {
      ready: 'Prêt à jouer',
      update: 'Mise à jour disponible',
      'not-installed': 'Non installé',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} est installé. Pour jouer, lancer l'instance CosmioCraft dans le launcher.`
        : `CosmioCraft ${version} est installé. Pour jouer, ouvrir ${launcher[name ?? 'official']}, sélectionner CosmioCraft et cliquer sur Jouer.`,
    updateLead: (installed, latest) =>
      `CosmioCraft ${latest} est disponible (version installée\u00a0: ${installed}). Le serveur peut refuser un pack plus ancien.`,
    notInstalledLead:
      "Le pack s'installe dans le launcher Minecraft existant. L'installation prend quelques minutes\u00a0; les mondes et réglages existants ne sont pas modifiés.",
    setUp: 'Configurer',
    updateNow: 'Mettre à jour',
    crashed: 'La dernière session de jeu a planté.',
    seeWhy: 'Afficher les détails',
    offline: 'GitHub est injoignable\u00a0; un pack plus récent est peut-être disponible.',
    noRelease: 'Aucune version du pack sur GitHub pour le moment.',
    whatsNew: (version) => `Changements de la version ${version}`,
    allReleases: 'Toutes les versions',
    releasePage: 'Page de la version',
    noNotes: "Cette version n'a pas de notes.",
    serverTitle: 'Le serveur utilise une autre version',
    serverLead: (server, installed) =>
      `Le serveur utilise CosmioCraft ${server}\u00a0; cet ordinateur a la ${installed}. Le serveur peut refuser une version différente.`,
    versions: { installed: 'Installée', newest: 'Dernière version', server: 'Serveur' },
    installVersion: (version) => `Installer la ${version}`,
    serverReason: (version) => `Le serveur utilise la ${version}.`,
    serverNotPublished: (version) =>
      `Le serveur indique CosmioCraft ${version}, qui n'est pas une version publiée\u00a0: rien n'est installé pour elle.`,
    back: (version) => `Revenir à la ${version}`,
    backReason: (version) => `La ${version} est la version d'avant la dernière mise à jour.`,
    cancel: 'Annuler',
    changes: {
      heading: (from, to) => `De la ${from} à la ${to}`,
      added: (names) => `Mods ajoutés\u00a0: ${list(names)}`,
      removed: (names) => `Mods retirés\u00a0: ${list(names)}`,
      updated: (names) => `Mods mis à jour\u00a0: ${list(names)}`,
      chaptersAdded: (titles) => `Nouveaux chapitres de quêtes\u00a0: ${list(titles)}`,
      chaptersRemoved: (titles) => `Chapitres de quêtes retirés\u00a0: ${list(titles)}`,
      keysAdded: (labels) => `Nouvelles touches\u00a0: ${list(labels)}`,
      more: (n) => plural(n, `${n} autre`, `${n} autres`),
      none: 'Les mods, les chapitres de quêtes et les touches restent les mêmes.',
    },
  },

  controls: {
    title: 'Contrôles',
    loading: 'Lecture des touches',
    failed: "Les touches n'ont pas pu être lues.",
    tryAgain: 'Réessayer',
    notInstalled:
      "Le pack a sa propre assignation des touches. Installer d'abord le pack depuis la page Accueil.",
    noPackData:
      "L'assignation des touches du pack n'a pas pu être téléchargée depuis GitHub. Vérifier la connexion Internet et réessayer.",
    notPlayed: "Le jeu n'a pas encore été lancé avec le pack. Voici les touches par défaut.",
    allPack: "Toutes les touches correspondent à l'assignation du pack.",
    yours: (n) =>
      plural(
        n,
        `${n} touche diffère de l'assignation du pack.`,
        `${n} touches diffèrent de l'assignation du pack.`,
      ),
    clashes: (n) =>
      plural(
        n,
        `${n} touche est assignée à deux actions.`,
        `${n} touches sont assignées chacune à deux actions.`,
      ),
    reset: "Rétablir l'assignation des touches du pack",
    resetQuestion:
      "Toutes les touches reviennent à l'assignation du pack, y compris celles qui ont été modifiées. Une copie des réglages actuels est enregistrée dans les sauvegardes du dossier du jeu.",
    resetConfirm: 'Réinitialiser les touches',
    cancel: 'Annuler',
    resetDone:
      "Touches rétablies selon l'assignation du pack. Le changement s'applique au prochain lancement du jeu.",
    groups: 'Groupes de touches',
    allGroups: 'Toutes les touches',
    find: 'Chercher une touche',
    findHint: 'Nom ou touche, par ex. Alt+J',
    count: (n) => plural(n, `${n} touche`, `${n} touches`),
    noMatch: (query) => `Aucune touche ne correspond à «\u00a0${query}\u00a0».`,
    notSet: 'Non assignée',
    // A label, not a sentence: some key names end in a full stop ("Page préc.").
    packKey: (name) => `Touche par défaut du pack\u00a0: ${name}`,
    usePackKey: 'Utiliser la touche par défaut du pack',
    sameKeyAs: (labels) => `Même touche que ${labels.join(', ')}.`,
    changeHint: 'Sélectionner une touche pour la modifier. Le jeu doit être fermé.',
    changeKey: (label, key) => `${label}\u00a0: ${key}. Modifier`,
    recording: (label) => `Nouvelle touche pour ${label}`,
    pressKey: 'Appuyer sur une touche ou cliquer ici',
    noKey: 'Aucune touche',
    keyUnusable: 'Le jeu ne peut pas utiliser cette touche.',
    keySet: 'Touche modifiée. La modification prend effet au prochain lancement du jeu.',
  },

  install: {
    removedBackups: {
      windows: (names) =>
        `Les anciennes sauvegardes du dossier des mods ont été placées dans la Corbeille\u00a0: ${list(names)}.`,
      mac: (names) =>
        `Les anciennes sauvegardes du dossier des mods ont été placées dans la Corbeille\u00a0: ${list(names)}.`,
      linux: (names) =>
        `Les anciennes sauvegardes du dossier des mods ont été placées dans la Corbeille\u00a0: ${list(names)}.`,
    },
    preparing: 'Vérification des changements nécessaires',
    steps: {
      'pack-data': 'Téléchargement des données du pack',
      checking: 'Vérification des fichiers',
      java: 'Téléchargement de Java 21',
      neoforge: 'Installation de NeoForge',
      mods: 'Téléchargement des mods',
      settings: 'Application des touches et des réglages',
      profile: 'Ajout de CosmioCraft au launcher',
      moving: 'Déplacement des anciens fichiers',
      removing: 'Suppression des fichiers',
    },
    filesDone: (done, total) => `Fichiers\u00a0: ${done} sur ${total}`,
    bytesDone: (done, total) => `${mb(done)} sur ${mo(total)}`,
    stop: 'Arrêter',
    download: (files, bytes) =>
      plural(
        files,
        `${files} fichier à télécharger (${mo(bytes)}).`,
        `${files} fichiers à télécharger (${mo(bytes)}).`,
      ),
    nothingToDownload: 'Tous les fichiers sont présents.',
    javaToo:
      "L'installateur de NeoForge nécessite Java 21, qui est également téléchargé (environ 50\u00a0Mo).",
    neoForgeToo: 'NeoForge est également ajouté au launcher.',
    moveOld: (n) =>
      plural(
        n,
        `${n} ancien fichier du pack est déplacé dans un dossier de sauvegarde.`,
        `${n} anciens fichiers du pack sont déplacés dans un dossier de sauvegarde.`,
      ),
    foreign: (n) =>
      plural(
        n,
        `Ce dossier contient ${n} autre fichier de mod. Le déplacer dans un dossier de sauvegarde, pour que le jeu ne charge que le pack.`,
        `Ce dossier contient ${n} autres fichiers de mods. Les déplacer dans un dossier de sauvegarde, pour que le jeu ne charge que le pack.`,
      ),
    newExtras: 'Nouveaux mods optionnels',
    extras: 'Mods optionnels',
    needs: (names) => `Nécessite ${list(names)}.`,
    comesWith: (names) => `Livré avec ${list(names)}.`,
    noLauncherFolder:
      "Minecraft n'a encore jamais été lancé sur cet ordinateur. Ouvrir une fois le launcher et se connecter, puis revenir ici.",
    launcherNotSetUp:
      "La configuration du Minecraft Launcher est incomplète. L'ouvrir une fois, se connecter et le fermer, puis revenir ici.",
    missing: (names) =>
      `${list(names)} ${verb(names, 'nécessite', 'nécessitent')} un autre mod optionnel. Sélectionner les deux, ou aucun.`,
    space: (need, free) =>
      `Le pack nécessite ${mo(need)} sur ce disque\u00a0; espace libre\u00a0: ${mo(free)}.`,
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
        ? 'Tous les fichiers du pack sont intacts. Aucune réparation nécessaire.'
        : plural(
            n,
            `${n} fichier manquant ou endommagé rétabli.`,
            `${n} fichiers manquants ou endommagés rétablis.`,
          ),
    extrasDone: 'Enregistré. Les mods optionnels changent au prochain lancement du jeu.',
    theirs: (n) =>
      plural(
        n,
        `${n} mod qui ne fait pas partie du pack a été laissé en place.`,
        `${n} mods qui ne font pas partie du pack ont été laissés en place.`,
      ),
    check: {
      allMatch: (n, version) =>
        plural(
          n,
          `Le fichier du pack correspond à CosmioCraft ${version}.`,
          `Les ${n} fichiers du pack correspondent à CosmioCraft ${version}.`,
        ),
      differ: (n, version) =>
        plural(
          n,
          `${n} différence avec CosmioCraft ${version}\u00a0:`,
          `${n} différences avec CosmioCraft ${version}\u00a0:`,
        ),
      missing: 'Manquant',
      changed: 'Modifié\u00a0: endommagé ou autre build',
      disabled: 'Désactivé',
      extra: 'Absent du pack',
      neoForgeOther: (found, needed) => `Version ${found}\u00a0; le pack demande la ${needed}`,
      neoForgeMissing: (needed) => `La version ${needed} n'est pas installée`,
      more: (n) => plural(n, `et ${n} autre`, `et ${n} autres`),
    },
    movedAdded: (n, folder) =>
      plural(
        n,
        `${n} mod qui ne fait pas partie du pack a été déplacé dans backups/${folder} du dossier du jeu.`,
        `${n} mods qui ne font pas partie du pack ont été déplacés dans backups/${folder} du dossier du jeu.`,
      ),
  },

  setup: {
    existing: {
      installed: (version) => `CosmioCraft ${version} est déjà installé sur cet ordinateur.`,
      folder: (folder) => `Dossier du jeu\u00a0: ${folder}`,
      launcher: (name) => `Launcher\u00a0: ${name}`,
      use: 'Utiliser cette installation',
      orAgain: "L'application s'en occupe là où elle est. Ou refaire la configuration ci-dessous.",
      played: 'Dossiers où le pack a été joué',
      playedNote: "Installer dans l'un d'eux conserve ses mondes et ses réglages.",
    },
    instanceLaunchers: {
      prism: 'Prism Launcher',
      curseforge: 'CurseForge',
      modrinth: 'Modrinth App',
      sklauncher4: 'SKlauncher 4',
    },
    loader: {
      right: (version) => `Cette instance a NeoForge ${version}, celui dont le pack a besoin.`,
      missing: (neoForge, minecraft) =>
        `Cette instance n'a pas NeoForge. Dans le launcher, lui ajouter d'abord NeoForge ${neoForge} pour Minecraft ${minecraft}.`,
      wrong: (has, neoForge) =>
        `Cette instance a NeoForge ${has}, mais le pack a besoin de NeoForge ${neoForge}. Le changer d'abord dans le launcher.`,
      needs: (neoForge, minecraft) =>
        `L'instance a besoin de Minecraft ${minecraft} avec NeoForge ${neoForge}.`,
      listVersion: (launcher, version) => `${launcher}, NeoForge ${version}`,
      listNone: (launcher) => `${launcher}, sans NeoForge`,
    },
    steps: { launcher: 'Launcher', server: 'Serveur', install: 'Installation' },
    stepsLabel: 'Étapes de configuration',
    looking: 'Recherche des launchers',
    launcherTitle: 'Launcher Minecraft',
    launcherLead:
      'CosmioCraft installe le pack dans un launcher existant. La connexion et le lancement du jeu restent dans ce launcher.',
    launcherLabel: 'Launcher',
    launchers: {
      official: 'Minecraft Launcher',
      sklauncher: 'SKlauncher',
      other: 'Autre launcher',
    },
    foundAt: (folder) => `Trouvé. Dossier du jeu\u00a0: ${folder}`,
    found: 'Trouvé sur cet ordinateur',
    notFound: 'Introuvable sur cet ordinateur',
    otherDetail:
      'Prism, CurseForge, MultiMC ou un autre launcher\u00a0: sélectionner le dossier de son instance\u00a0; CosmioCraft y installe le pack.',
    noneFound: {
      before:
        "Aucun launcher n'a été trouvé sur cet ordinateur. Installer le Minecraft Launcher depuis ",
      link: 'minecraft.net',
      after: ", puis revenir ici, ou sélectionner le dossier d'un autre launcher.",
    },
    notThere: (name) =>
      `${name} n'est pas installé sur cet ordinateur. L'installer d'abord, ou sélectionner un autre launcher.`,
    ownProfile:
      'Le pack a son propre profil ou sa propre instance. Les autres mondes, packs et réglages ne sont pas modifiés.',
    pickFolder: "Sélectionner le dossier de l'instance",
    pickAnother: 'Sélectionner un autre dossier',
    picked: (folder) => `Emplacement d'installation\u00a0: ${folder}`,
    select: 'Sélectionner',
    instances: 'Instances trouvées sur cet ordinateur',
    folderProblems: {
      'not-found': "Le dossier n'existe pas.",
      'not-a-folder': 'Le chemin désigne un fichier, pas un dossier.',
      'not-absolute': "Le chemin n'est pas un chemin de dossier complet.",
      empty: 'Aucun dossier sélectionné.',
    },
    needFolder: "Sélectionner d'abord le dossier de l'instance.",
    continue: 'Continuer',
    back: 'Retour',
    serverTitle: 'Serveur',
    serverSet: (address) => `La page Accueil indique l'état de ${address}.`,
    skip: 'Passer',
    installTitle: 'Installation',
    installLead:
      "Sélectionner les mods optionnels, puis installer. L'installation prend quelques minutes.",
    goHome: "Aller à l'Accueil",
  },

  extras: {
    title: 'Extras et graphismes',
    loading: 'Lecture des options graphiques',
    failed: "Les options graphiques n'ont pas pu être lues.",
    tryAgain: 'Réessayer',
    notInstalled:
      "Installer d'abord le pack depuis la page Accueil. Les niveaux graphiques se règlent ensuite ici.",
    graphics: 'Graphismes',
    level: 'Niveau graphique',
    levels: { low: 'Bas', medium: 'Moyen', high: 'Élevé' },
    levelNotes: {
      low: "Pour les ordinateurs portables anciens\u00a0: distance d'affichage courte, feuilles rapides, ni nuages ni ombres.",
      medium:
        "Pour la plupart des ordinateurs\u00a0: toute la distance d'affichage du serveur, avec une fréquence d'images stable.",
      high: "Pour les ordinateurs de jeu\u00a0: grande distance d'affichage, nuages en 3D et tous les effets.",
    },
    ownMix:
      "Des options graphiques personnalisées sont utilisées. La sélection d'un niveau remplace la distance d'affichage, les feuilles, les particules, les ombres, les nuages et l'éclairage.",
    suits: (level) =>
      `Recommandé pour cet ordinateur\u00a0: ${level}. Chaque réglage reste modifiable dans les options graphiques du jeu.`,
    apply: 'Appliquer',
    undo: 'Annuler',
    saving: 'Enregistrement',
    saved: 'Enregistré. Prend effet au prochain lancement du jeu.',
    mods: 'Mods optionnels',
    modsFailed: "Les mods optionnels n'ont pas pu être lus.",
    modsOffline:
      "La liste des mods optionnels du pack n'a pas pu être téléchargée depuis GitHub. Vérifier la connexion Internet.",
    applyMods: (n) => plural(n, `Appliquer ${n} changement`, `Appliquer ${n} changements`),
  },

  settings: {
    title: 'Paramètres',
    game: 'Jeu',
    launcher: 'Launcher',
    launcherNames: {
      official: 'Minecraft Launcher, installation «\u00a0CosmioCraft\u00a0»',
      sklauncher: 'SKlauncher, profil «\u00a0CosmioCraft\u00a0»',
      other: 'Un autre launcher, avec une instance CosmioCraft dédiée',
    },
    noLauncher: "Non sélectionné. L'installation du pack le demande.",
    gameFolder: 'Dossier du jeu',
    noGameFolder: "Aucun. L'installation du pack en crée un.",
    openFolder: 'Ouvrir le dossier',
    opened: {
      windows: "Ouvert dans l'Explorateur de fichiers.",
      mac: 'Ouvert dans le Finder.',
      linux: 'Ouvert dans le gestionnaire de fichiers.',
    },
    memory: 'Mémoire du jeu',
    memoryLoading: 'Lecture des réglages du launcher',
    gb: (gb) => go(gb),
    memoryRight: (computerGb) =>
      `Recommandé pour ce pack sur cet ordinateur (${go(computerGb)} installés).`,
    memoryLow: 'Trop peu pour ce pack\u00a0: le jeu peut saccader ou planter.',
    memoryHigh:
      'Plus que ce dont le pack a besoin\u00a0; il reste moins de mémoire pour les autres programmes.',
    memoryElsewhere: (gb, computerGb) =>
      `Se règle dans le launcher, pour l'instance CosmioCraft. Recommandé\u00a0: ${go(gb)} (cet ordinateur a ${go(computerGb)}).`,
    memoryNoProfile:
      "Le launcher n'a pas encore d'installation CosmioCraft. L'installation du pack en crée une.",
    save: 'Enregistrer',
    saving: 'Enregistrement',
    undo: 'Annuler',
    memorySaved: (gb) => `Enregistré. Le jeu utilise ${go(gb)} à partir de son prochain lancement.`,
    server: 'Serveur',
    serverAddress: 'Adresse du serveur',
    noServer: "Non définie. L'administrateur du serveur fournit l'adresse.",
    change: 'Modifier',
    app: 'Application',
    language: 'Langue',
    version: 'Version',
    fix: 'Maintenance',
    cleanup: {
      listTitle: 'Restes trouvés',
      name: 'Nettoyer les anciens fichiers',
      about:
        "Recherche les fichiers laissés par les installations précédentes\u00a0: versions téléchargées, scripts d'aide, fichiers temporaires, ancien menu PowerShell et installations du launcher en trop.",
      look: 'Rechercher',
      looking: 'Recherche',
      nothing: 'Aucun fichier restant trouvé.',
      found: (n) => plural(n, `${n} élément restant trouvé.`, `${n} éléments restants trouvés.`),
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
        "La suppression d'un dossier du jeu sélectionné supprime aussi ses mondes et ses captures d'écran.",
      move: {
        windows: 'Mettre la sélection à la Corbeille',
        mac: 'Mettre la sélection à la Corbeille',
        linux: 'Mettre la sélection à la Corbeille',
      },
      moving: 'Suppression',
      removed: (n) => plural(n, `${n} élément supprimé.`, `${n} éléments supprimés.`),
      failed: (names) =>
        `Impossible de supprimer ${list(names)}. Fermer les programmes qui ${verb(names, "l'utilisent", 'les utilisent')} et réessayer.`,
    },
    reinstall: {
      name: 'Réinstallation propre',
      about:
        "Pour une installation que «\u00a0Vérifier et réparer\u00a0» ne peut pas corriger. Le dossier du jeu est mis de côté, le pack est réinstallé à neuf, et les mondes, captures d'écran, réglages et touches sont rétablis.",
      notInstalled: "Le pack n'est pas installé.",
      sharedFolder:
        'Le dossier du jeu contient aussi les fichiers de Minecraft lui-même et ne peut pas être mis de côté. «\u00a0Vérifier et réparer\u00a0», sur la page Aide, répare les fichiers du pack.',
      start: 'Réinstaller',
      question:
        "Réinstaller CosmioCraft à partir de zéro\u00a0? Tous les mods sont téléchargés à nouveau, ce qui prend quelques minutes. Fermer d'abord Minecraft et le launcher.",
      confirm: 'Réinstaller',
      cancel: 'Annuler',
      stop: 'Arrêter',
      done: (version) =>
        `CosmioCraft ${version} est réinstallé\u00a0; les mondes, captures d'écran, réglages et touches sont rétablis.`,
      checkFirst:
        "L'ancien dossier du jeu est conservé. Le supprimer après avoir lancé le jeu une fois et vérifié les mondes.",
      oldFolders: (n) =>
        plural(
          n,
          "Un ancien dossier du jeu, issu d'une réinstallation propre, subsiste\u00a0:",
          `${n} anciens dossiers du jeu, issus de réinstallations propres, subsistent\u00a0:`,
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
        'Retire le pack de cet ordinateur\u00a0: ses mods et son installation dans le launcher. Minecraft, les autres installations et NeoForge sont conservés.',
      notInstalled: "Le pack n'est pas installé.",
      start: 'Désinstaller',
      question:
        'Désinstaller CosmioCraft\u00a0? Les mondes restent dans le dossier du jeu, sauf suppression manuelle.',
      setAside: {
        windows: (count) =>
          count === 1
            ? 'Le dossier mis de côté par une réinstallation propre va aussi à la Corbeille.'
            : `Les ${String(count)} dossiers mis de côté par des réinstallations propres vont aussi à la Corbeille.`,
        mac: (count) =>
          count === 1
            ? 'Le dossier mis de côté par une réinstallation propre va aussi à la Corbeille.'
            : `Les ${String(count)} dossiers mis de côté par des réinstallations propres vont aussi à la Corbeille.`,
        linux: (count) =>
          count === 1
            ? 'Le dossier mis de côté par une réinstallation propre va aussi à la Corbeille.'
            : `Les ${String(count)} dossiers mis de côté par des réinstallations propres vont aussi à la Corbeille.`,
      },
      folderToo: {
        windows:
          "Mettre aussi tout le dossier du jeu à la Corbeille. Les mondes, captures d'écran et réglages sont d'abord déplacés dans Documents.",
        mac: "Mettre aussi tout le dossier du jeu à la Corbeille. Les mondes, captures d'écran et réglages sont d'abord déplacés dans Documents.",
        linux:
          "Mettre aussi tout le dossier du jeu à la Corbeille. Les mondes, captures d'écran et réglages sont d'abord déplacés dans Documents.",
      },
      confirm: 'Désinstaller',
      cancel: 'Annuler',
      working: 'Désinstallation',
      done: 'CosmioCraft est désinstallé.',
      worldsStay: 'Les mondes restent dans le dossier du jeu.',
      keptIn: (path) => `Les mondes, captures d'écran et réglages ont été déplacés dans ${path}.`,
      folderLeft: (path) =>
        `Le dossier du jeu n'a pas pu être supprimé et se trouve toujours dans ${path}.`,
      modsLeft: (path) =>
        `Les mods du pack n'ont pas pu être supprimés\u00a0; ils se trouvent toujours dans ${path}.`,
      setAsideLeft: (paths) =>
        `Un dossier mis de côté par une réinstallation propre n'a pas pu être supprimé et se trouve toujours ici\u00a0: ${paths.join(', ')}.`,
    },
    appData: {
      name: "Données de l'application",
      about:
        "Les réglages, les téléchargements, les analyses des performances et le journal, qui restent après la suppression de l'application. Le pack installé et les mondes ne sont pas concernés.",
      start: 'Supprimer',
      question: "Supprimer les données de l'application\u00a0? L'application se ferme.",
      confirm: 'Supprimer et fermer',
      cancel: 'Annuler',
      working: 'Fermeture',
    },
  },

  help: {
    title: 'Aide',
    loading: 'Lecture de la dernière session de jeu',
    failed: "La dernière session de jeu n'a pas pu être lue.",
    tryAgain: 'Réessayer',
    notInstalled: 'Une fois le pack installé, cette page indique la cause de tout plantage du jeu.',
    neverPlayed:
      "Le jeu n'a pas encore été lancé avec le pack. Cette page indique la cause de tout plantage.",
    normal: "La dernière session de jeu s'est terminée normalement.",
    running: "Le jeu semble en cours d'exécution.",
    unfinished:
      "La dernière session de jeu s'est terminée sans fermeture\u00a0: le jeu s'est figé et a été arrêté, ou l'ordinateur s'est éteint.",
    crashed: 'La dernière session de jeu a planté',
    stoppedAt: (place) => `Le jeu s'est arrêté ${place}.`,
    today: (time) => `Aujourd'hui à ${time}`,
    yesterday: (time) => `Hier à ${time}`,
    cause: {
      outOfMemory: (gb) =>
        `Minecraft a manqué de mémoire\u00a0: le pack nécessite plus que les ${go(gb)} attribués.`,
      outOfMemoryUnknown:
        'Minecraft a manqué de mémoire\u00a0: le pack nécessite plus que la quantité attribuée.',
      computerOutOfMemory:
        "L'ordinateur a manqué de mémoire pendant que le jeu tournait. Fermer les autres programmes, comme les navigateurs web, avant de jouer.",
      modMissing: (names) =>
        `Des mods manquent ou ont une version qu'un autre mod refuse\u00a0: ${list(names)}.`,
      modLoadingFailed: (names) =>
        names.length === 0
          ? "NeoForge n'a pas pu charger les mods."
          : `NeoForge n'a pas pu charger ${list(names)}.`,
      modFilesHint:
        'Causes fréquentes\u00a0: un fichier endommagé, ou un mod ajouté manuellement qui ne correspond pas aux versions du pack.',
      wrongJava: (found, needed) =>
        `Le jeu a démarré avec Java ${found}\u00a0; le pack nécessite Java ${needed}.`,
      wrongJavaUnknown: (needed) =>
        `Le jeu a démarré avec une version de Java incompatible. Le pack nécessite Java ${needed}.`,
      graphicsDriver: 'Le jeu a planté dans le pilote graphique.',
      graphicsDriverNamed: (driver) => `Le jeu a planté dans le pilote graphique (${driver}).`,
      modError: (names) =>
        names.length === 0
          ? 'Un mod a rencontré une erreur.'
          : `Le jeu a planté dans ${list(names)}.`,
      modChangeFailed: (names) =>
        names.length === 0
          ? "Un mod n'a pas pu modifier le code du jeu. Cela se produit quand un mod ne correspond pas aux versions du pack."
          : `${list(names)} n'${verb(names, 'a', 'ont')} pas pu modifier le code du jeu. Cela se produit quand un mod ne correspond pas aux versions du pack.`,
      unknown: "Le journal du jeu n'indique pas de cause.",
    },
    javaFix: {
      official:
        "Dans le Minecraft Launcher, modifier l'installation CosmioCraft, ouvrir «\u00a0Plus d'options\u00a0» et vider le champ de l'exécutable Java, pour que le launcher utilise son Java intégré.",
      sklauncher:
        'Dans SKlauncher, ouvrir les réglages du profil CosmioCraft et régler Java sur automatique.',
      other: "Configurer le launcher pour qu'il utilise Java 21 pour l'instance CosmioCraft.",
    },
    driverFix: {
      nvidia: "Installer le dernier pilote de NVIDIA, puis redémarrer l'ordinateur.",
      amd: "Installer le dernier pilote d'AMD, puis redémarrer l'ordinateur.",
      intel: "Installer le dernier pilote d'Intel, puis redémarrer l'ordinateur.",
      apple: 'Installer la dernière mise à jour de macOS depuis Réglages Système.',
    },
    driverFixUnknown:
      "Installer le dernier pilote graphique depuis le site du fabricant, puis redémarrer l'ordinateur.",
    driverPage: {
      nvidia: 'Page des pilotes NVIDIA',
      amd: 'Page des pilotes AMD',
      intel: 'Page des pilotes Intel',
    },
    memorySuits: (computerGb, gb) =>
      `Cet ordinateur a ${go(computerGb)}\u00a0; le jeu peut utiliser ${go(gb)}.`,
    memoryRaised: (gb) => `Le jeu dispose maintenant de ${go(gb)}, plus qu'au moment du plantage.`,
    memoryAtMost:
      'Le jeu avait déjà le maximum que cet ordinateur peut lui consacrer. Fermer les autres programmes avant de jouer, ou sélectionner un niveau graphique plus bas.',
    memoryInLauncher: (gb) =>
      `Attribuer ${go(gb)} dans les réglages du launcher, pour l'instance CosmioCraft.`,
    memoryLess: (gb, computerGb) =>
      `Le jeu est aussi réglé pour utiliser ${go(gb)} sur les ${go(computerGb)} de cet ordinateur.`,
    giveMemory: (gb) => `Attribuer ${go(gb)} au jeu`,
    memoryDone: (gb) => `Enregistré. Le jeu utilise ${go(gb)} à partir de son prochain lancement.`,
    sendReport:
      "Si le problème se reproduit, créer un rapport de problème ci-dessous et l'envoyer à l'administrateur du serveur.",
    showDetails: 'Afficher un extrait du journal du jeu',
    hideDetails: "Masquer l'extrait du journal du jeu",
    from: (file) => `Extrait de ${file}`,
    tools: 'Outils',
    repairHint:
      '«\u00a0Vérifier et réparer\u00a0», ci-dessous, rétablit tout fichier du pack manquant ou endommagé.',
    rule: {
      jars: 'Fichiers',
      moveJars: (n) =>
        plural(
          n,
          `Déplacer ${n} fichier dans un dossier de sauvegarde`,
          `Déplacer ${n} fichiers dans un dossier de sauvegarde`,
        ),
      shadersOff: 'Désactiver les shaders',
      shadersAreOff: 'Les shaders sont désactivés.',
      moved: (n, folder) =>
        plural(
          n,
          `${n} fichier déplacé dans backups/${folder} du dossier du jeu.`,
          `${n} fichiers déplacés dans backups/${folder} du dossier du jeu.`,
        ),
      restored: 'Les fichiers du pack sont rétablis.',
      undo: 'Annuler',
      undone: 'La modification est annulée.',
    },
    upload: {
      heading: 'Envoyer le journal',
      about:
        "Nettoie le journal du jeu et l'affiche avant tout envoi. Les noms des joueurs, le dossier de l'utilisateur, les adresses, les jetons et les identifiants de session sont retirés.",
      prepare: 'Nettoyer le journal',
      cleaning: 'Nettoyage du journal',
      none: "Pas encore de journal du jeu\u00a0: le jeu n'a pas été lancé avec le pack.",
      notice:
        "L'envoi publie ce texte sur mclo.gs, un service externe, et crée un lien que toute personne qui le possède peut ouvrir.",
      preview: (file) => `${file} nettoyé`,
      lines: (n) => plural(n, `${n} ligne.`, `${n} lignes.`),
      linesCut: (n) =>
        `${n} lignes. Le journal dépasse ce que conserve mclo.gs\u00a0; son début et sa fin sont inclus.`,
      send: 'Envoyer sur mclo.gs',
      sending: 'Envoi',
      cancel: 'Annuler',
      sent: 'Journal envoyé.',
      sentNote: 'Le lien ouvre le journal sur mclo.gs. Toute personne qui a le lien peut le lire.',
    },
    startTime: {
      last: (seconds, version) =>
        `Dernier lancement\u00a0: ${seconds}\u00a0s (version ${version}).`,
      lastNoVersion: (seconds) => `Dernier lancement\u00a0: ${seconds}\u00a0s.`,
      previous: (seconds, version) => `Version ${version}\u00a0: ${seconds}\u00a0s.`,
      none: 'Durée de lancement\u00a0: absente des journaux du jeu.',
    },
    repair: {
      heading: 'Vérifier et réparer',
      about:
        "Vérifie chaque fichier du pack et l'installation du launcher, et rétablit tout ce qui manque ou est endommagé.",
      check: 'Vérifier les fichiers',
      checking: 'Vérification des fichiers',
      restore: 'Rétablir les fichiers du pack',
      restoreNote:
        'Les fichiers manquants ou modifiés sont téléchargés à nouveau. Les mods qui ne font pas partie du pack sont déplacés dans un dossier de sauvegarde du dossier du jeu.',
      neoForgeElsewhere:
        "NeoForge se choisit dans les réglages de l'instance du launcher\u00a0: y sélectionner la version demandée par le pack.",
    },
    report: {
      heading: 'Rapport de problème',
      about:
        "Un seul fichier avec les journaux, les rapports de plantage et les détails du pack, destiné à l'administrateur du serveur. Les jetons de connexion, noms d'utilisateur et noms de dossiers en sont retirés.",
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
          "Un plantage pendant le chargement est expliqué sur cette page dès qu'il se produit. Sans explication, utiliser «\u00a0Vérifier et réparer\u00a0» ci-dessus pour rétablir les fichiers du pack manquants ou endommagés. Si le problème persiste, créer un rapport de problème et l'envoyer à l'administrateur du serveur.",
      },
      cantJoin: {
        question: 'Impossible de rejoindre le serveur',
        answer: [
          'La page ',
          { page: 'home', text: 'Accueil' },
          " indique l'état du serveur et si un pack plus récent est disponible. Un message en jeu sur des mods ou des versions non concordants indique un pack obsolète. Un serveur qui ne répond pas est peut-être en train de redémarrer.",
        ],
      },
      slow: {
        question: "Fréquence d'images basse ou saccades",
        answer: (gb) => [
          'Une analyse sur la page ',
          { page: 'performance', text: 'Performances' },
          " indique le composant qui limite la fréquence d'images. Sélectionner Bas ou Moyen dans ",
          { page: 'extras', text: 'Extras et graphismes' },
          `. Si le jeu dispose de moins de ${go(gb)} de mémoire, l'augmenter dans `,
          { page: 'settings', text: 'Paramètres' },
          '.',
        ],
      },
      crosshair: {
        question: 'Symbole à côté du viseur',
        answer: (key) =>
          `Le verrouillage de rotation de Quark est actif\u00a0: chaque bloc placé est orienté dans le même sens. ${key} l'active et le désactive.`,
        noKey: [
          'Le verrouillage de rotation de Quark est actif\u00a0: chaque bloc placé est orienté dans le même sens. Aucune touche ne lui est assignée. Dans ',
          { page: 'controls', text: 'Contrôles' },
          ', utiliser la touche par défaut du pack pour ce verrouillage, puis appuyer sur cette touche.',
        ],
      },
      looks: {
        question: 'Le jeu a un autre aspect',
        answer: (key) =>
          `${key} active et désactive les shaders d'Iris. Appuyer de nouveau sur ${key} pour revenir à l'affichage précédent.`,
      },
    },
  },

  guide: {
    cached: (version) =>
      `CosmioCraft ${version}, tel que l'application l'a téléchargé la dernière fois.`,
    title: 'Guide du pack',
    loading: 'Lecture des données du pack',
    offline:
      "Les données du pack n'ont pas pu être téléchargées depuis GitHub. Vérifier la connexion Internet et réessayer.",
    tryAgain: 'Réessayer',
    installed: (version) => `CosmioCraft ${version}, version installée.`,
    latest: (version) =>
      `CosmioCraft ${version}, dernière version. Le pack n'est pas encore installé.`,
    view: 'Affichage',
    views: { mods: 'Mods', chapters: 'Chapitres de quêtes' },
    mods: 'Mods',
    modCount: (n) => plural(n, `${n} mod`, `${n} mods`),
    libraries: 'Bibliothèques',
    find: 'Chercher un mod',
    // The mods' descriptions are in English, so the example is an English word.
    findHint: "Nom ou ce qu'il ajoute, par ex. backpack",
    noMatch: (words) => `Aucun mod ne correspond à «\u00a0${words}\u00a0».`,
    newIn: (version) => `Nouveau dans la version ${version}`,
    otherMods: 'Autres mods',
    optional: "Optionnel\u00a0: s'active et se désactive sur la page Extras et graphismes.",
    library:
      "Bibliothèque\u00a0: d'autres mods en ont besoin\u00a0; elle n'ajoute rien par elle-même.",
    shaderPack:
      "Pack de shaders\u00a0: se choisit en jeu dans le menu des packs de shaders d'Iris.",
    gunPack:
      "Pack d'armes pour Timeless and Classics Zero, sur le serveur et dans le jeu de chaque joueur.",
    comesWith: (names) => `Installé avec ${list(names)}, depuis la page Extras et graphismes.`,
    page: 'Page du mod',
    chapters: 'Chapitres de quêtes',
    chapterCount: (chapters, quests) =>
      `${plural(chapters, `${chapters} chapitre`, `${chapters} chapitres`)}, ${plural(quests, `${quests} quête`, `${quests} quêtes`)}`,
    questCount: (n) => plural(n, `${n} quête`, `${n} quêtes`),
    bookNote: [
      "Le livre de quêtes s'ouvre en jeu avec sa touche, indiquée sur la page ",
      { page: 'controls', text: 'Contrôles' },
      '. Le serveur conserve la progression des quêtes.',
    ],
    noBook: "Cette version du pack n'a pas de livre de quêtes.",
    ungrouped: 'Chapitres',
    neededBy: (names) => `Nécessaire pour ${names.join(', ')}.`,
    findQuest: 'Chercher une quête',
    findQuestHint: 'Titre ou tâche, p. ex. Moon',
    questMatches: (n) => plural(n, `${n} quête correspond`, `${n} quêtes correspondent`),
    noQuestMatch: (words) => `Aucune quête ne correspond à «\u00a0${words}\u00a0».`,
    questOptional: 'Facultative',
    questRepeatable: 'Répétable',
    questTasks: 'Tâches',
    questAfter: (titles) =>
      `Nécessite ${titles.map((title) => `«\u00a0${title}\u00a0»`).join(', ')}`,
    task: {
      item: (what, count) => (count > 1 ? `Obtenir ${what} × ${count}` : `Obtenir ${what}`),
      kill: (what, count) => (count > 1 ? `Vaincre ${what} × ${count}` : `Vaincre ${what}`),
      advancement: (what) => `Progrès\u00a0: ${what}`,
      structure: (what) => `Trouver\u00a0: ${what}`,
      biome: (what) => `Visiter le biome\u00a0: ${what}`,
      dimension: (what) => `Se rendre dans\u00a0: ${what}`,
      stat: (what, count) => `Statistique ${what}\u00a0: ${count}`,
      checkmark: (what) => `Cocher dans le livre\u00a0: ${what}`,
      tick: 'Cocher dans le livre',
      other: 'Une tâche que le guide ne décrit pas',
    },
  },

  screenshots: {
    title: "Captures d'écran",
    loading: "Lecture des captures d'écran",
    failed: "Les captures d'écran n'ont pas pu être lues.",
    tryAgain: 'Réessayer',
    notInstalled:
      "Installer d'abord le pack depuis la page Accueil. Les captures d'écran du jeu sont ensuite listées ici.",
    count: (n) => plural(n, `${n} image`, `${n} images`),
    openFolder: 'Ouvrir le dossier',
    empty: "Aucune capture d'écran pour l'instant. F2 en jeu en enregistre une.",
    emptyKey: (key) => `Aucune capture d'écran pour l'instant. ${key} en jeu en enregistre une.`,
    picture: (when) => `Capture d'écran du ${when}`,
    position: (n, total) => `${n} sur ${total}`,
    previous: 'Précédent',
    next: 'Suivant',
    all: "Toutes les captures d'écran",
    copy: "Copier l'image",
    copied: 'Image copiée dans le Presse-papiers.',
    open: 'Ouvrir',
    show: 'Afficher dans le dossier',
    trash: {
      windows: 'Mettre à la Corbeille',
      mac: 'Mettre à la Corbeille',
      linux: 'Mettre à la Corbeille',
    },
    trashed: {
      windows: 'Déplacée dans la Corbeille.',
      mac: 'Déplacée dans la Corbeille.',
      linux: 'Déplacée dans la Corbeille.',
    },
    unreadable: "Cette image n'a pas pu être lue.",
    megabytes: (amount) => `${amount}\u00a0Mo`,
    kilobytes: (amount) => `${amount}\u00a0Ko`,
    keys: "Les touches fléchées passent à l'image précédente ou suivante\u00a0; Échap revient à toutes les images.",
  },

  performance: {
    title: 'Performances',
    loading: "Lecture de l'état du jeu",
    failed: "L'analyse des performances n'a pas pu être lue.",
    tryAgain: 'Réessayer',
    notInstalled:
      "Installer d'abord le pack depuis la page Accueil. Une analyse des performances enregistre le jeu pendant qu'il tourne.",
    lead: "Une analyse des performances enregistre l'activité du processeur, de la carte graphique et de la mémoire pendant une partie normale, puis indique ce qui limite la fréquence d'images et le changement qui l'améliore.",
    kind: 'Type',
    kinds: {
      play: 'Partie normale',
      fixed: 'Test fixe',
    },
    fixedLead:
      "Le test fixe dure une minute dans le jeu. La vue tourne autour du joueur sans limite d'images par seconde ni synchronisation verticale\u00a0; les résultats obtenus au même endroit peuvent donc être comparés, par exemple avant et après un changement de réglages.",
    fixedRunning:
      "Le jeu est en cours. Le test fixe commence dès que la fenêtre du jeu est au premier plan sans menu ouvert. Un déplacement, des dégâts ou l'ouverture d'un menu l'interrompt.",
    fixedWaiting:
      "En attente de la fenêtre du jeu. Le test commence dès qu'elle est au premier plan sans menu ouvert.",
    fixedNote:
      "Un déplacement, des dégâts ou l'ouverture d'un menu dans le jeu interrompt le test sans résultat.",
    length: 'Durée',
    minutes: (n) => plural(n, `${n} minute`, `${n} minutes`),
    gameRunning:
      "Le jeu est en cours d'exécution. Pendant l'analyse, jouer normalement dans un lieu animé\u00a0: une base, un village, un combat. L'application peut rester en arrière-plan.",
    gameClosed: "Lancer d'abord le jeu\u00a0: l'analyse l'enregistre pendant qu'il tourne.",
    gameUnknown:
      "L'application ne peut pas déterminer si le jeu est en cours d'exécution. Le lancer d'abord si ce n'est pas le cas.",
    start: "Lancer l'analyse",
    starting: 'Démarrage',
    problems: {
      'game-not-running': "Le jeu n'est pas lancé avec le pack. Le lancer, puis lancer l'analyse.",
      'cant-measure':
        "Cet ordinateur n'a pas indiqué comment tourne le jeu\u00a0; l'analyse n'a donc pas pu l'enregistrer. Le journal de l'application contient les détails.",
      'not-installed': "Le pack n'est pas installé dans ce dossier du jeu.",
      busy: 'Une analyse est déjà en cours.',
      'too-short':
        "L'analyse s'est arrêtée avant d'avoir une demi-minute de relevés\u00a0; elle n'a donc pas de résultat.",
      'test-needs-mod':
        'Le jeu en cours ne dispose pas du test fixe. Celui-ci fait partie de la dernière version du mod CosmioCraft du pack\u00a0: mettre à jour le pack, puis relancer le jeu.',
      'test-stopped':
        "Le test fixe n'a pas de résultat\u00a0: la fenêtre du jeu n'était pas au premier plan, un menu s'est ouvert, ou le joueur s'est déplacé ou a subi des dégâts.",
    },
    recording: 'Enregistrement',
    elapsed: (done, total) => `${done} sur ${total}`,
    recordingNote:
      "Le résultat s'affiche à la fin de l'analyse. La fermeture du jeu y met fin plus tôt, avec ce qui a déjà été enregistré.",
    now: 'Maintenant',
    stop: "Arrêter l'analyse",
    stopping: 'Arrêt',
    thread: 'Processeur (le thread le plus actif du jeu)',
    graphics: 'Carte graphique',
    gameMemory: 'Mémoire utilisée par le jeu',
    renderThread: 'Processeur (le thread de rendu du jeu)',
    javaHeap: 'Mémoire utilisée par le jeu (tas Java)',
    frameRate: "Fréquence d'images",
    fps: (fps) => `${fps}\u00a0FPS`,
    fpsRange: (average, lowest) => `moyenne ${average}, minimum ${lowest}`,
    computerMemory: "Mémoire utilisée sur l'ordinateur",
    notRead: 'Non indiqué par cet ordinateur',
    readFailed: 'Lecture impossible',
    graphicsEstimated: "Carte graphique (estimation d'après les images du jeu)",
    diskReads: 'Mémoire relue depuis le disque',
    mbPerSecond: (mb) => `${mb}\u00a0Mo/s`,
    clock: 'Vitesse du processeur (part de sa vitesse nominale)',
    waiting: 'Premier relevé dans un instant',
    gb: (amount) => `${amount}\u00a0Go`,
    gbOf: (used, total) => `${used} sur ${total}\u00a0Go`,
    limits: {
      processor: "Le processeur limite la fréquence d'images",
      graphics: "La carte graphique limite la fréquence d'images",
      'processor-or-graphics': "Le processeur ou la carte graphique limite la fréquence d'images",
      'computer-memory': "L'ordinateur manque de mémoire",
      freezes: "Le jeu s'est bloqué",
      'frame-limit': "Le jeu atteint la fréquence d'images maximale permise par ses options",
      none: "Aucun composant n'a atteint sa limite",
    },
    why: {
      processor: (share) =>
        `Pendant ${share} de l'analyse, le thread le plus actif du jeu a occupé un cœur du processeur à plein\u00a0: le jeu attendait le processeur.`,
      graphicsAverage: (average) => `La carte graphique a été sollicitée en moyenne à ${average}.`,
      graphics: (share) =>
        `Pendant ${share} de l'analyse, la carte graphique était sollicitée à 90\u00a0% ou plus\u00a0: le jeu l'attendait.`,
      threadAverage: (average) =>
        `Le thread le plus actif du jeu a occupé en moyenne ${average} d'un cœur du processeur.`,
      processorOrGraphics: (share) =>
        `Pendant ${share} de l'analyse, le thread le plus actif du jeu a occupé un cœur du processeur à plein. Cet ordinateur n'indique pas la charge de sa carte graphique, et une carte graphique très sollicitée produit le même effet du point de vue du processeur.`,
      memory: (share) =>
        `Pendant ${share} de l'analyse, l'ordinateur avait peu de mémoire libre. Il déplace alors de la mémoire vers le disque, ce qui fait saccader le jeu.`,
      none: "Aucun composant n'est resté longtemps à sa limite. La fréquence d'images était fixée par la limite d'images par seconde ou la synchronisation verticale des options graphiques, ou l'ordinateur avait de la marge.",
      noneMeasured:
        "Aucun composant n'est resté longtemps à sa limite, et aucun long blocage n'a été enregistré.",
      frameLimit: (share, fps) =>
        `Pendant ${share} de l'analyse, le jeu a tourné à ${fps}\u00a0FPS, la limite d'images par seconde fixée dans les options graphiques.`,
      vsync: (share, fps) =>
        `Pendant ${share} de l'analyse, le jeu a tourné aux ${fps}\u00a0FPS de l'écran\u00a0: la synchronisation verticale des options graphiques ne permet pas davantage.`,
      freezes: (count, total, longest) =>
        plural(
          count,
          `L'image s'est figée ${count} fois, pendant ${longest}\u00a0s.`,
          `L'image s'est figée ${count} fois, pendant ${total}\u00a0s au total et ${longest}\u00a0s au plus long.`,
        ),
      slowest: (low, ms) =>
        `Le 1\u00a0% d'images les plus lentes a tourné à ${low}\u00a0FPS\u00a0; l'image la plus lente a pris ${ms}\u00a0ms.`,
      fixedTest: (average, low) =>
        `Le test fixe a atteint ${average}\u00a0FPS en moyenne\u00a0; le 1\u00a0% d'images les plus lentes a tourné à ${low}\u00a0FPS.`,
      fixedBefore: (average, when) =>
        `Le test fixe précédent au même endroit, ${when}, avait atteint ${average}\u00a0FPS en moyenne.`,
      renderProcessor: (share) =>
        `Pendant ${share} de l'analyse, le thread de rendu du jeu a occupé un cœur du processeur à plein\u00a0: le jeu attendait le processeur.`,
      renderThreadAverage: (average) =>
        `Le thread de rendu du jeu a occupé en moyenne ${average} d'un cœur du processeur.`,
      renderProcessorOrGraphics: (share) =>
        `Pendant ${share} de l'analyse, le thread de rendu du jeu a occupé un cœur du processeur à plein. Cet ordinateur n'indique pas la charge de sa carte graphique, et une carte graphique très sollicitée produit le même effet du point de vue du processeur.`,
      frameRate: (average, lowest) =>
        `La fréquence d'images a été en moyenne de ${average}\u00a0FPS\u00a0; les 2 secondes les plus lentes ont tourné à ${lowest}\u00a0FPS.`,
    },
    freezeCauses: {
      memory: "mémoire de l'ordinateur saturée",
      paused: 'ordinateur en veille ou en pause',
      'garbage-collection': 'nettoyage de la mémoire par Java',
      window: 'système de fenêtres',
      'graphics-driver': 'pilote graphique',
      waiting: "attente d'une autre tâche",
      loading: 'chargement du monde',
      game: 'code du jeu',
    },
    freezeWhy: {
      memory:
        "L'ordinateur n'avait presque plus de mémoire libre et en a déplacé vers le disque. Fermer les autres programmes en laisse plus au jeu.",
      paused:
        "L'ordinateur entier s'est arrêté, comme lors d'une mise en veille. Les réglages d'alimentation du système déterminent quand elle a lieu.",
      'garbage-collection':
        'La plus grande partie de ce temps a été consacrée au nettoyage de la mémoire du jeu par Java.',
      window:
        "Pendant la plus grande partie de ce temps, le jeu attendait le système de fenêtres, comme lorsqu'une fenêtre est déplacée ou qu'un écran change.",
      'graphics-driver':
        'Pendant la plus grande partie de ce temps, le jeu attendait le pilote graphique. Un pilote plus récent du fabricant de la carte graphique peut aider.',
      waiting:
        'Pendant la plus grande partie de ce temps, le jeu attendait une autre de ses propres tâches.',
      loading: 'Pendant la plus grande partie de ce temps, le jeu chargeait le monde.',
      game: 'Pendant la plus grande partie de ce temps, le jeu était occupé par son propre code.',
    },
    freezeMod: (mod) => `Mod le plus probablement en cause\u00a0: ${mod}.`,
    freezes: 'Blocages',
    freezesTotal: (count, seconds) =>
      plural(count, `${count}, ${seconds}\u00a0s`, `${count}, ${seconds}\u00a0s au total`),
    noFreezes: 'Aucun',
    freezeLength: (seconds) => `${seconds}\u00a0s`,
    found: {
      title: 'Également constaté',
      freezes: (count, total, cause) =>
        plural(
          count,
          `${count} blocage de ${total}\u00a0s, cause\u00a0: ${cause}`,
          `${count} blocages, ${total}\u00a0s au total, cause principale\u00a0: ${cause}`,
        ),
      slow: (seconds) =>
        `${seconds}\u00a0s bien en dessous de la fréquence d'images habituelle, sans aucun composant à sa limite`,
      slowPart: (seconds, part) =>
        `${seconds}\u00a0s bien en dessous de la fréquence d'images habituelle, cause principale\u00a0: ${part}`,
      slowParts: {
        processor: 'processeur',
        graphics: 'carte graphique',
        'computer-memory': "mémoire de l'ordinateur",
        'garbage-collection': 'nettoyage de la mémoire par Java',
      },
      memoryLeft: (gb) => `Mémoire libre de l'ordinateur descendue à ${gb}\u00a0Go`,
      strongerCard: (used, other) =>
        `Le jeu utilise ${used}, et non ${other}. Les réglages graphiques du système déterminent la carte utilisée par chaque programme.`,
      battery:
        "L'ordinateur fonctionnait sur batterie, ce qui ralentit le processeur et la carte graphique",
      clock: (percent) =>
        `Processeur descendu à ${percent} de sa vitesse nominale en charge\u00a0: chaleur ou mode d'économie d'énergie`,
      serverTick: (ms) =>
        `Ticks du serveur jusqu'à ${ms}\u00a0ms en moyenne\u00a0: au-delà de 50\u00a0ms, le monde lui-même ralentit`,
    },
    fixLevel: {
      low: "Le niveau graphique Bas réduit la distance d'affichage à 6 tronçons et désactive les nuages, les ombres et l'éclairage doux, ce qui allège le travail de chaque image.",
      medium:
        "Le niveau graphique Moyen réduit la distance d'affichage à 10 tronçons et affiche des nuages plats, ce qui allège le travail de chaque image.",
      high: 'Le niveau graphique Élevé affiche davantage à chaque image.',
    },
    fixClose: "Fermer d'abord le jeu\u00a0: le changement prend effet à son prochain lancement.",
    alreadyLow:
      'Le niveau graphique est déjà Bas. Fermer les autres programmes qui utilisent le processeur ou la carte graphique laisse davantage de ressources au jeu.',
    shaders: [
      'Si les shaders sont activés, les désactiver en jeu est le plus efficace. La touche figure sur la page ',
      { page: 'controls', text: 'Contrôles' },
      '.',
    ],
    memoryHas: (gameGb, computerGb) =>
      `Le jeu dispose de ${go(gameGb)} sur les ${go(computerGb)} de cet ordinateur.`,
    memoryLeaves: (gb) =>
      `Avec ${go(gb)}, il reste davantage de mémoire pour le système et les autres programmes.`,
    memoryFull: (gameGb) =>
      `Le jeu a utilisé presque la totalité de ses ${go(gameGb)}\u00a0: Java a donc dû nettoyer souvent la mémoire.`,
    memoryMore: (gb) => `${go(gb)} conviennent à cet ordinateur et laissent plus de place à Java.`,
    closePrograms:
      'Fermer les autres programmes, comme un navigateur web, laisse plus de mémoire au jeu.',
    apply: (level) => `Appliquer le niveau ${level}`,
    giveMemory: (gb) => `Attribuer ${go(gb)} au jeu`,
    applied: 'Enregistré. Prend effet au prochain lancement du jeu.',
    newCheck: 'Nouvelle analyse',
    readings: 'Relevés',
    readingsCount: (minutes, seconds) =>
      plural(seconds, `${minutes}, chaque seconde`, `${minutes}, toutes les ${seconds} secondes`),
    lengthSeconds: (minutes, seconds) => `${minutes}\u00a0min ${seconds}\u00a0s`,
    average: (average, peak) => `moyenne ${average}, pic ${peak}`,
    at: (time, value) => `à ${time}\u00a0: ${value}`,
    noFigures: 'aucune valeur du jeu',
    gaps: {
      'not-focused': 'jeu en arrière-plan',
      'screen-open': 'menu ouvert',
      'no-world': "hors d'un monde",
    },
    saveReport: 'Enregistrer le rapport',
    saving: 'Enregistrement',
    saved: {
      desktop: 'Enregistré sur le Bureau\u00a0:',
      downloads: 'Enregistré dans Téléchargements\u00a0:',
    },
    showReport: 'Afficher dans le dossier',
    separator: ', ',
    sentences: (parts) => parts.join(' '),
    foot: (span, facts) => `${span}. ${facts}.`,
    span: (from, to) => `${from} jusqu'à ${to}`,
    pack: (version) => `CosmioCraft ${version}`,
    level: (level) => `niveau graphique ${level}`,
    customLevel: 'options graphiques personnalisées',
    memoryOf: (gameGb, computerGb) => `${go(gameGb)} sur ${go(computerGb)}`,
    computerMemoryOnly: (gb) => `${go(gb)} de mémoire`,
    threads: (n) => plural(n, `${n} thread de processeur`, `${n} threads de processeur`),
    endedEarly: 'arrêtée avant la fin',
    renderDistance: (chunks) =>
      plural(
        chunks,
        `distance d'affichage de ${chunks} tronçon`,
        `distance d'affichage de ${chunks} tronçons`,
      ),
    cap: {
      limit: (fps) => `limite de ${fps}\u00a0FPS`,
      vsync: (fps) => `synchronisation verticale à ${fps}\u00a0FPS`,
    },
    noCap: "aucune limite d'images par seconde",
    shadersOn: 'shaders activés',
    earlier: 'Analyses précédentes',
    show: 'Afficher',
    view: 'Affichage',
    views: { sessions: 'Sessions de jeu', check: 'Analyse des performances' },
    sessions: {
      failed: "Les sessions de jeu n'ont pas pu être lues.",
      title: 'Sessions récentes',
      note: "Les chiffres d'images ne comptent que le temps passé dans un monde, avec la fenêtre du jeu au premier plan et aucun menu ouvert. La mémoire est le tas Java.",
      empty:
        "Aucune session de jeu enregistrée pour l'instant. Le mod CosmioCraft du pack enregistre chaque session, du lancement du jeu à sa fermeture.",
      columns: {
        session: 'Session',
        fps: 'FPS moyens',
        low: 'FPS 1\u00a0% les plus bas',
        slowest: 'Image la plus lente',
        freezes: 'Blocages',
        memory: 'Pic de mémoire',
        join: 'Temps de connexion',
        tick: 'Tick du serveur',
      },
      length: (hours, minutes) =>
        hours === 0
          ? minutes === 0
            ? 'moins de 1\u00a0min'
            : `${minutes}\u00a0min`
          : `${hours}\u00a0h ${minutes}\u00a0min`,
      saveNewest: 'Enregistrer la dernière session',
      running: 'En cours',
      stopped: (place) => `Arrêtée ${place}`,
      stoppedUnknown: "Ne s'est pas fermée normalement",
      ms: (ms) => `${ms}\u00a0ms`,
      seconds: (seconds) => `${seconds}\u00a0s`,
      gbOf: (used, max) => `${used} sur ${max}\u00a0Go`,
      freezes: (count, seconds) => (count === 0 ? '0' : `${count} (${seconds}\u00a0s)`),
    },
    live: {
      waiting: 'Les chiffres du jeu apparaissent une fois son chargement terminé.',
      withoutMod:
        "Le jeu en cours n'envoie aucun chiffre\u00a0: il tourne sans le mod CosmioCraft du pack.",
      slowest: (fps, ms) => `${fps}\u00a0FPS, image la plus lente ${ms}\u00a0ms`,
      ago: (time, value) => `il y a ${time}\u00a0: ${value}`,
      noFrames: 'Aucune image comptée',
      gameMemory: 'Mémoire du jeu',
      renderThread: 'Thread de rendu',
      ofCore: (percent) => `${percent} d'un cœur`,
      processor: 'Processeur',
      ofAll: (percent) => `${percent} de tous les cœurs`,
      serverTick: 'Tick du serveur',
      notCounted: {
        'not-focused':
          'Les images ne sont pas comptées tant que la fenêtre du jeu est en arrière-plan.',
        'screen-open': "Les images ne sont pas comptées tant qu'un menu ou un écran est ouvert.",
        'no-world': 'Les images ne sont comptées que dans un monde.',
      },
    },
    back: 'Retour',
  },

  server: {
    heading: 'Serveur',
    askAddress: "Saisir l'adresse du serveur. L'administrateur du serveur la fournit.",
    addressLabel: 'Adresse du serveur',
    save: 'Enregistrer',
    cancel: 'Annuler',
    change: 'Modifier',
    checkAgain: 'Vérifier à nouveau',
    checking: 'Vérification',
    invalid: 'Adresse de serveur non valide. Exemples\u00a0: play.example.com, 203.0.113.5:25565.',
    saveFailed: "L'adresse n'a pas pu être enregistrée. Réessayer.",
    checkFailed: "L'état du serveur n'a pas pu être vérifié. Réessayer.",
    online: (n) =>
      n === 0
        ? 'En ligne, aucun joueur'
        : plural(n, `En ligne, ${n} joueur`, `En ligne, ${n} joueurs`),
    morePlayers: (n) => plural(n, `et ${n} autre`, `et ${n} autres`),
    problem: {
      'not-found':
        "L'adresse ne mène à aucun serveur. Vérifier qu'elle ne contient pas de faute de frappe.",
      'no-answer': 'Aucune réponse. Le serveur est peut-être en train de redémarrer.',
      refused: "Hors ligne. L'hôte est joignable, mais le serveur ne tourne pas.",
      'bad-reply': "L'adresse a répondu, mais pas comme un serveur Minecraft.",
    },
    maintenance: "En maintenance. La connexion peut échouer jusqu'à la fin.",
    restart: (when) => `Redémarrage prévu\u00a0: ${when}`,
    day: (day) => `Jour ${day} dans le monde`,
    voice: {
      checking: 'Chat vocal\u00a0: vérification',
      failed: "Chat vocal\u00a0: les réglages n'ont pas pu être lus.",
      notInstalled: "Chat vocal\u00a0: Simple Voice Chat n'est pas installé.",
      disabled: 'Chat vocal\u00a0: désactivé dans ses réglages.',
      connected: 'Chat vocal\u00a0: connecté lors de la dernière session de jeu.',
      noAnswer: 'Chat vocal\u00a0: aucune réponse du serveur lors de la dernière session de jeu.',
      noAnswerHint:
        "Cela signifie généralement que le port UDP vocal du serveur est fermé. Seul l'administrateur du serveur peut l'ouvrir.",
      notTried: 'Chat vocal\u00a0: aucune connexion lors de la dernière session de jeu.',
      pushToTalk: (key) => `Appuyer pour parler\u00a0: ${key}`,
      noKey: 'Appuyer pour parler\u00a0: aucune touche assignée',
      voiceActivated: 'Activation vocale',
    },
  },
};
