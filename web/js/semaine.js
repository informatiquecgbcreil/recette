// Repas prévus : une recette du carnet (ou un simple mot, « restes »), un jour, midi ou soir.
import * as carnet from './carnet.js';
import * as courses from './courses.js';
import { charger, enregistrer } from './pont.js';

export const MOMENTS = { midi: 'Midi', soir: 'Soir' };
const MEMOIRE = 60; // jours gardés derrière soi

// --- Dates, à l'heure du téléphone : « 2026-12-24 » ---

const deux = (n) => String(n).padStart(2, '0');
const ecrire = (d) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
const enDate = (jour) => { const [a, m, j] = jour.split('-').map(Number); return new Date(a, m - 1, j); };
export const aujourdhui = () => ecrire(new Date());
export function plusJours(jour, n) {
  const d = enDate(jour);
  d.setDate(d.getDate() + n); // et non + 24 h : le jour du changement d'heure n'en a pas 24
  return ecrire(d);
}
export const septJours = (debut) => Array.from({ length: 7 }, (_, i) => plusJours(debut, i));

const format = (options) => { const f = new Intl.DateTimeFormat('fr-FR', options); return (jour) => f.format(enDate(jour)); };
export const jourCourt = format({ weekday: 'long', day: 'numeric' }); // jeudi 24
export const jourLong = format({ weekday: 'long', day: 'numeric', month: 'long' }); // jeudi 24 décembre
const numeroEtMois = format({ day: 'numeric', month: 'long' });
export function periode(debut) {
  const fin = plusJours(debut, 6);
  return `Du ${debut.slice(0, 7) === fin.slice(0, 7) ? enDate(debut).getDate() : numeroEtMois(debut)} au ${numeroEtMois(fin)}`;
}
export function nomDuJour(jour) {
  const ecart = [0, 1].find((n) => plusJours(aujourdhui(), n) === jour);
  const nom = jourCourt(jour);
  return ecart === 0 ? `Aujourd’hui, ${nom}` : ecart === 1 ? `Demain, ${nom}` : nom[0].toUpperCase() + nom.slice(1);
}

// --- Repas ---

let repas = charger('semaine', []).filter((r) => r.jour >= plusJours(aujourdhui(), -MEMOIRE)); // [{ id, jour, moment, recetteId, titre, portions }]
const garder = () => enregistrer('semaine', repas);
const nouvelId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Repas d'un jour, chacun avec sa recette (null si c'est un mot libre, ou si elle a été supprimée). */
export const duJour = (jour, moment) => repas.filter((r) => r.jour === jour && (!moment || r.moment === moment))
  .sort((a, b) => (a.moment > b.moment) - (a.moment < b.moment))
  .map((r) => ({ ...r, recette: r.recetteId ? carnet.trouver(r.recetteId) : null }));
export const trouver = (id) => repas.find((r) => r.id === id) ?? null;

export function prevoir(jour, moment, recette) {
  const r = { id: nouvelId(), jour, moment, recetteId: recette.id ?? null, titre: recette.titre, portions: recette.id ? recette.portionsVoulues : null };
  repas.push(r);
  garder();
  return r;
}

export function deplacer(id, jour, moment) {
  Object.assign(trouver(id), { jour, moment });
  garder();
}

/** Renvoie true si la liste de courses a suivi. */
export function changerPortions(id, portions) {
  const r = trouver(id);
  r.portions = portions;
  garder();
  const recette = carnet.trouver(r.recetteId);
  return recette ? courses.ajusterPrevu(id, portions / recette.portions) : false;
}

/** Retire le repas du planning et des courses. Renvoie de quoi annuler. */
export function annuler(id) {
  const r = trouver(id);
  repas = repas.filter((x) => x !== r);
  garder();
  const remettre = courses.retirerPrevu(id);
  return () => { repas.push(r); garder(); remettre(); };
}

/** Les repas à acheter sur ces 7 jours, sans ceux des jours passés. */
export const aAcheter = (debut) => septJours(debut).filter((j) => j >= aujourdhui()).flatMap((j) => duJour(j))
  .filter((r) => r.recette?.ingredients.length)
  .map((r) => ({ id: r.id, recette: r.recette, facteur: r.portions / r.recette.portions }));

export const mettreAuxCourses = (choisis, cles) => courses.ajouterPrevus(choisis, cles, new Set(repas.map((r) => r.id)));

/** À envoyer à la famille : les titres et les liens, jamais les recettes elles-mêmes. */
export function enTexte(debut) {
  return septJours(debut).map((jour) => {
    const lignes = duJour(jour).map((r) => `- ${MOMENTS[r.moment]} : ${r.recette?.titre ?? r.titre}${r.recette?.source ? `\n  ${r.recette.source}` : ''}`);
    const nom = jourLong(jour);
    return lignes.length ? `${nom[0].toUpperCase()}${nom.slice(1)}\n${lignes.join('\n')}` : '';
  }).filter(Boolean).join('\n\n');
}

export function fusionner(sauves) {
  for (const r of Array.isArray(sauves) ? sauves : []) {
    if (!/^\d{4}-\d\d-\d\d$/.test(r?.jour) || !(r.moment in MOMENTS) || typeof r.titre !== 'string' || repas.some((x) => x.id === r.id)) continue;
    const id = /^p[a-z0-9]{6,20}$/.test(r.id) ? r.id : nouvelId();
    const recetteId = typeof r.recetteId === 'string' && carnet.trouver(r.recetteId) ? r.recetteId : null;
    repas.push({ id, jour: r.jour, moment: r.moment, recetteId, titre: r.titre.slice(0, 300), portions: recetteId ? (r.portions > 0 ? r.portions : carnet.trouver(recetteId).portions) : null });
  }
  garder();
}
export const pourSauvegarde = () => repas;
