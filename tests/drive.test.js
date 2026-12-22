import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { memoire } from './outils.js';

const { ajouterLigne, cocher, reste, vider } = await import('../web/js/courses.js');
const { monMagasin, motsAChercher, pourLeDrive, reprendreDuDrive } = await import('../web/js/drive.js');

test('les mots cherchés décrivent le produit, pas la recette', () => {
  for (const [nom, mots] of [
    ['Beurre demi-sel bien mou', 'beurre demi-sel'],
    ['Crème liquide entière 30 % (très froide)', 'crème liquide entière'],
    ['Le jus et le zeste d’un beau citron jaune non traité', 'citron jaune'],
    ['Jus de pomme', 'jus de pomme'],
    ['Oignon rouge, émincé', 'oignon rouge'],
    ['Quelques feuilles de persil plat', 'persil plat'],
    ['Pecorino ou parmesan', 'pecorino'],
    ['Œufs', 'oeufs'],
    ['Petites courgettes', 'courgettes'],
    ['Petits pois', 'petits pois'],
    ['Gros sel', 'gros sel'],
    ['Confiture de mûres', 'confiture de mûres'],
    ['Pommes de terre à chair ferme', 'pommes de terre à chair ferme'],
    ['Feuille d’or', 'feuille d’or'],
    ['Feuilles de gélatine', 'gélatine'],
  ]) assert.equal(motsAChercher(nom), mots);
});

test('le drive reçoit ce qui reste à prendre, et coche au retour', () => {
  vider();
  for (const ligne of ['500 g de carottes', '250 g de beurre mou', '1 l de lait']) ajouterLigne(ligne);
  cocher('lait', true);
  const articles = pourLeDrive();
  assert.deepEqual(articles.map((a) => a.mots).sort(), ['beurre', 'carottes']);
  assert.equal(articles.find((a) => a.mots === 'carottes').mesure, '500 g');
  memoire.set('drivePris', JSON.stringify([articles[0].cle]));
  assert.equal(reprendreDuDrive(), 1);
  assert.equal(reste(), 1);
  assert.equal(reprendreDuDrive(), 0, 'une seule fois');
});

test('le magasin se lit dans son adresse', () => {
  assert.equal(monMagasin(), null);
  memoire.set('drive', '{"modele":"https://fd3-courses.leclercdrive.fr/magasin-066201-Saint-Exemple/recherche.aspx?TexteRecherche={mots}"}');
  assert.equal(monMagasin(), 'Saint Exemple');
  memoire.set('drive', '{}');
  assert.equal(monMagasin(), null);
});

test('la partie Android reconnaît le magasin et sa recherche', () => {
  const dossier = mkdtempSync(join(tmpdir(), 'popote-'));
  const chemin = (relatif) => fileURLToPath(new URL(relatif, import.meta.url));
  try {
    execFileSync('javac', ['-encoding', 'UTF-8', '-d', dossier, chemin('../android/app/src/main/java/fr/popote/carnet/Recherche.java'), chemin('RechercheEssai.java')], { stdio: 'pipe' });
    assert.equal(execFileSync('java', ['-cp', dossier, 'fr.popote.carnet.RechercheEssai'], { encoding: 'utf8', stdio: 'pipe' }).trim(), 'bon');
  } finally {
    rmSync(dossier, { recursive: true });
  }
});
