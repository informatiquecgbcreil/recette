import { faitsMaison, nutrition } from './aliments.js';
import * as carnet from './carnet.js';
import { ajouterLigne, ajouterRecette, dansLePlacard, dejaPrevue } from './courses.js';
import { annoncer, confirmer, dialogue, h, icone } from './dom.js';
import { durees, ecrireDuree } from './etapes.js';
import { alertes, unePart } from './equilibre.js';
import { equivalentMetrique, lire, mettreAEchelle } from './ingredients.js';
import { lancer } from './minuteurs.js';
import { possede } from './placard.js';
import { ouvrirPage, partager } from './pont.js';
import { conditionsDuFoyer, personnes, sansChiffres, situation } from './sante.js';
import { remplacements } from './substitutions.js';
import { aller, vignette } from './vue-carnet.js';
import { prevoirRecette } from './vue-semaine.js';

export const facteur = (r) => r.portionsVoulues / r.portions;
const rafraichir = () => window.dispatchEvent(new Event('rafraichir'));
const nombre = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2, useGrouping: false });

function garder(r) {
  if (!carnet.garder(r)) annoncer('Enregistrement impossible : la mémoire du téléphone est peut-être pleine.');
}

export function parGroupe(liste) {
  const groupes = [];
  for (const element of liste) {
    if (!groupes.length || groupes.at(-1).nom !== element.groupe) groupes.push({ nom: element.groupe, elements: [] });
    groupes.at(-1).elements.push(element);
  }
  return groupes;
}

/** Ligne d'ingrédient : quantité bien visible, commentaires de l'autrice en plus petit. */
export function texteIngredient(texte, r) {
  const ligne = mettreAEchelle(texte, facteur(r), r);
  const coupe = ligne.search(/\s\((?![^)]*\d+\s*(?:g|kg|ml|cl|c\. à)\b[^)]*\)$)/);
  const metrique = equivalentMetrique(texte, facteur(r));
  const [principal, precision] = coupe > 0 ? [ligne.slice(0, coupe), ligne.slice(coupe + 1)] : [ligne, ''];
  const p = lire(principal);
  const quantite = p.qte === null ? '' : principal.slice(0, principal.length - p.suite.length);
  return h('span', { class: 'ligne-ingredient' },
    quantite && h('strong', {}, quantite.trim()), quantite && ' ', quantite ? principal.slice(quantite.length).trim() : principal,
    metrique && h('small', {}, ` (environ ${metrique})`),
    precision && h('small', {}, ` ${precision}`));
}

/** Texte d'une étape, durées en gras. */
export function texteEtape(texte) {
  const morceaux = [];
  let fin = 0;
  for (const d of durees(texte)) {
    morceaux.push(texte.slice(fin, d.debut), h('strong', {}, texte.slice(d.debut, d.fin)));
    fin = d.fin;
  }
  return [...morceaux, texte.slice(fin)];
}

export function boutonsMinuteurs(etape, rang) {
  return durees(etape.texte).map((d) => h('button', {
    class: 'lancer',
    onclick: () => { lancer(d.secondes, `Étape ${rang + 1}${etape.groupe ? `, ${etape.groupe}` : ''}`); annoncer(`Minuteur lancé : ${ecrireDuree(d.secondes)}`); },
  }, icone('minuteur'), `Lancer ${ecrireDuree(d.secondes)}`, d.secondesMax && h('small', {}, ` (jusqu’à ${ecrireDuree(d.secondesMax)})`)));
}

export function vueRecette(r) {
  if (!r) return h('main', {}, h('h1', {}, 'Recette introuvable'), h('a', { href: '#/' }, 'Retour au carnet'));
  const nouvelle = r.id === 'brouillon';
  const adaptee = carnet.estAdaptee(r);
  return h('main', { class: 'recette' },
    h('header', { class: 'entete' },
      r.image && vignette(r, 'photo'),
      h('div', {},
        h('h1', {}, r.titre),
        r.source ? h('p', { class: 'autrice' }, 'Une recette de ', h('strong', {}, r.autrice || r.site),
          h('button', { class: 'lien', onclick: () => ouvrirPage(r.source) }, `Voir sur ${r.site || 'le site'}`, icone('dehors')))
          : r.autrice && h('p', { class: 'autrice' }, `Une recette de ${r.autrice}`),
        adaptee && h('p', { class: 'adaptee' }, 'Modifiée par mes soins. ',
          h('button', { class: 'lien', onclick: () => confirmer('Retrouver la recette d’origine ?', () => { carnet.revenirALOriginal(r); rafraichir(); }, 'Oui, effacer mes modifications') }, 'Revenir à l’original')),
        temps(r))),

    nouvelle && h('div', { class: 'a-enregistrer' },
      h('p', {}, `${r.ingredients.length} ingrédients et ${r.etapes.length} étapes trouvés.`, !r.etapes.length && ' La préparation est à compléter.'),
      h('div', { class: 'boutons' },
        h('button', { class: 'principal', onclick: () => enregistrer() }, 'Enregistrer dans mon carnet'),
        h('button', { onclick: () => { carnet.jeterBrouillon(); aller('/'); } }, 'Abandonner'))),

    calculateur(r),

    h('div', { class: 'boutons actions' },
      h('button', { class: 'principal', disabled: !r.etapes.length, onclick: () => cuisiner(r) }, r.etapeEnCours > 0 ? `Reprendre à l’étape ${r.etapeEnCours}` : 'Cuisiner'),
      h('button', { disabled: !r.ingredients.length, onclick: () => choisirLesCourses(r) }, icone('courses'), 'Faire les courses'),
      !nouvelle && h('button', { onclick: () => prevoirRecette(r) }, icone('semaine'), 'Prévoir')),

    h('section', { class: 'ingredients' },
      h('h2', {}, 'Ingrédients'),
      h('p', { class: 'aide' }, 'Toucher un ingrédient pour le remplacer ou le modifier.'),
      parGroupe(r.ingredients).map((g) => [g.nom && h('h3', {}, g.nom), h('ul', {}, g.elements.map((i) => h('li', {},
        h('button', { onclick: () => modifierIngredient(r, i) }, texteIngredient(i.texte, r), icone('echange')),
        i.origine && h('small', { class: 'remplace' }, `À la place de : ${mettreAEchelle(i.origine, facteur(r), r)}`))))])),

    pourMaSante(r),
    calories(r),

    h('section', { class: 'etapes' },
      h('h2', {}, 'Préparation'),
      Math.abs(facteur(r) - 1) > 1e-9 && h('p', { class: 'attention' }, avertissement(r)),
      parGroupe(r.etapes.map((e, rang) => ({ ...e, rang }))).map((g) => [g.nom && h('h3', {}, g.nom),
        h('ol', { start: String(g.elements[0].rang + 1) }, g.elements.map((e) => h('li', {}, h('p', {}, texteEtape(e.texte)), h('div', { class: 'boutons' }, boutonsMinuteurs(e, e.rang)))))])),

    r.notes && h('details', {}, h('summary', {}, `Les conseils de ${r.autrice || 'l’autrice'}`), h('p', { class: 'multiligne' }, r.notes)),
    h('section', {},
      h('label', { class: 'champ' }, h('h2', {}, 'Mes notes'),
        h('textarea', { rows: '3', placeholder: 'Mon four chauffe fort, compter 5 minutes de moins…', value: r.mesNotes ?? '', onchange: (e) => { r.mesNotes = e.target.value; garder(r); } }))),

    h('div', { class: 'boutons' },
      h('button', { onclick: () => aller(`/modifier/${r.id}`) }, icone('crayon'), 'Modifier'),
      !nouvelle && h('button', { onclick: () => aller(`/recette/${carnet.dupliquer(r).id}`) }, 'Dupliquer'),
      r.source && h('button', { onclick: () => partager(r.titre, `${r.titre}, une recette de ${r.autrice || r.site}\n${r.source}`) }, icone('partage'), 'Partager le lien'),
      !nouvelle && h('button', { class: 'danger', onclick: () => supprimer(r) }, icone('poubelle'), 'Supprimer')));
}

export function avertissement(r) {
  return `Les quantités ont été recalculées dans la liste, mais celles écrites dans le texte restent pour ${nombre(r.portions)} ${r.unitePortions}. Les temps de cuisson et la taille du moule sont à adapter.`;
}

function temps(r) {
  const noms = { preparation: 'Préparation', cuisson: 'Cuisson', total: 'Total' };
  const connus = Object.entries(noms).filter(([cle]) => r.temps?.[cle]);
  return connus.length > 0 && h('dl', { class: 'temps' }, connus.map(([cle, nom]) => h('div', {}, h('dt', {}, nom), h('dd', {}, ecrireDuree(r.temps[cle] * 60)))));
}

function enregistrer() {
  const recette = carnet.enregistrerBrouillon();
  if (!recette) return annoncer('Enregistrement impossible : la mémoire du téléphone est peut-être pleine.');
  history.replaceState(null, '', `#/recette/${recette.id}`);
  rafraichir();
  annoncer('Recette enregistrée');
}

function supprimer(r) {
  carnet.supprimer(r.id);
  aller('/');
  annoncer(`« ${r.titre} » supprimée`, 'Annuler', () => { garder(r); rafraichir(); });
}

function cuisiner(r) {
  aller(`/cuisine/${r.id}/${r.etapeEnCours ?? 0}`);
}

// --- Portions ---

function calculateur(r) {
  const fixer = (n) => {
    if (!(n > 0)) return rafraichir();
    r.portionsVoulues = Math.min(Math.round(n * 100) / 100, 1000);
    garder(r);
    rafraichir();
  };
  const pas = (sens) => fixer(Math.max(1, sens > 0 ? Math.floor(r.portionsVoulues) + 1 : Math.ceil(r.portionsVoulues) - 1));
  const lireSaisie = (e) => fixer(parseFloat(e.target.value.replace(',', '.')));
  const f = facteur(r);
  return h('section', { class: 'portions' },
    h('div', { class: 'compteur' },
      h('button', { class: 'rond', 'aria-label': 'Une part de moins', onclick: () => pas(-1) }, icone('moins')),
      h('label', {}, h('input', { type: 'text', inputmode: 'decimal', value: nombre(r.portionsVoulues), 'aria-label': `Nombre de ${r.unitePortions}`, onchange: lireSaisie }), ` ${r.unitePortions}`),
      h('button', { class: 'rond', 'aria-label': 'Une part de plus', onclick: () => pas(1) }, icone('plus'))),
    h('div', { class: 'multiplier' },
      [[0.5, '÷ 2'], [1, '× 1'], [2, '× 2'], [3, '× 3']].map(([n, texte]) => h('button', { 'aria-pressed': String(Math.abs(f - n) < 0.005), onclick: () => fixer(r.portions * n) }, texte)),
      h('label', {}, '× ', h('input', { type: 'text', inputmode: 'decimal', value: nombre(f), 'aria-label': 'Multiplier par', onchange: (e) => fixer(r.portions * parseFloat(e.target.value.replace(',', '.'))) }))));
}

// --- Un ingrédient ---

function modifierIngredient(r, ingredient) {
  const f = facteur(r);
  const changer = (texte, origine) => {
    const avant = { ...ingredient };
    ingredient.texte = texte;
    if (origine) ingredient.origine = origine;
    else delete ingredient.origine;
    garder(r);
    rafraichir();
    annoncer('Ingrédient modifié', 'Annuler', () => { delete ingredient.origine; Object.assign(ingredient, avant); garder(r); rafraichir(); });
  };
  dialogue(mettreAEchelle(ingredient.texte, f, r).replace(/\s*\(.*/, ''), (fermer) => {
    const choix = remplacements(ingredient.texte);
    return h('div', {},
      h('h3', {}, 'Je n’en ai pas !'),
      choix.length ? h('ul', { class: 'choix' }, choix.map((c) => h('li', {},
        h('button', { onclick: () => { fermer(); changer(c.ligne, ingredient.origine ?? ingredient.texte); } }, h('strong', {}, mettreAEchelle(c.ligne, f, r)), c.note && h('span', {}, c.note)))))
        : h('p', {}, 'Pas de remplaçant connu pour cet ingrédient. On peut le changer à la main ci-dessous.'),
      choix.length > 0 && h('p', { class: 'aide' }, 'En cas d’allergie, toujours vérifier les étiquettes.'),
      ingredient.origine && h('button', { onclick: () => { fermer(); changer(ingredient.origine); } }, `Remettre : ${mettreAEchelle(ingredient.origine, f, r)}`),
      h('form', { onsubmit: (e) => { e.preventDefault(); const t = e.target.elements.texte.value.trim(); fermer(); if (t && t !== ingredient.texte) changer(t, ingredient.origine); } },
        h('label', { class: 'champ' }, `Modifier (quantité pour ${nombre(r.portions)} ${r.unitePortions})`, h('input', { name: 'texte', type: 'text', value: ingredient.texte })),
        h('div', { class: 'boutons' },
          h('button', { class: 'principal' }, 'Valider'),
          h('button', { type: 'button', onclick: () => { ajouterLigne(mettreAEchelle(ingredient.texte, f, r), r); fermer(); annoncer('Ajouté aux courses'); rafraichir(); } }, icone('courses'), 'Mettre aux courses'),
          h('button', { type: 'button', class: 'danger', onclick: () => { fermer(); retirer(r, ingredient); } }, 'Retirer'))));
  });
}

function retirer(r, ingredient) {
  const rang = r.ingredients.indexOf(ingredient);
  r.ingredients.splice(rang, 1);
  garder(r);
  rafraichir();
  annoncer('Ingrédient retiré', 'Annuler', () => { r.ingredients.splice(rang, 0, ingredient); garder(r); rafraichir(); });
}

// --- Courses ---

function choisirLesCourses(r) {
  const maison = faitsMaison(r.ingredients);
  dialogue('Qu’est-ce qu’il faut acheter ?', (fermer) => h('form', {
    onsubmit: (e) => {
      e.preventDefault();
      const choisis = r.ingredients.filter((_, i) => e.target.elements[`i${i}`].checked);
      ajouterRecette(r, choisis, facteur(r));
      fermer();
      rafraichir();
      annoncer(`${choisis.length} ingrédients dans les courses`, 'Voir la liste', () => aller('/courses'));
    },
  },
  h('p', { class: 'aide' }, `Quantités pour ${nombre(r.portionsVoulues)} ${r.unitePortions}. Ce qui est au placard est décoché : vérifier qu’il en reste assez.`),
  dejaPrevue(r.id) && h('p', { class: 'attention' }, 'Cette recette est déjà dans les courses de la semaine. Les quantités vont s’additionner.'),
  h('ul', { class: 'cases' }, r.ingredients.map((ing, i) => h('li', {}, h('label', {},
    h('input', { type: 'checkbox', name: `i${i}`, checked: !dansLePlacard(ing.texte) && !possede(ing.texte) && !maison.has(ing) }),
    h('span', {}, texteIngredient(ing.texte, r), maison.has(ing) ? h('small', {}, 'Préparé dans la recette') : possede(ing.texte) && h('small', {}, 'Au placard')))))),
  h('button', { class: 'principal' }, 'Ajouter aux courses')));
}

// --- Calories ---

/** Selon ce qui est coché dans l'onglet « Santé », pour toutes les personnes enregistrées. */
function pourMaSante(r) {
  const phrases = r.ingredients.length ? alertes(r, conditionsDuFoyer()) : [];
  return phrases.length > 0 && h('section', {}, h('h2', {}, 'À savoir pour la santé'),
    h('ul', { class: 'savoir' }, phrases.map((t) => h('li', {}, t))),
    h('p', { class: 'aide' }, 'Popote repère les ingrédients par leur nom et peut en manquer.'));
}

function calories(r) {
  if (!r.ingredients.length || sansChiffres()) return null;
  const { total, details, oublies } = nutrition(r.ingredients);
  if (!total.kcal) return null;
  const part = (n) => n / r.portions; // une part reste une part, quel que soit le nombre de convives
  const grammes = (n) => `${Math.round(part(n))} g`;
  const s = situation();
  const jour = s?.cible ?? s?.repere;
  const pour = personnes().length > 1 && personnes().find((p) => p.actif).nom;
  const poidsPart = Math.round(part(total.grammes) / 5) * 5;
  const raison = { maison: 'déjà compté', inconnu: 'non compté', 'sans-poids': 'poids inconnu, non compté', negligeable: 'négligeable' };
  return h('section', { class: 'calories' },
    h('h2', {}, 'Calories'),
    h('p', { class: 'chiffre' }, h('strong', {}, `${Math.round(part(total.kcal) / 5) * 5}`), ` kcal environ par ${unePart(r)}`),
    poidsPart > 0 && h('p', {}, `Pour une portion d’environ ${poidsPart} g, pesée avec les ingrédients crus, soit ${Math.round(total.kcal / total.grammes * 10) * 10} kcal pour 100 g.`),
    jour && h('p', {}, `C’est ${Math.round(part(total.kcal) / jour * 100)} % de ${s.cible ? 'l’objectif de' : 'ce qu’il faut dans'} la journée${pour ? ` pour ${pour}` : ''} (${jour.toLocaleString('fr-FR')}\u00a0kcal).`),
    h('dl', { class: 'temps' }, [['Glucides', total.glucides], ['Lipides', total.lipides], ['Protéines', total.proteines]].map(([nom, n]) => h('div', {}, h('dt', {}, nom), h('dd', {}, grammes(n))))),
    r.kcalSite && h('p', {}, `Le site annonce ${r.kcalSite} kcal par part.`),
    oublies.length > 0 && h('p', { class: 'attention' }, `Pas dans le compte : ${oublies.map((d) => lire(d.ligne).nom).join(', ')}.`,
      ' Le vrai chiffre est donc un peu plus haut.'),
    h('details', {}, h('summary', {}, 'Voir le détail'),
      h('table', {}, h('tbody', {}, details.map((d) => h('tr', {},
        h('td', {}, d.ligne.replace(/\s*\(.*/, ''), d.statut === 'maison' ? h('small', {}, 'Préparé dans la recette') : d.aliment && d.statut === 'compte' && h('small', {}, `${d.aliment.nom}, ${Math.round(d.grammes)} g`)),
        h('td', {}, d.statut === 'compte' ? `${Math.round(d.kcal)} kcal` : raison[d.statut]))),
      h('tr', { class: 'total' }, h('td', {}, 'Toute la recette'), h('td', {}, `${Math.round(total.kcal / 10) * 10} kcal`)))),
      h('p', { class: 'aide' }, 'Estimation à partir des ingrédients crus et de poids moyens, avec les valeurs de la table Ciqual (Anses). Ce n’est pas un avis médical.')));
}
