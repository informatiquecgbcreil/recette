// Ingrédients de remplacement, avec les proportions et le petit mot qui évite la catastrophe.
import { poids, reconnaitre } from './aliments.js';
import { accorder, de, enDecimal, enFraction, lire, UNITE } from './ingredients.js';

// Chaque proposition :
//   nom    ce qui s'écrira dans la recette
//   r      grammes de remplacement pour 1 g d'origine
//   piece  { q, unite } pour une pièce (un œuf, une feuille de gélatine…), à la place de r
//   texte  ligne écrite telle quelle quand aucune proportion simple n'existe
//   note   ce que ça change, ce qu'il faut adapter
const T = {
  oeuf: [
    { nom: 'compote de pommes sans sucre', piece: { q: 60, unite: 'g' }, note: 'Pour les gâteaux et muffins. Plus moelleux, un peu plus dense. Ne convient ni aux mousses ni aux meringues.' },
    { nom: 'yaourt nature', piece: { q: 60, unite: 'g' }, note: 'Pour les gâteaux et les cakes. Ajouter une pincée de levure pour garder du volume.' },
    { nom: 'graines de lin moulues (+ 3 c. à soupe d’eau par œuf)', piece: { q: 1, unite: 'cas' }, note: 'Laisser gonfler 10 minutes. Lie bien les biscuits et les galettes, sans produit animal.' },
    { nom: 'fécule de maïs (+ 3 c. à soupe d’eau par œuf)', piece: { q: 2, unite: 'cas' }, note: 'Pour lier une crème, une quiche ou une pâte à crêpes.' },
  ],
  oeuf_blanc: [
    { nom: 'jus de pois chiches (aquafaba)', piece: { q: 40, unite: 'g' }, note: 'Le liquide de la boîte se monte en neige, avec un peu plus de patience. Tient moins bien à la cuisson.' },
  ],
  oeuf_jaune: [
    { nom: 'fécule de maïs', piece: { q: 8, unite: 'g' }, note: 'Pour épaissir une crème. Moins onctueux et moins jaune.' },
    { nom: 'crème liquide entière', piece: { q: 20, unite: 'g' }, note: 'Pour dorer une pâte ou enrichir une sauce, pas pour une crème prise.' },
  ],
  beurre: [
    { nom: 'margarine', r: 1, note: 'Au moins 70 % de matière grasse pour la pâtisserie.' },
    { nom: 'huile neutre', r: 0.8, note: 'Pour les gâteaux et la cuisson. Ne remplace pas un beurre pommade ni une pâte feuilletée.' },
    { nom: 'compote de pommes', r: 0.8, note: 'Allège les gâteaux. Mieux vaut n’en remplacer que la moitié.' },
    { nom: 'purée d’amandes', r: 0.8, note: 'Pour les cakes et les cookies. Goût marqué. Contient des fruits à coque.' },
    { nom: 'beurre salé', r: 1, note: 'Ne pas ajouter d’autre sel.' },
  ],
  beurre_sale: [
    { nom: 'beurre doux (+ une bonne pincée de sel)', r: 1, note: 'Pour 100 g, compter environ 2 g de sel.' },
    { nom: 'margarine', r: 1, note: 'Ajouter une pincée de sel.' },
  ],
  creme: [
    { nom: 'crème légère', r: 1, note: 'Pour les sauces et les quiches seulement : en dessous de 30 % de matière grasse, elle ne monte pas en chantilly et une ganache montée ne tiendra pas.' },
    { nom: 'crème de coco', r: 1, note: 'Sans lait. Très froide, elle peut se monter. Goût de coco.' },
    { nom: 'crème de soja', r: 1, note: 'Pour les plats salés et les sauces. Ne monte pas, sauf version « à fouetter ».' },
    { nom: 'yaourt à la grecque', r: 1, note: 'À ajouter hors du feu, sinon il tranche.' },
    { nom: 'lait concentré non sucré', r: 1, note: 'Se garde au placard. Pour les sauces, les gratins et les quiches.' },
  ],
  creme_legere: [
    { nom: 'crème de soja', r: 1, note: 'Sans lait.' },
    { nom: 'yaourt nature', r: 1, note: 'À ajouter hors du feu.' },
    { nom: 'lait demi-écrémé (+ 1 c. à café de fécule pour 20 cl)', r: 1, note: 'Faire épaissir doucement en remuant.' },
  ],
  lait: [
    { nom: 'boisson au soja nature', r: 1, note: 'Sans lait. Celle qui se rapproche le plus à la cuisson.' },
    { nom: 'boisson à l’avoine', r: 1, note: 'Sans lait. Légèrement sucrée.' },
    { nom: 'eau (+ une noix de beurre)', r: 1, note: 'Dépannage pour crêpes et purée.' },
  ],
  lait_ribot: [
    { nom: 'lait (+ 1 c. à soupe de jus de citron pour 25 cl)', r: 1, note: 'Laisser reposer 10 minutes.' },
    { nom: 'yaourt nature', r: 1, note: 'Le détendre avec un peu de lait.' },
  ],
  lait_concentre_sucre: [
    { nom: 'lait concentré non sucré (+ sucre)', r: 0.65, note: 'Ajouter environ 35 g de sucre pour 65 g et faire réduire un peu.' },
  ],
  lait_coco: [
    { nom: 'crème liquide', r: 1, note: 'Ajouter un peu de noix de coco râpée pour le goût.' },
    { nom: 'boisson au soja nature', r: 1, note: 'Moins riche. Épaissir avec un peu de fécule.' },
  ],
  mascarpone: [
    { nom: 'fromage frais à tartiner nature', r: 1, note: 'Un peu plus salé et acidulé. Détendre avec une cuillère de crème.' },
    { nom: 'ricotta', r: 1, note: 'À mixer pour la lisser. Moins riche : la tenue sera moins ferme.' },
    { nom: 'crème liquide entière', r: 1, note: 'Pour serrer une chantilly : la tenue sera moindre.' },
  ],
  ricotta: [
    { nom: 'fromage blanc bien égoutté', r: 1, note: 'L’égoutter plusieurs heures dans un linge.' },
    { nom: 'brousse', r: 1, note: 'Pratiquement identique.' },
  ],
  fromage_blanc: [
    { nom: 'yaourt à la grecque', r: 1, note: 'Un peu plus riche.' },
    { nom: 'petits-suisses', r: 1, note: 'Plus épais.' },
  ],
  yaourt: [
    { nom: 'fromage blanc', r: 1, note: 'Même usage.' },
    { nom: 'yaourt au soja', r: 1, note: 'Sans lait.' },
    { nom: 'compote de pommes', r: 1, note: 'Dans un gâteau. Réduire un peu le sucre.' },
  ],
  parmesan: [
    { nom: 'pecorino', r: 0.8, note: 'Plus salé et plus fort.' },
    { nom: 'comté bien affiné râpé', r: 1, note: 'Saler un peu plus.' },
    { nom: 'levure maltée', r: 0.4, note: 'Sans lait. Goût de fromage, mais ne gratine pas.' },
  ],
  gruyere: [{ nom: 'emmental râpé', r: 1, note: 'Plus doux.' }, { nom: 'comté râpé', r: 1, note: 'Plus parfumé.' }],
  comte: [{ nom: 'gruyère', r: 1, note: 'Même usage.' }, { nom: 'emmental', r: 1, note: 'Plus doux.' }],
  fromage_rape: [{ nom: 'comté râpé', r: 1, note: 'Plus de goût.' }, { nom: 'mozzarella', r: 1, note: 'File davantage, moins salée.' }],
  feta: [{ nom: 'chèvre frais', r: 1, note: 'Moins salé, plus crémeux.' }, { nom: 'tofu ferme mariné (citron, sel, origan)', r: 1, note: 'Sans lait.' }],
  mozzarella: [{ nom: 'emmental râpé', r: 0.8, note: 'Pour gratiner. Plus salé.' }, { nom: 'chèvre frais', r: 0.8, note: 'En salade.' }],

  farine: [
    { nom: 'farine de riz', r: 0.7, note: 'Sans gluten. Compléter avec de la fécule (30 % du poids d’origine), sinon c’est friable. Ne convient pas au pain.' },
    { nom: 'fécule de maïs', r: 0.5, note: 'Pour lier une sauce ou une béchamel : la moitié suffit.' },
    { nom: 'farine complète', r: 1, note: 'Ajouter un peu de liquide. Pâte plus dense.' },
  ],
  farine_levure: [{ nom: 'farine de blé (+ 1 sachet de levure pour 250 g)', r: 0.96, note: 'Un sachet pèse 11 g.' }],
  maizena: [
    { nom: 'fécule de pomme de terre', r: 1, note: 'Équivalent.' },
    { nom: 'farine de blé', r: 2, note: 'Pour épaissir : il en faut le double, et cuire quelques minutes de plus. Contient du gluten.' },
  ],
  fecule: [{ nom: 'fécule de maïs', r: 1, note: 'Équivalent.' }, { nom: 'farine de blé', r: 2, note: 'Pour épaissir. Contient du gluten.' }],
  levure_chimique: [
    { nom: 'bicarbonate de soude (+ 1 c. à café de jus de citron)', r: 0.33, note: 'Trois fois moins. L’acide est indispensable pour que ça lève sans goût de savon.' },
  ],
  bicarbonate: [{ nom: 'levure chimique', r: 3, note: 'Trois fois plus.' }],
  levure_boulanger: [{ nom: 'levure de boulanger sèche', r: 0.4, note: 'La réveiller 10 minutes dans un liquide tiède, jamais brûlant.' }],
  levure_seche: [{ nom: 'levure de boulanger fraîche', r: 2.5, note: 'L’émietter dans un liquide tiède.' }],

  sucre: [
    { nom: 'sucre roux', r: 1, note: 'Goût légèrement caramélisé. Pas pour les meringues.' },
    { nom: 'miel', r: 0.75, note: 'Réduire un peu les liquides et baisser le four de 10 °C : ça colore vite. Pas pour les meringues ni le caramel.' },
    { nom: 'sirop d’agave', r: 0.75, note: 'Réduire un peu les liquides.' },
  ],
  sucre_roux: [
    { nom: 'sucre blanc', r: 1, note: 'Moins de goût de caramel.' },
    { nom: 'miel', r: 0.75, note: 'Réduire un peu les liquides.' },
  ],
  sucre_glace: [{ nom: 'sucre en poudre mixé finement', r: 1, note: 'Ajouter une cuillère à café de fécule pour 100 g.' }],
  sucre_vanille: [{ nom: 'sucre (+ quelques gouttes d’extrait de vanille)', r: 1, note: '' }],
  miel: [{ nom: 'sirop d’érable', r: 1, note: 'Plus fluide. Convient sans produit animal.' }, { nom: 'sirop d’agave', r: 1, note: 'Goût neutre.' }],
  vanille: [
    { nom: 'extrait de vanille', piece: { q: 1, unite: 'cac' }, unite: 'gousse', note: 'Une cuillère à café par gousse. Pas d’infusion nécessaire : l’ajouter hors du feu.' },
    { nom: 'vanille en poudre', piece: { q: 0.5, unite: 'cac' }, unite: 'gousse', note: 'Une demi-cuillère à café par gousse.' },
    { nom: 'sucre vanillé', piece: { q: 1, unite: 'sachet' }, unite: 'gousse', note: 'Dépannage. Un sachet par gousse, et enlever autant de sucre.' },
  ],
  vanille_extrait: [{ nom: 'sucre vanillé', texte: '1 sachet de sucre vanillé', note: 'Un sachet remplace environ une cuillère à café.' }],
  gelatine: [
    { nom: 'agar-agar', r: 0.33, note: 'Trois fois moins. Doit bouillir 1 minute pour agir. À éviter dans une mousse ou une bûche congelée : il rend de l’eau à la décongélation et prend trop vite.' },
    { nom: 'gélatine de poisson ou halal', r: 1, note: 'Vérifier la force (« bloom ») sur le paquet : 200 blooms correspond aux feuilles courantes.' },
  ],
  chocolat_noir: [
    { nom: 'chocolat au lait', r: 1.2, note: 'Plus sucré, prend moins ferme. Réduire le sucre de la recette.' },
    { nom: 'cacao en poudre non sucré (+ beurre)', r: 0.4, note: 'Ajouter le même poids de beurre fondu, et un peu de sucre. Pour les gâteaux, pas pour une ganache.' },
  ],
  chocolat_blanc: [
    { nom: 'chocolat au lait', r: 1, note: 'Le goût et la couleur changent. Réduire un peu le sucre ailleurs.' },
    { nom: 'chocolat noir', r: 0.65, note: 'Prend beaucoup plus ferme : en mettre environ un tiers de moins dans une ganache.' },
  ],
  chocolat_lait: [{ nom: 'chocolat noir', r: 0.8, note: 'Prend plus ferme.' }, { nom: 'chocolat blanc', r: 1.1, note: 'Plus sucré.' }],
  cacao: [{ nom: 'chocolat noir fondu', r: 2.5, note: 'Réduire le beurre et le sucre de la recette.' }],
  poudre_amande: [
    { nom: 'poudre de noisettes', r: 1, note: 'Goût plus marqué. Contient aussi des fruits à coque.' },
    { nom: 'noix de coco râpée mixée', r: 0.9, note: 'Absorbe plus de liquide.' },
    { nom: 'graines de tournesol mixées', r: 1, note: 'Sans fruits à coque. Goût plus rustique.' },
  ],
  amandes: [{ nom: 'noisettes', r: 1, note: 'Contient aussi des fruits à coque.' }, { nom: 'graines de tournesol ou de courge', r: 1, note: 'Sans fruits à coque.' }],
  noisettes: [{ nom: 'amandes', r: 1, note: 'Contient aussi des fruits à coque.' }, { nom: 'graines de tournesol ou de courge', r: 1, note: 'Sans fruits à coque.' }],
  noix: [{ nom: 'noix de pécan', r: 1, note: 'Plus douces.' }, { nom: 'noisettes', r: 1, note: '' }],
  pistaches: [{ nom: 'amandes', r: 1, note: 'Sans la couleur verte.' }],
  praline: [
    { nom: 'pâte à tartiner chocolat-noisette', r: 1, note: 'Plus sucrée et moins intense. Dépannage.' },
    { nom: 'purée de noisettes (+ sucre glace)', r: 0.6, note: 'Compléter avec 40 % de sucre glace.' },
  ],
  crepe_dentelle: [
    { nom: 'gaufrettes nature écrasées', r: 1, note: 'Un peu moins fines.' },
    { nom: 'pétales de maïs nature écrasés', r: 1, note: 'Bien les enrober de chocolat pour garder le croquant.' },
  ],
  creme_marrons: [{ nom: 'confiture de lait', r: 1, note: 'Goût très différent, même texture.' }],

  huile_olive: [{ nom: 'huile de colza', r: 1, note: 'Goût plus neutre. À ne pas trop chauffer.' }, { nom: 'huile de tournesol', r: 1, note: 'Pour la cuisson.' }],
  huile_tournesol: [{ nom: 'huile d’olive', r: 1, note: 'Goût plus marqué.' }, { nom: 'huile de colza', r: 1, note: '' }],
  huile: [{ nom: 'huile d’olive', r: 1, note: 'Goût plus marqué.' }, { nom: 'beurre fondu', r: 1.2, note: 'Plus de goût.' }, { nom: 'compote de pommes', r: 0.8, note: 'Dans un gâteau. N’en remplacer que la moitié.' }],

  ail: [{ nom: 'ail en poudre', piece: { q: 0.25, unite: 'cac' }, unite: 'gousse', note: 'Un quart de cuillère à café par gousse.' }, { nom: 'échalote', piece: { q: 0.5, unite: null }, unite: 'gousse', note: 'Plus doux.' }],
  oignon: [{ nom: 'échalotes', piece: { q: 3, unite: null }, note: 'Goût plus fin.' }, { nom: 'poireau (blanc)', piece: { q: 1, unite: null }, note: 'Plus doux.' }, { nom: 'oignon en poudre', piece: { q: 1, unite: 'cas' }, note: 'Dépannage du placard.' }],
  oignon_rouge: [{ nom: 'oignon jaune', piece: { q: 1, unite: null }, note: 'Cru, le rincer à l’eau froide pour l’adoucir.' }],
  echalote: [{ nom: 'oignon', piece: { q: 0.33, unite: null }, note: 'Un oignon pour trois échalotes.' }],
  tomate: [{ nom: 'tomates pelées en conserve', r: 1, note: 'Pour une sauce ou un plat mijoté, hors saison.' }],
  tomates_pelees: [{ nom: 'tomates fraîches', r: 1.2, note: 'Mûres, et cuire un peu plus longtemps.' }, { nom: 'coulis de tomates', r: 0.8, note: 'Moins de morceaux.' }],
  concentre_tomate: [{ nom: 'coulis de tomates', r: 4, note: 'Laisser réduire, et diminuer les autres liquides.' }],
  champignon: [{ nom: 'champignons en boîte égouttés', r: 0.7, note: 'Moins de saveur.' }, { nom: 'courgette en dés', r: 1, note: '' }],
  epinard: [{ nom: 'blettes (feuilles)', r: 1, note: '' }, { nom: 'épinards surgelés', r: 0.6, note: 'Bien les presser.' }],
  potiron: [{ nom: 'courge butternut', r: 1, note: 'Plus sucrée.' }, { nom: 'carottes', r: 1, note: 'Cuisson un peu plus longue.' }],
  pomme_terre: [{ nom: 'patates douces', r: 1, note: 'Plus sucrées, cuisent plus vite.' }, { nom: 'céleri-rave', r: 1, note: 'Moins calorique.' }],
  citron_jus: [{ nom: 'vinaigre blanc ou de cidre', r: 0.5, note: 'En cuisine salée. Moitié moins.' }, { nom: 'jus de citron vert', r: 1, note: 'Plus parfumé.' }],
  citron: [{ nom: 'citron vert', piece: { q: 1.5, unite: null }, note: 'Plus petit et plus parfumé.' }],
  citron_vert: [{ nom: 'citron jaune', piece: { q: 0.67, unite: null }, note: 'Moins parfumé.' }],
  basilic: [{ nom: 'basilic surgelé', r: 1, note: 'Presque aussi bon que frais.' }],
  persil: [{ nom: 'persil surgelé', r: 1, note: '' }, { nom: 'coriandre', r: 1, note: 'Goût bien différent.' }],

  lardons: [
    { nom: 'allumettes de volaille fumée', r: 1, note: 'Sans porc. Existe en version halal.' },
    { nom: 'tofu fumé en dés', r: 1, note: 'Sans viande. Le faire bien dorer avec un filet d’huile.' },
    { nom: 'champignons (+ paprika fumé)', r: 1, note: 'Sans viande. Le paprika apporte le fumé.' },
  ],
  jambon: [{ nom: 'jambon de dinde', r: 1, note: 'Sans porc. Existe en version halal.' }, { nom: 'tofu fumé', r: 1, note: 'Sans viande.' }],
  jambon_cru: [{ nom: 'bresaola ou viande de bœuf séchée', r: 1, note: 'Sans porc.' }, { nom: 'saumon fumé', r: 1, note: 'Sans viande.' }],
  chorizo: [{ nom: 'chorizo de volaille ou de bœuf', r: 1, note: 'Sans porc.' }, { nom: 'merguez', r: 1, note: 'Sans porc, à bien cuire.' }],
  saucisse: [{ nom: 'saucisses de volaille', r: 1, note: 'Sans porc.' }, { nom: 'saucisses végétales', r: 1, note: 'Sans viande.' }],
  chair_saucisse: [{ nom: 'viande hachée de bœuf ou de volaille (+ sel et épices)', r: 1, note: 'Sans porc. Ajouter un peu de matière grasse.' }],
  porc: [{ nom: 'sauté de dinde', r: 1, note: 'Sans porc. Cuit plus vite.' }],
  porc_filet_mignon: [{ nom: 'filet de dinde', r: 1, note: 'Sans porc. Surveiller la cuisson.' }],
  boeuf_hache: [
    { nom: 'viande hachée de volaille', r: 1, note: 'Plus maigre.' },
    { nom: 'lentilles vertes cuites', r: 1, note: 'Sans viande. Pour bolognaise et hachis.' },
    { nom: 'protéines de soja texturées', r: 0.35, note: 'Sans viande. Les réhydrater dans du bouillon.' },
  ],
  poulet_filet: [{ nom: 'escalopes de dinde', r: 1, note: 'Même cuisson.' }, { nom: 'tofu ferme', r: 1, note: 'Sans viande. Le presser et le mariner.' }, { nom: 'pois chiches en boîte', r: 1, note: 'Sans viande. Pour currys et mijotés.' }],
  veau: [{ nom: 'dinde', r: 1, note: 'Moins cher. Réduire la cuisson.' }],
  saumon: [{ nom: 'truite', r: 1, note: 'Souvent moins chère, cuisson proche.' }],
  saumon_fume: [{ nom: 'truite fumée', r: 1, note: 'Plus douce.' }],
  crevette: [{ nom: 'surimi', r: 1, note: 'Économique. À ajouter en fin de cuisson.' }],
  cabillaud: [{ nom: 'colin ou lieu', r: 1, note: 'Moins cher, même cuisson.' }],

  vin_blanc: [{ nom: 'bouillon de légumes (+ un filet de jus de citron)', r: 1, note: 'Sans alcool.' }, { nom: 'jus de raisin blanc (+ un filet de vinaigre)', r: 1, note: 'Sans alcool, un peu plus sucré.' }],
  vin_rouge: [{ nom: 'bouillon de bœuf (+ 1 c. à soupe de vinaigre balsamique)', r: 1, note: 'Sans alcool.' }, { nom: 'jus de raisin rouge (+ un filet de vinaigre)', r: 1, note: 'Sans alcool, un peu plus sucré.' }],
  rhum: [{ nom: 'eau de fleur d’oranger', r: 0.5, note: 'Sans alcool. Moitié moins, c’est puissant.' }, { nom: 'jus d’orange (+ extrait de vanille)', r: 1, note: 'Sans alcool.' }],
  cognac: [{ nom: 'jus de pomme', r: 1, note: 'Sans alcool.' }],
  whisky: [{ nom: 'jus de pomme (+ un trait de vinaigre)', r: 1, note: 'Sans alcool.' }],
  liqueur: [{ nom: 'jus d’orange', r: 1, note: 'Sans alcool.' }, { nom: 'sirop du même parfum', r: 0.8, note: 'Sans alcool. Réduire le sucre.' }],
  marsala: [{ nom: 'jus de raisin (+ un filet de vinaigre balsamique)', r: 1, note: 'Sans alcool.' }],
  biere: [{ nom: 'eau gazeuse', r: 1, note: 'Sans alcool, pour une pâte légère.' }],
  cidre: [{ nom: 'jus de pomme', r: 1, note: 'Sans alcool, plus sucré.' }],

  sauce_soja: [{ nom: 'tamari', r: 1, note: 'Souvent sans gluten : vérifier l’étiquette.' }, { nom: 'bouillon très concentré', r: 1, note: 'Dépannage.' }],
  nuoc_mam: [{ nom: 'sauce soja', r: 1, note: 'Sans poisson.' }],
  moutarde: [{ nom: 'raifort ou wasabi', r: 0.3, note: 'Beaucoup plus fort.' }],
  bouillon_cube: [{ nom: 'sel, herbes et un filet de sauce soja', texte: 'Sel, herbes de Provence et un filet de sauce soja', note: 'Goûter avant de saler.' }],
  chapelure: [{ nom: 'biscottes écrasées', r: 1, note: '' }, { nom: 'flocons d’avoine mixés', r: 1, note: '' }],
  riz: [{ nom: 'boulgour', r: 1, note: 'Cuit plus vite. Contient du gluten.' }, { nom: 'quinoa', r: 1, note: 'Sans gluten. Le rincer.' }],
  semoule: [{ nom: 'boulgour', r: 1, note: '' }, { nom: 'quinoa', r: 1, note: 'Sans gluten.' }],
  pates: [{ nom: 'pâtes sans gluten', r: 1, note: 'Surveiller la cuisson, elles s’abîment vite.' }],
  lentille: [{ nom: 'pois cassés', r: 1, note: 'Cuisson plus longue.' }],
  pois_chiche: [{ nom: 'haricots blancs en boîte', r: 1, note: '' }],
  pate_brisee: [{ nom: 'pâte feuilletée', r: 1, note: 'Plus riche.' }, { nom: 'pâte sablée', r: 1, note: 'Pour une tarte sucrée.' }],
};

// Ingrédients qui se remplacent comme un cousin.
const COMME = {
  lait_entier: 'lait', lait_ecreme: 'lait', yaourt_grec: 'yaourt', petit_suisse: 'fromage_blanc', emmental: 'gruyere',
  lardons_nature: 'lardons', bacon: 'lardons', chipolata: 'saucisse', saucisse_fumee: 'saucisse', porc_echine: 'porc', porc_cote: 'porc',
  gambas: 'crevette', poisson_blanc: 'cabillaud', huile_colza: 'huile', huile_arachide: 'huile', veau_escalope: 'poulet_filet', dinde: 'poulet_filet',
  butternut: 'potiron', courge: 'potiron', riz_basmati: 'riz', noix_pecan: 'noix', pate_sablee: 'pate_brisee', coulis_tomate: 'tomates_pelees',
  farine_epeautre: 'farine', bouillon_liquide: 'bouillon_cube',
};

const METRIQUE_VOLUME = new Set(['ml', 'cl', 'dl', 'l']);
const LIQUIDES = /^(?:crème|lait|boisson|eau|jus|bouillon|vinaigre|huile|sirop|tamari|sauce|extrait)/;

function ligneDeRemplacement(p, aliment, choix) {
  if (choix.texte) return choix.texte;
  if (p.qte === null) return choix.nom[0].toUpperCase() + choix.nom.slice(1);
  if (choix.piece) {
    // Nombre de pièces d'origine : « 3 œufs » → 3 ; « 150 g d'œufs » → 150 / 55.
    const comptee = choix.unite ? p.unite?.id === choix.unite || !p.unite : !p.unite;
    const grammes = poids(p, aliment);
    const parPiece = choix.unite ? aliment.unites[choix.unite] : aliment.piece;
    const pieces = comptee ? (p.qteMax === null ? p.qte : (p.qte + p.qteMax) / 2) : grammes && parPiece ? grammes / parPiece : null;
    if (pieces === null) return choix.nom;
    const q = pieces * choix.piece.q;
    const u = choix.piece.unite && UNITE[choix.piece.unite];
    if (!u) return `${enFraction(q)} ${accorder(choix.nom, q >= 2)}`;
    return `${u.type === 'masse' ? enDecimal(q) : enFraction(q)} ${q >= 2 ? u.plusieurs : u.un} ${de(choix.nom)}`;
  }
  // Un liquide mesuré en cl se remplace en cl, une cuillère par une cuillère.
  if (p.unite?.type === 'volume' && (LIQUIDES.test(choix.nom) || !METRIQUE_VOLUME.has(p.unite.id))) {
    const q = p.qte * choix.r;
    return `${METRIQUE_VOLUME.has(p.unite.id) ? enDecimal(q) : enFraction(q)} ${q >= 2 ? p.unite.plusieurs : p.unite.un} ${de(choix.nom)}`;
  }
  const grammes = poids(p, aliment);
  return grammes === null ? choix.nom : `${enDecimal(grammes * choix.r)} g ${de(choix.nom)}`;
}

/** Propositions pour une ligne d'ingrédient : [{ nom, note, ligne }], ligne étant prête à écrire dans la recette. */
export function remplacements(ligne) {
  const p = lire(ligne);
  const aliment = reconnaitre(p.nom);
  if (!aliment) return [];
  return (T[aliment.id] ?? T[COMME[aliment.id]] ?? []).map((choix) => ({
    nom: choix.nom, note: choix.note, ligne: ligneDeRemplacement(p, aliment, choix),
  }));
}

export const POUR_LES_TESTS = { T, COMME };
