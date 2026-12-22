import assert from 'node:assert/strict';
import { test } from 'node:test';
import { memoire, page } from './outils.js';

const carnet = await import('../web/js/carnet.js');
const courses = await import('../web/js/courses.js');
const sauvegarde = await import('../web/js/sauvegarde.js');
const { extraireRecette } = await import('../web/js/extraction.js');

function nouvelle(nom = 'wprm') {
  carnet.poserBrouillon(extraireRecette(page(nom), `https://blog.example/${nom}`));
  return carnet.enregistrerBrouillon();
}

test('enregistrer, modifier, revenir à l’original', () => {
  const r = nouvelle();
  assert.equal(carnet.trouver('brouillon'), null);
  assert.equal(carnet.memeSource(r.source).id, r.id);
  assert.equal(carnet.estAdaptee(r), false);
  r.ingredients[0].texte = '200 g de farine de riz';
  carnet.garder(r);
  assert.equal(carnet.estAdaptee(r), true);
  assert.match(memoire.get('recettes'), /farine de riz/);
  carnet.revenirALOriginal(r);
  assert.equal(r.ingredients[0].texte, '200 g de farine');
  r.ingredients[0].texte = 'changé';
  assert.equal(r.original.ingredients[0].texte, '200 g de farine', 'l’original ne bouge jamais');
  carnet.supprimer(r.id);
});

test('mémoire pleine : le brouillon n’est pas perdu', () => {
  carnet.poserBrouillon(extraireRecette(page('jsonld'), 'https://site.example/soupe'));
  PopoteNatif.plein = true;
  assert.equal(carnet.enregistrerBrouillon(), null);
  PopoteNatif.plein = false;
  assert.equal(carnet.trouver('brouillon').titre, 'Soupe témoin');
  carnet.supprimer(carnet.enregistrerBrouillon().id);
});

test('sauvegarde et restauration', () => {
  const r = nouvelle();
  const fichier = sauvegarde.exporter();
  assert.equal(carnet.restaurer(fichier), 0, 'déjà dans le carnet');
  carnet.supprimer(r.id);
  assert.equal(carnet.restaurer(fichier), 1);
  const revenue = carnet.trouver(r.id);
  for (const cle of ['titre', 'autrice', 'source', 'ingredients', 'etapes', 'portions', 'temps', 'original']) assert.deepEqual(revenue[cle], r[cle], cle);
  carnet.supprimer(r.id);
});

test('un fichier étranger ou piégé est refusé ou nettoyé', () => {
  assert.throws(() => carnet.restaurer('pas du json'));
  assert.throws(() => carnet.restaurer('{"recettes":[]}'), /format/);
  assert.equal(carnet.restaurer(JSON.stringify({ application: 'popote', recettes: [{ id: '../x', titre: 'Piège', source: 'javascript:alert(1)', portions: -3, ingredients: [{ texte: 'sel' }, 4, null] }] })), 1);
  const r = carnet.toutes()[0];
  assert.match(r.id, /^r[a-z0-9]+$/);
  assert.deepEqual([r.source, r.portions, r.ingredients.length], [null, 4, 1]);
  carnet.supprimer(r.id);
});

test('courses : on additionne, et 3 jaunes + 4 blancs font 4 œufs', () => {
  courses.vider();
  const lignes = (...t) => t.map((texte) => ({ texte }));
  courses.ajouterRecette({ id: 'a', titre: 'A' }, lignes('3 jaunes d’œufs', '200 g de farine', '1 citron'), 1);
  courses.ajouterRecette({ id: 'b', titre: 'B' }, lignes('4 blancs d’œufs', '300 g de farine'), 2);
  const articles = Object.fromEntries(courses.parRayon().flatMap((r) => r.articles).map((a) => [a.nom, a.mesure.replace(/\s/g, ' ')]));
  assert.equal(articles['Farine'], '800 g');
  assert.equal(articles['Œufs'], '8');
  courses.ajouterRecette({ id: 'b', titre: 'B' }, lignes('4 blancs d’œufs', '300 g de farine'), 1);
  assert.match(courses.enTexte(), /Œufs : 4/);
  assert.match(courses.enTexte().replace(/\s/g, ' '), /Farine : 500 g/);
});

test('courses : cocher, retirer, annuler', () => {
  const avant = courses.reste();
  courses.cocher('farine', true);
  assert.equal(courses.reste(), avant - 1);
  courses.retirerCoches();
  assert.equal(courses.reste(), avant - 1);
  const annuler = courses.vider();
  assert.equal(courses.reste(), 0);
  annuler();
  assert.equal(courses.reste(), avant - 1);
});
