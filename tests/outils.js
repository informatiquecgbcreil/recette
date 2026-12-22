// Une fausse partie Android, à charger avant les modules qui enregistrent.
import { readFileSync } from 'node:fs';
import { DOMParser } from 'linkedom';

export const memoire = new Map();
globalThis.PopoteNatif = {
  plein: false,
  lire: (cle) => memoire.get(cle) ?? null,
  ecrire(cle, valeur) { if (this.plein) return false; memoire.set(cle, valeur); return true; },
};

export const page = (nom) => new DOMParser().parseFromString(readFileSync(new URL(`pages/${nom}.html`, import.meta.url), 'utf8'), 'text/html');
export const textes = (liste) => liste.map((x) => x.texte);
