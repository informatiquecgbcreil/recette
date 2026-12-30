import assert from 'node:assert/strict';
import { test } from 'node:test';
import { memoire } from './outils.js';

const sante = await import('../web/js/sante.js');
const { alertes, bilanSemaine, profilDuRepas } = await import('../web/js/equilibre.js');
const { aujourdhui, plusJours } = await import('../web/js/semaine.js');

const cetteAnnee = new Date().getFullYear();
const personne = (age, kg, taille, plus = {}) => ({
  annee: cetteAnnee - age, sexe: 'femme', taille, activite: 'moyenne', conditions: [], pesees: [{ jour: aujourdhui(), kg }], objectif: null, kcalSuivi: null, ...plus,
});
const objectif = (kg) => ({ objectif: { depart: kg, vise: kg * 0.95 } });
const lire = (p) => sante.situation(p);

test('repère : ordre de grandeur', () => {
  // Mifflin-St Jeor à la main : 10 × 65 + 6,25 × 165 − 5 × 40 − 161 = 1320 ; × 1,6 = 2112
  assert.equal(lire(personne(40, 65, 165)).repere, 2100);
});

test('objectif : doux, plafonné, jamais sous 1500 kcal', () => {
  for (let age = 18; age < 70; age += 3) for (let kg = 60; kg <= 200; kg += 7) for (const taille of [145, 160, 175, 190]) for (const activite of ['calme', 'moyenne', 'active']) for (const sexe of ['femme', 'homme', null]) {
    const s = lire(personne(age, kg, taille, { activite, sexe, ...objectif(kg) }));
    if (!s.cible) continue;
    assert.ok(s.imc >= 25);
    assert.ok(s.cible >= 1500 && s.repere - s.cible <= 550, `${s.repere} → ${s.cible}`);
    assert.ok(s.parMois > 0 && s.parMois <= 2.2, `${s.parMois} kg par mois`);
  }
});

test('rester au même poids et en perdre : deux chiffres différents, selon la personne', () => {
  // 10 × 95 + 6,25 × 178 − 5 × 45 + 5 = 1842,5 ; × 1,4 = 2580, moins 15 % = 2193
  const lui = lire(personne(45, 95, 178, { sexe: 'homme', activite: 'calme' }));
  assert.deepEqual([lui.repere, lui.pourPerdre.cible, lui.cible], [2600, 2200, null]);
  // 10 × 80 + 6,25 × 165 − 5 × 43 − 161 = 1455 ; × 1,4 = 2037, moins 15 % = 1732
  const elle = lire(personne(43, 80, 165, { activite: 'calme' }));
  assert.deepEqual([elle.repere, elle.pourPerdre.cible], [2050, 1750]);
  assert.deepEqual(elle.selonActivite.map((x) => x.stable), [2050, 2350, 2600]);
  assert.equal(lire(personne(40, 60, 165)).pourPerdre, null, 'poids normal : rien à perdre');
  assert.equal(lire(personne(69, 62, 150, { activite: 'calme' })).pourPerdre, null, 'besoin déjà trop bas');
});

test('plusieurs personnes sur un téléphone, chacune avec sa fiche', () => {
  sante.ajouterPersonne({ ...personne(45, 95, 178, { sexe: 'homme', prenom: 'Sam' }) });
  sante.choisirObjectif(5);
  sante.ajouterPersonne({ ...personne(43, 80, 165, { conditions: ['coeur'] }) });
  assert.deepEqual(sante.personnes(), [{ nom: 'Sam', actif: false }, { nom: 'Personne 2', actif: true }]);
  assert.equal(sante.situation().cible, null, 'l’objectif de l’un ne passe pas à l’autre');
  sante.choisirPersonne(0);
  assert.equal(sante.lireProfil().objectif.vise, 90.5);
  assert.deepEqual(sante.conditionsDuFoyer(), ['coeur'], 'le plat est partagé');

  sante.ajouterPersonne(personne(30, 60, 165, { conditions: ['alimentaire'] }));
  sante.choisirPersonne(0);
  assert.equal(sante.sansChiffres(), true);
  const s = sante.situation();
  assert.deepEqual([s.repere, s.cible, s.pourPerdre, s.selonActivite.length], [null, null, null, 0], 'plus aucun chiffre sur ce téléphone');
  assert.doesNotMatch(s.conseils.join(' '), /alimentaire|kcal|Perdre/);
  sante.choisirPersonne(2);
  const annuler = sante.effacerProfil();
  assert.equal(sante.sansChiffres(), false);
  sante.ajouterPersonne(personne(20, 60, 165, { prenom: 'Lou' }));
  annuler();
  assert.deepEqual(sante.personnes().map((p) => p.nom), ['Sam', 'Personne 2', 'Personne 3', 'Lou'], 'annuler ne perd pas la fiche ajoutée entre-temps');
  while (sante.lireProfil()) sante.effacerProfil();
});

test('la fiche enregistrée par une ancienne version est reprise', async () => {
  memoire.set('profil', JSON.stringify(personne(45, 95, 178, { sexe: 'homme' })));
  const relu = await import('../web/js/sante.js?ancienne');
  assert.equal(relu.lireProfil().taille, 178);
  relu.peser(94);
  assert.equal(JSON.parse(memoire.get('profil')).personnes.length, 1);
  memoire.delete('profil');
});

test('objectif refusé quand il serait dangereux', () => {
  const lourd = [100, 165];
  const refus = {
    enfant: personne(15, ...lourd, objectif(100)),
    grossesse: personne(30, ...lourd, { conditions: ['grossesse'], ...objectif(100) }),
    'trouble alimentaire': personne(30, ...lourd, { conditions: ['alimentaire'], ...objectif(100) }),
    diabète: personne(50, ...lourd, { conditions: ['diabete'], ...objectif(100) }),
    reins: personne(50, ...lourd, { conditions: ['reins'], ...objectif(100) }),
    '70 ans': personne(70, ...lourd, objectif(100)),
    'poids normal': personne(40, 60, 165, objectif(60)),
    maigreur: personne(40, 45, 165, objectif(45)),
  };
  for (const [cas, p] of Object.entries(refus)) {
    const s = lire(p);
    assert.equal(s.cible, null, cas);
    assert.deepEqual(s.objectifPossible, [], cas);
    assert.ok(s.conseils.length + s.alertes.length > 0, `${cas} : une explication`);
  }
  for (const cas of ['enfant', 'grossesse', 'trouble alimentaire']) assert.equal(lire(refus[cas]).repere, null, `${cas} : aucun chiffre`);
});

test('chiffre donné par le médecin : respecté, sauf si aucun chiffre ne doit s’afficher', () => {
  assert.equal(lire(personne(75, 100, 165, { kcalSuivi: 1800 })).cible, 1800);
  assert.equal(lire(personne(30, 60, 165, { conditions: ['alimentaire'], kcalSuivi: 1800 })).cible, null);
});

test('alertes : maigreur selon l’âge, et perte trop rapide', () => {
  assert.equal(lire(personne(45, 57, 165)).alertes.length, 0); // IMC 20,9
  assert.equal(lire(personne(75, 57, 165)).alertes.length, 1, 'IMC sous 22 après 70 ans');
  const rapide = [{ jour: plusJours(aujourdhui(), -25), kg: 80 }, { jour: aujourdhui(), kg: 75 }];
  assert.match(lire(personne(50, 0, 165, { pesees: rapide })).alertes[0], /trop vite/);
  const lente = [{ jour: plusJours(aujourdhui(), -150), kg: 80 }, { jour: aujourdhui(), kg: 75 }];
  assert.equal(lire(personne(50, 0, 165, { pesees: lente })).alertes.length, 0);
});

const recette = (...ingredients) => ({ portions: 4, unitePortions: 'personnes', ingredients: ingredients.map((texte) => ({ texte, groupe: '' })) });

test('équilibre de la semaine', () => {
  const lentilles = recette('300 g de lentilles', '400 g de carottes', '200 g de lardons');
  const saumon = recette('4 pavés de saumon', '500 g d’épinards');
  const steak = recette('600 g de bœuf haché', '800 g de pommes de terre');
  const b = Object.fromEntries(bilanSemaine([[lentilles], [saumon], [steak]]).map((x) => [x.cle, x]));
  assert.equal(b.vegetaux.valeur, '2 repas sur 3', 'les pommes de terre sont des féculents');
  assert.equal(bilanSemaine([[lentilles, saumon], [steak]])[0].valeur, '1 repas sur 2', 'entrée et plat font un seul repas');
  assert.equal(b.legumesSecs.etat, 'manque');
  assert.equal(b.charcuterie.valeur, '50 g par personne');
  assert.equal(b.viande.valeur, '150 g par personne');
  assert.equal(profilDuRepas([saumon]).poissonGras, true);
  assert.equal(Object.fromEntries(bilanSemaine([[steak], [steak], [steak], [steak]]).map((x) => [x.cle, x.etat])).viande, 'trop');
});

test('recettes : ce qui demande de l’attention', () => {
  const r = recette('200 g de farine', '10 cl de vin blanc', '1 camembert', '200 g de lardons');
  assert.match(alertes(r, ['grossesse']).join(' '), /alcool.*camembert/s);
  assert.match(alertes(r, ['gluten'])[0], /farine/);
  assert.match(alertes(r, ['coeur'])[0], /lardons/);
  assert.match(alertes(r, ['diabete'])[0], /3\d g de glucides/);
  assert.deepEqual(alertes(r, []), []);
  assert.match(alertes(recette('200 g de riz', '3 boulons'), ['gluten'])[0], /pas été reconnus/);
});
