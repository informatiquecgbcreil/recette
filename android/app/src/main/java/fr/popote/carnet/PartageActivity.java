package fr.popote.carnet;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/**
 * Reçoit le « Partager » des autres applis et le transmet à l'unique écran de Popote.
 * Sans ce relais, Android ouvrirait un second Popote à l'intérieur du navigateur, et chacun
 * enregistrerait sa propre version du carnet.
 */
public class PartageActivity extends Activity {
    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        if (Intent.ACTION_SEND.equals(getIntent().getAction())) {
            startActivity(new Intent(this, PrincipaleActivity.class).setAction(Intent.ACTION_SEND)
                    .putExtra(Intent.EXTRA_TEXT, getIntent().getCharSequenceExtra(Intent.EXTRA_TEXT))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP));
        }
        finish();
    }
}
