package fr.popote.carnet;

import java.net.URLDecoder;
import java.net.URLEncoder;
import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Où un drive range sa recherche. Popote ne lit pas les pages : elle regarde seulement l'adresse affichée.
 * Le format de Leclerc est connu ; s'il change un jour, une recherche faite à la main sur le site suffit à l'apprendre.
 *
 * Un modèle est une adresse où {mots} tient la place de ce qu'on cherche. (Aucune dépendance à Android : voir tests/.)
 */
final class Recherche {
    static final String MOTS = "{mots}";
    /** Exemple : https://fd3-courses.leclercdrive.fr/magasin-066201-Outreau/… ou …-Outreau.aspx */
    private static final Pattern MAGASIN_LECLERC = Pattern.compile("^(https://[a-z0-9-]*courses\\.leclercdrive\\.fr/magasin-[^/?#]+?)(?:\\.aspx)?(?:[/?#].*)?$", Pattern.CASE_INSENSITIVE);

    private Recherche() { }

    static String adresse(String modele, String mots) {
        return modele.replace(MOTS, coder(mots));
    }

    /** Le magasin Leclerc que l'on est en train de visiter : le modèle de sa recherche, ou null. */
    static String chezLeclerc(String url) {
        Matcher m = MAGASIN_LECLERC.matcher(url);
        return m.matches() ? m.group(1) + "/recherche.aspx?TexteRecherche=" + MOTS : null;
    }

    /** Si cette adresse du site de Leclerc est le résultat d'une recherche de ces mots, son modèle ; sinon null. */
    static String apprendre(String url, String mots) {
        String cherche = simplifier(mots);
        Matcher m = Pattern.compile("^https://(?:[a-z0-9-]+\\.)*leclercdrive\\.fr/[^?#]*", Pattern.CASE_INSENSITIVE).matcher(url);
        if (cherche.isEmpty() || !m.find()) return null;
        String chemin = m.group();
        String reste = url.substring(m.end());
        if (reste.startsWith("?")) {
            for (String morceau : reste.substring(1).split("#")[0].split("&")) {
                int egal = morceau.indexOf('=');
                if (egal > 0 && simplifier(decoder(morceau.substring(egal + 1))).equals(cherche)) {
                    return chemin + "?" + morceau.substring(0, egal + 1) + MOTS;
                }
            }
        }
        int barre = chemin.lastIndexOf('/');
        boolean dossierDeRecherche = chemin.substring(0, barre).matches("(?i).*/(?:recherche|search)");
        return dossierDeRecherche && simplifier(decoder(chemin.substring(barre + 1))).equals(cherche) ? chemin.substring(0, barre + 1) + MOTS : null;
    }

    private static String coder(String mots) {
        try {
            return URLEncoder.encode(mots, "UTF-8").replace("+", "%20");
        } catch (java.io.UnsupportedEncodingException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    private static String decoder(String texte) {
        try {
            return URLDecoder.decode(texte, "UTF-8");
        } catch (java.io.UnsupportedEncodingException | IllegalArgumentException malEcrit) {
            return texte;
        }
    }

    private static String simplifier(String texte) {
        return Normalizer.normalize(texte, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT).replace("œ", "oe").replaceAll("[^a-z0-9]+", " ").trim();
    }
}
