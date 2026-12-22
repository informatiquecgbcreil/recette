// Un seul fichier pour tout emporter : carnet, placard et planning.
import * as carnet from './carnet.js';
import * as placard from './placard.js';
import * as semaine from './semaine.js';

export const exporter = () => JSON.stringify({ ...carnet.pourSauvegarde(), placard: placard.pourSauvegarde(), semaine: semaine.pourSauvegarde() }, null, 1);

/** Renvoie le nombre de recettes ajoutées, ou lève une erreur si ce n'est pas une sauvegarde Popote. */
export function restaurer(contenu) {
  const n = carnet.restaurer(contenu);
  const donnees = JSON.parse(contenu);
  placard.fusionner(donnees.placard);
  semaine.fusionner(donnees.semaine); // après le carnet : le planning renvoie aux recettes
  return n;
}
