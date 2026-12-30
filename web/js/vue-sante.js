import { annoncer, confirmer, dialogue, h, icone } from './dom.js';
import * as sante from './sante.js';
import { aujourdhui, jourLong, plusJours, septJours } from './semaine.js';

const rafraichir = () => window.dispatchEvent(new Event('rafraichir'));
const enKg = (n) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}\u00a0kg`;
const enNombre = (n) => n.toLocaleString('fr-FR');
const enKcal = (n) => `${enNombre(n)}\u00a0kcal`;
const lireNombre = (champ, min, max) => { const n = parseFloat(champ.value.replace(',', '.')); return n >= min && n <= max ? n : null; };

export function vueSante() {
  const profil = sante.lireProfil();
  const s = sante.situation();
  const personnes = sante.personnes();
  return h('main', { class: 'sante' },
    h('h1', {}, 'Santé'),
    personnes.length > 1 && h('div', { class: 'puces', role: 'group', 'aria-label': 'Choisir la personne' },
      personnes.map(({ nom, actif }, i) => h('button', { 'aria-pressed': String(actif), onclick: () => { sante.choisirPersonne(i); rafraichir(); } }, nom))),
    !profil ? [
      h('p', {}, 'Avec l’âge, la taille, le poids et l’état de santé, Popote donne des repères adaptés, propose un objectif de poids quand c’est utile, et signale dans les recettes ce qui demande de l’attention.'),
      h('div', { class: 'boutons' }, h('button', { class: 'principal', onclick: () => remplir() }, 'Commencer')),
    ] : [
      s.alertes.map((t) => h('p', { class: 'attention forte' }, t)),
      s.repere && reperes(profil, s),
      s.conseils.map((t) => h('p', {}, t)),
      s.repere && pesees(profil),
      s.repere && !sante.sansChiffres() && suivi(profil),
      s.repere && h('details', {}, h('summary', {}, 'D’où viennent ces chiffres ?'),
        h('table', {},
          h('thead', {}, h('tr', {}, h('th', {}, 'Calories par jour'), h('th', {}, 'Même poids'), s.objectifPossible.length > 0 && h('th', {}, 'En perdre'))),
          h('tbody', {}, s.selonActivite.map((x) => h('tr', { class: x.cle === profil.activite ? 'total' : '' }, h('td', {}, x.titre), h('td', {}, enNombre(x.stable)), s.objectifPossible.length > 0 && h('td', {}, x.perdre ? enNombre(x.perdre) : 'pas de marge'))))),
        h('p', {}, `Indice de masse corporelle : ${s.imc.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}. Il compare le poids à la taille, sans distinguer muscle et graisse.`),
        h('p', {}, 'Le besoin est estimé avec l’équation de Mifflin-St Jeor et le niveau d’activité. D’une personne à l’autre, l’écart peut dépasser 200 kcal par jour : c’est un ordre de grandeur.'),
        h('p', {}, 'Rythme et seuils : Haute Autorité de santé. Pour perdre du poids, Popote retire 15 %, au plus 500 kcal, et ne descend jamais sous 1 500 kcal par jour. Elle ne remplace pas un avis médical.')),
      h('div', { class: 'boutons' },
        h('button', { onclick: () => remplir(profil) }, icone('crayon'), 'Modifier mes informations'),
        h('button', { onclick: () => remplir() }, icone('plus'), 'Ajouter une personne'),
        h('button', { class: 'danger', onclick: () => confirmer(personnes.length > 1 ? 'Effacer les informations de cette personne ?' : 'Effacer toutes ces informations ?', () => { const annuler = sante.effacerProfil(); rafraichir(); annoncer('Informations effacées', 'Annuler', () => { annuler(); rafraichir(); }); }, 'Oui, tout effacer') }, icone('poubelle'), 'Tout effacer')),
    ],
    h('p', { class: 'aide' }, 'Ces informations restent dans ce téléphone. Elles ne partent ni sur internet, ni dans la sauvegarde des recettes.'));
}

/** Les chiffres, chacun avec ce qu'il veut dire : rester au même poids n'est pas en perdre. */
function reperes(profil, s) {
  const parJour = (n) => h('p', { class: 'chiffre' }, h('strong', {}, enKcal(n)), ' par jour environ');
  const personne = [{ femme: 'femme', homme: 'homme' }[profil.sexe] ?? 'sexe non précisé', `${s.age}\u00a0ans`, `${enNombre(profil.taille)}\u00a0cm`, enKg(s.kg), sante.ACTIVITES[profil.activite][0].toLowerCase()].join(', ');
  const vises = () => s.objectifPossible.map((p) => h('button', { class: p === 5 ? 'principal' : '', onclick: () => { sante.choisirObjectif(p); rafraichir(); } }, `Viser ${enKg(sante.poidsVise(s.kg, p))}, soit ${p} % de moins`));
  const stable = h('section', { class: 'calories' }, h('h2', {}, 'Pour rester au même poids'), parJour(s.repere));
  const medecin = h('button', { onclick: () => chiffreDuMedecin(profil) }, profil.kcalSuivi ? 'Changer le chiffre du médecin' : 'Mon médecin m’a donné un chiffre');
  return [
    h('p', {}, h('strong', {}, 'Calculé pour : '), `${personne}.`),
    s.suivi && h('section', { class: 'calories cible' }, h('h2', {}, 'Repère donné par le médecin'), parJour(s.cible)),
    s.pourPerdre && h('section', { class: 'calories cible' },
      h('h2', {}, s.atteint ? 'Objectif atteint' : 'Pour perdre du poids'),
      !s.atteint && parJour(s.pourPerdre.cible),
      s.atteint ? h('p', {}, `${enKg(profil.objectif.vise)}, bravo. La suite, c’est de rester stable, avec le repère ci-dessous.`)
        : s.cible ? h('p', {}, `De ${enKg(profil.objectif.depart)} à ${enKg(profil.objectif.vise)}, à raison de ${enKg(s.parMois)} par mois. Encore ${s.mois} mois environ, sans se presser.`)
          : h('p', {}, `Soit environ ${enKg(s.pourPerdre.parMois)} de moins par mois : c’est lent, et c’est ce qui tient.`),
      !s.atteint && h('p', { class: 'aide' }, profil.activite === 'calme' ? 'Rien ne bouge au bout d’un mois ? Le médecin ou une consultation de diététique aideront à comprendre pourquoi.'
        : 'Rien ne bouge au bout d’un mois ? Le chiffre est trop haut pour cette personne : choisir une activité plus basse dans ses informations.'),
      h('div', { class: 'boutons' }, s.cible ? h('button', { onclick: () => { sante.choisirObjectif(0); rafraichir(); annoncer('Objectif arrêté'); } }, 'Arrêter l’objectif') : vises())),
    stable,
    h('div', { class: 'boutons' }, medecin),
  ];
}

function bilan(profil, fin) {
  const jours = septJours(plusJours(fin, -6)).reverse();
  const valeurs = jours.map(j => profil.journal?.[j]?.kcal).filter(n => Number.isFinite(n) && n > 0);
  const moyenne = valeurs.length ? Math.round(valeurs.reduce((a, b) => a + b, 0) / valeurs.length) : null;
  const points = profil.pesees.filter(p => p.jour >= plusJours(fin, -29) && p.jour <= fin);
  return { jours, moyenne, nombre: valeurs.length, points };
}

function courbe(points, fin) {
  if (points.length < 2) return h('p', { class: 'aide' }, 'La courbe apparaîtra avec deux pesées sur les 30 derniers jours.');
  const poids = points.map(p => p.kg);
  const bas = Math.min(...poids) - 0.5;
  const haut = Math.max(...poids) + 0.5;
  const svg = (tag, attrs) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };
  const graphe = svg('svg', { viewBox: '0 0 300 88', width: '100%', role: 'img',
    'aria-label': points.map(p => jourLong(p.jour) + ' ' + enKg(p.kg)).join(', ') });
  const coords = points.map(p => [
    295 - 10 * Math.round((Date.parse(fin) - Date.parse(p.jour)) / 86400000),
    5 + 78 * (haut - p.kg) / (haut - bas),
  ]);
  graphe.append(svg('polyline', { points: coords.join(' '), stroke: 'currentColor', 'stroke-width': 2, fill: 'none' }),
    ...coords.map(([cx, cy]) => svg('circle', { cx, cy, r: 3, fill: 'currentColor' })));
  const legende = p => jourLong(p.jour) + ' · ' + enKg(p.kg);
  return [graphe, h('p', { class: 'aide' }, legende(points[0]) + ' → ' + legende(points.at(-1)))];
}

function suivi(profil) {
  const fin = aujourdhui();
  const { jours, moyenne, nombre, points } = bilan(profil, fin);
  const ligne = jour => {
    const note = profil.journal?.[jour] ?? {};
    const titre = jour === fin ? 'Aujourd’hui' : jourLong(jour);
    const champ = h('input', { type: 'text', inputmode: 'numeric', value: String(note.kcal ?? '') });
    const ressenti = h('select', {}, ['', 'Encore faim', 'À ma faim', 'Très rassasié·e'].map(t =>
      h('option', { selected: t === note.ressenti }, t || 'Non renseigné')));
    const sauver = (effacer) => {
      const brut = champ.value.trim();
      if (!effacer && brut && !/^[1-9]\d{0,4}$/.test(brut)) return annoncer('Indiquer un total entier positif en kcal.');
      const journal = Object.fromEntries(Object.entries(profil.journal ?? {}).filter(([j]) => j >= plusJours(fin, -29)));
      if (effacer) delete journal[jour];
      else journal[jour] = { kcal: brut ? Number(brut) : null, ressenti: ressenti.selectedIndex ? ressenti.value : '' };
      sante.garderProfil({ ...profil, journal });
      rafraichir();
      annoncer(effacer ? 'Journée effacée' : 'Journée enregistrée');
    };
    return h('details', {}, h('summary', {}, titre, ' · ', note.kcal ? enKcal(note.kcal) : 'À compléter', note.ressenti && ' · ' + note.ressenti),
      h('form', { onsubmit: e => { e.preventDefault(); sauver(false); } },
        h('label', { class: 'champ' }, 'Total consommé sur la journée, en kcal', champ),
        h('label', { class: 'champ' }, 'Ressenti après les repas (facultatif)', ressenti),
        h('div', { class: 'boutons' }, h('button', { type: 'submit' }, 'Enregistrer'),
          profil.journal?.[jour] && h('button', { type: 'button', onclick: () => sauver(true) }, 'Effacer la saisie'))));
  };
  return h('section', {}, h('h2', {}, 'Mon journal sur 7 jours'),
    h('p', {}, moyenne ? 'Moyenne des jours saisis · ' + enKcal(moyenne) + '/jour (' + nombre + '/7)' : 'Aucun total renseigné sur les 7 derniers jours.'),
    h('p', { class: 'aide' }, 'Note le total une fois la journée terminée, boissons et collations comprises. Les jours sans total et les menus prévus sont exclus. Un repas plus copieux ne demande aucune compensation.'),
    jours.map(ligne), h('h2', {}, 'Mon poids sur 30 jours'), courbe(points, fin));
}

function pesees(profil) {
  const dernieres = profil.pesees.slice(-6).reverse();
  return h('section', {}, h('h2', {}, 'Mon poids'),
    h('form', {
      class: 'cote-a-cote',
      onsubmit: (e) => {
        e.preventDefault();
        const kg = lireNombre(e.target.elements.kg, 25, 350);
        if (!kg) return annoncer('Écrire le poids en kilos, par exemple 72,5.');
        sante.peser(kg);
        rafraichir();
        annoncer('Poids noté');
      },
    }, h('input', { name: 'kg', type: 'text', inputmode: 'decimal', 'aria-label': 'Poids du jour en kilos', placeholder: 'Poids du jour, en kg' }), h('button', {}, 'Noter')),
    h('p', { class: 'aide' }, 'Une fois par semaine suffit : d’un jour à l’autre, un kilo de plus ou de moins ne veut rien dire.'),
    h('table', {}, h('tbody', {}, dernieres.map((x) => h('tr', {}, h('td', {}, x.jour === aujourdhui() ? 'Aujourd’hui' : jourLong(x.jour)), h('td', {}, enKg(x.kg)))))));
}

function chiffreDuMedecin(profil) {
  dialogue('Le chiffre du médecin', (fermer) => h('form', {
    onsubmit: (e) => {
      e.preventDefault();
      const champ = e.target.elements.kcal;
      const n = lireNombre(champ, 1000, 5000);
      if (champ.value.trim() && !n) return annoncer('Un nombre de calories par jour, entre 1000 et 5000.');
      sante.garderProfil({ ...profil, kcalSuivi: n, objectif: n ? null : profil.objectif });
      fermer();
      rafraichir();
    },
  }, h('label', { class: 'champ' }, 'Calories par jour, données par le médecin ou en consultation de diététique', h('input', { name: 'kcal', type: 'text', inputmode: 'numeric', value: profil.kcalSuivi ? String(profil.kcalSuivi) : '' })),
  h('p', { class: 'aide' }, 'Laisser vide pour revenir au calcul de Popote.'),
  h('button', { class: 'principal' }, 'Valider')));
}

function remplir(profil) {
  const radio = (nom, valeur, titre, precision, coche) => h('li', {}, h('label', {}, h('input', { type: 'radio', name: nom, value: valeur, checked: coche, required: true }), h('span', {}, titre, precision && h('small', {}, precision))));
  dialogue(profil || !sante.lireProfil() ? 'Mes informations' : 'Une autre personne', (fermer) => h('form', {
    onsubmit: (e) => {
      e.preventDefault();
      const f = e.target.elements;
      const cetteAnnee = new Date().getFullYear();
      const [annee, taille, kg] = [lireNombre(f.annee, cetteAnnee - 115, cetteAnnee - 3), lireNombre(f.taille, 80, 230), lireNombre(f.kg, 10, 350)];
      if (!annee) return annoncer('L’année de naissance s’écrit avec 4 chiffres, comme 1958.');
      if (!taille) return annoncer('La taille s’écrit en centimètres, comme 165.');
      if (!kg) return annoncer('Le poids s’écrit en kilos, comme 72,5.');
      const conditions = Object.keys(sante.CONDITIONS).filter((c) => f[c].checked);
      const nouveau = { pesees: [], objectif: null, kcalSuivi: null, ...profil, prenom: f.prenom.value.trim(), annee: Math.round(annee), taille, sexe: f.sexe.value || null, activite: f.activite.value, conditions };
      // Un état de santé qui change remet l'objectif en question.
      if (JSON.stringify(conditions) !== JSON.stringify(profil?.conditions ?? [])) nouveau.objectif = null;
      // Un âge corrigé aussi. Et si le sexe change, c'est quelqu'un d'autre : on repart de zéro.
      if (nouveau.annee !== profil?.annee) nouveau.objectif = null;
      if (profil?.sexe && nouveau.sexe && nouveau.sexe !== profil.sexe) Object.assign(nouveau, { objectif: null, kcalSuivi: null, journal: {}, pesees: [] });
      if (profil) sante.garderProfil(nouveau);
      else sante.ajouterPersonne(nouveau);
      if (kg !== nouveau.pesees.at(-1)?.kg) sante.peser(kg);
      fermer();
      rafraichir();
    },
  },
  h('label', { class: 'champ' }, 'Prénom ou surnom (facultatif)', h('input', { name: 'prenom', type: 'text', maxlength: 30, autocomplete: 'off', value: profil?.prenom ?? '' })),
  h('label', { class: 'champ' }, 'Année de naissance', h('input', { name: 'annee', type: 'text', inputmode: 'numeric', placeholder: '1958', value: profil ? String(profil.annee) : '' })),
  h('label', { class: 'champ' }, 'Taille, en centimètres', h('input', { name: 'taille', type: 'text', inputmode: 'decimal', placeholder: '165', value: profil ? String(profil.taille) : '' })),
  h('label', { class: 'champ' }, 'Poids, en kilos', h('input', { name: 'kg', type: 'text', inputmode: 'decimal', placeholder: '72,5', value: profil ? String(profil.pesees.at(-1).kg).replace('.', ',') : '' })),
  h('h3', {}, 'Sexe'),
  h('p', { class: 'aide' }, 'La formule n’existe que pour deux cas. Sans réponse, Popote prend le milieu.'),
  h('ul', { class: 'cases' }, radio('sexe', 'femme', 'Femme', '', profil?.sexe === 'femme'), radio('sexe', 'homme', 'Homme', '', profil?.sexe === 'homme'), radio('sexe', '', 'Ne pas préciser', '', profil ? !profil.sexe : false)),
  h('h3', {}, 'Dans la journée'),
  h('p', { class: 'aide' }, 'C’est ce qui change le plus le calcul. On se croit souvent plus actif qu’on ne l’est : dans le doute, choisir la ligne du dessus.'),
  h('ul', { class: 'cases' }, Object.entries(sante.ACTIVITES).map(([cle, [titre, precision]]) => radio('activite', cle, titre, precision, profil?.activite === cle))),
  h('h3', {}, 'Santé'),
  h('p', { class: 'aide' }, 'Cocher ce qui concerne la personne. Rien à cocher ? Passer à la suite.'),
  h('ul', { class: 'cases' }, Object.entries(sante.CONDITIONS).map(([cle, titre]) => h('li', {}, h('label', {}, h('input', { type: 'checkbox', name: cle, checked: sante.a(cle, profil) }), h('span', {}, titre))))),
  h('button', { class: 'principal' }, 'Valider')));
}
