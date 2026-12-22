import assert from 'node:assert/strict';
import { test } from 'node:test';
import { durees, ingredientsDeLEtape } from '../web/js/etapes.js';

const secondes = (t) => durees(t).map((d) => d.secondes);

test('durées dans le texte', () => {
  assert.deepEqual(secondes('Cuire 12 minutes à 180°C.'), [720]);
  assert.deepEqual(secondes('Laisser reposer 1h30 au frais.'), [5400]);
  assert.deepEqual(secondes('Pocher une demi-heure.'), [1800]);
  assert.deepEqual(secondes('Laisser 1/2 heure.'), [1800]);
  assert.deepEqual(secondes('Mixer 30 secondes puis attendre 2 heures.'), [30, 7200]);
  assert.deepEqual(secondes('Préchauffer à 180°C et ajouter 200 g de farine.'), []);
});

test('ingrédients utiles à une étape', () => {
  const ingredients = [{ texte: '4 œufs', groupe: 'Biscuit' }, { texte: '120 g de sucre', groupe: 'Biscuit' }, { texte: '50 g de sucre', groupe: 'Crème' }, { texte: '25 cl de lait', groupe: 'Crème' }];
  const trouves = ingredientsDeLEtape({ texte: 'Fouetter les œufs avec le sucre.', groupe: 'Biscuit' }, ingredients);
  assert.deepEqual(trouves.map((i) => i.texte), ['4 œufs', '120 g de sucre']);
});
