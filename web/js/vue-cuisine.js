// Mode cuisine : une étape à la fois, en grand, écran allumé.
import * as carnet from './carnet.js';
import { annoncer, dialogue, h, icone } from './dom.js';
import { ingredientsDeLEtape } from './etapes.js';
import { nouveauMinuteur } from './minuteurs.js';
import { bilan, retirer } from './placard.js';
import { garderEcranAllume, ouvrirPage, surAndroid } from './pont.js';
import { aller } from './vue-carnet.js';
import { avertissement, boutonsMinuteurs, facteur, parGroupe, texteEtape, texteIngredient } from './vue-recette.js';

const sortis = new Set(); // cases cochées de la mise en place, le temps de la séance

export function vueCuisine(r, position) {
  if (!r?.etapes.length) return h('main', {}, h('h1', {}, 'Rien à cuisiner ici'), h('a', { href: '#/' }, 'Retour au carnet'));
  const total = r.etapes.length;
  const n = Math.min(Math.max(position, 0), total + 1); // 0 : mise en place, total + 1 : fin
  const versEtape = (x) => {
    r.etapeEnCours = x > total ? 0 : x;
    carnet.garder(r);
    history.replaceState(null, '', `#/cuisine/${r.id}/${x}`);
    window.dispatchEvent(new Event('rafraichir'));
    window.scrollTo(0, 0);
  };
  const quitter = () => history.length > 1 ? history.back() : aller(`/recette/${r.id}`);
  const etat = h('span', { class: 'veille' });
  garderEcranAllume(true).then((ok) => {
    etat.textContent = ok ? 'Écran allumé' : 'Mise en veille non bloquée';
    if (!ok && !surAndroid) etat.title = 'Ce navigateur ne le permet pas';
  });

  const etape = r.etapes[n - 1];
  return h('main', { class: 'cuisine', 'data-precedente': n > 0 ? '1' : null },
    h('header', {},
      h('button', { class: 'rond', 'aria-label': 'Quitter le mode cuisine', onclick: quitter }, icone('fermer')),
      h('div', {}, h('strong', {}, n === 0 ? 'Mise en place' : n > total ? 'Terminé' : `Étape ${n} sur ${total}`), etat),
      h('button', { class: 'rond', 'aria-label': 'Nouveau minuteur', onclick: () => nouveauMinuteur() }, icone('minuteur'))),
    h('progress', { max: String(total), value: String(Math.min(n, total)), 'aria-label': 'Avancement' }),

    h('div', { class: 'scene' }, n === 0 ? miseEnPlace(r) : n > total ? fin(r) : [
      etape.groupe && h('h2', {}, etape.groupe),
      h('p', { class: `consigne ${etape.texte.length > 320 ? 'longue' : ''}` }, texteEtape(etape.texte)),
      h('div', { class: 'boutons' }, boutonsMinuteurs(etape, n - 1)),
      ingredientsUtiles(r, etape),
    ]),

    h('nav', { class: 'pas' },
      h('button', { disabled: n === 0, onclick: () => versEtape(n - 1) }, icone('retour'), 'Avant'),
      n > 0 && n <= total && h('button', { class: 'discret', onclick: () => tousLesIngredients(r) }, 'Ingrédients'),
      n > total ? h('button', { class: 'principal', onclick: quitter }, 'Fermer')
        : h('button', { class: 'principal', onclick: () => versEtape(n + 1) }, n === total ? 'Terminer' : n === 0 ? 'Commencer' : 'Suite', icone('suivant'))));
}

function ingredientsUtiles(r, etape) {
  const utiles = ingredientsDeLEtape(etape, r.ingredients);
  return utiles.length > 0 && h('section', { class: 'utiles' }, h('h3', {}, 'Pour cette étape'),
    h('ul', {}, utiles.map((i) => h('li', {}, texteIngredient(i.texte, r)))));
}

function miseEnPlace(r) {
  return [
    h('h2', {}, 'Tout sortir avant de commencer'),
    Math.abs(facteur(r) - 1) > 1e-9 && h('p', { class: 'attention' }, avertissement(r)),
    parGroupe(r.ingredients).map((g) => [g.nom && h('h3', {}, g.nom),
      h('ul', { class: 'cases' }, g.elements.map((i) => {
        const cle = `${r.id}:${r.ingredients.indexOf(i)}`;
        return h('li', {}, h('label', {}, h('input', { type: 'checkbox', checked: sortis.has(cle), onchange: (e) => (e.target.checked ? sortis.add(cle) : sortis.delete(cle)) }), texteIngredient(i.texte, r)));
      }))]),
  ];
}

function tousLesIngredients(r) {
  dialogue('Ingrédients', () => parGroupe(r.ingredients).map((g) => [g.nom && h('h3', {}, g.nom), h('ul', { class: 'simple' }, g.elements.map((i) => h('li', {}, texteIngredient(i.texte, r))))]));
}

function fin(r) {
  const auPlacard = bilan(r).presents;
  return [
    h('h2', { class: 'bravo' }, 'C’est prêt !'),
    r.source && h('p', {}, `Cette recette est de ${r.autrice || r.site}. Un petit mot sur son site lui fera plaisir.`),
    r.source && h('div', { class: 'boutons' }, h('button', { onclick: () => ouvrirPage(r.source) }, 'Laisser un commentaire', icone('dehors'))),
    auPlacard.length > 0 && h('section', {}, h('h3', {}, 'Qu’est-ce qui est terminé ?'),
      h('p', { class: 'aide' }, 'Toucher ce qu’il n’y a plus : ça sort du placard.'),
      h('div', { class: 'puces' }, auPlacard.map((a) => h('button', {
        onclick: () => { const annuler = retirer([a.cle]); window.dispatchEvent(new Event('rafraichir')); annoncer(`${a.nom} : plus dans le placard`, 'Annuler', () => { annuler(); window.dispatchEvent(new Event('rafraichir')); }); },
      }, icone('fermer'), a.nom)))),
  ];
}
