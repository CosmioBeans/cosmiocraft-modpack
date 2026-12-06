// Every text a player sees, in Spanish as spoken in Argentina (with vos).
import type { Texts } from './en.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

const launcher: Texts['launcher'] = {
  official: 'el Minecraft Launcher',
  sklauncher: 'SKlauncher',
  other: 'tu launcher',
};

export const es: Texts = {
  languageName: 'Español',
  startFailed: 'CosmioCraft no pudo arrancar. Cerralo y volvé a abrirlo.',

  nav: {
    label: 'Páginas',
    home: 'Inicio',
  },

  sidebar: {
    language: 'Idioma',
    packVersion: (version) => `Pack ${version}`,
    appVersion: (version) => `App ${version}`,
  },

  launcher,

  home: {
    checking: 'Revisando tu pack',
    failed: 'No se pudo revisar tu pack',
    failedLead: 'Algo salió mal al leer la carpeta del juego.',
    tryAgain: 'Probar de nuevo',
    title: {
      ready: 'Listo para jugar',
      update: 'Primero actualizá',
      'not-installed': 'Todavía no está instalado',
    },
    readyLead: (version, name) =>
      name === 'other'
        ? `CosmioCraft ${version} está instalado. Para jugar, iniciá su instancia en tu launcher.`
        : `CosmioCraft ${version} está instalado. Para jugar, abrí ${launcher[name ?? 'official']}, elegí CosmioCraft y tocá Jugar.`,
    updateLead: (installed, latest) =>
      `Salió CosmioCraft ${latest} y vos tenés ${installed}. El servidor puede rechazar un pack más viejo.`,
    notInstalledLead: 'CosmioCraft todavía no está en esta computadora.',
    offline: 'No se pudo conectar con GitHub, así que puede haber un pack más nuevo.',
    noRelease: 'GitHub todavía no tiene ninguna versión del pack.',
    whatsNew: (version) => `Novedades de ${version}`,
    moreChanges: (n) =>
      plural(
        n,
        '1 cambio más en la página de la versión',
        `${n} cambios más en la página de la versión`,
      ),
    allReleases: 'Todas las versiones',
  },

  server: {
    heading: 'El servidor',
    askAddress: 'Escribí su dirección una sola vez. Quien maneja el servidor te la puede pasar.',
    addressLabel: 'Dirección del servidor',
    save: 'Guardar',
    cancel: 'Cancelar',
    change: 'Cambiar',
    checkAgain: 'Volver a revisar',
    checking: 'Revisando',
    invalid:
      'Eso no es una dirección de servidor. Una se parece a play.example.com o 203.0.113.5:25565.',
    saveFailed: 'No se pudo guardar la dirección. Probá de nuevo.',
    checkFailed: 'No se pudo revisar el servidor. Probá de nuevo.',
    online: (n) =>
      n === 0
        ? 'En línea, no hay nadie jugando'
        : plural(n, 'En línea, 1 jugando', `En línea, ${n} jugando`),
    morePlayers: (n) => `y ${n} más`,
    problem: {
      'not-found': 'Esa dirección no lleva a ningún servidor. Fijate si está bien escrita.',
      'no-answer': 'No responde. Puede estar reiniciándose.',
      refused: 'Apagado. La computadora está, pero el servidor no está funcionando.',
      'bad-reply': 'Respondió algo, pero no es un servidor de Minecraft.',
    },
  },
};
