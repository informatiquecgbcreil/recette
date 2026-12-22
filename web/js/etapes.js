// Durées à minuter dans le texte d'une étape, et ingrédients utiles à cette étape.
import { motsCles, reconnaitre, reperer } from './aliments.js';
import { lire, lireNombre, sansAccents } from './ingredients.js';

const N = '(?:\\d+(?:[.,]\\d+)?(?:\\s*[½¼¾])?|½|une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|douze|quinze|vingt|trente|quarante|half an|an|one|two|three)';
const H = '(?:heures?|hours?|hrs?|h)(?![a-z])';
const M = "(?:minutes?|mins?|mn|')(?![a-z])";
const S = "(?:secondes?|seconds?|secs?|s)(?![a-z])";
const ENTRE = '\\s*(?:a|-|–|ou|et|to|or)\\s*';
const GRANDS = { quinze: 15, vingt: 20, trente: 30, quarante: 40, an: 1, 'half an': 0.5 };
const valeur = (t) => GRANDS[t] ?? lireNombre(t);

// Du plus précis au plus général ; chaque motif renvoie [secondes, secondesMax].
const MOTIFS = [
  [/trois[\s-]quarts?\s+d'heures?/, () => [2700]],
  [/(?:un\s+|1\s+)?quart\s+d'heure/, () => [900]],
  [/(?:(?:une?\s+|1\s+)?demie?[\s-]*|1\s*\/\s*2\s+)heure/, () => [1800]],
  [new RegExp(`(${N})\\s*${H}\\s*et\\s+demie`), (m) => [valeur(m[1]) * 3600 + 1800]],
  [new RegExp(`(${N})\\s*${H}\\s*et\\s+quart`), (m) => [valeur(m[1]) * 3600 + 900]],
  [new RegExp(`(${N})${ENTRE}(${N})\\s*${H}`), (m) => [valeur(m[1]) * 3600, valeur(m[2]) * 3600]],
  [new RegExp(`(\\d+)\\s*(?:heures?|h)\\s*(?:et\\s+)?(\\d{1,2})(?:\\s*${M})?(?!\\d|\\s*(?:g|cl|ml|kg|%|°))`), (m) => [m[1] * 3600 + m[2] * 60]],
  [new RegExp(`(${N})\\s*${H}`), (m) => [valeur(m[1]) * 3600]],
  [new RegExp(`(${N})(?:\\s*${M})?${ENTRE}(${N})\\s*${M}`), (m) => [valeur(m[1]) * 60, valeur(m[2]) * 60]],
  [new RegExp(`(\\d+)\\s*${M}\\s*(?:et\\s+)?(\\d{1,2})(?:\\s*${S})?(?!\\d|\\s*(?:g|cl|ml|kg|%|°))`), (m) => [m[1] * 60 + +m[2]]],
  [new RegExp(`(${N})\\s*${M}`), (m) => [valeur(m[1]) * 60]],
  [/(?:une\s+)?(dizaine|quinzaine|vingtaine|trentaine)\s+de\s+minutes?/, (m) => [{ dizaine: 10, quinzaine: 15, vingtaine: 20, trentaine: 30 }[m[1]] * 60]],
  [new RegExp(`(${N})${ENTRE}(${N})\\s*${S}`), (m) => [valeur(m[1]), valeur(m[2])]],
  [new RegExp(`(${N})\\s*${S}`), (m) => [valeur(m[1])]],
].map(([r, f]) => [new RegExp(`(?<![\\p{L}\\d.,/])${r.source}`, 'u'), f]);

/** [{ debut, fin, texte, secondes, secondesMax }] : positions dans le texte d'origine. */
export function durees(texte) {
  const norme = sansAccents(texte);
  const trouvees = [];
  let depuis = 0;
  while (depuis < norme.length) {
    let premier = null;
    for (const [regex, calcul] of MOTIFS) {
      const reste = norme.slice(depuis);
      const m = reste.match(regex);
      if (m && (!premier || m.index < premier.m.index || (m.index === premier.m.index && m[0].length > premier.m[0].length))) premier = { m, calcul };
    }
    if (!premier) break;
    const debut = depuis + premier.m.index;
    const fin = debut + premier.m[0].length;
    const [secondes, max] = premier.calcul(premier.m);
    // « à 20 h » est une heure de la journée ; au-delà de 24 h, un minuteur n'a plus de sens.
    if (secondes >= 5 && secondes <= 86400) {
      trouvees.push({ debut, fin, texte: texte.slice(debut, fin).trim(), secondes, secondesMax: max ?? null });
    }
    depuis = fin;
  }
  return trouvees;
}

/** 5400 → « 1 h 30 » */
export function ecrireDuree(secondes) {
  const h = Math.floor(secondes / 3600);
  const m = Math.floor((secondes % 3600) / 60);
  const s = Math.round(secondes % 60);
  if (h) return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
  if (m) return s ? `${m} min ${String(s).padStart(2, '0')}` : `${m} min`;
  return `${s} s`;
}

const VIDES = new Set(['pour', 'preparation', 'recette', 'realisation', 'preparer', 'faire', 'une', 'un', 'et', 'ou', 'avec', 'base', 'ingredient']);
const motsTitre = (t) => motsCles(t ?? '').filter((m) => m.length > 2 && !VIDES.has(m) && !/^\d/.test(m));

/**
 * Ingrédients (objets { texte, groupe }) cités dans une étape ({ texte, groupe }).
 * Quand un même ingrédient sert à plusieurs sous-recettes, on garde celui de la sous-recette en cours.
 */
export function ingredientsDeLEtape(etape, ingredients) {
  const mots = motsCles(etape.texte);
  const pris = new Array(mots.length).fill(false);
  const cites = [];

  const candidats = ingredients.map((ingredient, rang) => {
    const { nom } = lire(ingredient.texte);
    const aliment = reconnaitre(nom);
    // Les mots par lesquels une étape peut désigner cet ingrédient, du plus précis au plus vague.
    const sequences = [];
    const motsNom = motsCles(nom.split(/,|\sou\s/)[0]);
    const repere = reperer(motsNom).find((x) => x.aliment === aliment);
    if (repere) sequences.push(motsNom.slice(repere.position, repere.position + repere.longueur));
    if (aliment) sequences.push(...aliment.mots.map(motsCles));
    const tete = repere ? motsNom[repere.position] : motsNom.find((m) => m.length > 2 && !/^(?:gro|petit|bon|beau|grand)/.test(m));
    if (tete) sequences.push([tete]);
    return { ingredient, rang, sequences };
  });

  const toutes = candidats.flatMap((c) => c.sequences.map((s, i) => ({ c, s, vague: i === c.sequences.length - 1 })));
  toutes.sort((a, b) => b.s.length - a.s.length || a.vague - b.vague);
  const parPosition = new Map();
  for (const { c, s } of toutes) {
    if (!s.length) continue;
    for (let i = 0; i + s.length <= mots.length; i++) {
      if (!s.every((m, k) => mots[i + k] === m)) continue;
      const deja = parPosition.get(i);
      if (deja ? deja.longueur > s.length : pris.slice(i, i + s.length).some(Boolean)) continue;
      if (!deja) {
        parPosition.set(i, { longueur: s.length, qui: new Set() });
        pris.fill(true, i, i + s.length);
      }
      parPosition.get(i).qui.add(c);
    }
  }
  for (const { qui } of parPosition.values()) cites.push([...qui]);

  const titreEtape = motsTitre(etape.groupe);
  const parente = (c) => motsTitre(c.ingredient.groupe).filter((m) => titreEtape.includes(m)).length;
  const proche = Math.max(0, ...candidats.map(parente));
  const retenus = new Set(cites.flat().filter((c) => {
    if (proche) return parente(c) === proche;
    // Étape d'assemblage : « la ganache vanille » désigne la préparation, pas les gousses de vanille.
    return !motsTitre(c.ingredient.groupe).includes(c.sequences.at(-1)?.[0]);
  }));
  return [...retenus].sort((a, b) => a.rang - b.rang).map((c) => c.ingredient);
}
