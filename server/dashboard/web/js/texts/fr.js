// The dashboard's texts in French (France). Every language file in this folder has the same keys and the same
// functions; i18n.js loads one. Dates, times, durations and "3 hours ago" come from the browser's Intl, in the page's
// locale.
// Wording: short, neutral and technical, without addressing the reader; labels over sentences.
// Counts arrive as numbers: each language formats them and picks its plural forms (0 and 1 are singular in French).
// Typography, as the CosmioCraft app: a no-break space (U+00A0) before : ; ? and inside « », and between a number and
// its unit. Player names come in as they are, so sentences avoid "de" right before a name (no "de Alex").
// Glossary (game terms as Minecraft's fr_fr says them; the rest as the CosmioCraft app says them):
//   whitelist: la liste blanche. operator: l'opérateur. ban: bannir, le bannissement; unban: lever le bannissement.
//   kick: expulser. advancement, challenge, goal: le progrès (réalisé), le défi (accompli), l'objectif (atteint).
//   chat: le tchat. mobs: créatures. Overworld, Nether, End: Surface, Nether, End. party: l'équipe (FTB Teams).
//   backup: la sauvegarde, sauvegarder; the world's own save: l'enregistrement. crash: le plantage; crash report: le
//   rapport de plantage. pack: le pack. update: mettre à jour, la mise à jour. server folder: le dossier du serveur.
//   The repair tool: « Vérifier et réparer ». The CosmioCraft app: l'application CosmioCraft.
//   Fell behind (lag): prendre du retard. Needs attention: À traiter. Logbook: Journal de bord. Health: État.
//   Instructions use the infinitive ("exécuter"), never "vous".

const plural = (n, forms) => forms[new Intl.PluralRules('fr').select(n)] ?? forms.other;
const num = (n) => new Intl.NumberFormat('fr').format(n);
const list = (items) => new Intl.ListFormat('fr', { type: 'conjunction' }).format(items);

export default {
  languageName: 'Français',
  /** For numbers, dates and lists, by Intl. */
  locale: 'fr',

  app: {
    title: 'Tableau de bord du serveur',
    loading: 'Chargement…',
    unreachable: 'Le tableau de bord ne répond pas. Il est peut-être en cours de redémarrage.',
    httpError: (status) => `Le tableau de bord a renvoyé le code HTTP ${status}.`,
  },

  login: {
    password: 'Mot de passe',
    signIn: 'Se connecter',
    noPassword:
      "Aucun mot de passe n'est défini pour le tableau de bord. Sur le serveur, dans le dossier du serveur, exécuter\u00a0:",
    noPasswordRoot:
      "Aucun mot de passe n'est défini pour le tableau de bord. Sur le serveur, en tant que root, exécuter\u00a0:",
    reload: 'Recharger ensuite cette page.',
  },

  nav: {
    label: 'Pages',
    logbook: 'Journal de bord',
    players: 'Joueurs',
    console: 'Console',
    world: 'Monde',
    health: 'État',
    server: 'Serveur',
    attention: (n) => `${num(n)} ${plural(n, { one: 'point', other: 'points' })} à traiter`,
    language: 'Langue',
    signOut: 'Se déconnecter',
  },

  state: {
    running: 'En marche',
    starting: 'Démarrage',
    stopping: 'Arrêt en cours',
    stopped: 'Arrêté',
    failed: 'Arrêté après un échec',
    checking: 'Vérification…',
    unreachable: 'Le tableau de bord ne répond pas',
  },

  common: {
    cancel: 'Annuler',
    retry: 'Réessayer',
    refresh: 'Actualiser',
    viewReport: 'Afficher le rapport',
    hideReport: 'Masquer le rapport',
    reasonPlaceholder: 'Raison (facultative)',
    reason: 'Raison',
    serverReply: 'Réponse du serveur',
    times: (n) => `${num(n)}\u00a0fois`,
    attempts: (n) => `${num(n)} ${plural(n, { one: 'tentative', other: 'tentatives' })}`,
    players: (n) => `${num(n)} ${plural(n, { one: 'joueur', other: 'joueurs' })}`,
    list,
  },

  dimensions: {
    'minecraft:overworld': 'Surface',
    'minecraft:the_nether': 'Nether',
    'minecraft:the_end': 'End',
    'aether:the_aether': 'Aether',
    'deeperdarker:otherside': 'Otherside',
    'northstar:earth_orbit': 'Orbite terrestre',
    'northstar:moon': 'Lune',
    'northstar:mars': 'Mars',
    'northstar:mars_orbit': 'Orbite de Mars',
    'northstar:mercury': 'Mercure',
    'northstar:mercury_orbit': 'Orbite de Mercure',
    'northstar:venus': 'Vénus',
    'northstar:venus_orbit': 'Orbite de Vénus',
  },

  control: {
    start: 'Démarrer',
    stop: 'Arrêter',
    restart: 'Redémarrer',
    cancel: 'Annuler',
    confirmStop: 'Arrêter le serveur\u00a0?',
    confirmRestart: 'Redémarrer le serveur\u00a0?',
    warning: (seconds) =>
      `Les joueurs sont prévenus dans le tchat ${num(seconds)}\u00a0${plural(seconds, { one: 'seconde', other: 'secondes' })} avant.`,
    noStartAgain: 'Le tableau de bord ne pourra pas relancer ce serveur.',
    stoppingIn: (seconds) => `Arrêt dans ${num(seconds)}\u00a0s`,
    restartingIn: (seconds) => `Redémarrage dans ${num(seconds)}\u00a0s`,
    starting: 'Démarrage…',
    stopping: 'Arrêt…',
    restarting: 'Redémarrage…',
    updating: "Une mise à jour du serveur est en cours. Le démarrage, l'arrêt, le redémarrage et les sauvegardes attendent qu'elle soit terminée.",
    failed: 'Le dernier démarrage, arrêt ou redémarrage a échoué\u00a0:',
    // Sent to the game's chat before a stop or restart. {seconds} is replaced with the number.
    notices: {
      stopSoon: 'Arrêt du serveur dans {seconds} secondes.',
      restartSoon: 'Redémarrage du serveur dans {seconds} secondes.',
      stopCancelled: 'Arrêt du serveur annulé.',
      restartCancelled: 'Redémarrage du serveur annulé.',
    },
  },

  logbook: {
    title: 'Journal de bord',
    upSince: (when) => `En marche depuis ${when}`,
    downSince: (when) => `Arrêté depuis ${when}`,
    slots: (count, max) => `${num(count)} ${plural(count, { one: 'joueur', other: 'joueurs' })} en ligne sur ${num(max)}`,
    backingUp: 'Sauvegarde en cours',
    nextBackup: (when) => `Prochaine sauvegarde\u00a0: ${when}`,

    needs: 'À traiter',
    needsNone: 'Rien à traiter.',
    online: 'En ligne',
    onlineNone: 'Aucun joueur en ligne.',
    serverStopped: 'Le serveur est arrêté.',
    events: 'Événements',
    chat: 'Tchat',
    eventsNone:
      "Aucun événement pour l'instant. Les démarrages, arrêts, arrivées, départs et connexions refusées sont enregistrés ici.",
    earlier: 'Charger les jours précédents',
    noEarlier: 'Aucun événement antérieur.',

    // What needs attention: a title, then details.
    refused: {
      whitelist: (name) => `Un client a utilisé le nom ${name}, qui n'est pas sur la liste blanche`,
      neoforge: (name) => `Un client sans NeoForge a utilisé le nom ${name}`,
      mods: (name) => `Un client avec d'autres mods a utilisé le nom ${name}`,
      version: (name) => `Un client avec une autre version de Minecraft a utilisé le nom ${name}`,
      banned: (name) => `Un client a utilisé le nom banni ${name}`,
      verify: (name) => `Un client a utilisé le nom ${name} sans compte vérifié`,
      other: (name) => `Connexion refusée pour un client utilisant le nom ${name}`,
    },
    from: (addresses) => `Provenance\u00a0: ${addresses}.`,
    address: (address, notes) => (notes.length ? `${address} (${notes.join(', ')})` : address),
    joinedFrom: "ce nom s'est déjà connecté depuis cette adresse",
    neoforgeDetail:
      "Le jeu a été lancé sans NeoForge. Il doit être lancé avec le profil CosmioCraft\u00a0; l'outil «\u00a0Vérifier et réparer\u00a0» de l'application CosmioCraft rétablit un profil manquant.",
    modsDetail: (message) =>
      `Message du client\u00a0: «\u00a0${message}\u00a0». Une mise à jour ou une réparation du pack dans l'application CosmioCraft aligne les mods sur ceux du serveur.`,
    serverMessage: (message) => `Message du serveur\u00a0: «\u00a0${message}\u00a0»`,
    verifyDetail:
      "Les serveurs de session de Mojang n'ont pas vérifié le compte\u00a0: soit ils sont indisponibles, soit un joueur hors ligne utilise le nom d'un compte Microsoft. Un tel joueur peut être ajouté comme joueur hors ligne.",
    addToWhitelist: (name) => `Ajouter ${name} à la liste blanche`,
    attemptFrom: (address) => `Dernière tentative depuis ${address}.`,
    attemptNoAddress: "Le journal ne donne pas d'adresse pour la tentative.",
    offlineWarning: "Un nom hors ligne sur la liste blanche appartient à qui l'enregistre en premier auprès d'EasyAuth.",
    // A name's account type on this server, from the UUID the game's lists hold for it.
    profileLine: {
      microsoft: 'Compte Microsoft sur ce serveur.',
      none: 'Compte hors ligne sur ce serveur.',
      unknown: 'Compte de type inconnu sur ce serveur.',
      missing: 'Aucun compte sur ce serveur.',
    },
    newAddress: (name) => `Tentative de connexion sous le nom ${name} depuis une adresse jamais vue pour ce nom`,
    newAddressJoins: (n) =>
      `${num(n)} ${plural(n, { one: 'connexion a rejoint', other: 'connexions ont rejoint' })} la partie.`,
    newAddressRefused: (reasons) => `Refus : ${reasons}.`,
    unban: 'Lever le bannissement',
    down: "Le serveur s'est arrêté de manière inattendue",
    downDetail:
      'Le plus souvent un plantage ou une coupure de courant. Les dernières lignes du journal sont sur la page Console.',
    crash: (when, description) => `Plantage du serveur (${when})${description ? `\u00a0: ${description}` : ''}`,
    crashMods: (mods) => `Mods cités dans le rapport\u00a0: ${list(mods)}.`,
    lag: (times, seconds) =>
      `Le serveur a pris du retard ${times} au cours de la dernière heure, jusqu'à ${seconds}\u00a0s`,
    lagDetail: (start, stop) =>
      `Le retard se voit en jeu\u00a0: des blocs réapparaissent, des créatures sautent. Pour en trouver la cause, exécuter ${start} sur la page Console, puis ${stop} quelques minutes plus tard.`,
    disk: (free, total) => `Espace disque faible\u00a0: ${free} libres sur ${total}`,
    diskDetail:
      'Le monde et ses sauvegardes ont besoin de place pour grandir. Les anciennes sauvegardes et les rapports de plantage sont les premiers fichiers à déplacer hors du serveur.',
    backupFailed: 'La dernière sauvegarde du monde a échoué',
    backupOld: (ago) => `Dernière sauvegarde du monde\u00a0: ${ago}`,
    backupNone: "Aucune sauvegarde du monde pour l'instant",
    backupDetail: 'Le tableau de bord sauvegarde le monde à intervalles réguliers pendant que le serveur tourne.',
    backUpNow: 'Sauvegarder maintenant',
    backupStarted: 'Sauvegarde lancée. Elle apparaîtra sur la page Monde une fois terminée.',
    update: (latest, installed) => `CosmioCraft ${latest} est disponible (version installée\u00a0: ${installed})`,
    updateDetail: (command) =>
      `Mettre à jour le serveur avec ${command}\u00a0; les joueurs mettent ensuite à jour dans l'application CosmioCraft. Les notes de version sont sur la page État.`,
    rcon: 'RCON est désactivé',
    rconDetail: (command) =>
      `La console et les actions sur les joueurs utilisent RCON. Sur le serveur, dans le dossier du serveur, exécuter ${command}, puis redémarrer le serveur.`,

    // The events list.
    joined: (name) => `${name} a rejoint la partie`,
    left: (name) => `${name} a quitté la partie`,
    leftAfter: (name, duration) => `${name} a quitté la partie après ${duration}`,
    advancement: (name, title) => `${name} a réalisé le progrès ${title}`,
    challenge: (name, title) => `${name} a accompli le défi ${title}`,
    goal: (name, title) => `${name} a atteint l'objectif ${title}`,
    command: (name, command) => `${name} a exécuté ${command}`,
    refusedEvent: (name, reason, address) =>
      `Connexion refusée pour un client utilisant le nom ${name}\u00a0: ${reason}${address ? ` (${address})` : ''}`,
    reasons: {
      whitelist: 'pas sur la liste blanche',
      neoforge: 'NeoForge manquant',
      mods: 'mods non concordants',
      version: 'version de Minecraft non concordante',
      banned: 'banni(e)',
      verify: 'compte non vérifié',
    },
    lagEvent: (seconds) => `Le serveur a pris ${seconds}\u00a0s de retard`,
    lagIn: (seconds, place) => `Le serveur a pris ${seconds}\u00a0s de retard\u00a0; dimension la plus coûteuse\u00a0: ${place}`,
    started: 'Serveur démarré',
    startedIn: (seconds) => `Serveur démarré en ${num(seconds)}\u00a0s`,
    stopped: 'Serveur arrêté',
    stoppedUnexpectedly: 'Arrêt inattendu du serveur',
    crashed: 'Plantage du serveur',
    scanner: (count, addresses) =>
      `${count === 1 ? 'Connexion non Minecraft' : `${num(count)} connexions non Minecraft`}${addresses ? ` depuis ${addresses}` : ''} (scan d'Internet)`,
    andMore: (n) => `${num(n)} ${plural(n, { one: 'autre', other: 'autres' })}`,
    dashboard: {
      added: (name) => `Ajout à la liste blanche\u00a0: ${name}`,
      addedOffline: (name) => `Ajout à la liste blanche comme joueur hors ligne\u00a0: ${name}`,
      removed: (name) => `Retrait de la liste blanche\u00a0: ${name}`,
      op: (name) => `Droits d'opérateur accordés à ${name}`,
      deop: (name) => `Droits d'opérateur retirés à ${name}`,
      kick: (name) => `Expulsion\u00a0: ${name}`,
      ban: (name) => `Bannissement\u00a0: ${name}`,
      pardon: (name) => `Levée du bannissement\u00a0: ${name}`,
      passwordCleared: (name) => `Mot de passe supprimé pour ${name}`,
      backup: (file) => `Sauvegarde du monde créée\u00a0: ${file}`,
      backupFailed: (problem) => `Échec de la sauvegarde du monde\u00a0: ${problem}`,
      started: 'Serveur démarré depuis le tableau de bord',
      stopped: 'Serveur arrêté depuis le tableau de bord',
      restarted: 'Serveur redémarré depuis le tableau de bord',
      signIn: (address) => `Connexion au tableau de bord depuis ${address}`,
      signInFailed: (address) => `Mot de passe du tableau de bord incorrect depuis ${address}`,
      lockout: (address) => `Connexion depuis ${address} bloquée après plusieurs mots de passe incorrects`,
      banIp: (address) => `Adresse ${address} bannie`,
      pardonIp: (address) => `Bannissement de l'adresse ${address} levé`,
      motd: 'Message de la liste des serveurs modifié',
      icon: 'Icône de la liste des serveurs remplacée',
      historyStart: (when) => `Début de l'historique fixé\u00a0: ${when}`,
      historyCleared: "Début de l'historique supprimé",
      sessionEnded: 'Session connectée fermée',
      sessionsEnded: (n) =>
        `${plural(n, { one: 'Autre session connectée fermée', other: 'Autres sessions connectées fermées' })}\u00a0: ${num(n)}`,
      tracking: 'Mesure des entités effectuée',
      certificate: (reason) =>
        reason === 'new'
          ? 'Certificat du tableau de bord émis'
          : reason === 'ending'
            ? 'Certificat du tableau de bord renouvelé avant son expiration'
            : 'Certificat du tableau de bord renouvelé pour de nouvelles adresses',
      console: (command) => `Commande de console\u00a0: ${command}`,
      startFailed: (problem) => `Échec du démarrage depuis le tableau de bord\u00a0: ${problem}`,
      stopFailed: (problem) => `Échec de l'arrêt depuis le tableau de bord\u00a0: ${problem}`,
      restartFailed: (problem) => `Échec du redémarrage depuis le tableau de bord\u00a0: ${problem}`,
      stopCancelled: 'Arrêt annulé depuis le tableau de bord',
      restartCancelled: 'Redémarrage annulé depuis le tableau de bord',
      backupKept: 'Sauvegarde marquée à conserver',
      backupUnkept: 'Sauvegarde plus marquée à conserver',
      worldRestore: 'Restauration du monde lancée',
      worldRestored: "Monde restauré depuis une sauvegarde",
      worldSettingsRestored: 'Monde et paramètres restaurés depuis une sauvegarde',
      worldRestoreFailed: "Échec de la restauration du monde ; rien n'a été remplacé",
      worldStartFailed: "Le serveur n'a pas démarré après un changement de monde",
      newWorld: 'Nouveau monde lancé',
      newWorldReady: 'Nouveau monde démarré et vérifié',
      newWorldRetry: 'Nouveau monde : autre graine',
      newWorldKept: 'Nouveau monde conservé',
      newWorldFailed: 'Échec du nouveau monde',
      pregenStart: 'Prégénération lancée',
      pregenPause: 'Prégénération en pause',
      pregenContinue: 'Prégénération reprise',
      pregenCancel: 'Prégénération annulée',
    },
  },

  players: {
    title: 'Joueurs',
    views: { label: 'Vue', whitelist: 'Liste blanche', addresses: 'Adresses' },
    onWhitelist: (n) => `${num(n)} sur la liste blanche`,
    whitelistOff: "Liste blanche désactivée\u00a0: tout joueur qui a l'adresse peut se connecter",
    onlineNow: (n) => `${num(n)} en ligne`,
    serverStopped: 'Serveur arrêté',

    add: 'Ajouter à la liste blanche',
    name: 'Nom du joueur',
    account: 'Compte',
    microsoft: 'Compte Microsoft',
    offline: 'Hors ligne (EasyAuth)',
    addButton: 'Ajouter',
    nameRule: 'Un nom Minecraft compte de 3 à 16 lettres, chiffres ou tirets bas.',
    offlineHint: (register, login) =>
      `Les joueurs hors ligne définissent un mot de passe avec ${register} à leur première connexion, puis se connectent avec ${login}.`,

    whitelist: 'Liste blanche',
    whitelistEmpty: 'La liste blanche est vide.',
    columns: { name: 'Nom', status: 'Statut', played: 'Temps de jeu', account: 'Compte', party: 'Équipe' },
    operator: 'opérateur',
    banned: 'banni(e)',
    onlineIn: (place) => `En ligne, ${place}`,
    online: 'En ligne',
    neverJoined: 'Aucune connexion',
    accountMicrosoft: 'Microsoft',
    accountOffline: 'Hors ligne',

    stats: {
      played: 'Temps de jeu',
      distance: 'Distance',
      mobKills: 'Créatures tuées',
      playerKills: 'Joueurs tués',
      deaths: 'Morts',
    },
    noStats: "Aucune statistique pour l'instant.",
    position: 'Position',
    lastPosition: 'Dernière position',
    ban: 'Bannir',
    banEntry: 'Bannissement',
    banReason: (reason) => `Raison\u00a0: ${reason}`,
    banUntil: (until) => `Jusqu'au ${until}`,
    kick: 'Expulser',
    makeOperator: 'Nommer opérateur',
    removeOperator: "Retirer les droits d'opérateur",
    unban: 'Lever le bannissement',
    clearPassword: 'Supprimer le mot de passe',
    remove: 'Retirer de la liste blanche',
    confirmKick: (name) => `Expulser ${name}\u00a0?`,
    confirmBan: (name) => `Bannir ${name}\u00a0?`,
    confirmClear: (name) =>
      `Supprimer le mot de passe du compte ${name}\u00a0? Un nouveau mot de passe se définit avec /register à la prochaine connexion.`,
    confirmRemove: (name) =>
      `Retirer ${name} de la liste blanche\u00a0? La connexion sera impossible jusqu'à un nouvel ajout.`,
    clear: 'Supprimer',
    removeConfirm: 'Retirer',
    stoppedNote: 'Serveur arrêté\u00a0: seul le retrait de la liste blanche est possible.',

    done: {
      'whitelist.added': (name) => `${name} est maintenant sur la liste blanche.`,
      'whitelist.addedOnStart': (name) => `${name} sera sur la liste blanche au démarrage du serveur.`,
      'whitelist.addedOffline': (name) =>
        `${name} est maintenant sur la liste blanche comme joueur hors ligne. Première connexion\u00a0: /register <mot de passe> <mot de passe>.`,
      'whitelist.addedOfflineMarked': (name) =>
        `${name} est maintenant sur la liste blanche comme joueur hors ligne. Un compte Microsoft porte le même nom\u00a0; EasyAuth traite désormais ce nom comme hors ligne. Première connexion\u00a0: /register <mot de passe> <mot de passe>.`,
      'whitelist.addedOfflineOnStart': (name) =>
        `${name} sera sur la liste blanche comme joueur hors ligne au démarrage du serveur.`,
      'whitelist.removed': (name) => `${name} n'est plus sur la liste blanche.`,
      'player.op': (name) => `${name} est maintenant opérateur.`,
      'player.deop': (name) => `${name} n'est plus opérateur.`,
      'player.kick': (name) => `${name} a été expulsé(e).`,
      'player.ban': (name) => `${name} a été banni(e).`,
      'player.pardon': (name) => `${name} n'est plus banni(e).`,
      'player.passwordCleared': (name) =>
        `Mot de passe supprimé pour ${name}. Le nouveau mot de passe se définit avec /register.`,
      'address.banned': (address) => `${address} bannie. Le jeu refuse toute connexion depuis cette adresse.`,
      'address.pardoned': (address) => `Bannissement de ${address} levé.`,
    },

    // The address view: the names and addresses of the log's connection attempts, the attempts, and the bans. The
    // log shows only the name a client gave: the texts say what a client did, never who it was.
    addressView: {
      names: 'Noms',
      addresses: 'Adresses',
      attempts: 'Tentatives',
      bans: 'Bannissements',
      span: (names, addresses) =>
        `${num(names)} ${plural(names, { one: 'nom', other: 'noms' })} depuis ${num(addresses)} ${plural(addresses, { one: 'adresse', other: 'adresses' })} dans le journal`,
      showAll: 'Tout afficher',
      showAttempts: 'Afficher les tentatives',
      hint: "Choisir un nom ou une adresse restreint l'autre liste.",
      namesEmpty: 'Aucune tentative de connexion dans le journal pour le moment.',
      addressesEmpty: 'Aucune adresse dans le journal pour le moment.',
      attemptsEmpty: 'Aucune tentative de connexion dans le journal pour le moment.',
      noNamesFrom: 'Aucun nom depuis cette adresse, seulement des connexions non Minecraft.',
      noAddressesFor: 'Le journal ne donne aucune adresse pour ce nom.',
      noAttempts: 'Aucune tentative correspondante.',
      notInLog: 'Absent du journal.',
      flaggedMark: 'Adresse jamais vue pour ce nom',
      nameLine: (profile, attempts, joins) =>
        `${num(attempts)} ${plural(attempts, { one: 'tentative', other: 'tentatives' })}, ${num(joins)} ${plural(joins, { one: 'connexion réussie', other: 'connexions réussies' })} ; ${profile}`,
      fromThisAddress: (attempts, joins) =>
        `Depuis cette adresse : ${num(attempts)} ${plural(attempts, { one: 'tentative', other: 'tentatives' })}, ${num(joins)} ${plural(joins, { one: 'connexion réussie', other: 'connexions réussies' })}`,
      asThisName: (attempts, joins) =>
        `Sous ce nom : ${num(attempts)} ${plural(attempts, { one: 'tentative', other: 'tentatives' })}, ${num(joins)} ${plural(joins, { one: 'connexion réussie', other: 'connexions réussies' })}`,
      moreNames: (n) => `${num(n)} ${plural(n, { one: 'autre nom', other: 'autres noms' })}`,
      addressLine: (names, attempts) =>
        `${names} ; ${num(attempts)} ${plural(attempts, { one: 'tentative', other: 'tentatives' })}`,
      scansOnly: (n) => `${num(n)} ${plural(n, { one: 'connexion non Minecraft', other: 'connexions non Minecraft' })}`,
      // A name's account type on this server, inside a sentence.
      profiles: {
        microsoft: 'compte Microsoft',
        none: 'compte hors ligne',
        unknown: 'compte de type inconnu',
        missing: 'aucun compte sur ce serveur',
      },
      about: (profile, isNew) => (isNew ? `${profile}, adresse jamais vue pour ce nom` : profile),
      // One attempt. address may be null: the log gives none for some refusals.
      sentence: {
        joined: (address, name, about) =>
          `${address ? `Un client à l'adresse ${address}` : 'Un client'} a utilisé le nom ${name} (${about}) et a rejoint la partie.`,
        refused: (address, name, about, reason) =>
          `${address ? `Un client à l'adresse ${address}` : 'Un client'} a utilisé le nom ${name} (${about}) et a été refusé : ${reason}.`,
        disconnected: (address, name, about) =>
          `${address ? `Un client à l'adresse ${address}` : 'Un client'} a utilisé le nom ${name} (${about}) ; la connexion s'est terminée pendant l'identification.`,
      },
      facts: {
        profile: 'Compte',
        attempts: 'Tentatives',
        joins: 'Connexions réussies',
        refused: 'Refusées',
        ended: "Interrompues à l'identification",
        scans: 'Non Minecraft',
        names: 'Noms utilisés',
        first: 'Première apparition',
        last: 'Dernière apparition',
        joinedFrom: 'Connecté depuis',
      },
      timesFrom: (address, n) => `${address} (${num(n)} fois)`,
      noName: 'Aucun, seulement des connexions non Minecraft',
      ban: "Bannir l'adresse",
      confirmBan: (address, joined) =>
        `Bannir ${address} ? Le jeu refuse alors toute connexion depuis cette adresse, quel que soit le nom, et déconnecte les joueurs connectés depuis celle-ci.${joined.length ? ` Noms déjà connectés depuis cette adresse : ${list(joined)}.` : ''}`,
      ipv6Note: "Les bannissements d'adresse du jeu ne s'appliquent qu'aux adresses IPv4.",
      stoppedNote: 'Serveur arrêté : aucun bannissement ne peut être ajouté ni levé.',
      updatingNote: 'Une mise à jour du serveur est en cours. Les bannissements attendent sa fin.',
      bannedPlayers: 'Joueurs',
      bannedAddresses: 'Adresses',
      bansEmpty: 'Aucun bannissement.',
      banFacts: (created, source, until) =>
        `${created ? `Bannissement : ${created}` : 'Bannissement'}${source ? `, par ${source}` : ''}, ${until ? `jusqu'à ${until}` : 'sans fin'}`,
    },

    former: 'Anciens joueurs',
    formerHint: 'Ont joué sur ce serveur, ne sont plus sur la liste blanche.',
    lastSeen: (ago) => `Dernière connexion\u00a0: ${ago}`,
    addAgain: 'Ajouter à nouveau',

    quests: 'Progression des quêtes',
    questsSize: (quests, chapters) =>
      `${num(quests)} ${plural(quests, { one: 'quête', other: 'quêtes' })} dans ${num(chapters)} ${plural(chapters, { one: 'chapitre', other: 'chapitres' })}`,
    questsShared: 'Les équipes partagent leur progression.',
    noQuestBook: "Ce serveur n'a pas de livre de quêtes.",
    noQuests: "Aucune quête terminée pour l'instant.",
    solo: 'Solo',
    progress: (done, total) => `${num(done)} / ${num(total)}`,
    percentDone: (percent) => `${num(percent)}\u00a0% terminé`,
    byChapter: 'Par chapitre',
  },

  console: {
    title: 'Console',
    filters: 'Afficher',
    all: 'Tout',
    problems: 'Avertissements et erreurs',
    chat: 'Tchat',
    find: 'Filtrer',
    findLabel: 'Filtrer le journal',
    log: 'Journal du serveur',
    lines: (n) => `${num(n)} ${plural(n, { one: 'ligne', other: 'lignes' })}`,
    empty: 'Le journal est vide. Il se remplit au démarrage du serveur.',
    noMatch: (count, query) =>
      count === 1
        ? `La dernière ligne ne contient pas «\u00a0${query}\u00a0».`
        : `Aucune des ${num(count)} dernières lignes ne contient «\u00a0${query}\u00a0».`,
    noProblems: 'Aucun avertissement ni erreur depuis le démarrage du serveur.',
    noChat: 'Aucun message dans le tchat depuis le démarrage du serveur.',
    command: 'Commande',
    placeholder: 'Commande, sans la barre oblique',
    send: 'Envoyer',
    you: 'envoyé',
    noAnswer:
      "Aucune sortie. Beaucoup de commandes n'affichent rien ici\u00a0; leur effet apparaît dans le journal.",
    confirmStop:
      "La commande stop arrête le serveur immédiatement, sans prévenir les joueurs. Le bouton Arrêter de la page Journal de bord leur laisse un délai d'avertissement.",
    stopNow: 'Arrêter maintenant',
    rconOff: (command) =>
      `Les commandes nécessitent RCON, qui est désactivé. Sur le serveur, dans le dossier du serveur, exécuter ${command}, puis redémarrer le serveur.`,
    stopped: "Le serveur est arrêté. Les commandes sont disponibles pendant qu'il tourne.",
  },

  world: {
    title: 'Monde',
    facts: 'Le monde',
    backUpNow: 'Sauvegarder maintenant',
    backingUp: 'Sauvegarde en cours…',
    schedule: (hours, keep) =>
      `Sauvegardes ${hours === 1 ? 'toutes les heures' : `toutes les ${num(hours)} h`} pendant que le serveur tourne, ${plural(keep, { one: `${num(keep)} conservée`, other: `les ${num(keep)} plus récentes conservées` })}`,
    next: (when) => `Prochaine sauvegarde : ${when}`,
    scheduleOff: (setting, file) => `Les sauvegardes planifiées sont désactivées (${setting} dans ${file}).`,
    busy: "Sauvegarde en cours. Le serveur continue de tourner ; l'enregistrement du monde est suspendu jusqu'à la fin de la copie.",
    failed: (problem) => `La dernière sauvegarde a échoué : ${problem}`,

    // The world's facts, from its level.dat.
    seed: 'Graine',
    spawn: "Point d'apparition",
    folder: 'Dossier',
    minecraft: (version) => `Minecraft ${version}`,
    difficulty: { peaceful: 'Paisible', easy: 'Facile', normal: 'Normale', hard: 'Difficile' },
    locked: 'verrouillée',
    hardcore: 'Hardcore',
    lastPlayed: (ago) => `Dernière partie ${ago}`,
    onDisk: (size) => `${size} sur le disque`,
    measuring: 'Taille en cours de mesure',
    noWorld: (folder) => `Pas encore de dossier de monde nommé ${folder}. Le serveur le crée à son prochain démarrage.`,
    noLevel: (folder) => `Le dossier de monde ${folder} n'a pas de level.dat lisible.`,
    noCurrent: 'Aucun monde actuel avec lequel comparer.',
    checkSpawn: "Vérifier les biomes autour du point d'apparition",

    // Backups, by the world they hold.
    thisWorld: 'Sauvegardes de ce monde',
    thisEmpty: "Aucune sauvegarde de ce monde pour l'instant.",
    otherWorlds: 'Autres sauvegardes',
    otherEmpty: "Aucune sauvegarde d'autres mondes.",
    readingNote: "Lecture du monde contenu dans les sauvegardes sans étiquette. Chacune rejoint sa liste une fois lue.",
    columns: { made: 'Création', seed: 'Graine', world: 'Monde', by: 'Faite par', size: 'Taille', rule: 'Règle', value: 'Valeur' },
    by: { dashboard: 'Tableau de bord', updater: 'Programme de mise à jour' },
    kept: 'conservée',
    keep: 'Conserver',
    unkeep: 'Ne plus conserver',
    keepHint: (setting) =>
      `Le tableau de bord supprime ses propres sauvegardes selon leur nombre (${setting}) et ignore celles conservées. Le nettoyage du programme de mise à jour et les autres outils ne tiennent pas compte de la marque.`,
    download: 'Télécharger',
    fromOther: (name, seed) => `D'un autre monde : ${name}, graine ${seed}`,
    reasons: {
      seed: 'autre graine',
      id: 'même graine, autre monde',
      later: 'même graine, joué plus longtemps que ce monde',
      noWorld: 'aucun monde actuel',
    },
    reading: 'Lecture du monde contenu…',
    noArchive: 'Aucune copie du monde dans cette sauvegarde de mise à jour',
    noWorldInside: "Aucun monde à l'intérieur",
    unreadable: (problem) => `Illisible : ${problem}`,
    fields: { world: 'Monde', version: 'Version', lastPlayed: 'Dernière partie', folder: 'Dossier dans la sauvegarde', file: 'Fichier' },
    keptLong: 'Conservée, donc exclue du nettoyage',

    // Restoring.
    restoreSteps:
      "La restauration arrête le serveur, sauvegarde le monde actuel et conserve cette sauvegarde, vérifie et décompresse celle-ci, met son monde en place, puis redémarre le serveur s'il tournait.",
    restoreOther: (name, seed) => `Cette sauvegarde contient un autre monde : ${name}, graine ${seed}.`,
    withSettings: 'Restaurer aussi server.properties, la liste blanche, les opérateurs, les bannissements et les comptes EasyAuth',
    settingsWarning:
      "Ces fichiers remplacent les actuels : les joueurs ajoutés, retirés ou bannis depuis cette sauvegarde reviennent à leur état d'alors.",
    confirmLabel: (name) => `Nom de la sauvegarde, saisi pour confirmer : ${name}`,
    restoreButton: 'Restaurer',
    byHand: 'Restaurer à la main',
    byHandRoot: (folder, account) =>
      `En tant que root, dans ${folder}. runuser laisse les fichiers au compte du serveur, ${account}.`,
    byHandUser: (folder) => `Dans ${folder}, avec le compte qui exécute le serveur.`,
    handStop: (command) => `Arrêter le serveur : ${command}`,
    handStopPlain: 'Arrêter le serveur.',
    handAside: (command) => `Mettre le monde actuel de côté : ${command}`,
    handExtract: (command) => `Extraire le monde de la sauvegarde : ${command}`,
    handRename: (command) => `Lui donner le nom du dossier du monde : ${command}`,
    handStart: (command) => `Démarrer le serveur et vérifier le monde : ${command}`,
    handStartPlain: 'Démarrer le serveur et vérifier le monde.',
    handDelete: (folder) => `Supprimer ensuite ${folder}.`,
    checksum: (file) => `Chaque sauvegarde du tableau de bord est accompagnée d'un fichier ${file}.`,
    checksumWindows: (command) => `Pour vérifier une copie téléchargée, la comparer avec ${command}.`,
    checksumUnix: (command) => `Pour en vérifier une, exécuter ${command} dans son dossier.`,

    // The job under way.
    jobs: { restore: 'Restauration', newWorld: 'Nouveau monde', check: "Biomes autour du point d'apparition" },
    close: 'Fermer',
    stepStates: { doing: 'En cours', done: 'Terminé', failed: 'Échec', skipped: 'Ignoré' },
    steps: {
      stop: 'Arrêter le serveur',
      backup: 'Sauvegarder le monde actuel',
      verify: 'Vérifier la sauvegarde',
      unpack: 'Décompresser la sauvegarde',
      swap: 'Mettre le monde en place',
      settings: 'Mettre les paramètres en place',
      start: 'Démarrer le serveur',
      up: 'Attendre la fin du démarrage du serveur',
      aside: "Mettre de côté l'ancien dossier du monde",
      properties: 'Écrire la graine et le nom du niveau',
      spawn: "Définir le point d'apparition",
      rules: 'Définir les règles du jeu',
      save: 'Enregistrer le monde',
      identity: 'Lire le nouveau monde',
      check: "Vérifier les biomes autour du point d'apparition",
      remove: "Supprimer le monde d'essai",
    },
    skipped: { noWorld: 'aucun monde actuel' },
    setAside: (folder) => `le dossier qui s'y trouvait s'appelle maintenant ${folder}`,
    jobDone: { restore: 'Monde restauré.', newWorld: 'Nouveau monde conservé.', check: 'Biomes vérifiés.' },
    clean: "Aucun des biomes indésirables au point d'apparition ni aux quatre points autour.",
    notClean: "Biomes indésirables près du point d'apparition.",
    points: { spawn: "Point d'apparition", northWest: 'Nord-ouest', northEast: 'Nord-est', southWest: 'Sud-ouest', southEast: 'Sud-est' },
    noneFound: 'aucun',
    unknownTags: (tags) => `Inconnus du jeu, donc non vérifiés : ${tags}`,
    checked: (tags) =>
      `Vérifié avec execute if biome au point d'apparition et aux quatre coins à 12 blocs, pour : ${tags}`,
    trialWorld: (level, seed) => `Le nouveau monde ${level} est démarré, avec la graine ${seed}.`,
    keepWorld: 'Conserver ce monde',
    tryAnother: 'Essayer une autre graine',
    anotherSeed: 'Graine, vide pour une graine aléatoire',
    trialNote: "Une autre graine supprime ce monde d'essai et en crée un nouveau. Le monde d'avant reste dans sa sauvegarde conservée.",

    // A new world.
    newWorld: 'Nouveau monde',
    newWorldNote: (folder) =>
      `Le serveur s'arrête, le monde actuel est sauvegardé et cette sauvegarde conservée, et son dossier est mis de côté sous le nom ${folder}-before- suivi de la date. Le serveur démarre ensuite sur le nouveau monde.`,
    seedLabel: 'Graine',
    seedHint: 'La graine actuelle sauf modification. Vide pour une graine aléatoire.',
    levelName: 'Nom du niveau (le dossier du monde)',
    keepSpawn: (position) => `Garder le point d'apparition en ${position}`,
    rulesLabel: 'Règles du jeu',
    unwanted: "Indésirables autour du point d'apparition",
    unwantedHint: 'Biomes ou tags de biomes, séparés par des espaces.',
    makeWorld: 'Créer le nouveau monde',
    confirmNew: 'Remplacer le monde actuel ?',

    // Pregeneration with Chunky.
    pregen: 'Prégénération',
    noChunky: "Chunky n'est pas dans le dossier des mods du serveur, et la prégénération en a besoin.",
    pregenStopped: 'La prégénération tourne pendant que le serveur tourne.',
    pregenEmpty: 'Aucune prégénération dans le journal actuel du serveur.',
    dimension: 'Dimension',
    radius: 'Rayon en blocs',
    startPregen: 'Lancer',
    pregenCenter:
      "Un carré autour du point d'apparition à la Surface, autour de 0, 0 dans les autres dimensions. La progression vient des lignes de Chunky dans le journal du serveur.",
    task: { running: 'En cours', paused: 'En pause', stopped: 'Arrêtée', done: 'Terminée', cancelled: 'Annulée' },
    chunks: (n) => `${num(n)} ${plural(n, { one: 'chunk', other: 'chunks' })}`,
    left: (duration) => `encore ${duration}`,
    rate: (rate) => `${rate} chunks/s`,
    took: (duration) => `en ${duration}`,
    pause: 'Mettre en pause',
    resume: 'Reprendre',
    cancelTask: 'Annuler la tâche',
    confirmCancel: (dimension) =>
      `Annuler la tâche dans ${dimension} ? Les chunks générés restent ; la progression de la tâche est perdue.`,

    // Game rules.
    rules: 'Règles du jeu',
    rulesEmpty: 'Aucune règle du jeu dans level.dat.',
    defaultIs: (value) => `par défaut ${value}`,
  },

  health: {
    title: 'État',
    keepingUp: (tps, ms) => `${tps}\u00a0TPS, ${ms} par tick`,
    withinBudget: 'dans le budget de 50\u00a0ms',
    overBudget: 'au-delà du budget de 50\u00a0ms',
    noTicks: 'Aucune donnée de tick\u00a0: le tableau de bord les lit avec neoforge tps, qui nécessite RCON.',
    stopped: "Serveur arrêté. L'historique ci-dessous date de son fonctionnement.",
    memoryLine: (parts) => `Mémoire\u00a0: ${parts}`,
    memoryServer: (used, heap) => (heap ? `serveur ${used} (limite du tas Java\u00a0: ${heap})` : `serveur ${used}`),
    memoryMachine: (free, total) => `machine ${free} libres sur ${total}`,
    processorLine: (parts) => `Processeur\u00a0: ${parts}`,
    cores: (n) => `${num(n)} ${plural(n, { one: 'cœur', other: 'cœurs' })}`,
    cpuServer: (percent) => `serveur ${percent}`,
    cpuMachine: (percent) => `machine ${percent}`,

    dimensions: 'Temps par tick selon la dimension',
    dimensionsEmpty:
      'Aucune donnée de tick pour le moment. Le tableau de bord les lit une fois par minute pendant que le serveur tourne.',
    overall: 'Toutes les dimensions',
    columns: {
      dimension: 'Dimension',
      now: 'Maintenant',
      worst: 'Pire, dernière heure',
      worstSince: (time) => `Pire depuis ${time}`,
      type: 'Type',
      where: 'Lieu',
      time: 'Par tick',
      source: 'Source',
      warnings: 'Avertissements',
      errors: 'Erreurs',
      latest: 'Dernier message',
    },

    day: '24 dernières heures',
    noLag: 'Aucun retard au cours des 24 dernières heures',
    lagSummary: (times, seconds, when) =>
      `${times} en retard, jusqu'à ${seconds}\u00a0s\u00a0; dernier retard\u00a0: ${when}`,
    tickChart: 'Temps par tick, toutes les dimensions',
    tickChartOf: (name) => `Temps par tick\u00a0: ${name}`,
    since: (when) => `Enregistré depuis\u00a0: ${when}`,
    budget: 'Budget de 50\u00a0ms',
    chartEmpty:
      "Aucune mesure pour l'instant. Le tableau de bord en enregistre une par minute pendant que le serveur tourne.",
    chartKeys: 'Les touches fléchées parcourent les mesures.',
    perTick: (ms) => `${ms} par tick`,

    tracking: 'Entités et entités de bloc les plus coûteuses',
    track: (seconds) => `Mesurer ${num(seconds)}\u00a0s`,
    trackingAbout: (seconds) =>
      `Une mesure relève pendant ${num(seconds)}\u00a0s les entités et entités de bloc qui prennent le plus de temps par tick, et leur position.`,
    trackingOps:
      'La mesure utilise neoforge track par RCON\u00a0; les opérateurs en ligne voient ses messages dans le tchat.',
    trackingRunning: (time) => `Mesure en cours jusqu'à ${time}…`,
    trackingStopped: 'La mesure nécessite un serveur en marche.',
    trackingFrom: (when) => `Mesuré jusqu'à\u00a0: ${when}`,
    trackingFailed: (problem) => `Échec de la mesure\u00a0: ${problem}`,
    trackingNone: 'Rien de mesuré.',
    entities: 'Entités',
    blockEntities: 'Entités de bloc',

    crashes: 'Rapports de plantage',
    crashesNone: 'Aucun rapport de plantage.',
    crashMods: (mods) => `Mods cités\u00a0: ${list(mods)}`,

    problems: 'Avertissements et erreurs par source',
    problemsSince: 'Depuis le dernier démarrage',
    problemsNone: 'Aucun depuis le démarrage du serveur.',

    pack: 'Pack',
    installed: (name, version) => `${name} ${version}`,
    unknownVersion: (name) => `${name}, version inconnue`,
    minecraft: (version) => `Minecraft ${version}`,
    neoforge: (version) => `NeoForge ${version}`,
    available: (version, ago) => `La version ${version} est disponible${ago ? `, publiée ${ago}` : ''}.`,
    updateHow: (command) =>
      `Mettre à jour le serveur avec ${command}\u00a0; les joueurs mettent ensuite à jour dans l'application CosmioCraft.`,
    notes: 'Notes de version',
    upToDate: 'À jour.',
    checkFailed: (problem) => `Échec de la vérification des mises à jour\u00a0: ${problem}`,
  },

  server: {
    title: 'Serveur',

    listing: 'Liste des serveurs',
    line: (n) => `Ligne ${num(n)}`,
    codes: 'Codes de mise en forme',
    colours: {
      0: 'Noir',
      1: 'Bleu foncé',
      2: 'Vert foncé',
      3: 'Cyan foncé',
      4: 'Rouge foncé',
      5: 'Violet foncé',
      6: 'Or',
      7: 'Gris',
      8: 'Gris foncé',
      9: 'Bleu',
      a: 'Vert',
      b: 'Cyan',
      c: 'Rouge',
      d: 'Violet clair',
      e: 'Jaune',
      f: 'Blanc',
    },
    styles: { l: 'Gras', o: 'Italique', n: 'Souligné', m: 'Barré', k: 'Brouillé', r: 'Réinitialiser' },
    long: (line, count, max) =>
      `La ligne ${num(line)} affiche ${num(count)} caractères\u00a0; la liste des serveurs peut couper une ligne au-delà de ${num(max)}.`,
    preview: 'Aperçu',
    token: (token) => `À chaque mise à jour, le script de mise à jour du pack écrit la nouvelle version dans ${token}.`,
    noToken: (token) =>
      `Avec ${token} dans le message, le script de mise à jour du pack tient la version à jour à chaque mise à jour.`,
    save: 'Enregistrer le message',
    saved: 'Enregistré dans server.properties.',
    icon: 'Icône',
    iconRule: 'PNG de 64 × 64\u00a0pixels.',
    noIcon: 'Aucune icône.',
    chooseIcon: 'Choisir un fichier PNG',
    iconSaved: 'Enregistrée sous server-icon.png.',
    nextStart:
      "Le serveur lit le message et l'icône au démarrage\u00a0: les modifications s'affichent à partir du prochain démarrage.",

    certificate: 'Certificat du tableau de bord',
    plainHttp: "Le tableau de bord sert du HTTP simple (--http)\u00a0: aucun certificat n'est utilisé.",
    facts: {
      inUse: 'Utilisé',
      names: 'Noms',
      valid: "Valable jusqu'au",
      renewal: 'Renouvellement',
      authority: 'Autorité',
      fingerprint: 'SHA-256',
    },
    byAuthority: 'Émis par la propre autorité de certification du tableau de bord',
    ownFile: (file) => `Certificat du propriétaire, depuis ${file}`,
    ownPending: (file) => `${file} est en place et remplace ce certificat au prochain démarrage du tableau de bord.`,
    ownRenewal: "À la charge de l'auteur du fichier\u00a0; le tableau de bord le lit au démarrage.",
    renews: (when) => `Automatique (prochain\u00a0: ${when})\u00a0; plus tôt si la machine reçoit une nouvelle adresse`,
    renewFailed: (problem) => `Échec de l'émission d'un nouveau certificat\u00a0: ${problem}`,
    download: "Télécharger le certificat de l'autorité",
    device:
      "Un appareil fait confiance au tableau de bord une fois ce fichier installé comme certificat racine de confiance\u00a0; sur iPhone et iPad, la confiance totale s'active ensuite dans Réglages, Général, Informations, Réglages des certificats.",
    hsts: "Les navigateurs qui ont déjà ouvert le tableau de bord restent en HTTPS pendant un an (HSTS) et refusent un certificat non fiable, sans moyen de continuer.",

    history: "Début de l'historique",
    historyAll: "Les pages montrent tout l'historique enregistré.",
    historyFrom: (when) => `Les pages montrent l'historique à partir de\u00a0: ${when}.`,
    startNow: 'Commencer maintenant',
    confirmNow: "Masquer l'historique antérieur à maintenant\u00a0? Aucun fichier n'est supprimé.",
    hide: 'Masquer',
    date: 'Commencer le',
    set: 'Fixer',
    showAll: 'Tout afficher',
    historyScope:
      "S'applique à tout ce que les pages lisent dans les journaux et les mesures, sauf les tentatives de connexion de Joueurs. Aucun fichier n'est supprimé\u00a0: un début plus ancien affiche de nouveau l'historique antérieur.",

    sessions: 'Sessions connectées',
    sessionsNone: 'Aucune session.',
    columns: { started: 'Connexion', used: 'Dernière utilisation', address: 'Adresse' },
    current: 'Cette session',
    notRecorded: 'non enregistré',
    end: 'Fermer',
    endOthers: 'Fermer toutes les autres',
    confirmEndOthers: (n) =>
      `Fermer ${plural(n, { one: "l'autre session", other: `les ${num(n)} autres sessions` })}\u00a0?`,
  },

  // Errors from the dashboard, by their code. args holds the values named in each.
  problems: {
    io: (a) => a.detail,
    internal: (a) => `Erreur interne\u00a0: ${a.detail}`,
    interrupted: 'Interrompu.',
    'request.origin': 'La requête ne provient pas de la page du tableau de bord.',
    'request.incomplete': 'La requête doit contenir un nom et une action.',
    'request.json': 'La requête doit être au format JSON.',
    'request.large': 'La requête est trop volumineuse.',
    'request.route': (a) => `Requête inconnue\u00a0: ${a.route}`,
    'login.required': 'Session expirée\u00a0: reconnexion nécessaire.',
    'login.wait': (a) => `Trop de tentatives échouées. Nouvel essai possible dans ${a.seconds}\u00a0s.`,
    'login.noPassword': "Aucun mot de passe n'est défini pour le tableau de bord.",
    'login.wrong': 'Mot de passe incorrect.',
    'login.busy': 'Une autre tentative de connexion est encore en cours de vérification. Nouvel essai possible dans un instant.',
    'session.current': 'Cette session se ferme avec Se déconnecter.',
    'session.missing': 'La session est déjà fermée.',
    'motd.invalid': 'Le message contient un caractère de contrôle.',
    'motd.lines': 'La liste des serveurs affiche deux lignes au plus.',
    'motd.long': (a) => `Une ligne dépasse ${num(a.max)}\u00a0caractères.`,
    'icon.notPng': "Le fichier n'est pas une image PNG.",
    'icon.size': (a) =>
      `L'image mesure ${num(a.width)} × ${num(a.height)}\u00a0pixels\u00a0; la liste des serveurs demande 64 × 64.`,
    'icon.large': (a) => `Le fichier dépasse ${num(a.max)}\u00a0Ko.`,
    'history.invalid': "Le début de l'historique doit être un moment passé.",
    'tracking.busy': 'Une mesure est déjà en cours.',
    'crash.missing': 'Rapport de plantage introuvable.',
    'backup.missing': 'Sauvegarde introuvable.',
    'command.empty': 'Aucune commande saisie.',
    'command.tooLong': 'La commande dépasse la limite RCON de 1446\u00a0octets.',
    'command.failed': (a) => `La commande a échoué\u00a0: ${a.detail}`,
    'rcon.noAnswer': (a) => `RCON ne répond pas\u00a0: ${a.detail}`,
    'rcon.unknown': (a) => `RCON ne répond plus après l'envoi de la commande\u00a0: ${a.detail}. La commande a peut-être été exécutée.`,
    'rcon.off': 'RCON est désactivé dans server.properties.',
    'rcon.closed': 'RCON est indisponible\u00a0: le serveur est arrêté ou encore en cours de démarrage.',
    'rcon.password': 'Le serveur a refusé le mot de passe RCON de server.properties.',
    'name.invalid': 'Un nom Minecraft compte de 3 à 16 lettres, chiffres ou tirets bas.',
    'account.missing': (a) =>
      `Aucun compte Microsoft ne porte le nom ${a.name}. Pour ajouter un joueur sans compte Microsoft, choisir Hors ligne.`,
    'lookup.status': (a) =>
      `La recherche de nom chez Mojang a renvoyé le code HTTP ${a.status}. Réessayer plus tard.`,
    'lookup.unreachable': (a) => `La recherche de nom chez Mojang est injoignable\u00a0: ${a.detail}`,
    'easyauth.missing': "EasyAuth n'est pas installé sur le serveur.",
    'name.taken': (a) =>
      `${a.name} est aussi le nom d'un compte Microsoft. Démarrer le serveur pour l'ajouter comme joueur hors ligne.`,
    'whitelist.absent': (a) => `${a.name} n'est pas sur la liste blanche.`,
    'whitelist.present': (a) => `${a.name} est déjà sur la liste blanche.`,
    'address.invalid': (a) => `Ce n'est pas une adresse IP : ${a.address}`,
    'address.ipv6': "Les bannissements d'adresse du jeu ne s'appliquent qu'aux adresses IPv4.",
    'address.alreadyBanned': (a) => `${a.address} est déjà bannie.`,
    'address.notBanned': (a) => `${a.address} n'est pas bannie.`,
    'server.stopped': "Le serveur n'est pas en marche.",
    'action.unknown': 'Action inconnue.',
    'file.write': (a) => `Échec de l'écriture du fichier ${a.file}\u00a0: ${a.detail}`,
    'control.busy': 'Un démarrage, un arrêt ou un redémarrage est déjà en cours.',
    'control.stopTimeout': "Le serveur était encore en marche dix minutes après l'arrêt.",
    'update.running':
      "Une mise à jour du serveur est en cours. Le démarrage, l'arrêt, le redémarrage et les sauvegardes attendent qu'elle soit terminée.",
    'control.running': 'Le serveur est déjà en marche.',
    'control.noStart':
      "Aucun moyen de démarrer ce serveur n'est configuré\u00a0: pas de service système, et START_COMMAND est vide dans cosmiocraft/settings.conf.",
    'control.noRestart':
      "Aucun moyen de relancer ce serveur n'est configuré\u00a0: pas de service système, et START_COMMAND est vide dans cosmiocraft/settings.conf.",
    'systemd.denied': (a) =>
      `systemd a refusé l'action ${a.verb} sur ${a.service}. La règle polkit de l'installateur l'autorise\u00a0; voir le guide du serveur.`,
    'systemd.failed': (a) => `Échec de systemctl ${a.verb} ${a.service}\u00a0: ${a.detail}`,
    'backup.busy': 'Une sauvegarde est déjà en cours.',
    'backup.exists': 'Une sauvegarde de cette minute existe déjà.',
    'backup.notSaved': (a) => `Le serveur n'a pas confirmé l'enregistrement du monde\u00a0: ${a.detail}`,
    'backup.noWorld': (a) => `Aucun dossier de monde nommé ${a.name}.`,
    'world.busy': 'Une restauration ou un nouveau monde est en cours sur la page Monde.',
    'world.noConsole': "Le serveur tourne mais sa console ne répond pas, donc on ne sait pas qui est en ligne.",
    'world.online': (a) =>
      `Joueurs en ligne : ${num(a.count)}. Les restaurations et les nouveaux mondes attendent que personne ne soit en ligne.`,
    'world.notRunning': 'Le serveur ne tourne pas.',
    'world.unreadable': "Aucun monde n'a été trouvé dans cette sauvegarde.",
    'world.noSettings': 'Cette sauvegarde ne contient aucun paramètre du serveur.',
    'world.reading': 'La sauvegarde est encore en cours de lecture. Elle pourra être restaurée dans un instant.',
    'world.confirm': "Le nom saisi n'est pas celui de la sauvegarde.",
    'world.levelName':
      "Un nom de niveau compte de 1 à 64 lettres, chiffres, espaces, points, tirets ou tirets bas, et ne commence ni ne finit par une espace ou un point.",
    'world.exists': (a) => `Un dossier nommé ${a.name} existe déjà.`,
    'world.noSpawn': "Le point d'apparition du monde actuel est illisible.",
    'world.seed': 'Une graine compte au plus 64 caractères, sans caractères de contrôle.',
    'world.rule': (a) => `Règle du jeu inconnue : ${a.rule}`,
    'world.ruleValue': (a) => `Valeur impossible pour ${a.rule}.`,
    'world.biome': (a) => `Ni un biome ni un tag de biome : ${a.biome}`,
    'world.noTrial': "Aucun nouveau monde n'attend de réponse.",
    'world.notTrial': (a) => `Le dossier ${a.name} n'est pas le monde d'essai, il reste donc en place.`,
    'world.stillUp': "Le serveur tournait encore après l'arrêt.",
    'world.notStarted': "Le serveur s'est de nouveau arrêté pendant son démarrage. Le journal du serveur en donne la raison.",
    'world.startTimeout': (a) => `Le serveur n'avait pas fini de démarrer après ${num(a.minutes)} min.`,
    'world.noLevel': "Le nouveau monde n'a pas de level.dat lisible.",
    'world.seedDiffers': (a) => `La graine du nouveau monde est ${a.seed}, et non ${a.expected}.`,
    'world.answer': (a) => `Réponse du jeu : ${a.answer}`,
    'pregen.dimension': 'Dimension inconnue.',
    'pregen.radius': 'Le rayon est un nombre entier de blocs entre 16 et 100000.',
    'pregen.saved': (a) => `Chunky a une tâche enregistrée pour ${a.dimension}, à reprendre ou annuler d'abord.`,
    'pregen.missing': "Le serveur ne connaît pas la commande chunky : Chunky n'est pas chargé.",
    'pregen.none': (a) => `Chunky n'a aucune tâche pour ${a.dimension}.`,
    'pregen.running': (a) => `Une tâche tourne déjà pour ${a.dimension}.`,
    'pregen.answer': (a) => `Réponse de Chunky : ${a.answer}`,
    'github.status': (a) => `GitHub a renvoyé le code HTTP ${a.status}.`,
    'github.unreachable': 'GitHub est injoignable.',
  },
};
