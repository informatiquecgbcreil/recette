// Lien avec la partie Android (objet PopoteNatif). Dans un simple navigateur, chaque fonction a un repli.
const natif = globalThis.PopoteNatif ?? null;
export const surAndroid = Boolean(natif);

export function charger(cle, defaut) {
  try {
    const texte = natif ? natif.lire(cle) : localStorage.getItem(`popote.${cle}`);
    return texte ? JSON.parse(texte) : defaut;
  } catch (erreur) {
    console.error(`Lecture de « ${cle} » impossible`, erreur);
    return defaut;
  }
}

/** Renvoie false si l'enregistrement a échoué (mémoire pleine…). */
export function enregistrer(cle, valeur) {
  const texte = JSON.stringify(valeur);
  try {
    if (natif) return natif.ecrire(cle, texte);
    localStorage.setItem(`popote.${cle}`, texte);
    return true;
  } catch (erreur) {
    console.error(`Enregistrement de « ${cle} » impossible`, erreur);
    return false;
  }
}

/** Ouvre la vraie page de l'autrice, avec le bouton « Ajouter à mon carnet ». */
export function ouvrirPage(url) {
  if (natif) natif.ouvrirPage(url);
  else window.open(url, '_blank', 'noopener');
}
/** Le site du drive, avec la liste d'articles en dessous. Au retour, l'événement « drive » est envoyé. */
export function ouvrirDrive(articles) {
  if (natif) natif.ouvrirDrive(JSON.stringify(articles));
  else window.open('https://www.leclercdrive.fr/', '_blank', 'noopener');
}
export const prendrePage = () => JSON.parse(natif?.prendrePage() || 'null');

let verrou = null;
let ecranVoulu = false;
/** Empêche la mise en veille. Renvoie true si le téléphone a accepté. */
export async function garderEcranAllume(oui) {
  ecranVoulu = oui;
  if (natif) {
    natif.ecranAllume(oui);
    return oui;
  }
  if (!oui) {
    await verrou?.release();
    verrou = null;
    return false;
  }
  try {
    verrou = await navigator.wakeLock.request('screen');
    return true;
  } catch {
    return false;
  }
}
if (!natif) {
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && ecranVoulu && garderEcranAllume(true));
}

export const programmerAlarme = (id, fin, libelle) => natif?.programmerMinuteur(String(id), String(fin), libelle);
export const annulerAlarme = (id) => natif?.annulerMinuteur(String(id));
export const demanderNotifications = () => natif?.demanderNotifications();
/** Vrai si Android se charge de sonner, même téléphone verrouillé. */
export const alarmeNative = () => Boolean(natif?.notificationsPermises());

export async function partager(titre, texte) {
  if (natif) return natif.partager(titre, texte);
  if (navigator.share) return navigator.share({ title: titre, text: texte }).catch(() => {});
  await navigator.clipboard.writeText(texte);
  return 'copie';
}

export function exporterFichier(nom, contenu) {
  if (natif) return natif.exporter(nom, contenu);
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(new Blob([contenu], { type: 'application/json' }));
  lien.download = nom;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 5000);
}

export function importerFichier() {
  if (natif) return natif.importer();
  const champ = document.createElement('input');
  champ.type = 'file';
  champ.accept = '.json,application/json';
  champ.onchange = async () => emettre('import', await champ.files[0].text());
  champ.click();
}

export const version = () => natif?.version() ?? 'navigateur';
export const chercherMiseAJour = (manuel) => natif?.chercherMiseAJour(Boolean(manuel));
export const installerMiseAJour = () => natif?.installerMiseAJour();

// Événements envoyés par Android : page, partage, drive, import, exporte, maj, minuteur
const ecouteurs = {};
export const ecouter = (type, fonction) => { ecouteurs[type] = fonction; };
export const emettre = (type, donnees) => ecouteurs[type]?.(donnees);
export const pret = () => natif?.pret();
