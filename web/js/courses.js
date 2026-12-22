// Liste de courses : additionne les mêmes ingrédients d'une recette à l'autre.
import { ALIMENT, faitsMaison, motsCles, poids, RAYONS, reconnaitre } from './aliments.js';
import { ecrireMesure, lire, mettreAEchelle, UNITE } from './ingredients.js';
import { charger, enregistrer } from './pont.js';

let etat = charger('courses', { entrees: [], faits: [] });
const garder = () => enregistrer('courses', etat);

/** Rarement à acheter : décochés d'office quand on ajoute une recette. */
export const dansLePlacard = (ligne) => ['eau', 'sel', 'poivre'].includes(reconnaitre(lire(ligne).nom)?.id);

/** Remplace dans la liste ce qui venait déjà de cette recette (sauf ce qu'a ajouté le planning). */
export function ajouterRecette(recette, ingredients, facteur) {
  etat.entrees = etat.entrees.filter((e) => e.recetteId !== recette.id || e.prevu);
  for (const { texte } of ingredients) {
    etat.entrees.push({ ligne: mettreAEchelle(texte, facteur, recette), recetteId: recette.id, recette: recette.titre });
  }
  oublierLesCochesPerdues();
  garder();
}

// --- Courses du planning : chaque ligne se souvient du repas prévu (prevu) et de la quantité d'origine (base) ---

/** Lignes d'ingrédients de plusieurs repas prévus : [{ id, recette, facteur }] */
export const lignesPrevues = (repas) => repas.flatMap(({ id, recette, facteur }) => {
  const maison = faitsMaison(recette.ingredients);
  return recette.ingredients.filter((i) => !maison.has(i)).map(({ texte }) => ({
    ligne: mettreAEchelle(texte, facteur, recette), base: texte, francais: recette.francais, recetteId: recette.id, recette: recette.titre, prevu: id,
  }));
});

/**
 * Met ces repas dans la liste. cles : les articles à acheter, tels que donnés par grouper().
 * Refaire l'opération remplace, sans jamais compter deux fois.
 */
export function ajouterPrevus(repas, cles, prevusExistants) {
  const ids = new Set(repas.map((r) => r.id));
  const recettes = new Set(repas.map((r) => r.recette.id));
  etat.entrees = etat.entrees.filter((e) => (e.prevu ? !ids.has(e.prevu) && prevusExistants.has(e.prevu) : !recettes.has(e.recetteId)));
  etat.entrees.push(...lignesPrevues(repas).filter((e) => cles.has(cleDe(e.ligne))));
  oublierLesCochesPerdues();
  garder();
}

export const dejaPrevue = (recetteId) => etat.entrees.some((e) => e.prevu && e.recetteId === recetteId);

/** Le nombre de parts d'un repas prévu a changé. Renvoie true si la liste a bougé. */
export function ajusterPrevu(id, facteur) {
  const lignes = etat.entrees.filter((e) => e.prevu === id);
  for (const e of lignes) e.ligne = mettreAEchelle(e.base, facteur, e);
  if (lignes.length) garder();
  return lignes.length > 0;
}

/** Repas annulé. Renvoie de quoi le remettre. */
export function retirerPrevu(id) {
  const retirees = etat.entrees.filter((e) => e.prevu === id);
  etat.entrees = etat.entrees.filter((e) => e.prevu !== id);
  oublierLesCochesPerdues();
  if (retirees.length) garder();
  return () => { etat.entrees.push(...retirees); if (retirees.length) garder(); };
}

export function ajouterLigne(ligne, recette) {
  etat.entrees.push({ ligne, recetteId: recette?.id ?? null, recette: recette?.titre ?? '' });
  const cle = cleDe(ligne);
  etat.faits = etat.faits.filter((c) => c !== cle);
  garder();
}

export function cocher(cle, fait) {
  etat.faits = etat.faits.filter((c) => c !== cle);
  if (fait) etat.faits.push(cle);
  garder();
}

/** Retire de la liste ce qui est dans le chariot, et le renvoie. */
export function retirerCoches() {
  const achetes = grouper(etat.entrees).filter((a) => etat.faits.includes(a.cle));
  etat.entrees = etat.entrees.filter((e) => !etat.faits.includes(cleDe(e.ligne)));
  etat.faits = [];
  garder();
  return achetes;
}

/** Vide tout et renvoie de quoi annuler. */
export function vider() {
  const avant = etat;
  etat = { entrees: [], faits: [] };
  garder();
  return () => { etat = avant; garder(); };
}

export const reste = () => grouper(etat.entrees).filter((a) => !etat.faits.includes(a.cle)).length;

const OEUFS = new Set(['oeuf', 'oeuf_blanc', 'oeuf_jaune']);

/** Ce qui fait que deux lignes parlent du même article : « 3 jaunes d’œufs » et « 2 œufs » → oeuf. */
export function cleDe(ligne) {
  const p = lire(ligne);
  const aliment = reconnaitre(p.nom);
  if (aliment) return OEUFS.has(aliment.id) ? 'oeuf' : aliment.id;
  return motsCles(p.nom || ligne).join(' ') || ligne;
}

function oublierLesCochesPerdues() {
  const cles = new Set(etat.entrees.map((e) => cleDe(e.ligne)));
  etat.faits = etat.faits.filter((c) => cles.has(c));
}

/** [{ cle, nom, mesure, rayon, entrees }] */
export function grouper(entrees) {
  const groupes = new Map();
  for (const entree of entrees) {
    const cle = cleDe(entree.ligne);
    if (!groupes.has(cle)) groupes.set(cle, []);
    groupes.get(cle).push({ ...entree, p: lire(entree.ligne) });
  }
  return [...groupes].map(([cle, liste]) => {
    const aliment = ALIMENT[cle];
    const nom = cle === 'oeuf' ? 'œufs' : liste.map((e) => e.p.nom || e.ligne).sort((a, b) => a.length - b.length)[0];
    return {
      cle,
      nom: nom[0].toUpperCase() + nom.slice(1),
      mesure: cle === 'oeuf' ? compterLesOeufs(liste) : additionner(liste),
      rayon: aliment?.rayon ?? 'autre',
      entrees: liste.map(({ ligne, recette }) => ({ ligne, recette })),
    };
  });
}

function additionner(liste) {
  const sommes = new Map();
  for (const { p } of liste) {
    if (p.qte === null) continue;
    const type = p.unite ? (p.unite.valeur ? p.unite.type : p.unite.id) : 'piece';
    const contenant = p.parUnite ? `${type}:${p.parUnite}` : type;
    const s = sommes.get(contenant) ?? { total: 0, unites: new Set(), unite: p.unite, parUnite: p.parUnite };
    s.total += (p.qteMax ?? p.qte) * (p.unite?.valeur ?? 1);
    s.unites.add(p.unite?.id);
    sommes.set(contenant, s);
  }
  return [...sommes.values()].map((s) => {
    if (!s.unite?.valeur) return ecrireMesure(s.total, s.unite) + (s.parUnite ? ` de ${ecrireMesure(s.parUnite, UNITE.g)}` : '');
    // Même unité partout (3 c. à soupe + 2 c. à soupe) : on la garde. Sinon, grammes ou millilitres.
    const unite = s.unites.size === 1 ? s.unite : UNITE[s.unite.type === 'masse' ? 'g' : 'ml'];
    return ecrireMesure(s.total / unite.valeur, unite);
  }).join(' + ');
}

/** 5 jaunes et 4 blancs, ça fait 5 œufs à acheter, pas 9. */
function compterLesOeufs(liste) {
  const n = { oeuf: 0, oeuf_blanc: 0, oeuf_jaune: 0 };
  for (const { p } of liste) {
    const aliment = reconnaitre(p.nom);
    const grammes = p.unite ? poids(p, aliment) : null;
    n[aliment.id] += grammes ? grammes / aliment.piece : p.qteMax ?? p.qte ?? 0;
  }
  const total = Math.ceil(n.oeuf + Math.max(n.oeuf_blanc, n.oeuf_jaune) - 0.05);
  return total ? String(total) : '';
}

/** Liste prête à afficher : [{ rayon, titre, articles: [{ …, fait }] }] */
export function parRayon() {
  const articles = grouper(etat.entrees).map((a) => ({ ...a, fait: etat.faits.includes(a.cle) }));
  return RAYONS.map(([rayon, titre]) => ({
    rayon, titre, articles: articles.filter((a) => a.rayon === rayon).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
  })).filter((r) => r.articles.length);
}

export const ecrireArticle = (a) => (a.mesure ? `${a.nom} : ${a.mesure}` : a.nom);

export function enTexte() {
  return parRayon().map((r) => {
    const manque = r.articles.filter((a) => !a.fait);
    return manque.length ? `${r.titre}\n${manque.map((a) => `- ${ecrireArticle(a)}`).join('\n')}` : '';
  }).filter(Boolean).join('\n\n');
}
