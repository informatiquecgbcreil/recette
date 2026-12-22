// Ce qu'il y a à la maison. Popote ne compte pas les quantités : un ingrédient y est, ou n'y est pas.
import { ALIMENT, ALIMENTS_TRIES, faitsMaison } from './aliments.js';
import { cleDe } from './courses.js';
import { lire, nettoyerLigne, sansAccents } from './ingredients.js';
import { charger, enregistrer } from './pont.js';
import { remplacements } from './substitutions.js';

let articles = charger('placard', []); // [{ cle, nom, aFinir }]
const garder = () => enregistrer('placard', articles);

/** Toujours à la maison. */
const EVIDENTS = new Set(['eau', 'sel', 'poivre']);

// Ingrédients qui se valent pour savoir « est-ce que j'en ai ? ». Les vrais remplacements, qui changent la recette, sont à part.
const PAREILS = [
  ['citron', 'citron_jus', 'citron_zeste'], ['orange', 'orange_jus'],
  ['lait', 'lait_entier', 'lait_ecreme'], ['creme', 'creme_legere'], ['yaourt', 'yaourt_grec'],
  ['huile', 'huile_tournesol', 'huile_colza', 'huile_arachide'], ['levure_boulanger', 'levure_seche'], ['vanille', 'vanille_extrait'],
  ['gruyere', 'emmental', 'comte', 'fromage_rape'], ['cafe', 'cafe_poudre'], ['riz', 'riz_basmati', 'riz_complet'], ['farine', 'farine_epeautre'],
  ['potiron', 'courge', 'butternut'], ['oignon', 'oignon_rouge'], ['tomate', 'tomate_cerise'], ['salade', 'roquette'],
  ['poulet', 'poulet_filet', 'poulet_cuisse'], ['lardons', 'lardons_nature', 'bacon'], ['crevette', 'gambas'],
  ['pois_chiche', 'pois_chiche_sec'], ['haricot_blanc', 'haricot_blanc_sec'], ['tomates_pelees', 'coulis_tomate'],
  ['bouillon_cube', 'bouillon_liquide'], ['maizena', 'fecule'],
];
const FAMILLE = new Map(PAREILS.flatMap((ids) => ids.map((id) => [id, ids])));

/** Pour commencer sans page blanche. */
const COURANTS = ['farine', 'sucre', 'oeuf', 'beurre', 'lait', 'creme', 'huile_olive', 'huile_tournesol', 'vinaigre', 'moutarde', 'riz', 'pates', 'oignon', 'ail',
  'pomme_terre', 'carotte', 'fromage_rape', 'tomates_pelees', 'thon_boite', 'pois_chiche', 'lentille', 'bouillon_cube', 'levure_chimique', 'chocolat_noir'];

const majuscule = (t) => t[0].toUpperCase() + t.slice(1);
export const contenu = () => [...articles].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
export const aFinir = () => contenu().filter((a) => a.aFinir);
export const rayonDe = (article) => ALIMENT[article.cle]?.rayon ?? 'autre';
export const courantsManquants = () => COURANTS.filter((id) => ALIMENT[id] && !articles.some((a) => a.cle === id)).map((id) => ALIMENT[id]);

function chercher(cle) {
  const memes = FAMILLE.get(cle) ?? [cle];
  return articles.find((a) => a.cle === cle) ?? articles.find((a) => memes.includes(a.cle)) ?? null;
}

/** L'article du placard qui correspond à une ligne d'ingrédient, ou null. */
export const possede = (ligne) => chercher(cleDe(ligne));

/** « œufs, 3 carottes, riz » → trois articles. Renvoie ceux qui n'y étaient pas. */
export function ajouter(texte) {
  const nouveaux = [];
  for (const morceau of texte.split(/[\n;]|,(?!\d)/)) {
    const nom = lire(nettoyerLigne(morceau)).nom.replace(/\s*\(.*/, '').trim();
    if (nom && ranger(cleDe(nom), nom)) nouveaux.push(nom);
  }
  garder();
  return nouveaux;
}

export function ajouterAliment(id) {
  ranger(id, ALIMENT[id].nom);
  garder();
}

function ranger(cle, nom) {
  if (EVIDENTS.has(cle) || articles.some((a) => a.cle === cle)) return false;
  articles.push({ cle, nom: majuscule(nom), aFinir: false });
  return true;
}

/** Au retour des courses. Ce qui n'est pas un ingrédient (papier cuisson, éponges…) reste dehors. */
export function rangerLesCourses(achetes) {
  const ranges = achetes.filter((a) => (ALIMENT[a.cle] || a.entrees.some((e) => e.recette)) && ranger(a.cle, a.nom));
  garder();
  return ranges.length;
}

export function basculerAFinir(cle) {
  const article = articles.find((a) => a.cle === cle);
  if (article) article.aFinir = !article.aFinir;
  garder();
}

/** Il n'y en a plus. Renvoie de quoi annuler. */
export function retirer(cles) {
  const avant = articles;
  articles = articles.filter((a) => !cles.includes(a.cle));
  garder();
  return () => { articles = avant; garder(); };
}

/** Aliments dont le nom contient un mot commençant par la saisie. */
export function suggestions(saisie, combien = 6) {
  const debut = sansAccents(saisie).trim();
  if (debut.length < 2) return [];
  const rang = (a) => {
    const noms = [a.nom, ...a.mots].map(sansAccents);
    if (noms[0].startsWith(debut)) return 0;
    if (noms.slice(1).some((n) => n.startsWith(debut))) return 1;
    return noms[0].split(/[\s'’-]+/).some((mot) => mot.startsWith(debut)) ? 2 : 9;
  };
  return ALIMENTS_TRIES.filter((a) => !EVIDENTS.has(a.id) && !a.id.startsWith('oeuf_') && !articles.some((x) => x.cle === a.id))
    .map((a) => [rang(a), a]).filter(([r]) => r < 9)
    .sort(([r, a], [q, b]) => r - q || a.nom.length - b.nom.length)
    .slice(0, combien).map(([, a]) => a);
}

/**
 * Où en est-on pour cette recette ?
 * { presents, manquants: [{ nom, remplacant }], aFinir } : chaque article n'est cité qu'une fois.
 */
export function bilan(recette) {
  const vus = new Set();
  const maison = faitsMaison(recette.ingredients);
  const presents = [];
  const manquants = [];
  for (const ingredient of recette.ingredients) {
    const { texte } = ingredient;
    const cle = cleDe(texte);
    if (maison.has(ingredient) || vus.has(cle) || EVIDENTS.has(cle)) continue;
    vus.add(cle);
    const article = chercher(cle);
    if (article) presents.push(article);
    else {
      const choix = remplacements(texte).find((c) => chercher(cleDe(c.nom)));
      manquants.push({ nom: (ALIMENT[cle]?.nom ?? lire(texte).nom ?? texte).replace(/\s*\(.*/, ''), remplacant: choix ? chercher(cleDe(choix.nom)).nom : null });
    }
  }
  return { presents, manquants, aFinir: [...new Set(presents)].filter((a) => a.aFinir) };
}

/** Recettes du carnet, de la plus faisable à la moins faisable, en poussant celles qui utilisent ce qui est à finir. */
export function classer(recettes) {
  const note = ({ manquants, aFinir: utiles }) => manquants.reduce((n, m) => n + (m.remplacant ? 0.6 : 1), 0) - 1.5 * utiles.length;
  return recettes.filter((r) => r.ingredients.length).map((recette) => ({ recette, bilan: bilan(recette) }))
    .filter(({ bilan: b }) => b.presents.length)
    .sort((a, b) => note(a.bilan) - note(b.bilan) || b.bilan.presents.length - a.bilan.presents.length);
}

/** Remet les articles d'une sauvegarde, sans toucher à ceux qui sont déjà là. */
export function fusionner(sauves) {
  for (const a of Array.isArray(sauves) ? sauves : []) {
    if (typeof a?.nom !== 'string' || !a.nom.trim()) continue;
    const nom = a.nom.slice(0, 100);
    if (ranger(ALIMENT[a.cle] ? a.cle : cleDe(nom), nom) && a.aFinir === true) articles.at(-1).aFinir = true;
  }
  garder();
}
export const pourSauvegarde = () => articles;
