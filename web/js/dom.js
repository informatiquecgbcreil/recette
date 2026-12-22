// Petits outils d'affichage. Tout passe par du texte brut : jamais de HTML venu d'une page web.

// Pas de « : » ni de « ! » tout seul en début de ligne.
const insecables = (e) => (typeof e === 'string' ? e.replace(/ (?=[:;!?»])/g, '\u00a0').replace(/« /g, '«\u00a0') : e);

/** h('button', { class: 'x', onclick }, 'Texte', autreNoeud) */
export function h(balise, props = {}, ...enfants) {
  const el = document.createElement(balise);
  for (const [cle, valeur] of Object.entries(props ?? {})) {
    if (valeur === undefined || valeur === null || valeur === false) continue;
    if (cle.startsWith('on')) el.addEventListener(cle.slice(2), valeur);
    else if (cle in el && !['list', 'form', 'type'].includes(cle) && typeof valeur !== 'string') el[cle] = valeur;
    else if (cle === 'value') el.value = valeur;
    else el.setAttribute(cle, valeur === true ? '' : valeur);
  }
  el.append(...enfants.flat(Infinity).filter((e) => e !== null && e !== undefined && e !== false && e !== '').map(insecables));
  return el;
}

const TRACES = {
  carnet: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Zm0 13a3 3 0 0 1 3-3h11M9 8h6',
  courses: 'M4 6h2l2 10h10l2-7H7M10 20h.01M17 20h.01',
  semaine: 'M4 6h16v14H4V6Zm0 4h16M8 3v4M16 3v4M8 14h2M14 14h2',
  placard: 'M5 3h14v17H5V3Zm0 8h14M12 3v17M9.5 7v1M14.5 7v1M9.5 15v1M14.5 15v1M7 20v2M17 20v2',
  coeur: 'M12 20S4 15 4 9.5A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.5C20 15 12 20 12 20Z',
  minuteur: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm0-12v4l2.5 2M9 2h6',
  retour: 'M15 5l-7 7 7 7',
  suivant: 'M9 5l7 7-7 7',
  fermer: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  moins: 'M5 12h14',
  crayon: 'M4 20h4L19 9l-4-4L4 16v4Z',
  dehors: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  coche: 'M5 13l4 4L19 7',
  poubelle: 'M5 7h14M10 11v6M14 11v6M7 7l1 13h8l1-13M9 7V4h6v3',
  partage: 'M12 15V4M8 7l4-4 4 4M5 12v8h14v-8',
  echange: 'M7 4L3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7',
  ampoule: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3Z',
  pause: 'M8 5v14M16 5v14',
  lecture: 'M7 4l13 8-13 8V4Z',
};

export function icone(nom) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icone');
  svg.setAttribute('aria-hidden', 'true');
  const trace = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  trace.setAttribute('d', TRACES[nom]);
  svg.append(trace);
  return svg;
}

/** Fenêtre par-dessus l'écran. contenu reçoit la fonction qui la referme. */
export function dialogue(titre, contenu) {
  const boite = h('dialog', { class: 'dialogue', 'aria-label': titre });
  const fermer = () => boite.close();
  boite.append(
    h('header', {}, h('h2', {}, titre), h('button', { class: 'rond', 'aria-label': 'Fermer', onclick: fermer }, icone('fermer'))),
    h('div', { class: 'corps' }, contenu(fermer)),
  );
  boite.addEventListener('click', (e) => e.target === boite && fermer());
  boite.addEventListener('close', () => boite.remove());
  document.body.append(boite);
  boite.showModal();
  return boite;
}

export function confirmer(question, action, libelle) {
  dialogue(question, (fermer) => h('div', { class: 'boutons' },
    h('button', { class: 'danger', onclick: () => { fermer(); action(); } }, libelle),
    h('button', { onclick: fermer }, 'Annuler')));
}

let effacement;
/** Message bref en bas d'écran, avec un bouton facultatif (« Annuler »). */
export function annoncer(message, bouton, action) {
  document.querySelector('.annonce')?.remove();
  clearTimeout(effacement);
  const boite = h('div', { class: 'annonce', role: 'status' }, h('span', {}, message),
    bouton && h('button', { onclick: () => { boite.remove(); action(); } }, bouton));
  document.body.append(boite);
  effacement = setTimeout(() => boite.remove(), bouton ? 8000 : 4500);
}
