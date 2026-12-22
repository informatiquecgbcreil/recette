package fr.popote.carnet;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.TextUtils;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Set;

/**
 * Le site du drive, avec la liste de courses en dessous. Popote lance la recherche de chaque article ;
 * la personne choisit le produit, le met au panier et commande elle-même sur le site.
 *
 * Popote ne lit pas la page et n'appuie sur rien à la place de la personne. Elle regarde seulement l'adresse
 * affichée, pour savoir quel magasin est choisi.
 */
public class DriveActivity extends SiteActivity {
    private static final String ACCUEIL = "https://www.leclercdrive.fr/";

    private JSONArray articles;
    private final Set<String> pris = new HashSet<>();
    private final Set<String> passes = new HashSet<>();
    private int position;
    private boolean commence;
    private String modele;
    /** L'adresse de recherche habituelle ne répond plus : on attend une recherche faite à la main pour connaître la nouvelle. */
    private boolean aLaMain;

    private LinearLayout panneau;
    private LinearLayout choix;
    private TextView rang;
    private TextView nom;
    private Button passer;
    private Button prendre;

    static void ouvrir(Activity depuis, String articles, int demande) {
        depuis.startActivityForResult(new Intent(depuis, DriveActivity.class).putExtra("articles", articles), demande);
    }

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        try {
            articles = new JSONArray(getIntent().getStringExtra("articles"));
            String garde = Fichiers.lire(this, "drive");
            if (garde != null) modele = new JSONObject(garde).optString("modele", null);
        } catch (IOException | JSONException erreur) {
            Log.w("Popote", "Drive illisible", erreur);
            if (articles == null) articles = new JSONArray();
        }
        if (etat != null) {
            pris.addAll(etat.getStringArrayList("pris"));
            passes.addAll(etat.getStringArrayList("passes"));
            position = etat.getInt("position");
            commence = etat.getBoolean("commence");
        } else {
            commence = modele != null;
        }
        getIntent().setData(Uri.parse(commence && modele != null ? Recherche.adresse(modele, mots()) : ACCUEIL));
        installer(etat, construirePanneau(), new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        // Clavier ouvert, toute la place revient au site.
        web.addOnLayoutChangeListener((v, g, h, d, b, g2, h2, d2, b2) -> panneau.post(this::laisserLaPlaceAuClavier));
        afficher();
    }

    private View construirePanneau() {
        rang = new TextView(this);
        rang.setTextSize(15);
        rang.setTextColor(getColor(R.color.encre));
        nom = new TextView(this);
        nom.setTextSize(20);
        nom.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        nom.setTextColor(getColor(R.color.encre));
        nom.setMaxLines(4);
        nom.setEllipsize(TextUtils.TruncateAt.END);
        LinearLayout textes = new LinearLayout(this);
        textes.setOrientation(LinearLayout.VERTICAL);
        textes.addView(rang);
        textes.addView(nom);

        LinearLayout haut = new LinearLayout(this);
        haut.setGravity(Gravity.CENTER_VERTICAL);
        haut.addView(textes, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));
        haut.addView(grosBouton(R.string.drive_liste, false, v -> montrerLaListe()));

        passer = grosBouton(R.string.drive_passer, false, v -> passer());
        prendre = grosBouton(R.string.drive_au_panier, true, v -> avancer());
        choix = new LinearLayout(this);
        choix.addView(passer, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 2));
        choix.addView(prendre, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 3));
        passer.setMinHeight(dp(60));
        prendre.setMinHeight(dp(60));

        panneau = new LinearLayout(this);
        panneau.setOrientation(LinearLayout.VERTICAL);
        panneau.setPadding(dp(14), dp(8), dp(8), dp(6));
        panneau.addView(haut);
        panneau.addView(choix);

        View filet = new View(this);
        filet.setBackgroundColor(getColor(R.color.bleu));
        LinearLayout tout = new LinearLayout(this);
        tout.setOrientation(LinearLayout.VERTICAL);
        tout.addView(filet, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(2)));
        tout.addView(panneau);
        return tout;
    }

    // --- Ce qu'affiche le panneau ---

    private void afficher() {
        boolean fini = commence && position >= articles.length();
        passer.setVisibility(commence ? View.VISIBLE : View.GONE);
        if (!commence) {
            rang.setText(getString(R.string.drive_attente, articles.length()));
            nom.setText(modele == null ? R.string.drive_choisir : R.string.drive_trouve);
            prendre.setText(R.string.drive_commencer);
        } else if (fini) {
            int manque = articles.length() - pris.size();
            rang.setText(getString(R.string.drive_compte, pris.size(), articles.length()));
            nom.setText(R.string.drive_fini);
            passer.setText(R.string.drive_revoir);
            passer.setVisibility(manque > 0 ? View.VISIBLE : View.GONE);
            prendre.setText(R.string.drive_retour);
        } else {
            String mesure = article().optString("mesure");
            rang.setText(getString(R.string.drive_rang, position + 1, articles.length()));
            nom.setText(mesure.isEmpty() ? article().optString("nom") : article().optString("nom") + " : " + mesure);
            passer.setText(R.string.drive_passer);
            prendre.setText(pris.contains(cle(position)) ? R.string.drive_pas_pris : R.string.drive_au_panier);
        }
    }

    private void laisserLaPlaceAuClavier() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R || racine.getRootWindowInsets() == null) return;
        boolean clavier = racine.getRootWindowInsets().isVisible(WindowInsets.Type.ime());
        panneau.setVisibility(clavier ? View.GONE : View.VISIBLE);
    }

    // --- Avancer dans la liste ---

    private JSONObject article() {
        JSONObject article = articles.optJSONObject(position);
        return article == null ? new JSONObject() : article;
    }

    private String cle(int i) {
        return articles.optJSONObject(i).optString("cle");
    }

    private String mots() {
        return article().optString("mots", article().optString("nom"));
    }

    /** Le gros bouton : commencer, « C'est au panier », ou revenir à Popote. */
    private void avancer() {
        if (!commence) {
            commence = true;
            chercher();
        } else if (position >= articles.length()) {
            finish();
            return;
        } else if (pris.remove(cle(position))) {
            noter();
        } else {
            pris.add(cle(position));
            passes.remove(cle(position));
            noter();
            suivant();
        }
        afficher();
    }

    private void passer() {
        if (position >= articles.length()) {
            passes.clear();
            position = -1;
        } else {
            passes.add(cle(position));
        }
        suivant();
        afficher();
    }

    /** Le prochain article ni pris ni passé, en repartant du début de la liste s'il le faut. */
    private void suivant() {
        int n = articles.length();
        for (int pas = 1; pas <= n; pas++) {
            int i = Math.floorMod(position + pas, n);
            if (pris.contains(cle(i)) || passes.contains(cle(i))) continue;
            position = i;
            chercher();
            return;
        }
        position = n;
    }

    private void chercher() {
        if (position >= articles.length()) return;
        if (modele != null) {
            web.loadUrl(Recherche.adresse(modele, mots()));
            return;
        }
        getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText(mots(), mots()));
        Toast.makeText(this, getString(R.string.drive_copie, mots()), Toast.LENGTH_LONG).show();
    }

    private void montrerLaListe() {
        String[] lignes = new String[articles.length()];
        for (int i = 0; i < lignes.length; i++) {
            JSONObject a = articles.optJSONObject(i);
            String mesure = a.optString("mesure");
            lignes[i] = (pris.contains(cle(i)) ? "✓ " : passes.contains(cle(i)) ? "– " : "") + a.optString("nom") + (mesure.isEmpty() ? "" : " : " + mesure);
        }
        new AlertDialog.Builder(this).setTitle(getString(R.string.drive_compte, pris.size(), lignes.length))
                .setItems(lignes, (boite, i) -> {
                    commence = true;
                    position = i;
                    chercher();
                    afficher();
                })
                .setNeutralButton(R.string.drive_changer, (boite, b) -> {
                    commence = false;
                    aLaMain = false;
                    retenir(null);
                    web.loadUrl(ACCUEIL);
                    afficher();
                })
                .setNegativeButton(R.string.fermer, null).show();
    }

    // --- Le magasin ---

    @Override
    protected void surAdresse(String url) {
        String trouve = aLaMain ? Recherche.apprendre(url, mots()) : Recherche.chezLeclerc(url);
        if (trouve == null || trouve.equals(modele)) return;
        // Même magasin, recherche apprise à la main : on la garde.
        if (!aLaMain && modele != null && modele.startsWith(trouve.substring(0, trouve.lastIndexOf('/') + 1))) return;
        aLaMain = false;
        retenir(trouve);
        afficher();
    }

    /** L'adresse de recherche n'existe plus : on repasse à la main, le temps d'une recherche. */
    @Override
    protected void surErreur(String url, int code) {
        if (modele == null || (code != 404 && code != 410) || !url.equals(Recherche.adresse(modele, mots()))) return;
        aLaMain = true;
        retenir(null);
        chercher();
    }

    private void retenir(String nouveau) {
        modele = nouveau;
        ecrire("drive", nouveau == null ? "{}" : "{\"modele\":" + JSONObject.quote(nouveau) + "}");
    }

    /** Écrit tout de suite, au cas où l'appli serait fermée : la liste de courses se cochera à la prochaine ouverture. */
    private void noter() {
        ecrire("drivePris", new JSONArray(pris).toString());
    }

    private void ecrire(String cle, String contenu) {
        try {
            Fichiers.ecrire(this, cle, contenu);
        } catch (IOException erreur) {
            Log.e("Popote", "Enregistrement impossible", erreur);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle etat) {
        super.onSaveInstanceState(etat);
        etat.putStringArrayList("pris", new ArrayList<>(pris));
        etat.putStringArrayList("passes", new ArrayList<>(passes));
        etat.putInt("position", position);
        etat.putBoolean("commence", commence);
    }
}
