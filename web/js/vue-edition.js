import * as carnet from './carnet.js';
import { annoncer, h } from './dom.js';
import { nettoyerLigne } from './ingredients.js';
import { aller, revenir } from './vue-carnet.js';

/** Liste → texte : une ligne chacun, les sous-parties sur une ligne terminée par « : ». */
export function enTexte(liste) {
  const lignes = [];
  let groupe = '';
  for (const e of liste) {
    if (e.groupe !== groupe) lignes.push(`${lignes.length ? '\n' : ''}${e.groupe || 'Suite'} :`);
    groupe = e.groupe;
    lignes.push(e.texte);
  }
  return lignes.join('\n');
}

/** Texte → liste, en gardant la mention « à la place de » des lignes qui n'ont pas bougé. */
export function depuisTexte(texte, avant, nettoyer = (t) => t) {
  let groupe = '';
  const liste = [];
  for (const brut of texte.split('\n')) {
    const ligne = brut.trim();
    if (!ligne) continue;
    if (/:$/.test(ligne) && ligne.length < 80) {
      groupe = ligne.replace(/\s*:$/, '');
      continue;
    }
    const ancienne = avant.find((a) => a.texte === ligne);
    liste.push({ texte: ancienne ? ligne : nettoyer(ligne), groupe, ...(ancienne?.origine ? { origine: ancienne.origine } : {}) });
  }
  return liste;
}

/** depuisLaFiche : on arrive de la fiche de la recette, il suffit donc de revenir en arrière. */
export function vueEdition(r, depuisLaFiche) {
  if (!r) return h('main', {}, h('h1', {}, 'Recette introuvable'), h('a', { href: '#/' }, 'Retour au carnet'));
  const champ = (nom, etiquette, valeur, autres = {}) => h('label', { class: 'champ' }, etiquette, h('input', { name: nom, type: 'text', value: valeur ?? '', ...autres }));
  const minutes = (nom, etiquette) => champ(nom, etiquette, r.temps?.[nom] ? String(r.temps[nom]) : '', { inputmode: 'numeric' });

  const valider = (e) => {
    e.preventDefault();
    const f = e.target.elements;
    const portions = parseFloat(f.portions.value.replace(',', '.'));
    const ratio = r.portionsVoulues / r.portions;
    r.titre = f.titre.value.trim() || 'Recette sans titre';
    if (f.autrice) r.autrice = f.autrice.value.trim();
    r.portions = portions > 0 ? portions : r.portions;
    r.portionsVoulues = Math.round(r.portions * ratio * 100) / 100;
    r.unitePortions = f.unitePortions.value.trim() || 'personnes';
    r.temps = Object.fromEntries(['preparation', 'cuisson', 'total'].map((c) => [c, parseInt(f[c].value, 10)]).filter(([, v]) => v > 0));
    r.ingredients = depuisTexte(f.ingredients.value, r.ingredients, (t) => nettoyerLigne(t, r));
    r.etapes = depuisTexte(f.etapes.value, r.etapes);
    r.etapeEnCours = Math.min(r.etapeEnCours ?? 0, r.etapes.length);
    if (!carnet.garder(r)) return annoncer('Enregistrement impossible : la mémoire du téléphone est peut-être pleine.');
    if (depuisLaFiche) return revenir(`/recette/${r.id}`);
    history.replaceState(null, '', `#/recette/${r.id}`);
    window.dispatchEvent(new Event('rafraichir'));
  };

  return h('main', { class: 'edition' },
    h('h1', {}, r.titre ? 'Modifier la recette' : 'Nouvelle recette'),
    h('form', { onsubmit: valider },
      champ('titre', 'Titre', r.titre, { required: true }),
      !r.source && champ('autrice', 'De qui vient-elle ?', r.autrice, { placeholder: 'Mamie Jeanne' }),
      h('div', { class: 'trio' }, champ('portions', 'Pour', String(r.portions).replace('.', ','), { inputmode: 'decimal' }), champ('unitePortions', 'Quoi ?', r.unitePortions)),
      h('div', { class: 'trio' }, minutes('preparation', 'Préparation (min)'), minutes('cuisson', 'Cuisson (min)'), minutes('total', 'Total (min)')),
      h('label', { class: 'champ' }, 'Ingrédients', h('small', {}, 'Un par ligne. Pour une sous-partie, finir la ligne par deux-points : « Pour la crème : »'),
        h('textarea', { name: 'ingredients', rows: String(Math.min(Math.max(r.ingredients.length + 3, 8), 22)), value: enTexte(r.ingredients), placeholder: '250 g de farine\n4 œufs\n50 cl de lait' })),
      h('label', { class: 'champ' }, 'Préparation', h('small', {}, 'Une étape par ligne. Les durées comme « 20 minutes » donneront un minuteur.'),
        h('textarea', { name: 'etapes', rows: '14', value: enTexte(r.etapes), placeholder: 'Mélanger la farine et les œufs.\nLaisser reposer 30 minutes.' })),
      h('div', { class: 'boutons colle' },
        h('button', { class: 'principal' }, 'Valider'),
        h('button', { type: 'button', onclick: () => (r.titre || r.id !== 'brouillon' ? revenir(`/recette/${r.id}`) : (carnet.jeterBrouillon(), aller('/'))) }, 'Annuler'))));
}
