// Minecraft's own controls by the names its Controls screen uses, in each language, for when a pack key shares
// its key with one of them. Mods' controls are named by the pack's key list instead.
import type { Language } from '../../shared/types.ts';

type Names = readonly [en: string, es: string];

const ACTIONS: Record<string, Names> = {
  'key.forward': ['Walk forwards', 'Avanzar'],
  'key.back': ['Walk backwards', 'Retroceder'],
  'key.left': ['Strafe left', 'Moverse a la izquierda'],
  'key.right': ['Strafe right', 'Moverse a la derecha'],
  'key.jump': ['Jump', 'Saltar'],
  'key.sneak': ['Sneak', 'Agacharse'],
  'key.sprint': ['Sprint', 'Correr'],
  'key.attack': ['Attack/destroy', 'Atacar/destruir'],
  'key.use': ['Use item/place block', 'Usar objeto/colocar bloque'],
  'key.pickItem': ['Pick block', 'Elegir bloque'],
  'key.inventory': ['Open/close inventory', 'Abrir/cerrar inventario'],
  'key.drop': ['Drop selected item', 'Soltar el objeto elegido'],
  'key.swapOffhand': ['Swap item with offhand', 'Pasar el objeto a la otra mano'],
  'key.chat': ['Open chat', 'Abrir el chat'],
  'key.command': ['Open command', 'Abrir un comando'],
  'key.playerlist': ['List players', 'Lista de jugadores'],
  'key.screenshot': ['Take screenshot', 'Sacar captura'],
  'key.togglePerspective': ['Toggle perspective', 'Cambiar perspectiva'],
  'key.smoothCamera': ['Toggle cinematic camera', 'Cámara cinemática'],
  'key.fullscreen': ['Toggle fullscreen', 'Pantalla completa'],
  'key.spectatorOutlines': ['Highlight players (spectators)', 'Resaltar jugadores (espectador)'],
  'key.advancements': ['Advancements', 'Progresos'],
  'key.socialInteractions': ['Social interactions screen', 'Interacciones sociales'],
  'key.saveToolbarActivator': ['Save hotbar activator', 'Guardar la barra rápida'],
  'key.loadToolbarActivator': ['Load hotbar activator', 'Cargar la barra rápida'],
};

/** A control by its name in the game, or null for one that isn't Minecraft's own. */
export function actionName(name: string, language: Language): string | null {
  const hotbar = /^key\.hotbar\.([1-9])$/.exec(name);
  if (hotbar !== null) {
    return `${language === 'es' ? 'Casilla' : 'Hotbar slot'} ${hotbar[1] ?? ''}`;
  }
  return ACTIONS[name]?.[language === 'es' ? 1 : 0] ?? null;
}
