// Lecture d'une ligne d'ingrédient (« 2 càs d'huile »), mise à l'échelle et affichage.

/** Minuscules sans accents, longueur conservée (les positions restent valables dans le texte d'origine). */
export function sansAccents(texte) {
  let sortie = '';
  for (const c of texte) {
    const base = c.normalize('NFD')[0].toLowerCase();
    sortie += base.length === c.length ? base : c;
  }
  return sortie.replace(/[’‘´`]/g, "'");
}

// --- Nombres -----------------------------------------------------------------

const FRACTIONS = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8 };
const MOTS_NOMBRES = {
  'une demi': 0.5, 'un demi': 0.5, demi: 0.5, demie: 0.5, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5,
  six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12, half: 0.5, one: 1, two: 2, three: 3, four: 4, five: 5,
};
const SIGNES = Object.keys(FRACTIONS).join('');
const CHIFFRES = `(?:\\d+\\s+\\d+\\s*[/⁄]\\s*\\d+|\\d+\\s*[/⁄]\\s*\\d+|\\d+(?:[.,]\\d+)?\\s?[${SIGNES}]|\\d+(?:[.,]\\d+)?|[${SIGNES}])`;
const MOTS = `(?:${Object.keys(MOTS_NOMBRES).sort((a, b) => b.length - a.length).join('|')})(?=[\\s-])`;
const NOMBRE = `(?:${CHIFFRES}|${MOTS})`;

export function lireNombre(texte) {
  const t = sansAccents(texte).trim().replace('⁄', '/');
  if (t in MOTS_NOMBRES) return MOTS_NOMBRES[t];
  let m;
  if ((m = t.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/))) return +m[1] + m[2] / m[3];
  if ((m = t.match(/^(\d+)\s*\/\s*(\d+)$/))) return m[1] / m[2];
  const signe = FRACTIONS[t.at(-1)];
  if (signe) return (parseFloat(t.slice(0, -1).replace(',', '.')) || 0) + signe;
  return parseFloat(t.replace(',', '.'));
}

// --- Unités ------------------------------------------------------------------

const CUILLERE = '(?:c(?:uill?(?:[eè]r(?:e|ee)?s?)?)?(?:\\(s\\))?)';
// [identifiant, motif, type, valeur en g ou ml, singulier, pluriel]
const UNITES = [
  ['kg', 'kilogrammes?|kilos?|kgs?', 'masse', 1000, 'kg'],
  ['mg', 'mg', 'masse', 0.001, 'mg'],
  ['g', 'grammes?|grams?|grs?|g', 'masse', 1, 'g'],
  ['livre', 'livres?', 'masse', 500, 'livre', 'livres'],
  ['lb', 'pounds?|lbs?', 'masse', 453.6, 'lb'],
  ['oz', 'ounces?|oz', 'masse', 28.35, 'oz'],
  ['cas', `${CUILLERE}\\.?\\s*a\\.?\\s*(?:soupe|table|s)|cas|cs|tablespoons?|tbsps?|tbs`, 'volume', 15, 'c. à soupe'],
  ['cac', `${CUILLERE}\\.?\\s*a\\.?\\s*(?:cafe|the|moka|c|t)|cac|teaspoons?|tsps?`, 'volume', 5, 'c. à café'],
  ['ml', 'millilitres?|mls?', 'volume', 1, 'ml'],
  ['cl', 'centilitres?|cls?', 'volume', 10, 'cl'],
  ['dl', 'decilitres?|dls?', 'volume', 100, 'dl'],
  ['l', 'litres?|liters?|l', 'volume', 1000, 'l'],
  ['cup', 'cups?', 'volume', 240, 'cup', 'cups'],
  ['tasse', 'tasses?', 'volume', 250, 'tasse', 'tasses'],
  ['pint', 'pints?', 'volume', 473, 'pint', 'pints'],
  ['verre', 'verres?', 'compte', null, 'verre', 'verres'],
  ['bol', 'bols?', 'compte', null, 'bol', 'bols'],
  ['louche', 'louches?', 'compte', null, 'louche', 'louches'],
  ['pincee', 'pincees?|pinch(?:es)?', 'compte', null, 'pincée', 'pincées'],
  ['poignee', 'poignees?|handfuls?', 'compte', null, 'poignée', 'poignées'],
  ['gousse', 'gousses?|cloves?', 'compte', null, 'gousse', 'gousses'],
  ['tranche', 'tranches?|slices?', 'compte', null, 'tranche', 'tranches'],
  ['rondelle', 'rondelles?', 'compte', null, 'rondelle', 'rondelles'],
  ['feuille', 'feuilles?(?!\\s+de\\s+(?:brick|filo|lasagne|chene))', 'compte', null, 'feuille', 'feuilles'],
  ['sachet', 'sachets?', 'compte', null, 'sachet', 'sachets'],
  ['paquet', 'paquets?|packets?', 'compte', null, 'paquet', 'paquets'],
  ['boite', 'boites?|conserves?|cans?|tins?', 'compte', null, 'boîte', 'boîtes'],
  ['bocal', 'bocal|bocaux', 'compte', null, 'bocal', 'bocaux'],
  ['pot', 'pots?(?!\\s*-?\\s*au)', 'compte', null, 'pot', 'pots'],
  ['brique', 'briques?|briquettes?', 'compte', null, 'brique', 'briques'],
  ['barquette', 'barquettes?', 'compte', null, 'barquette', 'barquettes'],
  ['bouteille', 'bouteilles?', 'compte', null, 'bouteille', 'bouteilles'],
  ['canette', 'canettes?', 'compte', null, 'canette', 'canettes'],
  ['tube', 'tubes?', 'compte', null, 'tube', 'tubes'],
  ['rouleau', 'rouleaux?', 'compte', null, 'rouleau', 'rouleaux'],
  ['plaquette', 'plaquettes?|sticks?', 'compte', null, 'plaquette', 'plaquettes'],
  ['tablette', 'tablettes?', 'compte', null, 'tablette', 'tablettes'],
  ['bouquet', 'bouquets?(?!\\s+garni)|bunch(?:es)?', 'compte', null, 'bouquet', 'bouquets'],
  ['botte', 'bottes?', 'compte', null, 'botte', 'bottes'],
  ['brin', 'brins?|sprigs?', 'compte', null, 'brin', 'brins'],
  ['branche', 'branches?', 'compte', null, 'branche', 'branches'],
  ['tige', 'tiges?|stalks?', 'compte', null, 'tige', 'tiges'],
  ['tete', 'tetes?', 'compte', null, 'tête', 'têtes'],
  ['bulbe', 'bulbes?', 'compte', null, 'bulbe', 'bulbes'],
  ['cube', 'cubes?', 'compte', null, 'cube', 'cubes'],
  ['carre', "carres?(?=\\s+(?:de\\s+)?choc)", 'compte', null, 'carré', 'carrés'],
  ['morceau', 'morceaux?', 'compte', null, 'morceau', 'morceaux'],
  ['baton', 'batons?', 'compte', null, 'bâton', 'bâtons'],
  ['noix', 'noix(?=\\s+de\\s+(?:beurre|margarine))', 'compte', null, 'noix', 'noix'],
  ['noisette', 'noisettes?(?=\\s+de\\s+(?:beurre|margarine))', 'compte', null, 'noisette', 'noisettes'],
  ['filet', "filets?(?=\\s+(?:d'huile|de\\s+(?:vinaigre|citron|jus|miel)))", 'compte', null, 'filet', 'filets'],
  ['trait', 'traits?|dash(?:es)?', 'compte', null, 'trait', 'traits'],
  ['goutte', 'gouttes?|drops?', 'compte', null, 'goutte', 'gouttes'],
  ['bouchon', 'bouchons?', 'compte', null, 'bouchon', 'bouchons'],
  ['dosette', 'dosettes?', 'compte', null, 'dosette', 'dosettes'],
  ['boule', 'boules?', 'compte', null, 'boule', 'boules'],
  ['zeste', 'zestes?', 'compte', null, 'zeste', 'zestes'],
  ['pave', 'paves?', 'compte', null, 'pavé', 'pavés'],
].map(([id, motif, type, valeur, un, plusieurs]) => ({
  id, type, valeur, un, plusieurs: plusieurs ?? un, regex: new RegExp(`^(?:${motif})(?:\\(e?s\\))?\\.?(?![a-z0-9œ])`),
}));
export const UNITE = Object.fromEntries(UNITES.map((u) => [u.id, u]));

const ADJECTIFS = /^(?:(?:tres\s+)?(?:gros|grosses?|petite?s?|bonne?s?|bons?|belles?|beaux?|grande?s?|rases?|bombees?|pleines?|demi)[\s-]+)+/;
const DEBUT = new RegExp(`^(?:environ\\s+|~\\s*|≈\\s*)?(${NOMBRE})(?:\\s*(?:a|-|–|ou|to|or)\\s*(${NOMBRE}))?\\s*-?\\s*`);

function trouverUnite(texteNormalise) {
  for (const u of UNITES) {
    const m = texteNormalise.match(u.regex);
    if (m) return { unite: u, longueur: m[0].length };
  }
  return null;
}

/** Remet au propre une ligne copiée d'un site : puces, espaces, « Oeuf(s) », « 200 g Courgettes ». */
export function nettoyerLigne(ligne, { francais = true } = {}) {
  let t = ligne.replace(/[\s\u00a0\u202f]+/g, ' ').trim();
  t = t.replace(/^(?:[-–—•·*▢☐✔✓►▪]\s*)+/, '').trim();
  t = t.replace(/\s+([,)])/g, '$1').replace(/\(\s+/g, '(');
  if (!francais) return t;
  t = t.replace(/(\d)\.(\d)/g, '$1,$2');
  // « Farine : 200 g » → « 200 g Farine »
  const envers = lire(t).qte === null && sansAccents(t).match(new RegExp(`^([^\\d(]+?)\\s*[:=–-]?\\s*(${CHIFFRES}\\s*(?:kg|gr?|ml|cl|dl|l|cas|cac))\\.?$`));
  if (envers) t = `${t.slice(t.length - envers[2].length)} ${t.slice(0, envers[1].length)}`.replace(/\s+/g, ' ');
  const p = lire(t);
  if (/\(e?s\)/.test(t)) {
    const pluriel = p.qte === null || p.unite?.type === 'masse' || p.unite?.type === 'volume' || p.qte >= 2;
    t = t.replace(/\((e?s)\)/g, pluriel ? '$1' : '');
  }
  t = t.replace(/^([\d\s½¼¾⅓⅔,/]+)(\p{Lu}\p{Ll}{2,})/u, (tout, n, mot) => n + mot.toLowerCase());
  // « 250 g farine » → « 250 g de farine »
  const q = lire(t);
  if (q.unite && q.nom && !/^\s*(?:de |du |des |d'|à |a |en |\(|,|:)/.test(sansAccents(q.suite)) && q.suite.trim()) {
    let nom = q.suite.trim();
    if (/^\p{Lu}\p{Ll}/u.test(nom)) nom = nom[0].toLowerCase() + nom.slice(1);
    t = t.slice(0, t.length - q.suite.length).trimEnd() + ' ' + de(nom);
  }
  return t;
}

/** « de » ou « d' » selon la première lettre. */
export function de(nom) {
  return /^(?:[aeiouyœæ]|h(?:uile|erbe|uitre))/.test(sansAccents(nom)) && !/^(?:yaourt|yogourt)/.test(sansAccents(nom)) ? `d'${nom}` : `de ${nom}`;
}

/**
 * Découpe une ligne d'ingrédient.
 * { texte, qte, qteMax, adjectif, unite, uniteTexte, suite, nom, parUnite, totalPrecise }
 * - suite : tout ce qui suit la quantité et l'unité, tel quel
 * - nom : l'ingrédient seul, sans parenthèses ni « de »
 * - parUnite : grammes par contenant (« 2 boîtes de 400 g de tomates »)
 * - totalPrecise : grammes donnés entre parenthèses (« 3 feuilles de gélatine (6 g) »)
 */
export function lire(ligne) {
  const texte = ligne.trim();
  const norme = sansAccents(texte);
  const resultat = { texte, qte: null, qteMax: null, adjectif: '', unite: null, uniteTexte: '', suite: texte, nom: '', parUnite: null, totalPrecise: null };
  const m = /^un peu\b/.test(norme) ? null : norme.match(DEBUT);
  if (m) {
    resultat.qte = lireNombre(m[1]);
    if (m[2]) resultat.qteMax = lireNombre(m[2]);
    let position = m[0].length;
    const adj = norme.slice(position).match(ADJECTIFS);
    const u = trouverUnite(norme.slice(position)) ?? (adj && trouverUnite(norme.slice(position + adj[0].length)));
    if (u) {
      if (adj && !trouverUnite(norme.slice(position))) {
        resultat.adjectif = texte.slice(position, position + adj[0].length).trim();
        position += adj[0].length;
      }
      resultat.unite = u.unite;
      resultat.uniteTexte = texte.slice(position, position + u.longueur);
      position += u.longueur;
    }
    resultat.suite = texte.slice(position);
  }
  const sansParentheses = resultat.suite.replace(/\([^)]*\)?/g, ' ');
  let nom = sansParentheses.trim();
  if (resultat.unite?.type === 'compte') {
    const contenant = sansAccents(nom).match(new RegExp(`^de\\s+(${CHIFFRES})\\s*(kg|g|cl|ml|l)\\b`));
    if (contenant) {
      resultat.parUnite = lireNombre(contenant[1]) * UNITE[contenant[2]].valeur;
      nom = nom.slice(contenant[0].length).trim();
    }
  }
  resultat.nom = nom.replace(/^(?:de la |de l['’]|du |des |de |d['’]|of )/i, '').replace(/\s+/g, ' ').trim();
  const total = sansAccents(resultat.suite).match(new RegExp(`\\(\\s*(?:soit\\s+|environ\\s+|≈\\s*)*(${CHIFFRES})\\s*(kg|g)\\b`));
  if (total) resultat.totalPrecise = lireNombre(total[1]) * UNITE[total[2]].valeur;
  return resultat;
}

// --- Affichage ---------------------------------------------------------------

const SIGNES_AFFICHES = [[1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾']];

/** 1.5 → « 1 ½ » : pour ce qui se compte (œufs, cuillères…). */
export function enFraction(n) {
  if (n <= 0) return '0';
  let entier = Math.floor(n + 1e-9);
  const reste = n - entier;
  let meilleur = [0, ''];
  for (const s of [[0, ''], ...SIGNES_AFFICHES, [1, '']]) {
    if (Math.abs(s[0] - reste) < Math.abs(meilleur[0] - reste)) meilleur = s;
  }
  if (meilleur[0] === 1) entier += 1;
  if (!entier && !meilleur[1]) return '⅛';
  return [entier || '', meilleur[1]].filter(Boolean).join(' ');
}

/** Nombre décimal à la française, arrondi à une précision utile en cuisine. */
export function enDecimal(n) {
  const pas = n >= 250 ? 5 : n >= 20 ? 1 : n >= 5 ? 0.5 : 0.1;
  const arrondi = Math.round(n / pas) * pas;
  return (arrondi || Math.round(n * 100) / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2, useGrouping: false });
}

const INVARIABLES = new Set(['gros', 'ananas', 'anchois', 'radis', 'frais', 'epais', 'mais', 'jus', 'cassis', 'couscous', 'pois', 'noix', 'dos',
  'panais', 'brebis', 'bras', 'ras', 'colis', 'coulis', 'francais', 'anglais', 'chinois', 'bois', 'riz', 'tapas', 'os', 'surimi', 'sans', 'moins', 'plus', 'tres', 'fois', 'hachis', 'taboulé', 'salsifis', 'pastis', 'tournedos', 'cours']);
const ARRET = /^(?:de|du|des|a|au|aux|en|et|ou|avec|pour|sans|non|bien|mi|tres|pas|type)$|^d'|^[(,]/;

/** Accorde les premiers mots d'un nom compté : « œufs entiers » ↔ « œuf entier ». */
export function accorder(nom, pluriel) {
  const mots = nom.split(' ');
  for (let i = 0; i < mots.length; i++) {
    const n = sansAccents(mots[i]);
    if (!n || ARRET.test(n)) break;
    const m = mots[i].match(/^([\p{L}œŒ-]+)(.*)$/u);
    if (!m) break;
    const cle = sansAccents(m[1]);
    if (!INVARIABLES.has(cle)) {
      if (pluriel && !/[sxz]$/.test(cle)) m[1] += /(?:eau|au|eu|chou)$/.test(cle) ? 'x' : 's';
      else if (!pluriel && /(?:eaux|aux|eux|choux)$/.test(cle)) m[1] = m[1].slice(0, -1);
      else if (!pluriel && /s$/.test(cle) && cle.length > 3) m[1] = m[1].slice(0, -1);
    }
    mots[i] = m[1] + m[2];
    if (m[2]) break; // virgule, parenthèse…
  }
  return mots.join(' ');
}

/**
 * « (6 g) » suit la quantité ; « (3 à 4 citrons) » ne peut pas être recalculé sans risque, on le signale.
 */
function mettreParenthesesAEchelle(texte, facteur) {
  const motif = new RegExp(`(?<![\\p{L}\\d])(${CHIFFRES})(\\s*)`, 'gu');
  return texte.replace(/\(([^)]*)\)/g, (tout, dedans) => {
    const norme = sansAccents(dedans);
    let sortie = '';
    let fin = 0;
    let ambigu = false;
    for (const m of norme.matchAll(motif)) {
      const apres = m.index + m[0].length;
      const u = trouverUnite(norme.slice(apres));
      if (u) {
        const n = lireNombre(m[1]) * facteur;
        const { un, plusieurs } = u.unite;
        const mot = un === plusieurs ? dedans.slice(apres, apres + u.longueur) : n >= 2 ? plusieurs : un;
        sortie += `${dedans.slice(fin, m.index)}${ecrireQuantite(n, u.unite)} ${mot}`;
        fin = apres + u.longueur;
      } else if (/^(?:a\s+\d|[a-zœ]{3})/.test(norme.slice(apres))) {
        ambigu = true;
      }
    }
    if (fin) return `(${sortie}${dedans.slice(fin)})`;
    return ambigu ? `(à l’origine : ${dedans})` : tout;
  });
}

const METRIQUES = new Set(['kg', 'g', 'mg', 'ml', 'cl', 'dl', 'l']);

function ecrireQuantite(n, unite) {
  return METRIQUES.has(unite?.id) ? enDecimal(n) : enFraction(n);
}

/** Passe à l'unité au-dessus ou en dessous quand le nombre devient illisible (1200 g → 1,2 kg). */
function uniteConfortable(n, unite) {
  const change = (id) => [n * unite.valeur / UNITE[id].valeur, UNITE[id]];
  if (unite.id === 'g' && n >= 1000) return change('kg');
  if (unite.id === 'kg' && n < 1) return change('g');
  if (unite.id === 'ml' && n >= 1000) return change('l');
  if (unite.id === 'cl' && n >= 100) return change('l');
  if (unite.id === 'l' && n < 1) return change('cl');
  if (unite.id === 'cl' && n < 1) return change('ml');
  if (unite.id === 'cas' && n < 0.5) return change('cac');
  return [n, unite];
}

/** Quantité et unité seules : « 1,2 kg », « 3 gousses », « 2 ½ ». */
export function ecrireMesure(qte, unite) {
  if (qte === null) return '';
  if (!unite) return enFraction(qte);
  const [n, u] = uniteConfortable(qte, unite);
  return `${ecrireQuantite(n, u)} ${n >= 2 ? u.plusieurs : u.un}`;
}

/** Réécrit une ligne d'ingrédient pour un facteur donné. Facteur 1 : la ligne d'origine, intacte. */
export function mettreAEchelle(ligne, facteur, { francais = true } = {}) {
  const p = typeof ligne === 'string' ? lire(ligne) : ligne;
  if (Math.abs(facteur - 1) < 1e-9 || p.qte === null) return p.texte;
  const bas = p.qte * facteur;
  const haut = (p.qteMax ?? p.qte) * facteur;
  const suite = mettreParenthesesAEchelle(p.suite, facteur).trim();

  if (!p.unite) {
    const quantite = p.qteMax === null ? enFraction(bas) : `${enFraction(bas)} à ${enFraction(haut)}`;
    return `${quantite} ${francais ? accorder(suite, haut >= 2) : suite}`;
  }

  // Hors du français, on garde le mot de l'autrice (« cups », « tbsp ») sans changer d'unité.
  const [n, unite] = francais ? uniteConfortable(haut, p.unite) : [haut, p.unite];
  const ramene = francais && p.unite.valeur ? p.unite.valeur / unite.valeur : 1;
  const quantite = p.qteMax === null ? ecrireQuantite(n, unite) : `${ecrireQuantite(bas * ramene, unite)} à ${ecrireQuantite(n, unite)}`;
  const adjectif = francais && p.adjectif ? accorder(p.adjectif, n >= 2) : p.adjectif;
  let mot = n >= 2 ? unite.plusieurs : unite.un;
  if (!francais) {
    const singulier = p.uniteTexte.replace(/([a-z]{3,})s$/i, '$1');
    mot = n > 1 && /^(?:cup|clove|slice|can|tin|sprig|stalk|stick|handful|packet|drop|pint|pound|ounce|teaspoon|tablespoon)$/i.test(singulier) ? `${singulier}s` : singulier;
  }
  return [quantite, adjectif, mot, suite].filter(Boolean).join(' ');
}

const UNITES_ANGLAISES = new Set(['cup', 'pint', 'oz', 'lb', 'tasse']);

/** Équivalent métrique pour les tasses, onces et compagnie ; chaîne vide sinon. */
export function equivalentMetrique(ligne, facteur) {
  const p = typeof ligne === 'string' ? lire(ligne) : ligne;
  if (p.qte === null || !UNITES_ANGLAISES.has(p.unite?.id)) return '';
  const n = p.qte * facteur * p.unite.valeur;
  return ecrireMesure(n, UNITE[p.unite.type === 'masse' ? 'g' : 'ml']);
}
