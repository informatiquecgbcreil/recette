// Transforme une page de recette (ou un texte collé) en recette structurée.
import { reconnaitre } from './aliments.js';
import { durees } from './etapes.js';
import { lire, nettoyerLigne, sansAccents } from './ingredients.js';

const propre = (t) => (t ?? '').replace(/[\s\u00a0\u202f\u200b]+/g, ' ').trim();
const phrase = (t) => propre(t).replace(/([.!?])(\p{Lu}\p{Ll})/gu, '$1 $2');
const liste = (x) => (Array.isArray(x) ? x : x === undefined || x === null ? [] : [x]);

/**
 * Point d'entrée : un Document (DOMParser) et l'adresse de la page.
 * Renvoie { titre, autrice, site, source, image, portions, unitePortions, temps, ingredients, etapes, notes, kcalSite, francais }
 * ou null si la page ne contient pas de recette reconnaissable.
 */
export function extraireRecette(doc, adresse) {
  const francais = !/^(?!fr)[a-z]{2}\b/i.test(doc.documentElement?.getAttribute('lang') ?? '');
  const donnees = lireJsonLd(doc, francais);
  const recettes = [lireWprm(doc, francais), donnees, lireMicrodonnees(doc, francais), lireTexteDeLaPage(doc, francais)];
  const recette = recettes.find((r) => r?.ingredients.length >= 2 && r.etapes.length) ?? recettes.find((r) => r?.ingredients.length >= 2);
  if (!recette) return null;

  const meta = (nom) => propre(doc.querySelector(`meta[property="${nom}"], meta[name="${nom}"]`)?.getAttribute('content'));
  const complete = (cle, ...autres) => recette[cle] || donnees?.[cle] || autres.find(Boolean) || null;
  const source = adresseSure(doc.querySelector('link[rel="canonical"]')?.getAttribute('href'), adresse) ?? adresseSure(adresse);
  const site = meta('og:site_name') || (source ? new URL(source).hostname.replace(/^www\./, '') : '');
  const titre = complete('titre', meta('og:title'), propre(doc.querySelector('h1')?.textContent), propre(doc.title)) ?? 'Recette sans titre';
  return {
    titre,
    autrice: complete('autrice', meta('author'), propre(doc.querySelector('[rel="author"], .author-name, .post-author .fn, [itemprop="author"]')?.textContent)) ?? site,
    site,
    source,
    image: adresseSure(complete('image', meta('og:image'), meta('twitter:image')), adresse),
    portions: complete('portions') ?? 4,
    unitePortions: recette.unitePortions || donnees?.unitePortions || 'personnes',
    temps: { ...donnees?.temps, ...recette.temps },
    ingredients: recette.ingredients,
    etapes: nettoyerEtapes(recette.etapes, titre),
    notes: recette.notes ?? '',
    kcalSite: complete('kcalSite'),
    francais,
  };
}

/** N'accepte que des adresses web chiffrées ; tout le reste (javascript:, data:…) est refusé. */
export function adresseSure(url, base) {
  if (!url) return null;
  try {
    const u = new URL(url, base);
    if (u.protocol === 'http:') u.protocol = 'https:';
    return u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

function nettoyerEtapes(etapes, titre) {
  const sorties = [];
  for (const e of etapes) {
    const texte = phrase(e.texte).replace(/^(?:[ée]tape|step)\s*\d+\s*[:.–-]?\s*/i, '').replace(/^\d{1,2}\s*[.)°–-]\s+/, '').trim();
    if (texte.length < 3 || texte === titre) continue;
    sorties.push({ texte, groupe: e.groupe && e.groupe !== titre ? e.groupe : '' });
  }
  if (sorties.length === 1 && sorties[0].texte.length > 400) return enParagraphes(sorties[0].texte).map((texte) => ({ texte, groupe: sorties[0].groupe }));
  return sorties;
}

/** Un pavé unique devient plusieurs étapes d'environ deux phrases. */
function enParagraphes(texte) {
  const phrases = texte.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g) ?? [texte];
  const blocs = [''];
  for (const p of phrases) {
    if (blocs.at(-1).length > 120) blocs.push('');
    blocs[blocs.length - 1] = `${blocs.at(-1)} ${p.trim()}`.trim();
  }
  return blocs;
}

export function lirePortions(texte) {
  const t = propre(String(texte ?? ''));
  const m = t.match(/(\d+)(?:\s*(?:à|-|–|to)\s*\d+)?\s*(.*)/);
  if (!m || !+m[1]) return {};
  const unite = m[2].replace(/^(?:pour|de)\s+/i, '').replace(/[(,.:;].*$/, '').trim();
  const generique = !unite || unite.length > 30 || /^(?:servings?|people|persons?|portions?|parts?|items?|convives|pers\.?|personnes?|couverts)\b/i.test(unite);
  return { portions: Math.min(+m[1], 500), unitePortions: generique ? (/^parts?\b/i.test(unite) ? 'parts' : 'personnes') : unite.toLowerCase() };
}

// --- WP Recipe Maker (Un déjeuner de soleil, Encore un gâteau et des milliers de blogs) ---

function lireWprm(doc, francais) {
  const bloc = [...doc.querySelectorAll('.wprm-recipe')].find((b) => b.querySelector('.wprm-recipe-ingredient'));
  if (!bloc) return null;
  const texte = (el, sel) => propre(el.querySelector(sel)?.textContent);
  const ingredients = [];
  for (const g of bloc.querySelectorAll('.wprm-recipe-ingredient-group')) {
    const groupe = nomDeGroupe(texte(g, '.wprm-recipe-ingredient-group-name'));
    for (const li of g.querySelectorAll('.wprm-recipe-ingredient')) {
      const t = (nom) => texte(li, `.wprm-recipe-ingredient-${nom}`);
      const lien = t('connector');
      const note = t('notes');
      const nom = t('name');
      const ligne = `${t('amount')} ${t('unit')} ${lien}${/['’]$/.test(lien) ? '' : ' '}${nom} ${note && !/^\(/.test(note) ? `(${note})` : note}`;
      if (nom) ingredients.push({ texte: nettoyerLigne(ligne, { francais }), groupe });
    }
  }
  const etapes = [];
  for (const g of bloc.querySelectorAll('.wprm-recipe-instruction-group')) {
    const groupe = nomDeGroupe(texte(g, '.wprm-recipe-instruction-group-name'));
    for (const li of g.querySelectorAll('.wprm-recipe-instruction')) {
      const corps = li.querySelector('.wprm-recipe-instruction-text') ?? li;
      etapes.push({ texte: enLignes(corps).map((l) => l.texte).join(' '), groupe });
    }
  }
  const notes = bloc.querySelector('.wprm-recipe-notes');
  return {
    titre: texte(bloc, '.wprm-recipe-name'),
    autrice: texte(bloc, '.wprm-recipe-author'),
    ...lirePortions(`${texte(bloc, '.wprm-recipe-servings')} ${texte(bloc, '.wprm-recipe-servings-unit')}`),
    ingredients,
    etapes,
    notes: notes ? enLignes(notes).map((l) => l.texte).join('\n') : '',
  };
}

// --- Données structurées schema.org ---

function* noeuds(objet) {
  if (Array.isArray(objet)) for (const o of objet) yield* noeuds(o);
  else if (objet && typeof objet === 'object') {
    yield objet;
    for (const cle of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item']) if (objet[cle]) yield* noeuds(objet[cle]);
  }
}

function lireJsonLd(doc, francais) {
  // Les textes contiennent souvent du HTML ou des entités (&#39;).
  const enTexte = (t) => {
    if (typeof t !== 'string') return '';
    if (!/[<&]/.test(t)) return propre(t);
    const boite = doc.createElement('template');
    boite.innerHTML = t.replace(/&amp;/g, '&');
    return propre(enLignes(boite.content ?? boite).map((l) => l.texte).join(' '));
  };
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    let donnees;
    try {
      donnees = JSON.parse(script.textContent);
    } catch {
      try {
        donnees = JSON.parse(script.textContent.replace(/[\u0000-\u001f]+/g, ' ').replace(/,\s*([}\]])/g, '$1'));
      } catch {
        continue;
      }
    }
    const r = [...noeuds(donnees)].find((n) => liste(n['@type']).some((t) => /(?:^|\/)Recipe$/.test(t)));
    if (!r) continue;

    const etapes = [];
    const ajouter = (x, groupe = '') => {
      if (typeof x === 'string') {
        const brut = x.replace(/<\/(?:p|li|div)>|<br\s*\/?>/gi, '\n');
        for (const morceau of brut.split(/\n+/)) etapes.push({ texte: enTexte(morceau), groupe });
      } else if (Array.isArray(x)) x.forEach((y) => ajouter(y, groupe));
      else if (x && /Section$/.test(liste(x['@type'])[0])) ajouter(x.itemListElement ?? x.steps, nomDeGroupe(enTexte(x.name)));
      else if (x) ajouter(x.text ?? x.itemListElement ?? x.name ?? '', groupe);
    };
    ajouter(r.recipeInstructions);

    const portions = liste(r.recipeYield).map(String);
    const image = liste(r.image)[0];
    return {
      titre: enTexte(r.name),
      autrice: liste(r.author).map((a) => enTexte(typeof a === 'string' ? a : a?.name)).filter(Boolean).join(', '),
      image: typeof image === 'string' ? image : image?.url ?? image?.contentUrl,
      ...lirePortions(portions.find((p) => /[a-z]/i.test(p)) ?? portions[0]),
      temps: tempsNonVides({ preparation: dureeIso(r.prepTime), cuisson: dureeIso(r.cookTime), total: dureeIso(r.totalTime) }),
      ingredients: liste(r.recipeIngredient ?? r.ingredients).map((i) => ({ texte: nettoyerLigne(enTexte(i), { francais }), groupe: '' })).filter((i) => i.texte),
      etapes: etapes.filter((e) => e.texte),
      kcalSite: Math.round(parseFloat(String(liste(r.nutrition)[0]?.calories ?? '').replace(',', '.'))) || null,
    };
  }
  return null;
}

/** « PT1H30M » → minutes */
export function dureeIso(texte) {
  const m = String(texte ?? '').match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/);
  return m ? (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
}

const tempsNonVides = (t) => Object.fromEntries(Object.entries(t).filter(([, v]) => v > 0));

function lireMicrodonnees(doc, francais) {
  const bloc = doc.querySelector('[itemtype*="schema.org/Recipe"]');
  if (!bloc) return null;
  const champ = (nom) => bloc.querySelector(`[itemprop~="${nom}"]`);
  const valeur = (el) => propre(el?.getAttribute('content') ?? el?.getAttribute('datetime') ?? el?.textContent);
  const ingredients = [...bloc.querySelectorAll('[itemprop~="recipeIngredient"], [itemprop~="ingredients"]')]
    .map((e) => ({ texte: nettoyerLigne(propre(e.textContent), { francais }), groupe: '' })).filter((i) => i.texte);
  const etapes = [...bloc.querySelectorAll('[itemprop~="recipeInstructions"]')]
    .flatMap((e) => enLignes(e)).filter((l) => l.type !== 'titre').map((l) => ({ texte: l.texte, groupe: '' }));
  return {
    titre: valeur(champ('name')),
    autrice: valeur(champ('author')),
    image: champ('image')?.getAttribute('src') ?? champ('image')?.getAttribute('content'),
    ...lirePortions(valeur(champ('recipeYield'))),
    temps: tempsNonVides({ preparation: dureeIso(valeur(champ('prepTime'))), cuisson: dureeIso(valeur(champ('cookTime'))), total: dureeIso(valeur(champ('totalTime'))) }),
    ingredients,
    etapes,
  };
}

// --- Lecture « à l'œil » : titres, puces et phrases, comme un humain -----------

const BLOCS = new Set(['P', 'DIV', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TABLE', 'TR', 'TD', 'SECTION', 'ARTICLE', 'BLOCKQUOTE', 'HEADER', 'DL', 'DT', 'DD', 'MAIN']);
const IGNORES = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'NAV', 'FORM', 'BUTTON', 'TEMPLATE', 'FOOTER', 'IFRAME', 'SELECT', 'TEXTAREA']);

/** Aplati un élément en lignes { texte, type: 'titre' | 'puce' | 'texte' }. */
function enLignes(racine) {
  const lignes = [{ texte: '', type: 'texte' }];
  const nouvelle = (type = 'texte') => lignes.push({ texte: '', type });
  const visiter = (noeud, type) => {
    for (const enfant of noeud.childNodes) {
      if (enfant.nodeType === 3) {
        lignes.at(-1).texte += enfant.textContent.replace(/\s+/g, ' ');
      } else if (enfant.nodeType === 1) {
        const nom = enfant.tagName.toUpperCase();
        if (IGNORES.has(nom) || /\b(?:sr-only|screen-reader-text)\b/.test(enfant.getAttribute('class') ?? '')) continue;
        const bloc = BLOCS.has(nom) || /display:\s*block/.test(enfant.getAttribute('style') ?? '');
        if (nom === 'BR') nouvelle(type);
        else if (bloc) {
          const t = /^H[1-6]$/.test(nom) ? 'titre' : nom === 'LI' ? 'puce' : type;
          nouvelle(t);
          visiter(enfant, t);
          nouvelle(type);
        } else visiter(enfant, type);
      }
    }
  };
  visiter(racine, 'texte');
  return lignes.map((l) => ({ ...l, texte: propre(l.texte) })).filter((l) => l.texte);
}

const nomDeGroupe = (t) => {
  const nom = propre(t).replace(/\s*:\s*$/, '').replace(/^(?:pour|for)\s+(?:(?:la|le|les|the)\s+|l['’]\s*)?/i, '');
  return nom && nom[0].toUpperCase() + nom.slice(1);
};

const DEBUT_INGREDIENTS = /^(?:les\s+|liste\s+des\s+|vos\s+|the\s+)?ingredients?\b(?!\s*de\s*remplacement)/;
const DEBUT_ETAPES = /^(?:(?:la|les|the)\s+)?(?:preparation|etapes?|instructions?|realisation|recette|methode|deroule|progression|procede|confection|marche a suivre|directions?|method|steps?|mode operatoire)\b/;
const FIN = /^(?:\d+\s+)?(?:commentaires?|comments?|laisse[rz]? un (?:commentaire|message)|vous aimerez|articles? (?:similaires|lies|recents)|a lire aussi|dans la meme categorie|partager|tags?\s*:|etiquettes|libelles|bon(?:ne)? (?:appetit|degustation)|leave a|you may also|publie (?:par|le)|enregistrer un commentaire)/;
const RECLAME = /(?:cliquez|abonne[rz]|abonnement|video est ici|voir la video|en savoir plus|newsletter|instagram|pinterest|facebook|youtube|mon ebook|mes livres|ma boutique|code promo|^voir (?:la|le|les|mon|ma)\b|imprimer|suivez-moi)/;
const NUMERO = /^\d{1,2}\s*(?:[.)°]|[-–])\s*(?=\p{L})/u;

const commenceParQuantite = (texte) => lire(texte.replace(/^[-–—•·*▢☐►▪\s]+/, '')).qte !== null && !NUMERO.test(texte);

function estSousTitre(ligne) {
  return (ligne.type === 'titre' || (/:$/.test(ligne.texte) && ligne.texte.length < 80)) && !commenceParQuantite(ligne.texte);
}

/** Cœur de la lecture : utilisé pour les blogs sans données structurées et pour les textes collés. */
function analyser(lignes, francais) {
  const debuts = lignes.map((l, i) => i).filter((i) => DEBUT_INGREDIENTS.test(sansAccents(lignes[i].texte)) && lignes[i].texte.length < 140);
  let meilleur = null;
  for (const debut of debuts) {
    const r = lireDepuis(lignes, debut + 1, francais);
    const note = r.ingredients.filter((i) => lire(i.texte).qte !== null).length + (r.etapes.length ? 3 : 0);
    if (!meilleur || note > meilleur.note) meilleur = { ...r, note, debut };
  }
  if (!meilleur || meilleur.note < 2) {
    // Pas de titre « Ingrédients » : on part de la première ligne qui commence par une quantité.
    const debut = lignes.findIndex((l, i) => commenceParQuantite(l.texte) && lignes[i + 1] && commenceParQuantite(lignes[i + 1].texte));
    if (debut < 0) return null;
    meilleur = { ...lireDepuis(lignes, debut, francais), debut };
  }
  return { ...infosPratiques(lignes, meilleur.debut), ingredients: meilleur.ingredients, etapes: meilleur.etapes };
}

function lireDepuis(lignes, depart, francais) {
  const ingredients = [];
  const etapes = [];
  let groupe = '';
  let i = depart;

  for (; i < lignes.length; i++) {
    const l = lignes[i];
    const norme = sansAccents(l.texte);
    if (FIN.test(norme)) return { ingredients, etapes };
    const annonce = DEBUT_ETAPES.test(norme) && l.texte.length < 120 && !durees(l.texte).length;
    if (ingredients.length && (annonce || NUMERO.test(l.texte))) break;
    if (estSousTitre(l)) {
      // Un titre suivi de phrases, et non d'ingrédients, ouvre la préparation.
      const suivante = lignes[i + 1];
      if (ingredients.length && l.type === 'titre' && suivante && suivante.type !== 'puce' && !commenceParQuantite(suivante.texte) && suivante.texte.length > 60) break;
      groupe = nomDeGroupe(l.texte);
    } else if (commenceParQuantite(l.texte) || l.type === 'puce') {
      if (l.texte.length < 400) ingredients.push({ texte: nettoyerLigne(l.texte, { francais }), groupe });
    } else if (l.texte.length < 60 && !/[.!?]$/.test(l.texte) && !RECLAME.test(norme) && reconnaitre(l.texte)) {
      ingredients.push({ texte: nettoyerLigne(l.texte, { francais }), groupe });
    } else if (ingredients.length >= 2 && l.texte.length > 80 && !RECLAME.test(norme)) {
      break;
    }
  }

  groupe = '';
  let enAttente = '';
  let numerote = false;
  if (lignes[i] && DEBUT_ETAPES.test(sansAccents(lignes[i].texte)) && lignes[i].texte.length < 120) i++;
  for (; i < lignes.length; i++) {
    const l = lignes[i];
    const norme = sansAccents(l.texte);
    if (FIN.test(norme)) break;
    if (estSousTitre(l)) {
      groupe = nomDeGroupe(l.texte);
      numerote = false;
      enAttente = '';
      continue;
    }
    if (NUMERO.test(l.texte)) {
      numerote = true;
      etapes.push({ texte: `${enAttente} ${l.texte.replace(NUMERO, '')}`.trim(), groupe });
      enAttente = '';
      continue;
    }
    if (RECLAME.test(norme) && l.texte.length < 160) continue;
    const derniere = etapes.at(-1);
    if (numerote && derniere?.groupe === groupe) derniere.texte += ` ${l.texte}`; // suite de l'étape en cours
    else if (lignes[i + 1] && NUMERO.test(lignes[i + 1].texte)) enAttente = `${enAttente} ${l.texte}`.trim();
    else if (l.texte.length > 12) etapes.push({ texte: l.texte, groupe });
  }
  return { ingredients, etapes };
}

function infosPratiques(lignes, rangIngredients) {
  const temps = {};
  let portions = {};
  for (let i = 0; i < lignes.length; i++) {
    const norme = sansAccents(lignes[i].texte);
    if (norme.length > 140) continue;
    for (const [cle, motif] of [['preparation', /^(?:temps de )?preparation\s*:/], ['cuisson', /^(?:temps de )?cuisson\s*:/], ['total', /^(?:temps |duree )?totale?\s*:/]]) {
      if (temps[cle] || !motif.test(norme)) continue;
      // La valeur peut se trouver sur la ligne du dessous.
      const d = durees(lignes[i].texte)[0] ?? (/:$/.test(norme) && lignes[i + 1] ? durees(lignes[i + 1].texte)[0] : null);
      if (d) temps[cle] = Math.round(d.secondes / 60);
    }
    if (portions.portions) continue;
    const m = norme.match(/^(?:nombre de )?(?:parts?|portions?|personnes?|pour)\s*:?\s*(\d+)/) ?? (i <= rangIngredients + 1 && norme.match(/(\d+)\s*(?:a\s*\d+\s*)?(?:personnes|parts|pers\b|portions|convives)/));
    if (m) portions = lirePortions(lignes[i].texte.slice(m.index).replace(/^\D+/, ''));
  }
  return { temps, ...portions };
}

function lireTexteDeLaPage(doc, francais) {
  // Les balises de ces blogs sont souvent mal fermées : on compare plusieurs cadrages et on garde la préparation la plus complète.
  const longueur = (r) => r.etapes.reduce((n, e) => n + e.texte.length, 0);
  const essayer = (selecteurs) => {
    let meilleur = null;
    for (const racine of selecteurs.map((s) => doc.querySelector(s)).filter(Boolean)) {
      const r = analyser(enLignes(racine), francais);
      if (r?.ingredients.length >= 2 && r.etapes.length && (!meilleur || longueur(r) > longueur(meilleur))) {
        meilleur = { ...r, autrice: propre(racine.querySelector('.author')?.textContent) };
      }
    }
    return meilleur;
  };
  const r = essayer(['.hrecipe', '.h-recipe', '.post-body', '.entry-content', '[itemprop="articleBody"]', 'article']) ?? essayer(['main']) ?? essayer(['body']);
  return r && { ...r, titre: propre(doc.querySelector('.entry-title, .post-title, h1')?.textContent) };
}

/** Recette collée depuis un message, un PDF, un cahier recopié… Toujours un résultat, même partiel. */
export function texteVersRecette(texte) {
  const lignes = texte.split(/\r?\n/).map(propre).filter(Boolean).map((t) => ({
    texte: t,
    type: /^[-–—•·*▢☐►▪]\s*\S/.test(t) ? 'puce' : /^\p{Lu}[\p{Lu}\s'’-]{3,60}$/u.test(t) ? 'titre' : 'texte',
  }));
  const premiere = lignes[0];
  const titreEnTete = premiere && premiere.texte.length < 100 && !DEBUT_INGREDIENTS.test(sansAccents(premiere.texte)) && !commenceParQuantite(premiere.texte);
  const r = analyser(lignes, true) ?? { ingredients: [], etapes: lignes.slice(titreEnTete ? 1 : 0).map((l) => ({ texte: l.texte, groupe: '' })), temps: {} };
  const titre = titreEnTete ? premiere.texte : 'Nouvelle recette';
  return {
    titre, autrice: '', site: '', source: null, image: null,
    portions: r.portions ?? 4, unitePortions: r.unitePortions ?? 'personnes', temps: r.temps,
    ingredients: r.ingredients, etapes: nettoyerEtapes(r.etapes, titre), notes: '', kcalSite: null, francais: true,
  };
}
