# Popote

Un carnet de recettes pour Android. On lit une recette sur le site de son autrice, on touche
« Ajouter à mon carnet », et Popote s'occupe du reste :

- **Parts** : ×½, ×2, ou n'importe quel nombre de personnes, même 7. « 1/2 citron » et « 2 feuilles (4 g) » suivent.
- **Courses** : la liste est rangée par rayon et additionne les recettes entre elles. 3 jaunes et 4 blancs, ça fait 4 œufs à acheter.
- **Placard** : noter ce qu'il y a à la maison, et voir quelles recettes sont faisables, ce qui manque, ce qu'il faut finir avant que ça se perde.
- **Semaine** : prévoir les repas, puis faire les courses des sept jours d'un coup, sans racheter ce qui est au placard.
- **Drive** : le site de Leclerc Drive s'ouvre dans Popote, qui y cherche les articles de la liste un par un.
- **Pas à pas** : une étape par écran en gros caractères, avec les ingrédients de l'étape. L'écran reste allumé.
- **Minuteurs** : proposés d'après les durées du texte, réglables, plusieurs à la fois. Ils sonnent téléphone verrouillé.
- **Remplacements** : plus d'œufs ? Des équivalents avec la bonne quantité, et ce que ça change au résultat.
- **Calories** : une estimation par part, avec le détail et ce qui n'a pas pu être compté.
- **Santé** : la semaine comparée aux repères de Santé publique France et, pour qui le souhaite, des repères et un objectif de poids selon l'âge, la taille, le poids et l'état de santé.
- **À ma façon** : tout est modifiable, et la version d'origine reste à portée de doigt.

Pas de compte, pas de serveur, pas de publicité ajoutée. Popote ne se connecte que pour ouvrir les sites de cuisine et du drive,
charger leurs photos et chercher ses mises à jour. Les recettes restent sur le téléphone (et dans sa sauvegarde
Google, si elle est activée). Les informations de santé, elles, ne quittent jamais le téléphone.

## Les autrices et les auteurs d'abord

Ces règles font partie de l'appli. Merci de les garder en cas de modification.

1. **La page est vraiment visitée.** Popote ouvre le site tel quel, avec ses publicités, ses liens et ses codes promo.
   Il n'aspire rien dans leur dos.
2. **Une recette à la fois**, quand quelqu'un la choisit. Pas de collecte en série.
3. **Le nom et le lien restent.** Chaque recette affiche son autrice et « Voir sur son site ». La photo est chargée depuis le site d'origine.
4. **Partager, c'est partager le lien**, jamais le texte de la recette.
5. **On ne lui prête pas nos bidouilles** : une recette changée est marquée « Modifiée par mes soins ».
6. À la fin, Popote propose d'aller **laisser un commentaire**.

Le carnet est un usage privé. Pour un atelier ou une distribution de fiches, demander l'accord de l'autrice ou donner le lien.
Aucune recette publiée n'est copiée dans ce dépôt : les pages de `tests/` sont inventées.

## Santé : ce que Popote s'interdit

Popote n'est pas un dispositif médical. Dans le doute, elle ne donne pas de chiffre et oriente vers un professionnel.
Ces règles sont vérifiées par `tests/sante.test.js`. Avant de les assouplir, demander l'avis d'une personne qualifiée.

| Situation | Ce que fait l'appli |
| --- | --- |
| Moins de 18 ans, grossesse, allaitement | Aucun calcul de besoin, aucun objectif |
| Trouble alimentaire, actuel ou passé | Aucune calorie affichée, nulle part ; le numéro d'Anorexie Boulimie Info Écoute |
| Poids bas (IMC sous 18,5, ou sous 22 dès 70 ans) | Pas d'objectif, conseil d'en parler au médecin |
| 70 ans et plus, diabète, maladie des reins | Pas d'objectif calculé ; on peut noter le chiffre donné par le médecin |
| IMC de 25 et plus | Objectif de 5 % (ou 10 % dès 30), au plus 2 kg par mois environ, jamais sous 1 500 kcal par jour ni sous le métabolisme de repos |
| Peu de marge (besoin déjà proche de 1 500 kcal) | Pas d'objectif, conseil de bouger et d'en parler au médecin |
| Perte de 5 % en un mois ou 10 % en six mois | Alerte : voir le médecin |

L'écran sépare toujours le chiffre pour rester au même poids et celui pour en perdre, et rappelle sur quoi porte le calcul.
Plusieurs personnes peuvent avoir leur fiche sur le même téléphone. Les alertes dans les recettes tiennent compte de toutes, et si l'une
d'elles a eu un trouble alimentaire, plus aucune calorie ne s'affiche sur ce téléphone.

Les alertes dans les recettes (alcool et grossesse, sel, glucides, gluten) reposent sur le nom des ingrédients : elles peuvent en
manquer, et l'appli ne dit jamais qu'une recette est « sans danger ». Les allergies ne sont pas gérées, pour ne pas rassurer à tort.

Sources : [HAS, surpoids et obésité](https://www.has-sante.fr/jcms/c_964938/fr), [HAS, dénutrition après 70 ans](https://www.has-sante.fr/jcms/p_3165944/),
[Manger Bouger](https://www.mangerbouger.fr/l-essentiel/les-recommandations-sur-l-alimentation-l-activite-physique-et-la-sedentarite),
[Santé.fr, grossesse](https://www.sante.fr/quels-aliments-eviter-et-quelles-precautions-prendre-quand-est-enceinte), équation de Mifflin-St Jeor
et niveaux d'activité de l'[EFSA](https://www.efsa.europa.eu/en/efsajournal/pub/3005).

## Drive : ce que fait Popote, et ce qu'elle ne fait pas

Leclerc n'offre pas d'accès public à son drive pour les autres applis. Popote ouvre donc le vrai site, avec la liste de courses en dessous.

- Elle lance la recherche de chaque article (« beurre demi-sel bien mou » devient « beurre demi-sel »).
- La personne choisit le produit, le met au panier, commande et paie elle-même, sur le site.
- Popote ne lit ni les pages, ni les prix, ni le compte, et n'appuie sur rien à la place de la personne. Elle regarde seulement
  l'adresse affichée, pour savoir quel magasin est choisi.
- « C'est au panier » coche l'article dans la liste de courses.

L'adresse de recherche est décrite dans `Recherche.java`. Si Leclerc la change, Popote copie les mots à coller dans la recherche du site,
puis retient la nouvelle adresse. Projet indépendant, sans lien avec E.Leclerc.

## Mises à jour

À l'ouverture, l'appli consulte la [dernière publication](../../releases/latest) du projet. S'il y a du neuf, un bandeau propose
« Mettre à jour » (jamais pendant qu'on cuisine). Android n'accepte la nouvelle version que si elle est signée avec la même clé.

Chaque changement sur `main` lance [`.github/workflows/apk.yml`](.github/workflows/apk.yml) : essais, fabrication, publication.
Le texte du bandeau se trouve dans [`nouveautes.txt`](nouveautes.txt).

### À faire une fois

1. **Rendre les publications lisibles par les téléphones** : le dépôt doit être public. Avec un dépôt privé, l'appli marche mais ne trouve jamais de mise à jour.
2. **Donner la clé de signature à GitHub**, dans *Settings > Secrets and variables > Actions > New repository secret* :

   | Nom | Contenu |
   | --- | --- |
   | `POPOTE_CLE_BASE64` | le contenu de `popote-cle-base64.txt` |
   | `POPOTE_MOT_DE_PASSE` | le mot de passe de la clé |

La clé (`popote.p12`) ne doit **jamais** entrer dans le dépôt, et il ne faut **pas la perdre**. Sans elle, plus aucune mise à jour possible :
il faudrait désinstaller l'appli, donc sauvegarder ses recettes avant.

## Installer

Télécharger `popote.apk` depuis la [dernière publication](../../releases/latest) et l'ouvrir sur le téléphone. Android demande
d'autoriser l'installation depuis cette source. Il faut Android 8 ou plus récent.

## Développer

| Dossier | Contenu |
| --- | --- |
| `web/` | Les écrans et toute la logique, en JavaScript sans dépendance ni compilation |
| `android/` | L'enveloppe Android, en Java sans dépendance : navigateur, alarmes, fichiers, mises à jour |
| `outils/` | La table des aliments et son générateur |
| `tests/` | Les essais |

```sh
npm install && npm test                    # essais
npx http-server web                        # voir les écrans dans un navigateur
cd android && ./gradlew assembleDebug      # APK d'essai, s'installe à côté du vrai (JDK 17+ et SDK Android)
```

`web/js/pont.js` rassemble tout ce que les écrans demandent à Android ; la réponse est dans la classe `Pont` de `PrincipaleActivity.java`.

Pour ajouter un aliment, compléter `outils/aliments.psv`, puis relancer `outils/construire_aliments.py` avec la table Ciqual.

## Sources et licences

- Valeurs nutritionnelles : Anses, [table Ciqual 2020](https://zenodo.org/records/4770600), licence CC BY 4.0. Ce sont des moyennes, pas un avis médical.
- Police : Atkinson Hyperlegible Next, du Braille Institute, conçue pour les personnes malvoyantes ([licence OFL](web/polices/LICENCE-OFL.txt)).
