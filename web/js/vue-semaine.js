import * as carnet from './carnet.js';
import { RAYONS } from './aliments.js';
import { dansLePlacard, grouper, lignesPrevues } from './courses.js';
import { annoncer, dialogue, h, icone } from './dom.js';
import { bilanSemaine, pourCombler, profilDuRepas } from './equilibre.js';
import { sansAccents } from './ingredients.js';
import * as placard from './placard.js';
import { partager } from './pont.js';
import { lireProfil, personnes, sansChiffres, situation } from './sante.js';
import * as semaine from './semaine.js';
import { aller } from './vue-carnet.js';
import { resume } from './vue-placard.js';

const rafraichir = () => window.dispatchEvent(new Event('rafraichir'));
const nombre = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2, useGrouping: false });
let decalage = 0; // en semaines, à partir d'aujourd'hui

export function vueSemaine() {
  const debut = semaine.plusJours(semaine.aujourdhui(), decalage * 7);
  const jours = semaine.septJours(debut);
  const prevus = jours.flatMap((j) => semaine.duJour(j));
  const bouger = (n) => { decalage = Math.min(Math.max(decalage + n, -8), 52); rafraichir(); };
  return h('main', { class: 'semaine' },
    h('h1', {}, 'Semaine'),
    h('div', { class: 'periode' },
      h('button', { class: 'rond', 'aria-label': 'Les 7 jours d’avant', onclick: () => bouger(-1) }, icone('retour')),
      h('strong', {}, semaine.periode(debut)),
      h('button', { class: 'rond', 'aria-label': 'Les 7 jours d’après', onclick: () => bouger(1) }, icone('suivant'))),
    decalage !== 0 && h('button', { class: 'lien', onclick: () => { decalage = 0; rafraichir(); } }, 'Revenir à aujourd’hui'),
    h('div', { class: 'boutons' },
      h('button', { class: 'principal', disabled: !semaine.aAcheter(debut).length, onclick: () => fairesLesCourses(debut) }, icone('courses'), 'Faire les courses de la semaine'),
      prevus.length > 0 && h('button', { onclick: async () => (await partager('Repas de la semaine', semaine.enTexte(debut))) === 'copie' && annoncer('Planning copié') }, icone('partage'), 'Envoyer le planning')),
    jours.map(unJour),
    equilibre(jours.flatMap((j) => Object.keys(semaine.MOMENTS).map((m) => semaine.duJour(j, m).map((r) => r.recette).filter((r) => r?.ingredients.length))).filter((repas) => repas.length)));
}

function unJour(jour) {
  const s = situation();
  const kcal = s?.repere && profilDuRepas(semaine.duJour(jour).map((r) => r.recette).filter(Boolean)).kcal;
  return h('section', { class: `jour ${jour === semaine.aujourdhui() ? 'ce-jour' : ''}` },
    h('h2', {}, semaine.nomDuJour(jour)),
    Object.entries(semaine.MOMENTS).map(([moment, titre]) => {
      const repas = semaine.duJour(jour, moment);
      return h('div', { class: 'moment' }, h('h3', {}, titre),
        h('ul', {}, repas.map((r) => h('li', {}, h('button', { class: 'repas', onclick: () => ouvrirRepas(r) },
          h('strong', {}, r.recette?.titre ?? r.titre),
          r.recette ? h('small', {}, `${nombre(r.portions)} ${r.recette.unitePortions}`) : r.recetteId && h('small', {}, 'Cette recette n’est plus dans le carnet'))))),
        h('button', { class: 'rond', 'aria-label': `Ajouter un repas, ${semaine.jourLong(jour)}, ${titre.toLowerCase()}`, onclick: () => ajouterRepas(jour, moment) }, icone('plus')));
    }),
    kcal > 0 && h('p', { class: 'aide' }, `Environ ${enKcal(kcal)} prévues par personne, sur ${enKcal(s.cible ?? s.repere)} dans la journée${personnes().length > 1 ? ` pour ${personnes().find((p) => p.actif).nom}` : ''}.`));
}

const enKcal = (n) => `${(Math.round(n / 10) * 10).toLocaleString('fr-FR')} kcal`;
const enTitre = (jour, moment) => { const t = `${semaine.jourCourt(jour)}, ${semaine.MOMENTS[moment].toLowerCase()}`; return t[0].toUpperCase() + t.slice(1); };

// --- Ajouter, changer ---

function ajouterRepas(jour, moment) {
  dialogue(enTitre(jour, moment), (fermer) => {
    const faisables = placard.classer(carnet.toutes());
    const rang = new Map(faisables.map(({ recette }, i) => [recette.id, i]));
    const bilans = new Map(faisables.map(({ recette, bilan }) => [recette.id, bilan]));
    const recettes = carnet.toutes().sort((a, b) => (rang.get(a.id) ?? 1e6) - (rang.get(b.id) ?? 1e6));
    const poser = (quoi) => {
      const r = semaine.prevoir(jour, moment, quoi);
      fermer();
      rafraichir();
      annoncer(`Prévu : ${quoi.titre}`, 'Annuler', () => { semaine.annuler(r.id); rafraichir(); });
    };
    const liste = h('ul', { class: 'choix' });
    const remplir = (filtre) => {
      const mots = sansAccents(filtre).split(/\s+/).filter(Boolean);
      const gardees = recettes.filter((r) => { const tout = sansAccents([r.titre, r.autrice, ...r.ingredients.map((i) => i.texte)].join(' ')); return mots.every((m) => tout.includes(m)); });
      liste.replaceChildren(...gardees.slice(0, 40).map((r) => h('li', {}, h('button', { onclick: () => poser(r) }, h('strong', {}, r.titre), bilans.has(r.id) && resume(bilans.get(r.id))))));
      if (!gardees.length) liste.append(h('li', { class: 'vide' }, recettes.length ? 'Aucune recette avec ces mots-là.' : 'Le carnet est encore vide.'));
    };
    remplir('');
    return h('div', {},
      h('form', { onsubmit: (e) => { e.preventDefault(); const titre = e.target.elements.titre.value.trim().slice(0, 100); if (titre) poser({ titre }); } },
        h('label', { class: 'champ' }, 'Sans recette', h('span', { class: 'cote-a-cote' }, h('input', { name: 'titre', type: 'text', autocomplete: 'off', placeholder: 'Restes, pizza, chez des amis…' }), h('button', {}, 'Noter')))),
      h('h3', {}, 'Dans mon carnet'),
      recettes.length > 5 && h('input', { type: 'search', 'aria-label': 'Chercher dans mon carnet', placeholder: 'Chercher un titre, un ingrédient…', oninput: (e) => remplir(e.target.value) }),
      liste);
  });
}

function choixDuJour(jour, moment) {
  const jours = Array.from({ length: 21 }, (_, i) => semaine.plusJours(semaine.aujourdhui(), i));
  if (!jours.includes(jour)) jours.unshift(jour);
  return h('div', { class: 'cote-a-cote' },
    h('select', { name: 'jour', 'aria-label': 'Jour' }, jours.map((j) => h('option', { value: j, selected: j === jour }, semaine.nomDuJour(j)))),
    h('select', { name: 'moment', 'aria-label': 'Moment' }, Object.entries(semaine.MOMENTS).map(([m, titre]) => h('option', { value: m, selected: m === moment }, titre))));
}

const lirePortions = (champ) => { const n = parseFloat(champ.value.replace(',', '.')); return n > 0 ? Math.min(Math.round(n * 100) / 100, 1000) : null; };
const champPortions = (valeur, unite) => h('label', { class: 'champ' }, `Pour combien de ${unite} ?`, h('input', { name: 'portions', type: 'text', inputmode: 'decimal', value: nombre(valeur) }));

function ouvrirRepas(r) {
  dialogue(r.recette?.titre ?? r.titre, (fermer) => h('form', {
    onsubmit: (e) => {
      e.preventDefault();
      const f = e.target.elements;
      semaine.deplacer(r.id, f.jour.value, f.moment.value);
      const n = r.recette && lirePortions(f.portions);
      const suivi = n && n !== r.portions && semaine.changerPortions(r.id, n);
      fermer();
      rafraichir();
      annoncer(suivi ? 'Repas changé, liste de courses mise à jour' : 'Repas changé');
    },
  },
  r.recette && h('button', {
    type: 'button', class: 'principal', onclick: () => { r.recette.portionsVoulues = r.portions; carnet.garder(r.recette); fermer(); aller(`/recette/${r.recette.id}`); },
  }, 'Ouvrir la recette'),
  h('h3', {}, 'Jour et moment'), choixDuJour(r.jour, r.moment),
  r.recette && champPortions(r.portions, r.recette.unitePortions),
  h('div', { class: 'boutons' },
    h('button', {}, 'Valider les changements'),
    h('button', {
      type: 'button', class: 'danger',
      onclick: () => { const annuler = semaine.annuler(r.id); fermer(); rafraichir(); annoncer('Repas retiré', 'Annuler', () => { annuler(); rafraichir(); }); },
    }, icone('poubelle'), 'Retirer'))));
}

/** Depuis une recette. */
export function prevoirRecette(recette) {
  const maintenant = new Date().getHours();
  dialogue('Quand la cuisiner ?', (fermer) => h('form', {
    onsubmit: (e) => {
      e.preventDefault();
      const f = e.target.elements;
      const [jour, moment] = [f.jour.value, f.moment.value];
      semaine.prevoir(jour, moment, { ...recette, portionsVoulues: lirePortions(f.portions) ?? recette.portionsVoulues });
      fermer();
      annoncer(`Prévu ${semaine.jourCourt(jour)}, ${semaine.MOMENTS[moment].toLowerCase()}`, 'Voir la semaine', () => { decalage = Math.floor((new Date(jour) - new Date(semaine.aujourdhui())) / 864e5 / 7); aller('/semaine'); });
    },
  }, choixDuJour(semaine.aujourdhui(), maintenant < 14 ? 'midi' : 'soir'), champPortions(recette.portionsVoulues, recette.unitePortions), h('button', { class: 'principal' }, 'Prévoir')));
}

// --- Courses ---

function fairesLesCourses(debut) {
  const repas = semaine.aAcheter(debut);
  const articles = grouper(lignesPrevues(repas));
  dialogue('Qu’est-ce qu’il faut acheter ?', (fermer) => h('form', {
    onsubmit: (e) => {
      e.preventDefault();
      const cles = new Set(articles.filter((_, i) => e.target.elements[`a${i}`].checked).map((a) => a.cle));
      semaine.mettreAuxCourses(repas, cles);
      fermer();
      rafraichir();
      annoncer(`${cles.size} ${cles.size > 1 ? 'articles' : 'article'} dans les courses`, 'Voir la liste', () => aller('/courses'));
    },
  },
  h('p', { class: 'aide' }, `Pour ${repas.length} repas. Ce qui est au placard est décoché : vérifier qu’il en reste assez.`),
  RAYONS.map(([rayon, titre]) => [titre, articles.map((a, i) => ({ ...a, i })).filter((a) => a.rayon === rayon)]).filter(([, l]) => l.length).map(([titre, l]) => [h('h3', {}, titre),
    h('ul', { class: 'cases' }, l.map((a) => {
      const auPlacard = placard.possede(a.entrees[0].ligne);
      return h('li', {}, h('label', {}, h('input', { type: 'checkbox', name: `a${a.i}`, checked: !auPlacard && !dansLePlacard(a.entrees[0].ligne) }),
        h('span', {}, a.nom, a.mesure && [' ', h('strong', {}, a.mesure)], auPlacard && h('small', {}, 'Au placard'))));
    }))]),
  h('button', { class: 'principal' }, 'Mettre dans les courses')));
}

// --- Équilibre ---

/** repas : [[recettes du midi], [recettes du soir], …] */
function equilibre(repas) {
  if (sansChiffres()) return null;
  const etats = { bien: 'C’est bon', manque: 'À renforcer', trop: 'Au-dessus du repère' };
  return h('section', { class: 'equilibre' },
    h('h2', {}, 'Équilibre de la semaine'),
    repas.length < 3 ? h('p', { class: 'vide' }, 'À partir de trois repas prévus, Popote compare la semaine aux repères de Santé publique France.') : [
      h('ul', { class: 'reperes' }, bilanSemaine(repas).map((b) => h('li', { class: b.etat },
        h('div', {}, h('strong', {}, b.titre), h('span', { class: 'etat' }, icone(b.etat === 'bien' ? 'coche' : 'ampoule'), etats[b.etat])),
        h('span', {}, `${b.valeur}. Repère : ${b.repere}.`),
        b.etat === 'manque' && idees(b.cle, repas.flat())))),
      h('p', { class: 'aide' }, 'Popote ne voit que les repas prévus ici, ni le petit-déjeuner ni la cantine. Une semaine, ça s’équilibre, un repas seul, non.'),
    ],
    h('a', { class: 'reprise', href: '#/sante' }, icone('coeur'), lireProfil() ? 'Mes repères et mon objectif' : 'Adapter à mon âge, ma santé, mon objectif'));
}

function idees(cle, prevues) {
  const trouvees = pourCombler(cle, carnet.toutes().filter((r) => !prevues.includes(r)));
  return trouvees.length > 0 && h('span', {}, 'Dans le carnet : ', trouvees.map((r, i) => [i > 0 && ', ', h('a', { href: `#/recette/${r.id}` }, r.titre)]), '.');
}
