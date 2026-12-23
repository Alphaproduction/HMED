'use strict';

/**
 * Preload minimal H-MED Desktop.
 * Expose uniquement des métadonnées non sensibles via contextBridge.
 * Aucun ipcRenderer brut, aucun accès Node, aucun jeton local.
 */

const { contextBridge } = require('electron');

const safePlatform = typeof process.platform === 'string' ? process.platform : 'unknown';

contextBridge.exposeInMainWorld('hmedDesktop', Object.freeze({
  isDesktop: true,
  platform: safePlatform,
}));
