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

export const ALIMENTS_TRIES = [...ALIMENTS].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
export const ALIMENT = Object.fromEntries(ALIMENTS.map((a) => [a.id, a]));

/** Découpe en mots simplifiés, au singulier : « Œufs entiers » → ['oeuf', 'entier']. */
export function motsCles(texte) {
  return sansAccents(texte.replace(/(?<!\p{L})thés?(?!\p{L})/giu, 'thee')) // sinon « thé » et l'anglais « the » se confondent
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .replace(/[^a-z0-9%]+/g, ' ')
    .trim().split(' ')
    .filter((m) => m && !['de', 'd', 'du', 'des', 'la', 'le', 'les', 'l', 'a', 'au', 'aux', 'en', 'of', 'the'].includes(m))
    // « pâtes » garde son s : rien à voir avec une pâte à tarte ou une pâte de cacao.
    .map((m) => (m.length > 3 && m !== 'pates' && /[sx]$/.test(m) && !/ss$/.test(m) ? m.slice(0, -1) : m));
}

const INDEX = new Map(); // premier mot → [{ mots, aliment }], du plus précis au plus vague
for (const aliment of ALIMENTS) {
  for (const mot of aliment.mots) {
    const mots = motsCles(mot);
    if (!INDEX.has(mots[0])) INDEX.set(mots[0], []);
    INDEX.get(mots[0]).push({ mots, aliment });
  }
}
INDEX.get('pates').push(...INDEX.get('pate').filter((x) => x.mots.length > 1)); // « 2 pâtes feuilletées »
for (const liste of INDEX.values()) liste.sort((a, b) => b.mots.length - a.mots.length);

/** Tous les ingrédients cités dans un texte : [{ aliment, position, longueur }] (positions en mots). */
export function reperer(mots) {
  const trouves = [];
  for (let i = 0; i < mots.length; i++) {
    const c = (INDEX.get(mots[i]) ?? []).find((x) => x.mots.every((m, k) => k === 0 || mots[i + k] === m));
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

/** Comme reconnaitre(), en tenant compte de la mesure : un litre de bouillon n'est pas un litre de bouillon en poudre. */
function identifier(p) {
  const aliment = reconnaitre(p.nom);
  return aliment?.id === 'bouillon_cube' && ['ml', 'cl', 'dl', 'l', 'verre', 'tasse', 'bol', 'louche'].includes(p.unite?.id) ? ALIMENT.bouillon_liquide : aliment;
}

/** Ce qu'on mange vraiment : ni les coquilles, ni les carapaces. */
function partComestible(ligne, aliment) {
  if (['crevette', 'gambas'].includes(aliment?.id)) return /enti[eè]re|carapace|non d[eé]cortiqu/i.test(ligne) ? 0.5 : 1;
  if (aliment?.id === 'moule') return /d[eé]cortiqu|surgel|bo[iî]te/i.test(ligne) ? 1 : 0.25;
  return 1;
}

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

/** Ce qui se fait à la maison avant de resservir dans la même recette. */
const PREPARATIONS = new Set(['praline', 'pate_brisee', 'pate_sablee', 'pate_feuilletee', 'pate_pizza', 'creme_patissiere', 'compote', 'caramel', 'confiture',
  'pate_tartiner', 'mayonnaise', 'pesto', 'sauce_tomate', 'coulis_tomate', 'pate_amande', 'pate_pistache', 'meringue', 'brioche', 'nougat']);

/**
 * « 120 g de praliné » dans le croustillant, quand la recette a déjà un groupe « Praliné » avec ses noisettes et son sucre :
 * rien à acheter, et déjà compté. Renvoie l'ensemble des ingrédients dans ce cas.
 */
export function faitsMaison(ingredients) {
  const groupes = [...new Set(ingredients.map((i) => i.groupe).filter(Boolean))].map((nom) => ({
    nom, aliment: reconnaitre(nom), mot: motsCles(nom).find((m) => m.length > 3 && m !== 'pour'), taille: ingredients.filter((i) => i.groupe === nom).length,
  }));
  return new Set(ingredients.filter((i) => {
    const nom = lire(i.texte).nom;
    const aliment = reconnaitre(nom);
    if (aliment && !PREPARATIONS.has(aliment.id)) return false;
    return groupes.some((g) => g.nom !== i.groupe && g.taille > 1 && (aliment ? g.aliment === aliment : g.mot && motsCles(nom)[0] === g.mot));
  }));
}

/**
 * Estimation pour toute la recette, quantités d'origine. ingredients : [{ texte, groupe }]
 * statut de chaque ligne : 'compte', 'negligeable', 'maison' (déjà compté), 'inconnu' (ingrédient non reconnu), 'sans-poids'.
 */
export function nutrition(ingredients) {
  const total = { kcal: 0, proteines: 0, glucides: 0, lipides: 0, sel: 0, grammes: 0 };
  const maison = faitsMaison(ingredients);
  const details = ingredients.map((ingredient) => {
    const ligne = ingredient.texte;
    const p = lire(ligne);
    const aliment = identifier(p);
    const brut = poids(p, aliment);
    const grammes = brut === null ? null : brut * partComestible(ligne, aliment);
    if (maison.has(ingredient)) return { ligne, aliment, grammes, kcal: 0, statut: 'maison' };
    total.grammes += grammes ?? 0;
    if (aliment && NEGLIGEABLES.has(aliment.id)) {
      total.sel += ((aliment.pour100g?.sel ?? 0) * (grammes ?? 0)) / 100;
      return { ligne, aliment, grammes, kcal: 0, statut: 'negligeable' };
    }
    if (!aliment?.pour100g) return { ligne, aliment, grammes, kcal: null, statut: 'inconnu' };
    if (grammes === null) return { ligne, aliment, grammes, kcal: null, statut: 'sans-poids' };
    for (const cle of Object.keys(aliment.pour100g)) total[cle] += (aliment.pour100g[cle] * grammes) / 100;
    return { ligne, aliment, grammes, kcal: (aliment.pour100g.kcal * grammes) / 100, statut: 'compte' };
  });
  return { total, details, oublies: details.filter((d) => d.statut === 'inconnu' || d.statut === 'sans-poids') };
}
