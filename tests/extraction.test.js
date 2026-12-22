import assert from 'node:assert/strict';
import { test } from 'node:test';
import { page, textes } from './outils.js';
import { adresseSure, dureeIso, extraireRecette, lirePortions, texteVersRecette } from '../web/js/extraction.js';

test('fiche WP Recipe Maker : groupes, quantités, autrice, lien d’origine', () => {
  const r = extraireRecette(page('wprm'), 'https://blog.example/tarte-des-tests/?utm=x');
  assert.equal(r.titre, 'Tarte des tests');
  assert.equal(r.autrice, 'Camille Essai');
  assert.equal(r.site, 'Le blog imaginaire');
  assert.equal(r.source, 'https://blog.example/tarte-des-tests/');
  assert.equal(r.image, 'https://blog.example/tarte.jpg');
  assert.deepEqual([r.portions, r.unitePortions, r.kcalSite], [6, 'personnes', 312]);
  assert.deepEqual(r.temps, { preparation: 30, cuisson: 65, total: 95 });
  assert.deepEqual(r.ingredients, [
    { texte: '200 g de farine', groupe: 'Pâte' },
    { texte: '100 g de beurre (bien froid)', groupe: 'Pâte' },
    { texte: '3 jaunes d’œufs', groupe: 'Crème' },
    { texte: '25 cl de lait', groupe: 'Crème' },
  ]);
  assert.equal(r.etapes.length, 3);
  assert.deepEqual(r.etapes.map((e) => e.groupe), ['Pâte', 'Pâte', 'Crème']);
  assert.match(r.notes, /tiède\.\nSe garde/);
});

test('données schema.org : entités HTML, sections, plusieurs autrices', () => {
  const r = extraireRecette(page('jsonld'), 'https://site.example/soupe');
  assert.equal(r.titre, 'Soupe témoin');
  assert.equal(r.autrice, 'Dominique Banc, Claude Éprouvette');
  assert.equal(r.image, 'https://img.example/soupe.jpg');
  assert.deepEqual([r.portions, r.unitePortions], [4, 'bols']);
  assert.deepEqual(r.etapes, [{ texte: 'Couper les carottes.', groupe: 'Cuisson' }, { texte: 'Cuire 20 min.', groupe: 'Cuisson' }]);
});

test('blog sans fiche : la préparation continue après le cadre mal fermé', () => {
  const r = extraireRecette(page('blogger'), 'https://labo.example/biscuit');
  assert.equal(r.titre, 'Biscuit cobaye');
  assert.equal(r.portions, 8);
  assert.equal(r.temps.preparation, 40);
  assert.deepEqual(textes(r.ingredients), ['4 œufs', '120 g de sucre', '1 pincée de sel', '200 g de crème liquide entière', '2 feuilles de gélatine (4g)']);
  assert.deepEqual(r.etapes.map((e) => e.groupe), ['Biscuit', 'Biscuit', 'Ganache montée', 'Ganache montée', 'Montage']);
  assert.equal(r.etapes[1].texte, 'Cuire 12 minutes à 180°C. Laisser refroidir sur une grille.');
});

test('microdonnées en anglais', () => {
  const r = extraireRecette(page('microdonnees'), 'https://pan.example/');
  assert.deepEqual([r.titre, r.autrice, r.portions, r.unitePortions, r.francais], ['Test pancakes', 'Robin Sample', 12, 'pancakes', false]);
  assert.equal(r.ingredients.length, 3);
  assert.equal(r.etapes.length, 2);
});

test('une page d’accueil n’est pas une recette', () => {
  assert.equal(extraireRecette(page('sans-recette'), 'https://blog.example/'), null);
});

test('texte collé', () => {
  const r = texteVersRecette(`Gâteau au yaourt d'essai
Pour 6 personnes
Ingrédients
1 yaourt nature
2 pots de sucre
3 œufs
Préparation
1. Mélanger le yaourt et le sucre.
2. Ajouter les œufs puis cuire 35 min à 180°C.`);
  assert.equal(r.titre, 'Gâteau au yaourt d\'essai');
  assert.equal(r.portions, 6);
  assert.deepEqual(textes(r.ingredients), ['1 yaourt nature', '2 pots de sucre', '3 œufs']);
  assert.deepEqual(textes(r.etapes), ['Mélanger le yaourt et le sucre.', 'Ajouter les œufs puis cuire 35 min à 180°C.']);
});

test('un texte sans structure n’est jamais perdu', () => {
  const r = texteVersRecette('Couper les pommes en morceaux\nLes cuire à feu doux avec un peu d’eau');
  assert.equal(r.titre, 'Couper les pommes en morceaux');
  assert.equal(r.etapes.length, 1);
});

test('adresses : https seulement', () => {
  assert.equal(adresseSure('http://a.example/x'), 'https://a.example/x');
  assert.equal(adresseSure('/photo.jpg', 'https://a.example/b/'), 'https://a.example/photo.jpg');
  for (const mauvaise of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'intent://x', '', null]) assert.equal(adresseSure(mauvaise), null);
});

test('durées ISO et portions', () => {
  assert.deepEqual(['PT1H30M', 'PT45M', 'P1DT2H', 'n’importe quoi', undefined].map(dureeIso), [90, 45, 1560, 0, 0]);
  assert.deepEqual(lirePortions('Pour 6 à 8 personnes'), { portions: 6, unitePortions: 'personnes' });
  assert.deepEqual(lirePortions('24 madeleines'), { portions: 24, unitePortions: 'madeleines' });
  assert.deepEqual(lirePortions('une belle tablée'), {});
});
