// Les recettes enregistrées, et le brouillon en cours d'import.
import { adresseSure } from './extraction.js';
import { charger, enregistrer } from './pont.js';

let recettes = charger('recettes', []);
let brouillon = charger('brouillon', null);

const nouvelId = () => `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const copie = (x) => JSON.parse(JSON.stringify(x));

export const toutes = () => [...recettes].sort((a, b) => b.cree - a.cree);
export const trouver = (id) => (id === 'brouillon' ? brouillon : recettes.find((r) => r.id === id)) ?? null;
export const memeSource = (source) => (source ? recettes.find((r) => r.source === source) : undefined);

/** Enregistre les changements faits sur l'objet recette. */
export function garder(recette) {
  if (recette.id === 'brouillon') {
    brouillon = recette;
    return enregistrer('brouillon', brouillon);
  }
  const rang = recettes.findIndex((r) => r.id === recette.id);
  if (rang < 0) recettes.push(recette);
  else recettes[rang] = recette;
  return enregistrer('recettes', recettes);
}

export function poserBrouillon(recette) {
  brouillon = { ...recette, id: 'brouillon', portionsVoulues: recette.portions, mesNotes: '', etapeEnCours: 0 };
  brouillon.original = copie({ titre: recette.titre, ingredients: recette.ingredients, etapes: recette.etapes, portions: recette.portions });
  enregistrer('brouillon', brouillon);
  return brouillon;
}

/** Le brouillon entre dans le carnet. Renvoie la recette, ou null si le téléphone n'a pas pu l'écrire. */
export function enregistrerBrouillon() {
  const recette = { ...brouillon, id: nouvelId(), cree: Date.now() };
  if (!garder(recette)) {
    recettes = recettes.filter((r) => r !== recette);
    return null;
  }
  jeterBrouillon();
  return recette;
}

export function jeterBrouillon() {
  brouillon = null;
  enregistrer('brouillon', null);
}

export function dupliquer(recette) {
  const double = { ...copie(recette), id: nouvelId(), cree: Date.now(), titre: `${recette.titre} (ma version)`, etapeEnCours: 0 };
  garder(double);
  return double;
}

export function supprimer(id) {
  const recette = trouver(id);
  recettes = recettes.filter((r) => r.id !== id);
  enregistrer('recettes', recettes);
  return recette;
}

/** La recette diffère-t-elle de ce que l'autrice a publié ? */
export function estAdaptee(r) {
  const cle = (x) => JSON.stringify([x.titre, x.ingredients.map((i) => i.texte), x.etapes.map((e) => e.texte)]);
  return Boolean(r.source && r.original && cle(r) !== cle(r.original));
}

export function revenirALOriginal(r) {
  Object.assign(r, copie(r.original));
  r.portionsVoulues = r.portions;
  return garder(r);
}

// --- Sauvegarde ---

export const exporter = () => JSON.stringify({ application: 'popote', format: 1, date: new Date().toISOString(), recettes }, null, 1);

const texte = (x, max = 5000) => (typeof x === 'string' ? x.slice(0, max) : '');
const nombre = (x, defaut) => (Number.isFinite(x) && x > 0 ? x : defaut);
const lignes = (x) => (Array.isArray(x) ? x : []).filter((l) => typeof l?.texte === 'string' && l.texte.trim())
  .map((l) => ({ texte: texte(l.texte), groupe: texte(l.groupe, 200), ...(l.origine ? { origine: texte(l.origine) } : {}) }));

/** Ajoute les recettes d'un fichier de sauvegarde. Renvoie le nombre ajouté, ou lève une erreur si le fichier n'en est pas un. */
export function restaurer(contenu) {
  const donnees = JSON.parse(contenu);
  if (donnees?.application !== 'popote' || !Array.isArray(donnees.recettes)) throw new Error('format');
  let ajoutees = 0;
  for (const r of donnees.recettes) {
    if (typeof r?.titre !== 'string' || recettes.some((x) => x.id === r.id)) continue;
    const propre = {
      id: /^r[a-z0-9]{6,20}$/.test(r.id) ? r.id : nouvelId(),
      titre: texte(r.titre, 300), autrice: texte(r.autrice, 200), site: texte(r.site, 200), source: adresseSure(r.source), image: adresseSure(r.image),
      portions: nombre(r.portions, 4), portionsVoulues: nombre(r.portionsVoulues, nombre(r.portions, 4)), unitePortions: texte(r.unitePortions, 40) || 'personnes',
      temps: Object.fromEntries(['preparation', 'cuisson', 'total'].filter((c) => nombre(r.temps?.[c])).map((c) => [c, r.temps[c]])),
      ingredients: lignes(r.ingredients), etapes: lignes(r.etapes), notes: texte(r.notes, 20000), mesNotes: texte(r.mesNotes, 20000),
      kcalSite: nombre(r.kcalSite, null), francais: r.francais !== false, cree: nombre(r.cree, Date.now()), etapeEnCours: 0,
    };
    propre.original = r.original ? { titre: texte(r.original.titre, 300), ingredients: lignes(r.original.ingredients), etapes: lignes(r.original.etapes), portions: nombre(r.original.portions, propre.portions) } : null;
    recettes.push(propre);
    ajoutees++;
  }
  if (!enregistrer('recettes', recettes)) throw new Error('ecriture');
  return ajoutees;
}
