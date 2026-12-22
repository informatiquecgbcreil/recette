// Reconnaissance des ingrédients et estimation nutritionnelle (table Ciqual de l'Anses).
import { ALIMENTS } from './aliments-data.js';
import { lire, sansAccents } from './ingredients.js';

export const RAYONS = [
  ['legumes', 'Fruits et légumes'],
  ['viande', 'Boucherie et poissonnerie'],
  ['frais', 'Crémerie et frais'],
  ['sale', 'Épicerie salée'],
  ['sucre', 'Épicerie sucrée et pâtisserie'],
  ['pain', 'Boulangerie'],
  ['boisson', 'Boissons'],
  ['autre', 'Autres'],
];

export const ALIMENT = Object.fromEntries(ALIMENTS.map((a) => [a.id, a]));

/** Découpe en mots simplifiés, au singulier : « Œufs entiers » → ['oeuf', 'entier']. */
export function motsCles(texte) {
  return sansAccents(texte)
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .replace(/[^a-z0-9%]+/g, ' ')
    .trim().split(' ')
    .filter((m) => m && !['de', 'd', 'du', 'des', 'la', 'le', 'les', 'l', 'a', 'au', 'aux', 'en', 'of', 'the'].includes(m))
    .map((m) => (m.length > 3 && /[sx]$/.test(m) && !/ss$/.test(m) ? m.slice(0, -1) : m));
}

const INDEX = new Map(); // premier mot → [{ mots, aliment }], du plus précis au plus vague
for (const aliment of ALIMENTS) {
  for (const mot of aliment.mots) {
    const mots = motsCles(mot);
    if (!INDEX.has(mots[0])) INDEX.set(mots[0], []);
    INDEX.get(mots[0]).push({ mots, aliment });
  }
}
for (const liste of INDEX.values()) liste.sort((a, b) => b.mots.length - a.mots.length);

/** Tous les ingrédients cités dans un texte : [{ aliment, position, longueur }] (positions en mots). */
export function reperer(mots) {
  const trouves = [];
  for (let i = 0; i < mots.length; i++) {
    const c = (INDEX.get(mots[i]) ?? []).find((x) => x.mots.every((m, k) => mots[i + k] === m));
    if (c) {
      trouves.push({ aliment: c.aliment, position: i, longueur: c.mots.length });
      i += c.mots.length - 1;
    }
  }
  return trouves;
}

const memoire = new Map();

/** L'ingrédient du référentiel qui correspond le mieux à un nom, ou null. */
export function reconnaitre(nom) {
  if (!memoire.has(nom)) {
    // Ce qui suit une virgule, « ou », « pour »… n'est qu'un commentaire.
    const principal = nom.split(/,|\s(?:ou|or|pour|for|type|façon|avec|sans)\s/i)[0];
    const meilleur = (texte) => reperer(motsCles(texte)).sort((a, b) => b.longueur - a.longueur || a.position - b.position)[0]?.aliment ?? null;
    memoire.set(nom, meilleur(principal) ?? meilleur(nom));
  }
  return memoire.get(nom);
}

const GRAMMES_PAR_UNITE = { pincee: 0.5, poignee: 30, goutte: 0.05, trait: 3, zeste: 3 };
const ML_PAR_UNITE = { verre: 200, bol: 350, louche: 100, bouchon: 8, filet: 8, canette: 330, bouteille: 750, brique: 1000 };
/** Quantité si faible (ou apport si nul) qu'un oubli ne change rien au total. */
const NEGLIGEABLES = new Set(['sel', 'poivre', 'eau', 'bicarbonate', 'levure_chimique', 'laurier', 'thym', 'romarin', 'origan', 'herbes_provence',
  'bouquet_garni', 'cannelle', 'cumin', 'curry', 'paprika', 'curcuma', 'muscade', 'safran', 'clou_girofle', 'quatre_epices', 'piment', 'piment_poudre',
  'coriandre_graine', 'gingembre_poudre', 'basilic', 'persil', 'coriandre', 'menthe', 'ciboulette', 'aneth', 'estragon', 'herbes_fraiches', 'vanille',
  'vanille_extrait', 'fleur_oranger', 'tabasco', 'nuoc_mam', 'citron_zeste', 'agar', 'feuille_or', 'colorant', 'the', 'cafe']);

/** Poids en grammes d'une ligne lue par lire(), ou null si on ne sait pas. */
export function poids(p, aliment) {
  if (p.qte === null) return null;
  const n = p.qteMax === null ? p.qte : (p.qte + p.qteMax) / 2;
  if (p.unite?.type === 'masse') return n * p.unite.valeur;
  if (p.unite?.type === 'volume') return aliment ? n * p.unite.valeur * aliment.densite : null;
  if (p.parUnite) return n * p.parUnite;
  if (p.totalPrecise) return p.totalPrecise;
  if (!aliment) return null;
  if (!p.unite) return aliment.piece ? n * aliment.piece : null;
  const id = p.unite.id;
  if (aliment.unites[id]) return n * aliment.unites[id];
  if (GRAMMES_PAR_UNITE[id]) return n * GRAMMES_PAR_UNITE[id];
  if (ML_PAR_UNITE[id]) return n * ML_PAR_UNITE[id] * aliment.densite;
  return null;
}

/**
 * Estimation pour toute la recette, quantités d'origine.
 * statut de chaque ligne : 'compte', 'negligeable', 'inconnu' (ingrédient non reconnu), 'sans-poids'.
 */
export function nutrition(lignes) {
  const total = { kcal: 0, proteines: 0, glucides: 0, lipides: 0 };
  const details = lignes.map((ligne) => {
    const p = lire(ligne);
    const aliment = reconnaitre(p.nom);
    const grammes = poids(p, aliment);
    if (aliment && NEGLIGEABLES.has(aliment.id)) return { ligne, aliment, grammes, kcal: 0, statut: 'negligeable' };
    if (!aliment?.pour100g) return { ligne, aliment, grammes, kcal: null, statut: 'inconnu' };
    if (grammes === null) return { ligne, aliment, grammes, kcal: null, statut: 'sans-poids' };
    for (const cle of Object.keys(total)) total[cle] += (aliment.pour100g[cle] * grammes) / 100;
    return { ligne, aliment, grammes, kcal: (aliment.pour100g.kcal * grammes) / 100, statut: 'compte' };
  });
  return { total, details, oublies: details.filter((d) => d.statut === 'inconnu' || d.statut === 'sans-poids') };
}
