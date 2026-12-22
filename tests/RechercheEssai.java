package fr.popote.carnet;

/** Lancé par tests/drive.test.js. */
public class RechercheEssai {
    static final String MAGASIN = "https://fd3-courses.leclercdrive.fr/magasin-066201-Outreau";
    static final String MODELE = MAGASIN + "/recherche.aspx?TexteRecherche={mots}";

    public static void main(String[] args) {
        verifier(MODELE, Recherche.chezLeclerc(MAGASIN + ".aspx"));
        verifier(MODELE, Recherche.chezLeclerc(MAGASIN + ".aspx?tuile=1"));
        verifier(MODELE, Recherche.chezLeclerc(MAGASIN + "/rayon-316831-Fruits.aspx"));
        verifier(MODELE, Recherche.chezLeclerc(MAGASIN + "/recherche.aspx?TexteRecherche=lait"));
        verifier(null, Recherche.chezLeclerc("https://www.leclercdrive.fr/"));
        verifier(null, Recherche.chezLeclerc("https://www.leclercdrive.fr.exemple.fr/magasin-1-Faux/"));
        verifier(null, Recherche.chezLeclerc("https://exemple.fr/?u=https://fd3-courses.leclercdrive.fr/magasin-1-Faux/"));
        verifier(null, Recherche.chezLeclerc("http://fd3-courses.leclercdrive.fr/magasin-1-Faux/"));

        verifier(MAGASIN + "/recherche.aspx?TexteRecherche=cr%C3%A8me%20%26%20caf%C3%A9", Recherche.adresse(MODELE, "crème & café"));

        String nouveau = "https://fd3-courses.leclercdrive.fr/m/066201/trouver?page=1&mots=petits+pois%20&tri=prix#haut";
        verifier("https://fd3-courses.leclercdrive.fr/m/066201/trouver?mots={mots}", Recherche.apprendre(nouveau, "Petits pois"));
        verifier("https://www.leclercdrive.fr/066201/recherche/{mots}", Recherche.apprendre("https://www.leclercdrive.fr/066201/recherche/p%C3%A2te-brisee", "pâte brisée"));
        verifier(null, Recherche.apprendre("https://www.leclercdrive.fr/rayon/carottes", "carottes"));
        verifier(null, Recherche.apprendre(nouveau, "carottes"));
        verifier(null, Recherche.apprendre("https://exemple.fr/recherche?q=carottes", "carottes"));
        verifier(null, Recherche.apprendre("https://www.leclercdrive.fr/?a=%zz&b", "carottes"));
        System.out.println("bon");
    }

    static void verifier(String attendu, String obtenu) {
        if (attendu == null ? obtenu != null : !attendu.equals(obtenu)) {
            throw new AssertionError("attendu : " + attendu + "\nobtenu : " + obtenu);
        }
    }
}
