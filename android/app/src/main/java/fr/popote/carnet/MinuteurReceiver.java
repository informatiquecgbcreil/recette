package fr.popote.carnet;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;

/** L'heure d'un minuteur est arrivée, ou « Arrêter » a été touché dans la notification. */
public class MinuteurReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context contexte, Intent signal) {
        if (signal.getData() == null) return;
        String id = signal.getData().getSchemeSpecificPart();
        if (Minuteurs.SONNER.equals(signal.getAction())) {
            Minuteurs.sonner(contexte, id, signal.getStringExtra("libelle"));
            return;
        }
        Minuteurs.annuler(contexte, id);
        if (PrincipaleActivity.active != null) {
            PrincipaleActivity.prevenir("minuteur", JSONObject.quote(id));
            return;
        }
        try {
            Fichiers.oublierMinuteur(contexte, id);
        } catch (IOException | JSONException erreur) {
            Log.w("Popote", "Minuteur non effacé", erreur);
        }
    }
}
