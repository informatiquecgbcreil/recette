import * as carnet from './carnet.js';
import { reste } from './courses.js';
import { annoncer, h, icone } from './dom.js';
import { reprendreDuDrive } from './drive.js';
import { extraireRecette, adresseSure } from './extraction.js';
import { installerBarre, minuteursEnCours } from './minuteurs.js';
import { ecouter, emettre, garderEcranAllume, installerMiseAJour, ouvrirPage, prendrePage, pret, surAndroid } from './pont.js';
import { restaurer } from './sauvegarde.js';
import { aller, collerTexte, revenir, vueCarnet } from './vue-carnet.js';
import { vueCourses } from './vue-courses.js';
import { vueCuisine } from './vue-cuisine.js';
import { vueEdition } from './vue-edition.js';
import { vuePlacard } from './vue-placard.js';
import { vueRecette } from './vue-recette.js';
import { vueSante } from './vue-sante.js';
import { vueSemaine } from './vue-semaine.js';

const scene = document.getElementById('scene');
const onglets = document.getElementById('onglets');
let routeAffichee = null;
let miseAJour = null;

function afficher() {
  const route = location.hash.slice(1) || '/';
  const [, page = '', id, position] = route.split('/');
  const vue = {
    recette: () => vueRecette(carnet.trouver(id)),
    modifier: () => vueEdition(carnet.trouver(id), routeAffichee === `/recette/${id}`),
    cuisine: () => vueCuisine(carnet.trouver(id), parseInt(position, 10) || 0),
    courses: vueCourses,
    placard: vuePlacard,
    semaine: vueSemaine,
    sante: vueSante,
  }[page] ?? vueCarnet;

  if (page !== 'cuisine') garderEcranAllume(false);
  // Rafraîchir le même écran ne doit pas refermer les volets ouverts.
  const ouverts = route === routeAffichee ? [...scene.querySelectorAll('details')].map((d) => d.open) : null;
  scene.replaceChildren(vue());
  if (ouverts) [...scene.querySelectorAll('details')].forEach((d, i) => { d.open = Boolean(ouverts[i]); });
  document.body.classList.toggle('en-cuisine', page === 'cuisine');
  if (route !== routeAffichee) window.scrollTo(0, 0);
  routeAffichee = route;

  const manque = reste();
  const rubrique = { courses: 'courses', placard: 'placard', semaine: 'semaine', sante: 'sante' }[page] ?? 'carnet';
  onglets.replaceChildren(...[['carnet', 'Carnet'], ['semaine', 'Semaine'], ['courses', 'Courses'], ['placard', 'Placard'], ['sante', 'Santé']].map(([cle, titre]) => h('a', {
    href: cle === 'carnet' ? '#/' : `#/${cle}`, 'aria-current': cle === rubrique ? 'page' : null,
  }, icone(cle === 'sante' ? 'coeur' : cle), titre, cle === 'courses' && manque > 0 && h('span', { class: 'pastille', 'aria-label': `${manque} à acheter` }, String(manque)))));
  proposerMiseAJour();
}

/** Jamais pendant qu'on cuisine : l'installation referme l'appli. */
function proposerMiseAJour() {
  document.querySelector('.maj')?.remove();
  if (!miseAJour || location.hash.startsWith('#/cuisine') || minuteursEnCours()) return;
  const bouton = h('button', { class: 'principal', onclick: () => { bouton.disabled = true; bouton.textContent = 'Téléchargement…'; installerMiseAJour(); } }, 'Mettre à jour');
  scene.before(h('div', { class: 'maj', role: 'status' }, h('p', {}, h('strong', {}, `Popote ${miseAJour.version} est disponible. `), miseAJour.nouveautes, ' L’appli se fermera un instant : il suffira de la rouvrir.'), bouton));
}

// --- Événements venus d'Android ---

/** La page que l'on vient de lire dans l'appli, avec « Ajouter à mon carnet ». */
ecouter('page', () => {
  const page = prendrePage();
  if (!page) return;
  let recette = null;
  try {
    recette = extraireRecette(new DOMParser().parseFromString(page.html, 'text/html'), page.url);
  } catch (erreur) {
    console.error('Lecture de la page impossible', erreur);
  }
  if (!recette) {
    aller('/');
    annoncer('Pas de recette trouvée sur cette page.', 'Coller le texte', () => collerTexte());
    return;
  }
  const connue = carnet.memeSource(recette.source);
  if (connue) {
    aller(`/recette/${connue.id}`);
    annoncer('Cette recette est déjà dans le carnet.', 'La reprendre à neuf', () => { carnet.poserBrouillon(recette); aller('/recette/brouillon'); });
    return;
  }
  carnet.poserBrouillon(recette);
  if (location.hash === '#/recette/brouillon') afficher();
  else aller('/recette/brouillon');
});

/** Bouton « Partager » du navigateur ou d'une autre appli. */
ecouter('partage', (texte) => {
  const url = adresseSure(String(texte).match(/https?:\/\/[^\s<>"]+/)?.[0]);
  if (url) ouvrirPage(url);
  else collerTexte(String(texte));
});

/** Retour du site du drive : ce qui est au panier se coche dans la liste. */
ecouter('drive', () => {
  const n = reprendreDuDrive();
  if (!n) return;
  afficher();
  annoncer(n > 1 ? `${n} articles au panier, cochés dans la liste` : 'Un article au panier, coché dans la liste');
});

ecouter('import', (contenu) => {
  try {
    const n = restaurer(contenu);
    afficher();
    annoncer(n ? `${n} ${n > 1 ? 'recettes ajoutées' : 'recette ajoutée'} au carnet` : 'Ces recettes étaient déjà toutes dans le carnet.');
  } catch (erreur) {
    annoncer(erreur.message === 'ecriture' ? 'Enregistrement impossible : la mémoire du téléphone est peut-être pleine.' : 'Ce fichier n’est pas une sauvegarde Popote.');
  }
});
ecouter('exporte', (ok) => annoncer(ok ? 'Sauvegarde enregistrée' : 'La sauvegarde n’a pas pu être écrite.'));

// On ne redessine que le bandeau : une recette est peut-être en train d'être modifiée.
ecouter('maj', (nouvelles) => {
  if (nouvelles.etat === 'disponible') {
    miseAJour = nouvelles;
    proposerMiseAJour();
  } else {
    annoncer({ aJour: 'Popote est à jour.', erreur: nouvelles.message ?? 'Impossible de vérifier les mises à jour pour le moment.' }[nouvelles.etat]);
    if (nouvelles.etat === 'erreur') proposerMiseAJour();
  }
});

/** Bouton retour du téléphone. Renvoie false quand il n'y a plus rien à fermer. */
function retour() {
  const boite = document.querySelector('dialog[open]');
  if (boite) {
    boite.close();
    return true;
  }
  if ((location.hash.slice(1) || '/') === '/') return false;
  revenir('/');
  return true;
}

globalThis.popote = { recevoir: emettre, retour };

window.addEventListener('hashchange', () => {
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  afficher();
});
window.addEventListener('rafraichir', afficher);
installerBarre(document.getElementById('minuteurs'));
reprendreDuDrive(); // appli fermée pendant les courses au drive
afficher();
pret();
if (!surAndroid) document.documentElement.classList.add('navigateur');
