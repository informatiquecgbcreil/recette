// Minuteurs simultanés. L'heure de fin est enregistrée : fermer l'appli ne les arrête pas.
import { h, dialogue, icone } from './dom.js';
import { alarmeNative, annulerAlarme, charger, demanderNotifications, ecouter, enregistrer, programmerAlarme } from './pont.js';

let minuteurs = charger('minuteurs', []);
let barre = null;
const garder = () => enregistrer('minuteurs', minuteurs);
const restant = (m) => (m.etat === 'pause' ? m.restant : m.fin - Date.now());

export const minuteursEnCours = () => minuteurs.length > 0;

export function compteur(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const [heures, minutes, secondes] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
  const deux = (n) => String(n).padStart(2, '0');
  return heures ? `${heures}:${deux(minutes)}:${deux(secondes)}` : `${minutes}:${deux(secondes)}`;
}

export function lancer(secondes, libelle) {
  demanderNotifications();
  preparerSon();
  const m = { id: Date.now() % 1e9, libelle, duree: secondes * 1000, fin: Date.now() + secondes * 1000, etat: 'marche' };
  minuteurs.push(m);
  programmerAlarme(m.id, m.fin, m.libelle);
  garder();
  afficher();
}

function arreter(m) {
  annulerAlarme(m.id);
  minuteurs = minuteurs.filter((x) => x !== m);
  garder();
  afficher();
}

function decaler(m, secondes) {
  if (m.etat === 'pause') m.restant = Math.max(1000, m.restant + secondes * 1000);
  else {
    // Un minuteur qui sonne repart de maintenant : « encore 5 minutes ».
    m.fin = Math.max(Date.now() + 1000, (m.etat === 'sonne' ? Date.now() : m.fin) + secondes * 1000);
    m.etat = 'marche';
    annulerAlarme(m.id);
    programmerAlarme(m.id, m.fin, m.libelle);
  }
  garder();
  afficher();
}

function pauser(m) {
  if (m.etat === 'pause') {
    m.fin = Date.now() + m.restant;
    m.etat = 'marche';
    programmerAlarme(m.id, m.fin, m.libelle);
  } else {
    m.restant = Math.max(1000, m.fin - Date.now());
    m.etat = 'pause';
    annulerAlarme(m.id);
  }
  garder();
  afficher();
}

/** Réglage libre : minutes, secondes et nom. */
export function nouveauMinuteur(secondes = 600, libelle = '') {
  dialogue('Nouveau minuteur', (fermer) => {
    const champ = (nom, max, valeur) => h('label', {}, h('input', { name: nom, type: 'number', inputmode: 'numeric', min: '0', max: String(max), value: String(valeur) }), nom);
    return h('form', {
      onsubmit: (e) => {
        e.preventDefault();
        const f = e.target.elements;
        const total = (+f.heures.value || 0) * 3600 + (+f.minutes.value || 0) * 60 + (+f.secondes.value || 0);
        if (total < 1) return;
        fermer();
        lancer(Math.min(total, 86400), f.libelle.value.trim() || 'Minuteur');
      },
    },
    h('div', { class: 'reglage' }, champ('heures', 23, Math.floor(secondes / 3600)), champ('minutes', 59, Math.floor((secondes % 3600) / 60)), champ('secondes', 59, secondes % 60)),
    h('label', { class: 'champ' }, 'Pour quoi ?', h('input', { name: 'libelle', type: 'text', value: libelle, placeholder: 'Cuisson du biscuit', maxlength: '60' })),
    h('button', { class: 'principal' }, 'Lancer'));
  });
}

function regler(m) {
  const boite = dialogue(m.libelle, (fermer) => {
    const temps = h('p', { class: 'grand-compteur', 'data-minuteur': String(m.id) }, compteur(restant(m)));
    const pas = (s, texte) => h('button', { onclick: () => decaler(m, s) }, texte);
    return h('div', {}, temps,
      h('div', { class: 'boutons quatre' }, pas(-60, '−1 min'), pas(60, '+1 min'), pas(300, '+5 min'), pas(600, '+10 min')),
      h('div', { class: 'boutons' },
        h('button', { onclick: (e) => { pauser(m); e.target.textContent = m.etat === 'pause' ? 'Reprendre' : 'Pause'; } }, m.etat === 'pause' ? 'Reprendre' : 'Pause'),
        h('button', { class: 'danger', onclick: () => { fermer(); arreter(m); } }, 'Arrêter')));
  });
  boite.classList.add('dialogue-minuteur');
}

// --- Affichage ---

export function installerBarre(element) {
  barre = element;
  afficher();
  // Un redémarrage du téléphone efface les alarmes : on les repose.
  minuteurs.filter((m) => m.etat === 'marche' && m.fin > Date.now()).forEach((m) => programmerAlarme(m.id, m.fin, m.libelle));
  setInterval(battre, 250);
  ecouter('minuteur', (id) => { // « Arrêter » touché dans la notification
    const m = minuteurs.find((x) => String(x.id) === String(id));
    if (m) arreter(m);
  });
}

function afficher() {
  barre.replaceChildren(...minuteurs.map((m) => h('div', { class: `minuteur ${m.etat}` },
    h('button', { class: 'cadran', onclick: () => (m.etat === 'sonne' ? arreter(m) : regler(m)), 'aria-label': `${m.libelle} : ${m.etat === 'sonne' ? 'arrêter la sonnerie' : 'régler'}` },
      icone(m.etat === 'pause' ? 'pause' : 'minuteur'),
      h('span', { class: 'nom' }, m.libelle),
      h('strong', { 'data-minuteur': String(m.id) }, m.etat === 'sonne' ? 'Arrêter' : compteur(restant(m)))),
    m.etat === 'sonne' && h('button', { onclick: () => decaler(m, 300) }, '+5 min'))));
  document.body.classList.toggle('avec-minuteurs', minuteurs.length > 0);
  if (!minuteurs.some((m) => m.etat === 'sonne')) taire();
}

function battre() {
  let change = false;
  for (const m of minuteurs) {
    if (m.etat === 'marche' && m.fin <= Date.now()) {
      m.etat = 'sonne';
      change = true;
      if (!alarmeNative()) sonner();
    }
    for (const el of document.querySelectorAll(`[data-minuteur="${m.id}"]`)) {
      const texte = m.etat === 'sonne' ? (el.closest('.cadran') ? 'Arrêter' : 'C’est l’heure !') : compteur(restant(m));
      if (el.textContent !== texte) el.textContent = texte;
    }
  }
  if (change) {
    garder();
    afficher();
  }
}

// --- Son de secours (navigateur, ou notifications refusées) ---

let audio = null;
let repetition = null;

function preparerSon() {
  audio ??= new (globalThis.AudioContext ?? globalThis.webkitAudioContext)();
  audio.resume();
}

function bip() {
  for (const [debut, frequence] of [[0, 880], [0.2, 1175], [0.4, 880]]) {
    const oscillateur = audio.createOscillator();
    const volume = audio.createGain();
    oscillateur.frequency.value = frequence;
    volume.gain.setValueAtTime(0.0001, audio.currentTime + debut);
    volume.gain.exponentialRampToValueAtTime(0.4, audio.currentTime + debut + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + debut + 0.18);
    oscillateur.connect(volume).connect(audio.destination);
    oscillateur.start(audio.currentTime + debut);
    oscillateur.stop(audio.currentTime + debut + 0.2);
  }
  navigator.vibrate?.([200, 100, 200]);
}

function sonner() {
  preparerSon();
  clearInterval(repetition);
  bip();
  repetition = setInterval(bip, 1500);
}

function taire() {
  clearInterval(repetition);
  repetition = null;
}
