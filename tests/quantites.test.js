import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lire, lireNombre, mettreAEchelle } from '../web/js/ingredients.js';

const nu = (t) => t.replace(/[\u00a0\u202f]/g, ' ');

test('mise à l’échelle', () => {
  for (const [ligne, facteur, attendu] of [
    ['200 g de farine', 1.5, '300 g de farine'],
    ['200 g de farine', 1, '200 g de farine'],
    ['3 œufs', 2, '6 œufs'],
    ['1 œuf', 2, '2 œufs'],
    ['2 œufs', 0.5, '1 œuf'],
    ['1/2 citron', 2, '1 citron'],
    ['25 cl de lait', 2, '50 cl de lait'],
    ['1 c. à soupe d’huile', 3, '3 c. à soupe d’huile'],
    ['sel et poivre', 4, 'sel et poivre'],
    ['750 g de pommes', 2, '1,5 kg de pommes'],
  ]) assert.equal(nu(mettreAEchelle(ligne, facteur)), attendu, `${ligne} × ${facteur}`);
});

test('fourchettes et quantités entre parenthèses', () => {
  assert.equal(nu(mettreAEchelle('2 à 3 pommes', 2)), '4 à 6 pommes');
  assert.match(nu(mettreAEchelle('2 feuilles de gélatine (4 g)', 2)), /^4 feuilles de gélatine \(8 g\)$/);
});

test('aller-retour : doubler puis lire donne le double', () => {
  for (const ligne of ['120 g de sucre', '4 œufs', '33 cl de lait', '1 pincée de sel', '2 cuillères à café de levure', '1 sachet de sucre vanillé']) {
    const p = lire(ligne);
    const q = lire(mettreAEchelle(ligne, 2));
    assert.equal(q.qte * (q.unite?.valeur ?? 1), 2 * p.qte * (p.unite?.valeur ?? 1), ligne);
  }
});

test('nombres français', () => {
  assert.deepEqual(['1,5', '1/2', '1 1/2', '1½', '¾', 'deux'].map(lireNombre), [1.5, 0.5, 1.5, 1.5, 0.75, 2]);
});
