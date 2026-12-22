package fr.popote.carnet;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;

/**
 * Affiche les écrans de Popote (dossier web/, embarqué dans l'APK) et leur prête ce qu'une page web
 * n'a pas : fichiers, alarmes, écran allumé, mises à jour.
 */
public class PrincipaleActivity extends Activity {
    private static final String TAG = "Popote";
    private static final String HOTE = "appassets.androidplatform.net";
    private static final String ACCUEIL = "https://" + HOTE + "/index.html";
    private static final int PAGE = 1;
    private static final int EXPORT = 2;
    private static final int IMPORT = 3;
    private static final int DRIVE = 4;
    private static final long ENTRE_DEUX_VERIFICATIONS = 6 * 3600 * 1000L;

    /** L'écran en cours, s'il y en a un (oublié dans onDestroy). À n'utiliser que depuis le fil principal. */
    @SuppressLint("StaticFieldLeak")
    static PrincipaleActivity active;
    private static long derniereVerification;

    private FrameLayout racine;
    private WebView web;
    private boolean pret;
    private final List<String> enAttente = new ArrayList<>();
    private String aExporter;

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        if (etat == null && !isTaskRoot() && getIntent().hasCategory(Intent.CATEGORY_LAUNCHER)) {
            finish(); // déjà ouvert : Android va simplement ramener l'écran existant au premier plan
            return;
        }
        active = this;
        racine = new FrameLayout(this);
        setContentView(racine);
        Habillage.appliquer(this, racine);
        String adresse = etat == null ? null : etat.getString("adresse");
        ouvrirEcrans(adresse != null && adresse.startsWith(ACCUEIL) ? adresse : ACCUEIL);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::retour);
        }
        if (etat == null) recevoirPartage(getIntent());
    }

    @SuppressLint("SetJavaScriptEnabled") // seules nos propres pages s'affichent ici
    private void ouvrirEcrans(String adresse) {
        pret = false;
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fond));
        WebSettings reglages = web.getSettings();
        reglages.setJavaScriptEnabled(true);
        reglages.setAllowFileAccess(false);
        reglages.setAllowContentAccess(false);
        reglages.setMediaPlaybackRequiresUserGesture(false);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new Ecrans());
        web.addJavascriptInterface(new Pont(), "PopoteNatif");
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        racine.addView(web);
        web.loadUrl(adresse);
    }

    @Override
    protected void onSaveInstanceState(Bundle etat) {
        super.onSaveInstanceState(etat);
        if (web != null) etat.putString("adresse", web.getUrl());
    }

    @Override
    protected void onStart() {
        super.onStart();
        if (!BuildConfig.DEBUG && System.currentTimeMillis() - derniereVerification > ENTRE_DEUX_VERIFICATIONS) {
            derniereVerification = System.currentTimeMillis();
            MiseAJour.chercher(false);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        MiseAJour.reprendre();
    }

    @Override
    public void onConfigurationChanged(Configuration nouvelle) {
        super.onConfigurationChanged(nouvelle);
        Habillage.appliquer(this, racine);
    }

    @Override
    protected void onDestroy() {
        if (active == this) active = null;
        if (web != null) {
            racine.removeAllViews();
            web.destroy();
        }
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    @SuppressLint("GestureBackNavigation") // seulement avant Android 13 : après, voir registerOnBackInvokedCallback
    public void onBackPressed() {
        retour();
    }

    private void retour() {
        web.evaluateJavascript("globalThis.popote ? popote.retour() : false", gere -> {
            if (!"true".equals(gere)) moveTaskToBack(true);
        });
    }

    // --- Vers les écrans ---

    /** Envoie un événement à popote.recevoir(type, donnees). donnees est du JSON. */
    void envoyer(String type, String donnees) {
        String appel = "popote.recevoir(" + JSONObject.quote(type) + "," + donnees + ")";
        if (pret) web.evaluateJavascript(appel, null);
        else enAttente.add(appel);
    }

    /** Pareil, depuis n'importe où : ne fait rien si l'écran n'est plus là. */
    static void prevenir(String type, String donnees) {
        if (active != null) active.envoyer(type, donnees);
    }

    // --- Depuis d'autres applis ---

    @Override
    protected void onNewIntent(Intent demande) {
        super.onNewIntent(demande);
        setIntent(demande);
        recevoirPartage(demande);
    }

    private void recevoirPartage(Intent demande) {
        boolean dejaVu = (demande.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (dejaVu || !Intent.ACTION_SEND.equals(demande.getAction())) return;
        CharSequence texte = demande.getCharSequenceExtra(Intent.EXTRA_TEXT);
        if (texte != null) envoyer("partage", JSONObject.quote(texte.toString()));
    }

    @Override
    protected void onActivityResult(int demande, int resultat, Intent donnees) {
        super.onActivityResult(demande, resultat, donnees);
        if (demande == EXPORT) {
            String contenu = aExporter;
            aExporter = null;
            if (resultat == RESULT_OK && donnees != null) envoyer("exporte", String.valueOf(ecrireVers(donnees.getData(), contenu)));
            return;
        }
        if (demande == DRIVE) envoyer("drive", "null");
        if (resultat != RESULT_OK) return;
        if (demande == PAGE) envoyer("page", "null");
        if (demande == IMPORT && donnees != null) {
            String contenu = "";
            try (InputStream entree = getContentResolver().openInputStream(donnees.getData())) {
                contenu = new String(Fichiers.toutLire(entree), StandardCharsets.UTF_8);
            } catch (IOException | RuntimeException erreur) {
                Log.w(TAG, "Fichier illisible", erreur);
            }
            envoyer("import", JSONObject.quote(contenu)); // vide : l'écran dira que ce n'est pas une sauvegarde
        }
    }

    private boolean ecrireVers(Uri destination, String contenu) {
        if (destination == null || contenu == null) return false;
        try (OutputStream sortie = getContentResolver().openOutputStream(destination, "wt")) {
            sortie.write(contenu.getBytes(StandardCharsets.UTF_8));
            return true;
        } catch (IOException | RuntimeException erreur) {
            Log.w(TAG, "Sauvegarde impossible", erreur);
            return false;
        }
    }

    private void lancer(Intent intention, int demande) {
        try {
            startActivityForResult(intention, demande);
        } catch (ActivityNotFoundException absent) {
            Log.w(TAG, "Aucune appli pour cette action", absent);
        }
    }

    // --- Les fichiers de web/ ---

    private final class Ecrans extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView vue, WebResourceRequest demande) {
            Uri adresse = demande.getUrl();
            if (!HOTE.equals(adresse.getHost())) return null; // les photos viennent du site de l'autrice
            String chemin = String.valueOf(adresse.getPath()).substring(1);
            try {
                WebResourceResponse reponse = new WebResourceResponse(typeDe(chemin), "UTF-8", getAssets().open(chemin));
                reponse.setResponseHeaders(Map.of("Cache-Control", "no-store"));
                return reponse;
            } catch (IOException absent) {
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Absent",
                        Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView vue, WebResourceRequest demande) {
            if (HOTE.equals(demande.getUrl().getHost())) return false;
            PageActivity.ouvrir(PrincipaleActivity.this, demande.getUrl().toString(), PAGE);
            return true;
        }

        @Override
        public boolean onRenderProcessGone(WebView vue, RenderProcessGoneDetail detail) {
            // Android a repris la mémoire de l'écran : on le rouvre au même endroit.
            String adresse = vue.getUrl();
            racine.removeView(vue);
            vue.destroy();
            ouvrirEcrans(adresse != null && adresse.startsWith(ACCUEIL) ? adresse : ACCUEIL);
            return true;
        }
    }

    private static String typeDe(String chemin) {
        switch (chemin.substring(chemin.lastIndexOf('.') + 1)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "svg": return "image/svg+xml";
            case "woff2": return "font/woff2";
            default: return "text/plain";
        }
    }

    // --- Ce que les écrans peuvent demander (voir web/js/pont.js) ---

    @SuppressWarnings("unused") // appelé en JavaScript
    private final class Pont {
        @JavascriptInterface
        public String lire(String cle) throws IOException {
            return Fichiers.lire(PrincipaleActivity.this, cle);
        }

        @JavascriptInterface
        public boolean ecrire(String cle, String valeur) {
            try {
                Fichiers.ecrire(PrincipaleActivity.this, cle, valeur);
                return true;
            } catch (IOException erreur) {
                Log.e(TAG, "Enregistrement impossible", erreur);
                return false;
            }
        }

        @JavascriptInterface
        public void ouvrirPage(String url) {
            runOnUiThread(() -> PageActivity.ouvrir(PrincipaleActivity.this, url, PAGE));
        }

        /** articles : [{ cle, nom, mesure, mots }] */
        @JavascriptInterface
        public void ouvrirDrive(String articles) {
            runOnUiThread(() -> DriveActivity.ouvrir(PrincipaleActivity.this, articles, DRIVE));
        }

        /** La page rapportée par PageActivity, une seule fois. */
        @JavascriptInterface
        public String prendrePage() {
            File fichier = PageActivity.fichierPage(PrincipaleActivity.this);
            try (InputStream entree = new FileInputStream(fichier)) {
                return new String(Fichiers.toutLire(entree), StandardCharsets.UTF_8);
            } catch (IOException erreur) {
                return null;
            } finally {
                fichier.delete();
            }
        }

        @JavascriptInterface
        public void ecranAllume(boolean oui) {
            runOnUiThread(() -> {
                if (oui) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        @JavascriptInterface
        public void programmerMinuteur(String id, String fin, String libelle) {
            Minuteurs.programmer(PrincipaleActivity.this, id, Long.parseLong(fin), libelle);
        }

        @JavascriptInterface
        public void annulerMinuteur(String id) {
            Minuteurs.annuler(PrincipaleActivity.this, id);
        }

        @JavascriptInterface
        public void demanderNotifications() {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return;
            if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return;
            runOnUiThread(() -> requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, 0));
        }

        @JavascriptInterface
        public boolean notificationsPermises() {
            return Minuteurs.peutSonner(PrincipaleActivity.this);
        }

        @JavascriptInterface
        public void partager(String titre, String texte) {
            Intent envoi = new Intent(Intent.ACTION_SEND).setType("text/plain")
                    .putExtra(Intent.EXTRA_SUBJECT, titre).putExtra(Intent.EXTRA_TEXT, texte);
            Intent choix = Intent.createChooser(envoi, null).putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS,
                    new ComponentName[] {new ComponentName(PrincipaleActivity.this, PartageActivity.class)});
            runOnUiThread(() -> startActivity(choix));
        }

        @JavascriptInterface
        public void exporter(String nom, String contenu) {
            runOnUiThread(() -> {
                aExporter = contenu;
                lancer(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/json").putExtra(Intent.EXTRA_TITLE, nom), EXPORT);
            });
        }

        @JavascriptInterface
        public void importer() {
            // Certains gestionnaires de fichiers ne connaissent pas le type des .json : on ne filtre pas.
            runOnUiThread(() -> lancer(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), IMPORT));
        }

        @JavascriptInterface
        public String version() {
            return BuildConfig.VERSION_NAME;
        }

        @JavascriptInterface
        public void chercherMiseAJour(boolean manuel) {
            runOnUiThread(() -> MiseAJour.chercher(manuel));
        }

        @JavascriptInterface
        public void installerMiseAJour() {
            runOnUiThread(() -> MiseAJour.installer(PrincipaleActivity.this));
        }

        @JavascriptInterface
        public void pret() {
            runOnUiThread(() -> {
                pret = true;
                for (String appel : enAttente) web.evaluateJavascript(appel, null);
                enAttente.clear();
            });
        }
    }
}
