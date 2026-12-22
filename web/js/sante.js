// Repères personnels et objectif de poids. Rien ici ne remplace un médecin : dans le doute, Popote s'abstient et le dit.
// Sources : HAS (surpoids et obésité 2011, dénutrition 2019 et 2021), Santé publique France, EFSA 2013, équation de Mifflin-St Jeor.
import { charger, enregistrer } from './pont.js';
import { aujourdhui, plusJours } from './semaine.js';

export const CONDITIONS = {
  grossesse: 'Grossesse ou allaitement',
  alimentaire: 'Trouble alimentaire, actuel ou passé (anorexie, boulimie…)',
  diabete: 'Diabète',
  coeur: 'Tension élevée ou maladie du cœur',
  reins: 'Maladie des reins',
  gluten: 'Maladie cœliaque (sans gluten)',
};
export const ACTIVITES = {
  calme: ['Plutôt assis', 'Peu de marche dans la journée', 1.4],
  moyenne: ['Un peu actif', 'De la marche, du ménage ou du jardin chaque jour', 1.6],
  active: ['Actif', 'Métier physique ou sport régulier', 1.8],
};

const KCAL_PAR_KG = 7700;
const PLANCHER = 1500; // en dessous, un suivi médical est nécessaire
const ECART_MAX = 500; // soit environ 2 kg par mois, le maximum du rythme conseillé par la HAS

// { annee, sexe: 'femme' | 'homme' | null, taille (cm), activite, conditions: [], pesees: [{ jour, kg }], objectif: { depart, vise } | null, kcalSuivi }
let profil = charger('profil', null);
export const lireProfil = () => profil;
export function garderProfil(nouveau) {
  profil = nouveau;
  return enregistrer('profil', profil);
}
/** Renvoie de quoi annuler. */
export function effacerProfil() {
  const avant = profil;
  garderProfil(null);
  return () => garderProfil(avant);
}

export const a = (condition, p = profil) => Boolean(p?.conditions.includes(condition));
/** Pour quelqu'un qui a eu un trouble alimentaire, les chiffres font plus de mal que de bien : on ne les montre nulle part. */
export const sansChiffres = () => a('alimentaire');

const arrondi = (n) => Math.round(n / 50) * 50;

/**
 * Ce que Popote peut dire à cette personne.
 * { age, imc, repere, objectifPossible, cible, conseils: [], alertes: [] } ; repere et cible en kcal par jour, ou null.
 */
export function situation(p = profil) {
  if (!p) return null;
  const age = new Date().getFullYear() - p.annee;
  const kg = p.pesees.at(-1).kg;
  const imc = kg / (p.taille / 100) ** 2;
  const s = { age, kg, imc: null, repere: null, objectifPossible: [], cible: null, conseils: [], alertes: [] };

  if (age < 18) {
    s.conseils.push('Avant 18 ans, le corps se construit : pas de calcul de calories ni d’objectif de poids ici. En cas d’inquiétude, le médecin ou le service de santé scolaire sont là pour ça.');
    return s;
  }
  if (a('alimentaire', p)) {
    s.conseils.push('Popote n’affiche plus aucune calorie, ni ici ni dans les recettes. Pour parler à quelqu’un : Anorexie Boulimie Info Écoute, 09 69 325 900 (appel non surtaxé, en fin d’après-midi, en semaine), ou le médecin traitant.');
    return s;
  }
  if (a('grossesse', p)) {
    s.conseils.push('Pendant la grossesse et l’allaitement, les besoins changent et ce n’est pas le moment de maigrir : pas de calcul ici. La sage-femme ou le médecin suivent le poids. Les recettes signalent les aliments à éviter.');
    return s;
  }

  s.imc = imc;
  const seuilBas = age >= 70 ? 22 : 18.5;
  const repos = 10 * kg + 6.25 * p.taille - 5 * age + ({ femme: -161, homme: 5 }[p.sexe] ?? -78);
  s.repere = arrondi(repos * ACTIVITES[p.activite][2]);
  s.alertes.push(...perteRapide(p));

  if (imc < seuilBas) {
    s.alertes.push(`Le poids est bas pour cette taille${age >= 70 ? ' et cet âge' : ''}. En parler au médecin : il s’agit plutôt de reprendre des forces.`);
  } else if (age >= 70) {
    s.conseils.push('Après 70 ans, maigrir fait surtout perdre du muscle. Garder un poids stable et bouger un peu chaque jour vaut mieux qu’un régime. Un objectif de poids se décide avec le médecin.');
  } else if (a('diabete', p) || a('reins', p)) {
    s.conseils.push(a('diabete', p) ? 'Avec un diabète, manger moins peut obliger à changer le traitement. L’objectif se fixe avec le médecin.'
      : 'Avec une maladie des reins, l’alimentation se règle sur les analyses. L’objectif se fixe avec le médecin.');
  } else if (imc < 25) {
    s.conseils.push('Le poids est dans la zone conseillée pour cette taille : l’objectif, c’est de rester stable.');
  } else {
    s.objectifPossible = imc < 30 ? [5] : [5, 10];
    s.conseils.push(imc < 30 ? 'Premier objectif conseillé : ne pas prendre de poids. C’est déjà une réussite.'
      : 'Perdre 5 à 10 % de son poids, doucement, fait déjà du bien à la santé. Un médecin peut accompagner.');
  }

  if (p.kcalSuivi) {
    s.cible = p.kcalSuivi;
    s.suivi = true;
  } else if (p.objectif && s.objectifPossible.length) {
    const cible = arrondi(Math.max(PLANCHER, repos, s.repere - Math.min(ECART_MAX, s.repere * 0.15)));
    if (s.repere - cible < 100) s.conseils.push('Le besoin estimé est déjà bas : manger encore moins fatiguerait sans aider. Mieux vaut bouger davantage et demander conseil au médecin.');
    else {
      s.cible = cible;
      s.parMois = ((s.repere - cible) * 30) / KCAL_PAR_KG;
      const reste = kg - p.objectif.vise;
      s.atteint = reste <= 0;
      s.mois = s.atteint ? 0 : Math.ceil(reste / s.parMois);
    }
  }
  return s;
}

/** Une perte rapide, voulue ou non, est un signe de dénutrition : 5 % en 1 mois ou 10 % en 6 mois (HAS). */
function perteRapide(p) {
  const { jour, kg } = p.pesees.at(-1);
  const perte = (jours) => {
    const avant = p.pesees.filter((x) => x.jour >= plusJours(jour, -jours)).map((x) => x.kg);
    return 1 - kg / Math.max(...avant);
  };
  return perte(31) >= 0.05 || perte(183) >= 0.1 ? ['Le poids baisse vite, trop vite. Même si c’est voulu, il faut voir le médecin rapidement.'] : [];
}

/** Une pesée par jour : la dernière remplace celle du matin. */
export function peser(kg, jour = aujourdhui()) {
  const pesees = [...profil.pesees.filter((x) => x.jour !== jour), { jour, kg }].sort((x, y) => (x.jour > y.jour) - (x.jour < y.jour)).slice(-200);
  return garderProfil({ ...profil, pesees });
}

export function choisirObjectif(pourcent) {
  const depart = profil.pesees.at(-1).kg;
  garderProfil({ ...profil, objectif: pourcent ? { depart, vise: Math.round(depart * (1 - pourcent / 100) * 2) / 2 } : null });
}
