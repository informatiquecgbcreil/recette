package fr.popote.carnet;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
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
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;

/**
 * Un vrai site, tel quel, avec une barre en haut et ce que Popote ajoute en bas.
 *
 * Ces pages viennent d'internet : elles n'ont aucun accès au carnet ni aux fonctions du téléphone.
 */
abstract class SiteActivity extends Activity {
    protected WebView web;
    protected LinearLayout racine;
    private TextView site;

    /** À appeler dans onCreate. bas : ce que Popote ajoute sous la page. */
    protected void installer(Bundle etat, View bas, LinearLayout.LayoutParams place) {
        racine = new LinearLayout(this);
        racine.setOrientation(LinearLayout.VERTICAL);
        ProgressBar progres = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        web = new WebView(this);
        racine.addView(barre(), new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(56)));
        racine.addView(progres, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(4)));
        racine.addView(web, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1));
        racine.addView(bas, place);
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

    /** L'adresse affichée a changé. */
    protected void surAdresse(String url) { }

    /** Le site a répondu par une erreur (404…) pour la page elle-même. */
    protected void surErreur(String url, int code) { }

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

    protected View bouton(String signe, int description, View.OnClickListener action) {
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

    protected Button grosBouton(int texte, boolean principal, View.OnClickListener action) {
        Button bouton = new Button(this);
        bouton.setText(texte);
        bouton.setTextSize(18);
        bouton.setAllCaps(false);
        bouton.setTypeface(Typeface.DEFAULT_BOLD);
        bouton.setTextColor(getColor(principal ? R.color.sur_bleu : R.color.encre));
        bouton.setBackgroundTintList(getColorStateList(principal ? R.color.bleu : R.color.fond));
        bouton.setOnClickListener(action);
        return bouton;
    }

    protected int dp(int taille) {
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
        // Les publicités, qui font vivre les blogs, et les paniers des drives comptent sur ces cookies.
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
            public void doUpdateVisitedHistory(WebView vue, String url, boolean rechargement) {
                afficherSite(url);
                surAdresse(url);
            }

            @Override
            public void onReceivedHttpError(WebView vue, WebResourceRequest demande, WebResourceResponse reponse) {
                if (demande.isForMainFrame()) surErreur(demande.getUrl().toString(), reponse.getStatusCode());
            }

            @Override
            public boolean onRenderProcessGone(WebView vue, RenderProcessGoneDetail detail) {
                finish();
                return true;
            }
        });
    }

    protected static String enHttps(Uri adresse) {
        return "http".equals(adresse.getScheme()) ? adresse.buildUpon().scheme("https").build().toString() : adresse.toString();
    }

    private void afficherSite(String url) {
        String hote = Uri.parse(url).getHost();
        site.setText(hote == null ? "" : hote.replaceFirst("^(www|m)\\.", ""));
    }

    protected String adresse() {
        return web.getUrl() != null ? web.getUrl() : enHttps(getIntent().getData());
    }

    private void ouvrirAilleurs(Uri adresse) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, adresse));
        } catch (ActivityNotFoundException absent) {
            Log.w("Popote", "Aucune appli pour ouvrir cette adresse", absent);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle etat) {
        super.onSaveInstanceState(etat);
        etat.putString("adresse", web.getUrl());
    }

    @Override
    protected void onPause() {
        web.onPause();
        CookieManager.getInstance().flush(); // panier et magasin choisis survivent à la fermeture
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
