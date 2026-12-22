import { chercherMiseAJour, exporterFichier, charger, enregistrer, importerFichier, ouvrirPage, version } from './pont.js';
import { annoncer, dialogue, h, icone } from './dom.js';
import { poserBrouillon, toutes, trouver } from './carnet.js';
import { adresseSure, texteVersRecette } from './extraction.js';
import { sansAccents } from './ingredients.js';
import { exporter } from './sauvegarde.js';
import { aujourdhui, duJour } from './semaine.js';

const SITES_DE_DEPART = [
  { nom: 'Un déjeuner de soleil', url: 'https://www.undejeunerdesoleil.com/' },
  { nom: 'Encore un gâteau', url: 'https://encoreungateau.com/' },
  { nom: 'Il était une fois la pâtisserie', url: 'https://www.iletaitunefoislapatisserie.com/' },
];
export const mesSites = () => charger('sites', SITES_DE_DEPART);

export function aller(route) {
  location.hash = route;
}

/** Retour à l'écran précédent, ou à celui-ci s'il n'y en a pas. */
export function revenir(route) {
  if (history.length > 1) history.back();
  else aller(route);
}

function ouvrirAdresse(saisie) {
  const texte = saisie.trim();
  const url = adresseSure(texte.match(/https?:\/\/\S+/)?.[0] ?? (/^[\w-]+(?:\.[\w-]+)+(?:\/\S*)?$/.test(texte) ? `https://${texte}` : null));
  if (url) ouvrirPage(url);
  else annoncer('Cette adresse n’est pas complète. Elle ressemble à : www.site.com/ma-recette');
}

export function vueCarnet() {
  const recettes = toutes();
  const brouillon = trouver('brouillon');
  const grille = h('ul', { class: 'recettes' });
  const remplir = (filtre = '') => {
    const mots = sansAccents(filtre).split(/\s+/).filter(Boolean);
    const gardees = recettes.filter((r) => {
      const tout = sansAccents([r.titre, r.autrice, r.site, ...r.ingredients.map((i) => i.texte)].join(' '));
      return mots.every((m) => tout.includes(m));
    });
    grille.replaceChildren(...gardees.map(carte));
    if (!gardees.length) grille.append(h('li', { class: 'vide' }, 'Aucune recette avec ces mots-là.'));
  };
  remplir();

  const repas = duJour(aujourdhui());
  return h('main', {},
    h('section', { class: 'trouver' },
      h('h1', {}, 'Popote'),
      repas.length > 0 && h('ul', { class: 'aujourdhui' }, repas.map((r) => h('li', {}, h('a', { href: r.recette ? `#/recette/${r.recette.id}` : '#/semaine' }, h('span', {}, r.moment === 'midi' ? 'Ce midi' : 'Ce soir'), ' ', h('strong', {}, r.recette?.titre ?? r.titre))))),
      h('form', { class: 'adresse', onsubmit: (e) => { e.preventDefault(); ouvrirAdresse(e.target.elements.url.value); } },
        h('label', { for: 'url' }, 'Ouvrir une recette sur internet'),
        h('div', { class: 'cote-a-cote' },
          h('input', { id: 'url', name: 'url', type: 'text', inputmode: 'url', autocapitalize: 'off', autocomplete: 'off', placeholder: 'Coller l’adresse ici' }),
          h('button', { class: 'principal' }, 'Ouvrir'))),
      h('div', { class: 'sites' },
        mesSites().map((s) => h('button', { onclick: () => ouvrirPage(s.url) }, s.nom)),
        h('button', { class: 'discret', onclick: gererLesSites }, 'Mes sites…')),
      h('p', { class: 'autres' }, 'Ou bien ',
        h('button', { class: 'lien', onclick: () => collerTexte() }, 'coller le texte d’une recette'), ', ',
        h('button', { class: 'lien', onclick: ecrireRecette }, 'en écrire une'), '.')),

    brouillon && h('a', { class: 'reprise', href: '#/recette/brouillon' }, 'Pas encore enregistrée : ', h('strong', {}, brouillon.titre)),

    h('section', {},
      h('h2', {}, 'Mon carnet'),
      recettes.length > 5 && h('input', { type: 'search', 'aria-label': 'Chercher dans mon carnet', placeholder: 'Chercher un titre, un ingrédient…', oninput: (e) => remplir(e.target.value) }),
      recettes.length ? grille : h('p', { class: 'vide' }, 'Le carnet est vide. Ouvrir un site ci-dessus, choisir une recette, puis toucher « Ajouter à mon carnet ».')),

    h('footer', { class: 'pied' },
      h('div', { class: 'boutons' },
        h('button', { onclick: () => exporterFichier(`popote-${new Date().toISOString().slice(0, 10)}.json`, exporter()), disabled: !recettes.length }, 'Sauvegarder mon carnet'),
        h('button', { onclick: importerFichier }, 'Restaurer une sauvegarde')),
      h('p', {}, `Version ${version()}. `, h('button', { class: 'lien', onclick: () => chercherMiseAJour(true) }, 'Chercher une mise à jour')),
      h('p', {}, 'Les recettes restent la création de leurs autrices et auteurs. Ce carnet est à usage privé : pour faire découvrir une recette, partager le lien vers leur site. Calories : Anses, table Ciqual 2020.')));
}

function carte(r) {
  return h('li', {}, h('a', { href: `#/recette/${r.id}` },
    vignette(r),
    h('span', { class: 'texte' },
      h('strong', {}, r.titre),
      h('span', {}, [r.autrice, r.autrice !== r.site && r.site].filter(Boolean).join(', ') || 'Recette maison'),
      r.etapeEnCours > 0 && h('span', { class: 'en-cours' }, `En cours, étape ${r.etapeEnCours} sur ${r.etapes.length}`))));
}

export function vignette(r, classe = 'vignette') {
  const boite = h('span', { class: `${classe} sans-photo`, 'aria-hidden': 'true' }, r.titre.trim()[0]?.toUpperCase());
  if (r.image) {
    const img = h('img', { src: r.image, alt: '', loading: 'lazy', onload: () => boite.classList.remove('sans-photo'), onerror: () => img.remove() });
    boite.append(img);
  }
  return boite;
}

function gererLesSites() {
  const sites = [...mesSites()];
  dialogue('Mes sites de recettes', (fermer) => {
    const garder = () => { enregistrer('sites', sites); window.dispatchEvent(new Event('rafraichir')); };
    return h('div', {},
      h('ul', { class: 'liste-sites' }, sites.map((s) => h('li', {}, h('span', {}, s.nom),
        h('button', { class: 'rond', 'aria-label': `Retirer ${s.nom}`, onclick: () => { sites.splice(sites.indexOf(s), 1); garder(); fermer(); gererLesSites(); } }, icone('poubelle'))))),
      h('form', {
        onsubmit: (e) => {
          e.preventDefault();
          const f = e.target.elements;
          const url = adresseSure(/^https?:/.test(f.adresse.value.trim()) ? f.adresse.value.trim() : `https://${f.adresse.value.trim()}`);
          if (!url || !new URL(url).hostname.includes('.')) return annoncer('Cette adresse n’est pas valable.');
          sites.push({ nom: f.nom.value.trim() || new URL(url).hostname.replace(/^www\./, ''), url });
          garder();
          fermer();
        },
      },
      h('label', { class: 'champ' }, 'Adresse du site', h('input', { name: 'adresse', type: 'text', inputmode: 'url', autocapitalize: 'off', required: true })),
      h('label', { class: 'champ' }, 'Nom', h('input', { name: 'nom', type: 'text' })),
      h('button', { class: 'principal' }, 'Ajouter ce site')));
  });
}

export function collerTexte(texte = '') {
  dialogue('Coller une recette', (fermer) => h('form', {
    onsubmit: (e) => {
      e.preventDefault();
      const saisie = e.target.elements.texte.value;
      if (!saisie.trim()) return;
      const recette = texteVersRecette(saisie);
      poserBrouillon(recette);
      fermer();
      aller('/modifier/brouillon');
    },
  },
  h('p', {}, 'Titre en premier, puis les ingrédients, puis la préparation.'),
  h('textarea', { name: 'texte', rows: '12', 'aria-label': 'Texte de la recette', placeholder: 'Gâteau au yaourt\nPour 6 personnes\n\nIngrédients\n1 yaourt nature\n…\n\nPréparation\n…', value: typeof texte === 'string' ? texte : '' }),
  h('button', { class: 'principal' }, 'Continuer')));
}

function ecrireRecette() {
  poserBrouillon({
    titre: '', autrice: '', site: '', source: null, image: null, portions: 4, unitePortions: 'personnes', temps: {},
    ingredients: [], etapes: [], notes: '', kcalSite: null, francais: true,
  });
  aller('/modifier/brouillon');
}
