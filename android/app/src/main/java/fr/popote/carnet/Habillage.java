package fr.popote.carnet;

import android.app.Activity;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.os.Build;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;

/** Place le contenu entre les barres du téléphone, au-dessus du clavier, avec des icônes lisibles de jour comme de nuit. */
final class Habillage {
    private Habillage() { }

    @SuppressWarnings("deprecation") // seule façon de faire avant Android 11
    static void appliquer(Activity activite, View racine) {
        Window fenetre = activite.getWindow();
        boolean nuit = (activite.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
        racine.setBackgroundColor(activite.getColor(R.color.feuille));
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
            fenetre.setStatusBarColor(activite.getColor(R.color.feuille));
            fenetre.setNavigationBarColor(activite.getColor(R.color.feuille));
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            fenetre.getDecorView().setSystemUiVisibility(nuit ? 0
                    : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
            return;
        }
        fenetre.setDecorFitsSystemWindows(false);
        int clair = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
        WindowInsetsController controle = fenetre.getDecorView().getWindowInsetsController();
        if (controle != null) controle.setSystemBarsAppearance(nuit ? 0 : clair, clair);
        racine.setOnApplyWindowInsetsListener((vue, marges) -> {
            Insets m = marges.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            vue.setPadding(m.left, m.top, m.right, m.bottom);
            return WindowInsets.CONSUMED;
        });
        racine.requestApplyInsets();
    }
}
