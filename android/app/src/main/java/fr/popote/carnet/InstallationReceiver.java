package fr.popote.carnet;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.util.Log;

/** Suites d'une mise à jour : confirmation demandée par Android, échec, ou réussite. */
public class InstallationReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context contexte, Intent signal) {
        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(signal.getAction())) {
            inviterARouvrir(contexte);
            return;
        }
        int etat = signal.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        switch (etat) {
            case PackageInstaller.STATUS_PENDING_USER_ACTION:
                @SuppressWarnings("deprecation") // la nouvelle forme demande Android 13
                Intent confirmation = signal.getParcelableExtra(Intent.EXTRA_INTENT);
                if (confirmation == null) break;
                MiseAJour.aConfirmer = true;
                contexte.startActivity(confirmation.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                break;
            case PackageInstaller.STATUS_SUCCESS:
                break; // Android referme l'appli ; la suite est dans inviterARouvrir
            case PackageInstaller.STATUS_FAILURE_ABORTED:
                MiseAJour.echec("Mise à jour annulée. Elle sera proposée à nouveau.");
                break;
            default:
                Log.w("Popote", "Installation refusée : " + signal.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
                MiseAJour.echec("Android a refusé la mise à jour (code " + etat + ").");
        }
    }

    /** Android ferme l'appli pour la remplacer : sans ce message, on croirait à une panne. */
    private void inviterARouvrir(Context contexte) {
        NotificationManager notifications = contexte.getSystemService(NotificationManager.class);
        notifications.createNotificationChannel(new NotificationChannel("majs",
                contexte.getString(R.string.canal_majs), NotificationManager.IMPORTANCE_HIGH));
        notifications.notify("maj", 2, new Notification.Builder(contexte, "majs")
                .setSmallIcon(R.drawable.icone_minuteur)
                .setColor(contexte.getColor(R.color.bleu))
                .setContentTitle(contexte.getString(R.string.maj_faite))
                .setContentText(contexte.getString(R.string.rouvrir))
                .setContentIntent(Minuteurs.ouvrirAppli(contexte))
                .setAutoCancel(true).build());
    }
}
