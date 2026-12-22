package fr.popote.carnet;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.TextUtils;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONException;
import org.json.JSONObject;
import org.json.JSONTokener;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * La vraie page de l'autrice, telle quelle : ses publicités, ses liens, ses commentaires. C'est une
 * visite comme une autre. Rien n'est repris tant qu'on ne touche pas « Ajouter à mon carnet ».
 *
 * Cette page vient d'internet : elle n'a aucun accès au carnet ni aux fonctions du téléphone.
 */
public class PageActivity extends Activity {
    private WebView web;
    private TextView site;
    private Button ajouter;

    static void ouvrir(Activity depuis, String url, int demande) {
        Uri adresse = Uri.parse(url);
        if (!"https".equals(adresse.getScheme()) && !"http".equals(adresse.getScheme())) return;
        depuis.startActivityForResult(new Intent(depuis, PageActivity.class).setData(adresse), demande);
    }

    static File fichierPage(Context contexte) {
        return new File(contexte.getCacheDir(), "page.json");
    }

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        LinearLayout racine = new LinearLayout(this);
        racine.setOrientation(LinearLayout.VERTICAL);

        ProgressBar progres = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        web = new WebView(this);
        ajouter = new Button(this);
        ajouter.setText(R.string.ajouter);
        ajouter.setTextSize(18);
        ajouter.setAllCaps(false);
        ajouter.setTypeface(Typeface.DEFAULT_BOLD);
        ajouter.setTextColor(getColor(R.color.sur_bleu));
        ajouter.setBackgroundTintList(getColorStateList(R.color.bleu));
        ajouter.setOnClickListener(v -> prendre());
        LinearLayout.LayoutParams bas = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(64));
        bas.setMargins(dp(12), dp(6), dp(12), dp(6));

        racine.addView(barre(), new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(56)));
        racine.addView(progres, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(4)));
        racine.addView(web, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1));
        racine.addView(ajouter, bas);
        setContentView(racine);
        Habillage.appliquer(this, racine);

        regler(progres);
        String adresse = etat == null ? null : etat.getString("adresse");
        web.loadUrl(adresse != null ? adresse : enHttps(getIntent().getData()));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::retour);
        }
    }

    private View barre() {
        LinearLayout barre = new LinearLayout(this);
        barre.setGravity(Gravity.CENTER_VERTICAL);
        site = new TextView(this);
        site.setTextSize(17);
        site.setTypeface(Typeface.DEFAULT_BOLD);
        site.setTextColor(getColor(R.color.encre));
        site.setSingleLine();
        site.setEllipsize(TextUtils.TruncateAt.START);
        barre.addView(bouton("✕", R.string.fermer, v -> finish()));
        barre.addView(site, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));
        barre.addView(bouton("↗", R.string.navigateur, v -> ouvrirAilleurs(Uri.parse(adresse()))));
        return barre;
    }

    private View bouton(String signe, int description, View.OnClickListener action) {
        TextView bouton = new TextView(this);
        bouton.setText(signe);
        bouton.setTextSize(24);
        bouton.setGravity(Gravity.CENTER);
        bouton.setTextColor(getColor(R.color.encre));
        bouton.setContentDescription(getString(description));
        bouton.setTooltipText(getString(description));
        bouton.setLayoutParams(new LinearLayout.LayoutParams(dp(56), dp(56)));
        bouton.setOnClickListener(action);
        return bouton;
    }

    private int dp(int taille) {
        return Math.round(taille * getResources().getDisplayMetrics().density);
    }

    @SuppressLint("SetJavaScriptEnabled") // c'est un navigateur : les sites en ont besoin
    private void regler(ProgressBar progres) {
        WebSettings reglages = web.getSettings();
        reglages.setJavaScriptEnabled(true);
        reglages.setDomStorageEnabled(true);
        reglages.setAllowFileAccess(false);
        reglages.setAllowContentAccess(false);
        reglages.setBuiltInZoomControls(true);
        reglages.setDisplayZoomControls(false);
        // Les publicités, qui font vivre les blogs, comptent sur ces cookies.
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        web.setDownloadListener((url, agent, disposition, type, taille) -> ouvrirAilleurs(Uri.parse(url)));
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView vue, int avancement) {
                progres.setProgress(avancement);
                progres.setVisibility(avancement < 100 ? View.VISIBLE : View.INVISIBLE);
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView vue, WebResourceRequest demande) {
                Uri adresse = demande.getUrl();
                String protocole = String.valueOf(adresse.getScheme());
                switch (protocole) {
                    case "https":
                        return false;
                    case "http":
                        if (demande.isForMainFrame()) vue.loadUrl(enHttps(adresse));
                        return true;
                    case "mailto":
                    case "tel":
                        if (demande.hasGesture()) ouvrirAilleurs(adresse);
                        return true;
                    default: // une page n'a pas à ouvrir d'autres applis toute seule
                        return true;
                }
            }

            @Override
            public void onPageStarted(WebView vue, String url, Bitmap icone) {
                afficherSite(url);
            }

            @Override
            public boolean onRenderProcessGone(WebView vue, RenderProcessGoneDetail detail) {
                finish();
                return true;
            }
        });
    }

    private static String enHttps(Uri adresse) {
        return "http".equals(adresse.getScheme()) ? adresse.buildUpon().scheme("https").build().toString() : adresse.toString();
    }

    private void afficherSite(String url) {
        String hote = Uri.parse(url).getHost();
        site.setText(hote == null ? "" : hote.replaceFirst("^(www|m)\\.", ""));
    }

    private String adresse() {
        return web.getUrl() != null ? web.getUrl() : enHttps(getIntent().getData());
    }

    private void ouvrirAilleurs(Uri adresse) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, adresse));
        } catch (ActivityNotFoundException absent) {
            Log.w("Popote", "Aucune appli pour ouvrir cette adresse", absent);
        }
    }

    /** Rapporte au carnet la page telle qu'elle est à l'écran. Le tri se fait dans web/js/extraction.js. */
    private void prendre() {
        ajouter.setEnabled(false);
        String url = adresse();
        web.evaluateJavascript("document.documentElement.outerHTML", resultat -> {
            try (FileOutputStream sortie = new FileOutputStream(fichierPage(this))) {
                Object html = new JSONTokener(resultat).nextValue();
                if (!(html instanceof String)) throw new JSONException("page vide");
                sortie.write(new JSONObject().put("html", html).put("url", url).toString().getBytes(StandardCharsets.UTF_8));
            } catch (IOException | JSONException erreur) {
                Log.w("Popote", "Page illisible", erreur);
                Toast.makeText(this, R.string.page_illisible, Toast.LENGTH_LONG).show();
                ajouter.setEnabled(true);
                return;
            }
            setResult(RESULT_OK);
            finish();
        });
    }

    @Override
    protected void onSaveInstanceState(Bundle etat) {
        super.onSaveInstanceState(etat);
        etat.putString("adresse", web.getUrl());
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        ((ViewGroup) web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    @SuppressLint("GestureBackNavigation") // seulement avant Android 13 : après, voir registerOnBackInvokedCallback
    public void onBackPressed() {
        retour();
    }

    private void retour() {
        if (web.canGoBack()) web.goBack();
        else finish();
    }
}
