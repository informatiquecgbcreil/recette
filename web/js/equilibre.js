// Les repères de Santé publique France appliqués aux recettes : ce qu'elles contiennent, ce qui manque dans la semaine.
import { ALIMENT, ALIMENTS_TRIES, nutrition } from './aliments.js';

const liste = (texte) => new Set(texte.split(' '));
const FECULENTS_ET_AROMES = liste('pomme_terre patate_douce manioc igname plantain ail echalote gingembre piment thym romarin basilic persil coriandre menthe ciboulette aneth estragon herbes_fraiches citron citron_zeste citron_jus citron_vert truffe');
const VEGETAUX = new Set([...ALIMENTS_TRIES.filter((x) => x.rayon === 'legumes' && !FECULENTS_ET_AROMES.has(x.id)).map((x) => x.id), 'tomates_pelees', 'coulis_tomate', 'mais']);
const LEGUMES_SECS = liste('lentille lentille_corail pois_chiche pois_chiche_sec haricot_rouge haricot_blanc haricot_blanc_sec flageolet pois_casse');
const POISSON_GRAS = liste('saumon saumon_fume sardine');
const POISSON = new Set([...POISSON_GRAS, ...liste('cabillaud poisson_blanc thon_boite thon_frais truite crevette gambas moule saint_jacques calamar')]);
const CHARCUTERIE = liste('lardons lardons_nature bacon jambon jambon_cru jambon_dinde saucisse saucisse_fumee chipolata merguez chorizo chair_saucisse');
const VIANDE = liste('boeuf_hache boeuf_mijoter boeuf entrecote veau veau_escalope porc porc_cote porc_filet_mignon porc_echine agneau agneau_gigot');
const FAMILLES = { vegetaux: VEGETAUX, legumesSecs: LEGUMES_SECS, poisson: POISSON, poissonGras: POISSON_GRAS, charcuterie: CHARCUTERIE, viande: VIANDE };

const ALCOOL = liste('vin_blanc vin_rouge biere cidre rhum cognac whisky liqueur marsala');
const GLUTEN = liste('farine farine_complete farine_levure farine_seigle farine_epeautre epeautre semoule boulgour pates pates_fraiches gnocchi nouilles vermicelle pain baguette pain_mie pain_burger pain_pita brioche tortilla chapelure biscotte pate_feuilletee pate_brisee pate_sablee pate_pizza brick speculoos petit_beurre biscuit_cuillere pain_epices cereales crepe_dentelle biere seitan');
const GLUTEN_CACHE = liste('sauce_soja bouillon_cube flocons_avoine levure_chimique saucisse chair_saucisse merguez chipolata surimi');
const FROMAGE_A_EVITER = liste('camembert brie munster reblochon roquefort chevre raclette brebis fromage_rape feta mozzarella');
const CRU_OU_FUME = liste('saumon_fume jambon_cru jambon jambon_dinde chorizo surimi foie_volaille');

/** Grammes par personne d'une famille d'aliments dans une recette. */
function grammes(details, famille, portions) {
  return details.filter((d) => famille.has(d.aliment?.id)).reduce((n, d) => n + (d.grammes ?? 0), 0) / portions;
}

/** Ce que contient un repas, par personne : kcal, présence de légumes ou de poisson… Entrée, plat et dessert comptent ensemble. */
export function profilDuRepas(recettes) {
  const g = Object.fromEntries(Object.keys(FAMILLES).map((cle) => [cle, 0]));
  let kcal = 0;
  for (const r of recettes) {
    const { details, total } = nutrition(r.ingredients);
    kcal += total.kcal / r.portions;
    for (const [cle, famille] of Object.entries(FAMILLES)) g[cle] += grammes(details, famille, r.portions);
  }
  return { ...g, kcal, vegetaux: g.vegetaux >= 80, legumesSecs: g.legumesSecs >= 25, poisson: g.poisson >= 50, poissonGras: g.poissonGras >= 50 };
}

/**
 * Bilan des repas prévus sur 7 jours. repas : [[recette, …], …]
 * [{ cle, titre, valeur, repere, etat: 'bien' | 'manque' | 'trop' }]
 */
export function bilanSemaine(repas) {
  const profils = repas.map(profilDuRepas);
  const combien = (cle) => profils.filter((p) => p[cle]).length;
  const somme = (cle) => Math.round(profils.reduce((n, p) => n + p[cle], 0) / 10) * 10;
  const fois = (n) => (n ? `${n} repas` : 'Aucun repas');
  const [vegetaux, secs, poisson, gras, charcuterie, viande] = [combien('vegetaux'), combien('legumesSecs'), combien('poisson'), combien('poissonGras'), somme('charcuterie'), somme('viande')];
  return [
    { cle: 'vegetaux', titre: 'Légumes et fruits', valeur: `${vegetaux} repas sur ${repas.length}`, repere: 'à chaque repas si possible', etat: vegetaux === repas.length ? 'bien' : 'manque' },
    { cle: 'legumesSecs', titre: 'Lentilles, haricots, pois chiches', valeur: fois(secs), repere: 'au moins 2 fois par semaine', etat: secs >= 2 ? 'bien' : 'manque' },
    { cle: 'poisson', titre: 'Poisson et fruits de mer', valeur: poisson ? `${fois(poisson)}${gras ? '' : ', sans poisson gras'}` : fois(0), repere: '2 fois par semaine, dont un poisson gras (sardine, maquereau, saumon)', etat: poisson >= 2 && gras ? 'bien' : 'manque' },
    { cle: 'viande', titre: 'Viande, hors volaille', valeur: `${viande} g par personne`, repere: 'pas plus de 500 g par semaine', etat: viande <= 500 ? 'bien' : 'trop' },
    { cle: 'charcuterie', titre: 'Charcuterie', valeur: `${charcuterie} g par personne`, repere: 'pas plus de 150 g par semaine', etat: charcuterie <= 150 ? 'bien' : 'trop' },
  ];
}

/** Recettes du carnet qui comblent un manque. */
export const pourCombler = (cle, recettes) => recettes.filter((r) => profilDuRepas([r])[cle]).slice(0, 4);

const noms = (trouves) => [...new Set(trouves.map((d) => ALIMENT[d.aliment.id].nom))].join(', ');

/** Ce qu'il faut savoir sur cette recette selon l'état de santé : [phrases]. Jamais « sans danger » : seulement ce qui a été repéré. */
export function alertes(r, conditions) {
  const { details, total } = nutrition(r.ingredients);
  const dans = (famille) => details.filter((d) => famille.has(d.aliment?.id));
  const inconnus = details.some((d) => d.statut === 'inconnu' && !d.aliment);
  const phrases = [];
  if (conditions.includes('grossesse')) {
    const alcool = dans(ALCOOL);
    const fromages = dans(FROMAGE_A_EVITER);
    const crus = dans(CRU_OU_FUME);
    if (alcool.length) phrases.push(`Grossesse : contient de l’alcool (${noms(alcool)}), et la cuisson n’enlève pas tout. À remplacer.`);
    if (fromages.length) phrases.push(`Grossesse : à vérifier, ${noms(fromages)}. Éviter le lait cru, les fromages à croûte ou à pâte molle, et le râpé en sachet.`);
    if (crus.length) phrases.push(`Grossesse : à éviter ou à demander à la sage-femme, ${noms(crus)}.`);
    phrases.push('Grossesse : viande, poisson et œufs toujours bien cuits, légumes et herbes bien lavés.');
  }
  if (conditions.includes('diabete')) phrases.push(`Diabète : environ ${Math.round(total.glucides / r.portions)} g de glucides par ${unePart(r)}.`);
  if (conditions.includes('coeur') || conditions.includes('reins')) {
    const sales = details.filter((d) => d.statut !== 'maison' && d.aliment?.id !== 'sel' && (d.aliment?.pour100g?.sel ?? 0) * (d.grammes ?? 0) / 100 / r.portions >= 0.3);
    phrases.push(`Sel : au moins ${(total.sel / r.portions).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} g par ${unePart(r)}, sans compter celui ajouté à table (repère : 5 g par jour).${sales.length ? ` Les plus salés : ${noms(sales)}.` : ''}`);
  }
  if (conditions.includes('reins')) phrases.push('Reins : protéines, potassium et phosphore se règlent sur les analyses. Montrer la recette au médecin ou au service de diététique.');
  if (conditions.includes('gluten')) {
    const [sur, cache] = [dans(GLUTEN), dans(GLUTEN_CACHE)];
    if (sur.length) phrases.push(`Gluten : ${noms(sur)}.`);
    if (cache.length) phrases.push(`Gluten possible, lire l’étiquette : ${noms(cache)}.`);
    if (!sur.length && !cache.length) phrases.push(`Gluten : rien de repéré${inconnus ? ', mais tous les ingrédients n’ont pas été reconnus' : ''}. Toujours vérifier les étiquettes.`);
  }
  return phrases;
}

export const unePart = (r) => ({ personnes: 'personne', parts: 'part' }[r.unitePortions] ?? r.unitePortions.replace(/s$/, ''));
