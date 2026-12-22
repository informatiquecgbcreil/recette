// Les courses au drive : Popote ouvre le site du magasin et y cherche les articles un par un. C'est la personne
// qui choisit le produit et le met au panier. Rien n'est lu sur le site (voir DriveActivity.java).
import { cocher, parRayon } from './courses.js';
import { charger, enregistrer } from './pont.js';

/** Ce qui décrit la recette et pas le produit : dans la recherche d'un magasin, ces mots font tout rater. */
const DE_TROP = [
  /\([^)]*\)?|\)/g,
  /\s[–-]\s.*$/,
  /(?<!\p{L})(?:à|a) (?:température|temperature) ambiante/giu,
  /(?<!\p{L})(?:bien|très|tres|trop) m[ûu]re?s?(?!\p{L})/giu, // mais « mûres » tout court, c'est le fruit
  /(?<!\p{L})(?:bien |très |tres |trop |plutôt |un peu |assez |légèrement |finement |grossièrement |fraîchement )/giu,
  /(?<!\p{L})(?:mous?|molle|molles|ramollie?s?|pommade|tièdes?|froide?s?|chaude?s?|bouillante?s?|épluchée?s?|pelée?s?|lavée?s?|battue?s?|tamisée?s?|émincée?s?|écrasée?s?|ciselée?s?|dénoyautée?s?|non traitée?s?|coupée?s?.*|taillée?s?.*|environ|de préférence|de qualité|facultati(?:f|fs|ve|ves)|quelques|maison)(?!\p{L})/giu,
  /(?<!\p{L})(?:pour|selon|ou|et|si|plus|dont|avec) .*$/iu,
  /\s(?:à|a)?\s*\d+(?:[.,]\d+)?\s*%.*$/iu,
  /[,;:.*/].*$/,
];
const PARTIES = /^(?:(?:le |un |d['’]un )?(?:jus(?=.*citron)|zestes?|écorces?)|(?:gousses?|feuilles?(?! d['’]or)|brins?|branches?|pluches?|bouquets?|tranches?|bâtons?|cubes?|têtes?|pointes?|morceaux?|sachets?|boîtes?|poignées?|pincées?|bottes?|(?:le )?restes?)) (?:de |d['’]|du |des )?/iu;
const DEBUT = /^(?:de |d['’]|du |des |une? |l['’]|la |le |les |petite?s? (?!pois|salé|épeautre|beurre|suisse|lait|pain)|gros(?:se)?s? (?!sel)|beaux? |belles? |bon(?:ne)?s? )+/iu;

/** « Beurre doux bien mou » → « beurre doux » ; « zeste de citron non traité » → « citron ». */
export function motsAChercher(nom) {
  const seul = ` ${nom} `.replace(/œ/g, 'oe').replace(/Œ/g, 'Oe').replace(/(jus|zestes?) et (?:le |les )?(?:jus|zestes?)/i, '$1');
  const mots = DE_TROP.reduce((texte, motif) => texte.replace(motif, ' '), seul).replace(/\s+/g, ' ').trim()
    .replace(DEBUT, '').replace(PARTIES, '').replace(DEBUT, '').trim();
  return (/\p{L}{2}/u.test(mots) ? mots : nom).split(' ').slice(0, 6).join(' ').replace(/ (?:de|d['’]|du|des|à|a|au|aux|en|la|le)$/iu, '').toLowerCase();
}

/** Ce qui reste à acheter, dans l'ordre des rayons. */
export const pourLeDrive = () => parRayon().flatMap((r) => r.articles).filter((a) => !a.fait)
  .map(({ cle, nom, mesure }) => ({ cle, nom, mesure, mots: motsAChercher(nom) }));

/** Coche ce qui a été mis au panier pendant la visite. Renvoie le nombre d'articles. */
export function reprendreDuDrive() {
  const pris = charger('drivePris', []);
  for (const cle of pris) cocher(cle, true);
  if (pris.length) enregistrer('drivePris', []);
  return pris.length;
}

/** Le magasin déjà choisi, d'après l'adresse de sa recherche. */
export function monMagasin() {
  const nom = String(charger('drive', null)?.modele ?? '').match(/\/magasin-[\d-]*([^/]+)\//)?.[1];
  return nom ? decodeURIComponent(nom).replace(/[-_]+/g, ' ').trim() : null;
}
