package fr.popote.carnet;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.Toast;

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
 */
public class PageActivity extends SiteActivity {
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
        ajouter = grosBouton(R.string.ajouter, true, v -> prendre());
        LinearLayout.LayoutParams bas = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(64));
        bas.setMargins(dp(12), dp(6), dp(12), dp(6));
        installer(etat, ajouter, bas);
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
}
