"""Fabrique web/js/aliments-data.js à partir de outils/aliments.psv et de la table Ciqual.

Usage :
    pip install xlrd
    python outils/construire_aliments.py "Table Ciqual 2020_FR_2020 07 07.xls"

La table (Anses, licence CC-BY 4.0) se télécharge sur https://zenodo.org/records/4770600
"""

import json
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
REFERENTIEL = RACINE / "outils" / "aliments.psv"
SORTIE = RACINE / "web" / "js" / "aliments-data.js"
RAYONS = {"legumes", "viande", "frais", "sale", "sucre", "pain", "boisson"}

COLONNES = {
    "code": "alim_code",
    "nom": "alim_nom_fr",
    "kcal": "Energie, Règlement UE N° 1169/2011 (kcal/100 g)",
    "proteines": "Protéines, N x facteur de Jones (g/100 g)",
    "glucides": "Glucides (g/100 g)",
    "lipides": "Lipides (g/100 g)",
    "fibres": "Fibres alimentaires (g/100 g)",
    "alcool": "Alcool (g/100 g)",
    "sel": "Sel chlorure de sodium (g/100 g)",
}


def nombre(valeur):
    """'12,3' -> 12.3 ; 'traces' et '< 0,5' -> 0 ; '-' ou vide -> None (donnée absente)."""
    texte = str(valeur).strip().replace(",", ".")
    if texte in ("", "-"):
        return None
    if texte == "traces" or texte.startswith("<"):
        return 0.0
    return float(texte)


def lire_ciqual(chemin):
    import xlrd

    feuille = xlrd.open_workbook(chemin).sheet_by_index(0)
    entetes = feuille.row_values(0)
    index = {cle: entetes.index(titre) for cle, titre in COLONNES.items()}
    aliments = {}
    for ligne in range(1, feuille.nrows):
        v = feuille.row_values(ligne)
        a = {cle: nombre(v[i]) for cle, i in index.items() if cle not in ("code", "nom")}
        a["nom"] = str(v[index["nom"]]).strip()
        if a["kcal"] is None:
            # Facteurs du règlement UE 1169/2011, comme le fait Ciqual quand elle publie une valeur.
            a["kcal"] = (
                4 * (a["proteines"] or 0)
                + 4 * (a["glucides"] or 0)
                + 9 * (a["lipides"] or 0)
                + 2 * (a["fibres"] or 0)
                + 7 * (a["alcool"] or 0)
            )
            a["calcule"] = True
        aliments[str(int(float(v[index["code"]])))] = a
    return aliments


def lire_referentiel():
    vus = set()
    for numero, ligne in enumerate(REFERENTIEL.read_text(encoding="utf-8").splitlines(), 1):
        if not ligne.strip() or ligne.startswith("#"):
            continue
        champs = [c.strip() for c in ligne.split("|")]
        if len(champs) != 8:
            sys.exit(f"Ligne {numero} : 8 colonnes attendues, {len(champs)} trouvées")
        ident, nom, rayon, code, densite, piece, unites, mots = champs
        if ident in vus:
            sys.exit(f"Ligne {numero} : identifiant « {ident} » en double")
        if rayon not in RAYONS:
            sys.exit(f"Ligne {numero} : rayon « {rayon} » inconnu")
        vus.add(ident)
        yield {
            "id": ident,
            "nom": nom,
            "rayon": rayon,
            "code": None if code == "-" else code,
            "densite": float(densite),
            "piece": float(piece) if piece else None,
            "unites": {u: float(p) for u, p in (x.split("=") for x in unites.split(",") if x)},
            "mots": [m.strip() for m in mots.split(",") if m.strip()],
        }


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    ciqual = lire_ciqual(sys.argv[1])
    lignes = []
    for a in lire_referentiel():
        code = a.pop("code")
        if code:
            parts = [(x.split("*")[0], float((x.split("*") + ["1"])[1])) for x in code.split("+")]
            for c, _ in parts:
                if c not in ciqual:
                    sys.exit(f"{a['id']} : code Ciqual {c} introuvable")
            a["ciqual"] = {"code": code, "nom": " + ".join(ciqual[c]["nom"] for c, _ in parts)}
            somme = lambda cle: sum((ciqual[c][cle] or 0) * part for c, part in parts)
            a["pour100g"] = {
                "kcal": round(somme("kcal")),
                **{k: round(somme(k), 1) for k in ("proteines", "glucides", "lipides")},
                "sel": round(somme("sel"), 2),
            }
        lignes.append("  " + json.dumps(a, ensure_ascii=False))
    SORTIE.write_text(
        "// Fichier généré par outils/construire_aliments.py : ne pas modifier à la main.\n"
        "// Valeurs nutritionnelles : Anses, table Ciqual 2020 (CC-BY 4.0).\n"
        "export const ALIMENTS = [\n" + ",\n".join(lignes) + ",\n];\n",
        encoding="utf-8",
    )
    print(f"{len(lignes)} ingrédients écrits dans {SORTIE.relative_to(RACINE)}")


if __name__ == "__main__":
    main()
