import { ajouterLigne, cocher, enTexte, parRayon, retirerCoches, vider } from './courses.js';
import { monMagasin, pourLeDrive } from './drive.js';
import { annoncer, h, icone } from './dom.js';
import { nettoyerLigne } from './ingredients.js';
import { rangerLesCourses } from './placard.js';
import { ouvrirDrive, partager } from './pont.js';

const rafraichir = () => window.dispatchEvent(new Event('rafraichir'));

export function vueCourses() {
  const rayons = parRayon();
  const coches = rayons.flatMap((r) => r.articles).filter((a) => a.fait).length;
  const aPrendre = pourLeDrive();
  const magasin = monMagasin();
  return h('main', { class: 'courses' },
    h('h1', {}, 'Courses'),
    h('form', {
      class: 'cote-a-cote',
      onsubmit: (e) => {
        e.preventDefault();
        const texte = nettoyerLigne(e.target.elements.article.value);
        if (!texte) return;
        ajouterLigne(texte);
        rafraichir();
        document.querySelector('.courses [name=article]').focus();
      },
    }, h('input', { name: 'article', type: 'text', 'aria-label': 'Ajouter un article', placeholder: 'Ajouter : 2 citrons, papier cuisson…', autocomplete: 'off' }), h('button', { class: 'principal' }, 'Ajouter')),

    !rayons.length && h('p', { class: 'vide' }, 'Rien à acheter. Dans une recette, toucher « Faire les courses » pour remplir la liste.'),
    rayons.map((r) => h('section', {}, h('h2', {}, r.titre), h('ul', { class: 'cases' }, r.articles.map((a) => {
      const recettes = [...new Set(a.entrees.map((e) => e.recette).filter(Boolean))];
      return h('li', { class: a.fait ? 'fait' : '' }, h('label', {},
        h('input', { type: 'checkbox', checked: a.fait, onchange: (e) => { cocher(a.cle, e.target.checked); rafraichir(); } }),
        h('span', {}, h('span', { class: 'article' }, a.nom), a.mesure && [' ', h('strong', {}, a.mesure)],
          recettes.length > 0 && h('small', {}, a.entrees.length > 1 ? `${a.entrees.map((e) => e.ligne.replace(/\s*\(.*/, '')).join(' + ')}, pour : ${recettes.join(' ; ')}` : `Pour : ${recettes[0]}`))));
    })))),

    aPrendre.length > 0 && h('section', { class: 'drive' },
      h('h2', {}, 'Leclerc Drive'),
      h('p', {}, 'Popote ouvre le site du magasin et y cherche chaque article. Choisir les produits, commander et payer se fait sur le site.'),
      h('button', { class: 'principal', onclick: () => ouvrirDrive(aPrendre) }, icone('courses'), 'Remplir mon panier au drive'),
      magasin && h('p', { class: 'aide' }, `Magasin : ${magasin}. Pour en changer : « Liste », en bas du site.`)),

    rayons.length > 0 && h('div', { class: 'boutons' },
      h('button', { onclick: async () => (await partager('Courses', enTexte())) === 'copie' && annoncer('Liste copiée') }, icone('partage'), 'Envoyer la liste'),
      coches > 0 && h('button', {
        onclick: () => { const n = rangerLesCourses(retirerCoches()); rafraichir(); annoncer(n ? `${n} ${n > 1 ? 'articles rangés' : 'article rangé'} dans le placard` : 'Tout était déjà au placard'); },
      }, icone('placard'), coches > 1 ? `Ranger les ${coches} cochés au placard` : 'Ranger l’article coché au placard'),
      coches > 0 && h('button', { onclick: () => { retirerCoches(); rafraichir(); } }, coches > 1 ? 'Juste les retirer' : 'Juste le retirer'),
      h('button', { class: 'danger', onclick: () => { const annuler = vider(); rafraichir(); annoncer('Liste vidée', 'Annuler', () => { annuler(); rafraichir(); }); } }, icone('poubelle'), 'Tout vider')));
}
