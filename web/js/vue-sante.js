import { annoncer, confirmer, dialogue, h, icone } from './dom.js';
import * as sante from './sante.js';
import { aujourdhui, jourLong } from './semaine.js';

const rafraichir = () => window.dispatchEvent(new Event('rafraichir'));
const enKg = (n) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} kg`;
const enKcal = (n) => `${n.toLocaleString('fr-FR')} kcal`;
const lireNombre = (champ, min, max) => { const n = parseFloat(champ.value.replace(',', '.')); return n >= min && n <= max ? n : null; };

export function vueSante() {
  const profil = sante.lireProfil();
  const s = sante.situation();
  return h('main', { class: 'sante' },
    h('h1', {}, 'Santé'),
    h('p', { class: 'aide' }, 'Ces informations restent dans ce téléphone. Elles ne partent ni sur internet, ni dans la sauvegarde des recettes.'),
    !profil ? [
      h('p', {}, 'Avec l’âge, la taille, le poids et l’état de santé, Popote donne des repères adaptés, propose un objectif de poids quand c’est utile, et signale dans les recettes ce qui demande de l’attention.'),
      h('div', { class: 'boutons' }, h('button', { class: 'principal', onclick: () => remplir() }, 'Commencer')),
    ] : [
      s.alertes.map((t) => h('p', { class: 'attention forte' }, t)),
      s.repere && h('section', { class: 'calories' },
        h('h2', {}, s.cible ? (s.suivi ? 'Repère donné par le médecin' : 'Mon objectif') : 'Mon repère'),
        h('p', { class: 'chiffre' }, h('strong', {}, enKcal(s.cible ?? s.repere)), ' par jour environ'),
        s.cible && !s.suivi && h('p', {}, s.atteint ? `Objectif atteint : ${enKg(profil.objectif.vise)}. La suite, c’est de rester stable.`
          : `De ${enKg(profil.objectif.depart)} à ${enKg(profil.objectif.vise)}, à raison de ${enKg(s.parMois)} par mois. Encore ${s.mois} mois environ, sans se presser.`),
        s.cible && h('p', { class: 'aide' }, `Besoin estimé pour garder le même poids : ${enKcal(s.repere)}.`)),
      s.conseils.map((t) => h('p', {}, t)),
      s.repere && h('div', { class: 'boutons' },
        !profil.objectif && !profil.kcalSuivi && s.objectifPossible.map((p) => h('button', { onclick: () => { sante.choisirObjectif(p); rafraichir(); } }, `Viser ${p} % de moins, soit ${enKg(Math.round(s.kg * p) / 100)}`)),
        profil.objectif && h('button', { onclick: () => { sante.choisirObjectif(0); rafraichir(); annoncer('Objectif arrêté'); } }, 'Arrêter l’objectif'),
        h('button', { onclick: () => chiffreDuMedecin(profil) }, profil.kcalSuivi ? 'Changer le chiffre du médecin' : 'Mon médecin m’a donné un chiffre')),
      s.repere && pesees(profil),
      s.repere && h('details', {}, h('summary', {}, 'D’où viennent ces chiffres ?'),
        h('p', {}, `Indice de masse corporelle : ${s.imc.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}. Il compare le poids à la taille, sans distinguer muscle et graisse.`),
        h('p', {}, 'Le besoin est estimé avec l’équation de Mifflin-St Jeor et le niveau d’activité. D’une personne à l’autre, l’écart peut dépasser 200 kcal par jour : c’est un ordre de grandeur.'),
        h('p', {}, 'Rythme et seuils : Haute Autorité de santé. Popote ne descend jamais sous 1 500 kcal par jour, et ne remplace pas un avis médical.')),
      h('div', { class: 'boutons' },
        h('button', { onclick: () => remplir(profil) }, icone('crayon'), 'Modifier mes informations'),
        h('button', { class: 'danger', onclick: () => confirmer('Effacer toutes ces informations ?', () => { const annuler = sante.effacerProfil(); rafraichir(); annoncer('Informations effacées', 'Annuler', () => { annuler(); rafraichir(); }); }, 'Oui, tout effacer') }, icone('poubelle'), 'Tout effacer')),
    ]);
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
  dialogue('Mes informations', (fermer) => h('form', {
    onsubmit: (e) => {
      e.preventDefault();
      const f = e.target.elements;
      const cetteAnnee = new Date().getFullYear();
      const [annee, taille, kg] = [lireNombre(f.annee, cetteAnnee - 115, cetteAnnee - 3), lireNombre(f.taille, 80, 230), lireNombre(f.kg, 10, 350)];
      if (!annee) return annoncer('L’année de naissance s’écrit avec 4 chiffres, comme 1958.');
      if (!taille) return annoncer('La taille s’écrit en centimètres, comme 165.');
      if (!kg) return annoncer('Le poids s’écrit en kilos, comme 72,5.');
      const conditions = Object.keys(sante.CONDITIONS).filter((c) => f[c].checked);
      const nouveau = { pesees: [], objectif: null, kcalSuivi: null, ...profil, annee: Math.round(annee), taille, sexe: f.sexe.value || null, activite: f.activite.value, conditions };
      // Un état de santé qui change remet l'objectif en question.
      if (JSON.stringify(conditions) !== JSON.stringify(profil?.conditions ?? [])) nouveau.objectif = null;
      sante.garderProfil(nouveau);
      if (kg !== profil?.pesees.at(-1).kg) sante.peser(kg);
      fermer();
      rafraichir();
    },
  },
  h('label', { class: 'champ' }, 'Année de naissance', h('input', { name: 'annee', type: 'text', inputmode: 'numeric', placeholder: '1958', value: profil ? String(profil.annee) : '' })),
  h('label', { class: 'champ' }, 'Taille, en centimètres', h('input', { name: 'taille', type: 'text', inputmode: 'decimal', placeholder: '165', value: profil ? String(profil.taille) : '' })),
  h('label', { class: 'champ' }, 'Poids, en kilos', h('input', { name: 'kg', type: 'text', inputmode: 'decimal', placeholder: '72,5', value: profil ? String(profil.pesees.at(-1).kg).replace('.', ',') : '' })),
  h('h3', {}, 'Sexe'),
  h('p', { class: 'aide' }, 'La formule n’existe que pour deux cas. Sans réponse, Popote prend le milieu.'),
  h('ul', { class: 'cases' }, radio('sexe', 'femme', 'Femme', '', profil?.sexe === 'femme'), radio('sexe', 'homme', 'Homme', '', profil?.sexe === 'homme'), radio('sexe', '', 'Ne pas préciser', '', profil ? !profil.sexe : false)),
  h('h3', {}, 'Dans la journée'),
  h('ul', { class: 'cases' }, Object.entries(sante.ACTIVITES).map(([cle, [titre, precision]]) => radio('activite', cle, titre, precision, profil?.activite === cle))),
  h('h3', {}, 'Santé'),
  h('p', { class: 'aide' }, 'Cocher ce qui concerne la personne. Rien à cocher ? Passer à la suite.'),
  h('ul', { class: 'cases' }, Object.entries(sante.CONDITIONS).map(([cle, titre]) => h('li', {}, h('label', {}, h('input', { type: 'checkbox', name: cle, checked: sante.a(cle, profil) }), h('span', {}, titre))))),
  h('button', { class: 'principal' }, 'Valider')));
}
