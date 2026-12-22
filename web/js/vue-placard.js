import * as carnet from './carnet.js';
import { RAYONS } from './aliments.js';
import { annoncer, h, icone } from './dom.js';
import * as placard from './placard.js';
import { ouvrirPage } from './pont.js';
import { adresseDeRecherche } from './recherche.js';
import { mesSites, vignette } from './vue-carnet.js';

const rafraichir = () => window.dispatchEvent(new Event('rafraichir'));
let choisis = null; // mots à chercher sur les sites ; null : ce qui est à finir

export function vuePlacard() {
  const contenu = placard.contenu();
  const classement = placard.classer(carnet.toutes()).slice(0, 12);
  return h('main', { class: 'placard' },
    h('h1', {}, 'Placard'),
    h('p', { class: 'aide' }, 'Ce qu’il y a à la maison. Popote ne compte pas les quantités : un ingrédient y est, ou n’y est pas.'),
    formulaire(),
    basiques(contenu.length === 0),
    contenu.length > 0 && [
      h('section', {}, h('h2', {}, 'Que cuisiner ?'),
        classement.length ? h('ul', { class: 'recettes' }, classement.map(carte))
          : h('p', { class: 'vide' }, carnet.toutes().length ? 'Aucune recette du carnet n’utilise ces ingrédients.' : 'Le carnet est encore vide : enregistrer une recette pour la voir ici.')),
      chercher(contenu),
      h('section', {}, h('h2', {}, 'À la maison'),
        h('p', { class: 'aide' }, 'Toucher « À finir » pour ce qui risque de se perdre : les recettes qui l’utilisent passent devant.'),
        RAYONS.map(([rayon, titre]) => [titre, contenu.filter((a) => placard.rayonDe(a) === rayon)]).filter(([, articles]) => articles.length)
          .map(([titre, articles]) => [h('h3', {}, titre), h('ul', { class: 'stock' }, articles.map(ligne))])),
    ]);
}

function formulaire() {
  const propositions = h('div', { class: 'puces', 'aria-live': 'polite' });
  const refaire = () => { rafraichir(); document.querySelector('.placard [name=article]').focus(); };
  return h('form', {
    onsubmit: (e) => {
      e.preventDefault();
      const nouveaux = placard.ajouter(e.target.elements.article.value);
      if (nouveaux.length) annoncer(`Au placard : ${nouveaux.join(', ')}`);
      else if (e.target.elements.article.value.trim()) annoncer('C’est déjà dans le placard.');
      refaire();
    },
  }, h('div', { class: 'cote-a-cote' },
    h('input', {
      name: 'article', type: 'text', autocomplete: 'off', 'aria-label': 'Ajouter au placard', placeholder: 'Ajouter : riz, 3 carottes, œufs…',
      oninput: (e) => propositions.replaceChildren(...placard.suggestions(e.target.value.split(',').at(-1)).map((a) => h('button', {
        type: 'button', onclick: () => { placard.ajouterAliment(a.id); refaire(); },
      }, icone('plus'), a.nom))),
    }),
    h('button', { class: 'principal' }, 'Ajouter')), propositions);
}

function basiques(ouvert) {
  const manquants = placard.courantsManquants();
  if (!manquants.length) return null;
  const puces = h('div', { class: 'puces' }, manquants.map((a) => h('button', { onclick: () => { placard.ajouterAliment(a.id); rafraichir(); } }, icone('plus'), a.nom)));
  return h('details', { open: ouvert }, h('summary', {}, 'Les basiques'), h('p', {}, 'Toucher ce qu’il y a déjà dans la cuisine :'), puces);
}

/** « Il manque 2 ingrédients : lait, persil » */
export function resume({ manquants, aFinir }) {
  const noms = manquants.slice(0, 4).map((m) => m.nom).join(', ');
  const autres = manquants.length - 4;
  const remplacants = manquants.filter((m) => m.remplacant).map((m) => `remplacer ${m.nom} par ${m.remplacant.toLowerCase()}`);
  return [
    manquants.length ? h('span', {}, `Il manque ${manquants.length > 1 ? `${manquants.length} ingrédients` : 'un ingrédient'} : ${noms}${autres > 0 ? ` et ${autres} ${autres > 1 ? 'autres' : 'autre'}` : ''}`)
      : h('span', { class: 'complet' }, 'Il ne manque rien'),
    remplacants.length > 0 && h('span', {}, `Possible : ${remplacants.slice(0, 2).join(' ; ')}`),
    aFinir.length > 0 && h('span', { class: 'en-cours' }, `Pour finir : ${aFinir.map((a) => a.nom.toLowerCase()).join(', ')}`),
  ];
}

const carte = ({ recette, bilan }) => h('li', {}, h('a', { href: `#/recette/${recette.id}` }, vignette(recette),
  h('span', { class: 'texte' }, h('strong', {}, recette.titre), resume(bilan))));

function chercher(contenu) {
  const mots = contenu.filter((a) => (choisis ? choisis.has(a.cle) : a.aFinir));
  const basculer = (cle) => {
    choisis = new Set(mots.map((a) => a.cle));
    if (!choisis.delete(cle)) choisis.add(cle);
    rafraichir();
  };
  return h('details', {}, h('summary', {}, 'Chercher une nouvelle recette avec…'),
    h('div', { class: 'puces' }, contenu.map((a) => h('button', { 'aria-pressed': String(mots.includes(a)), onclick: () => basculer(a.cle) }, a.nom))),
    mots.length ? [
      h('p', {}, `Chercher « ${mots.map((a) => a.nom.toLowerCase()).join(', ')} » sur :`),
      h('div', { class: 'boutons' }, mesSites().map((s) => h('button', { onclick: () => ouvrirPage(adresseDeRecherche(s.url, mots.map((a) => a.nom).join(' '))) }, s.nom, icone('dehors')))),
      mots.length > 3 && h('p', { class: 'aide' }, 'Avec plus de trois mots, les sites ne trouvent souvent rien.'),
    ] : h('p', { class: 'vide' }, 'Choisir un, deux ou trois ingrédients.'));
}

function ligne(a) {
  return h('li', {}, h('span', {}, a.nom),
    h('button', { class: 'a-finir', 'aria-pressed': String(a.aFinir), onclick: () => { placard.basculerAFinir(a.cle); choisis = null; rafraichir(); } }, 'À finir'),
    h('button', {
      class: 'rond', 'aria-label': `Il n’y a plus de ${a.nom.toLowerCase()}`,
      onclick: () => { const annuler = placard.retirer([a.cle]); rafraichir(); annoncer(`${a.nom} : plus dans le placard`, 'Annuler', () => { annuler(); rafraichir(); }); },
    }, icone('fermer')));
}
