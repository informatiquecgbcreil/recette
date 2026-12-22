import assert from 'node:assert/strict';
import { test } from 'node:test';
import './outils.js';

const carnet = await import('../web/js/carnet.js');
const courses = await import('../web/js/courses.js');
const placard = await import('../web/js/placard.js');
const semaine = await import('../web/js/semaine.js');
const sauvegarde = await import('../web/js/sauvegarde.js');
const { adresseDeRecherche } = await import('../web/js/recherche.js');

let numero = 0;
function recette(titre, ingredients, portions = 4) {
  carnet.poserBrouillon({
    titre, autrice: 'Essai', site: 'essai.example', source: `https://essai.example/${numero++}`, image: null, portions, unitePortions: 'personnes', temps: {},
    ingredients: ingredients.map((i) => (Array.isArray(i) ? { groupe: i[0], texte: i[1] } : { groupe: '', texte: i })), etapes: [{ texte: 'Cuire.', groupe: '' }], notes: '', kcalSite: null, francais: true,
  });
  return carnet.enregistrerBrouillon();
}
const crepes = recette('Crêpes', ['250 g de farine', '4 œufs', '50 cl de lait', '1 pincée de sel']);
const soupe = recette('Soupe', ['500 g de carottes', '1 oignon', '20 cl de crème', '50 cl d’eau']);
const buche = recette('Bûche', [['Praliné', '100 g de noisettes'], ['Praliné', '100 g de sucre'], ['Montage', '120 g de praliné'], ['Montage', '30 g de chocolat noir']], 10);
const jour = semaine.aujourdhui();
const mesure = (nom) => courses.parRayon().flatMap((r) => r.articles).find((a) => a.nom === nom)?.mesure;
const toutAcheter = () => { const repas = semaine.aAcheter(jour); semaine.mettreAuxCourses(repas, new Set(courses.grouper(courses.lignesPrevues(repas)).map((a) => a.cle))); };

test('placard : ajouter, reconnaître, ranger', () => {
  assert.deepEqual(placard.ajouter('3 jaunes d’œufs, farine T45\n1,5 kg de carottes ; sel'), ['jaunes d’œufs', 'farine T45', 'carottes']);
  assert.equal(placard.contenu().length, 3, 'le sel est toujours là, inutile de le noter');
  assert.ok(placard.possede('4 œufs'));
  assert.ok(placard.possede('250 g de farine'));
  assert.equal(placard.possede('50 cl de lait'), null);
  assert.deepEqual(placard.ajouter('farine'), []);
  assert.ok(placard.suggestions('crème fraî').some((a) => a.id === 'creme'));
});

test('placard : ce qui manque, et le plus faisable d’abord', () => {
  const b = placard.bilan(crepes);
  assert.deepEqual(b.manquants.map((m) => m.nom), ['lait']);
  assert.deepEqual(placard.bilan(soupe).manquants.map((m) => m.nom), ['oignons', 'crème entière']);
  assert.deepEqual(placard.classer(carnet.toutes()).map((c) => c.recette.titre), ['Crêpes', 'Soupe']);
  placard.basculerAFinir('carotte');
  assert.deepEqual(placard.classer(carnet.toutes()).map((c) => c.recette.titre), ['Soupe', 'Crêpes'], 'les carottes à finir passent devant');
  assert.ok(!placard.bilan(buche).manquants.some((m) => m.nom === 'praliné'), 'le praliné se fait dans la recette');
});

test('placard : retirer puis annuler', () => {
  const annuler = placard.retirer(['carotte']);
  assert.equal(placard.possede('2 carottes'), null);
  annuler();
  assert.ok(placard.possede('2 carottes'));
});

test('semaine : les courses additionnent, suivent, et ne doublent jamais', () => {
  crepes.portionsVoulues = 4;
  const a = semaine.prevoir(jour, 'soir', crepes);
  const b = semaine.prevoir(semaine.plusJours(jour, 2), 'midi', { ...crepes, portionsVoulues: 8 });
  semaine.prevoir(semaine.plusJours(jour, 3), 'midi', { titre: 'Restes' });
  toutAcheter();
  assert.equal(mesure('Farine'), '750 g');
  assert.equal(mesure('Œufs'), '12');
  toutAcheter();
  assert.equal(mesure('Farine'), '750 g', 'refaire les courses ne double pas');
  assert.equal(semaine.changerPortions(b.id, 4), true);
  assert.equal(mesure('Farine'), '500 g');
  const annuler = semaine.annuler(a.id);
  assert.equal(mesure('Farine'), '250 g');
  annuler();
  assert.equal(mesure('Farine'), '500 g');
  courses.ajouterRecette(soupe, soupe.ingredients, 1);
  assert.equal(mesure('Carottes'), '500 g', 'une recette ajoutée à la main cohabite');
});

test('courses : ce qui est acheté va au placard, le papier cuisson non', () => {
  courses.ajouterLigne('1 rouleau de papier cuisson');
  for (const cle of [...courses.parRayon().flatMap((r) => r.articles)].filter((a) => /lait|papier/i.test(a.nom)).map((a) => a.cle)) courses.cocher(cle, true);
  assert.equal(placard.rangerLesCourses(courses.retirerCoches()), 1);
  assert.ok(placard.possede('1 l de lait'));
  assert.ok(!placard.contenu().some((a) => /papier/i.test(a.nom)));
});

test('semaine : dates, passage à l’heure d’été et fin de mois', () => {
  assert.equal(semaine.plusJours('2026-03-28', 2), '2026-03-30');
  assert.equal(semaine.plusJours('2026-12-31', 1), '2027-01-01');
  assert.equal(semaine.septJours('2026-10-23').at(-1), '2026-10-29');
  assert.equal(semaine.periode('2026-12-22'), 'Du 22 au 28 décembre');
  assert.equal(semaine.periode('2026-12-28'), 'Du 28 décembre au 3 janvier');
});

test('semaine : le planning envoyé ne contient que titres et liens', () => {
  const texte = semaine.enTexte(jour);
  assert.match(texte, /Soir : Crêpes\n {2}https:\/\/essai\.example/);
  assert.match(texte, /Midi : Restes/);
  assert.doesNotMatch(texte, /farine/);
});

test('sauvegarde : placard et semaine voyagent, le profil de santé non', () => {
  PopoteNatif.ecrire('profil', '{"annee":1950}');
  const fichier = sauvegarde.exporter();
  assert.doesNotMatch(fichier, /1950|profil/);
  const prevus = semaine.pourSauvegarde().length;
  placard.retirer(placard.contenu().map((a) => a.cle));
  for (const r of [...semaine.pourSauvegarde()]) semaine.annuler(r.id);
  sauvegarde.restaurer(fichier);
  assert.equal(semaine.pourSauvegarde().length, prevus);
  assert.ok(placard.possede('farine') && placard.aFinir().some((a) => a.cle === 'carotte'));
  sauvegarde.restaurer(JSON.stringify({ application: 'popote', recettes: [], semaine: [{ jour: 'demain', moment: 'soir', titre: 'x' }, { jour, moment: 'goûter', titre: 'x' }, null], placard: 'x' }));
  assert.equal(semaine.pourSauvegarde().length, prevus, 'les entrées abîmées sont ignorées');
});

test('semaine : une recette supprimée laisse son titre', () => {
  carnet.supprimer(crepes.id);
  assert.deepEqual(semaine.duJour(jour, 'soir').map((r) => [r.titre, r.recette]), [['Crêpes', null]]);
});

test('recherche : le moteur du site, ou à défaut une recherche limitée au site', () => {
  assert.equal(adresseDeRecherche('https://www.undejeunerdesoleil.com/', 'courge  crevettes'), 'https://www.undejeunerdesoleil.com/?s=courge+crevettes');
  assert.equal(adresseDeRecherche('https://blog.example/', 'œufs & lait'), 'https://duckduckgo.com/?q=site%3Ablog.example+%C5%93ufs+%26+lait');
});
