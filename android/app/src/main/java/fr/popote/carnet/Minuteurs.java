package fr.popote.carnet;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;

/** Sonneries des minuteurs, confiées au réveil d'Android : elles sonnent même téléphone verrouillé ou appli fermée. */
final class Minuteurs {
    static final String SONNER = "fr.popote.SONNER";
    static final String ARRETER = "fr.popote.ARRETER";
    private static final String CANAL = "minuteurs";
    private static final long SILENCE_APRES = 10 * 60 * 1000L;

    private Minuteurs() { }

    private static PendingIntent signal(Context contexte, String action, String id, String libelle) {
        Intent intention = new Intent(contexte, MinuteurReceiver.class).setAction(action)
                .setData(Uri.fromParts("minuteur", id, null)).putExtra("libelle", libelle);
        return PendingIntent.getBroadcast(contexte, 0, intention,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static PendingIntent ouvrirAppli(Context contexte) {
        return PendingIntent.getActivity(contexte, 0,
                new Intent(contexte, PrincipaleActivity.class).setAction(Intent.ACTION_MAIN)
                        .addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                PendingIntent.FLAG_IMMUTABLE);
    }

    static void programmer(Context contexte, String id, long fin, String libelle) {
        AlarmManager reveil = contexte.getSystemService(AlarmManager.class);
        PendingIntent sonnerie = signal(contexte, SONNER, id, libelle);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !reveil.canScheduleExactAlarms()) {
            reveil.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fin, sonnerie);
        } else {
            reveil.setAlarmClock(new AlarmManager.AlarmClockInfo(fin, ouvrirAppli(contexte)), sonnerie);
        }
    }

    static void annuler(Context contexte, String id) {
        contexte.getSystemService(AlarmManager.class).cancel(signal(contexte, SONNER, id, null));
        contexte.getSystemService(NotificationManager.class).cancel(id, 1);
    }

    static boolean peutSonner(Context contexte) {
        NotificationManager notifications = contexte.getSystemService(NotificationManager.class);
        return notifications.areNotificationsEnabled()
                && canal(contexte, notifications).getImportance() >= NotificationManager.IMPORTANCE_DEFAULT;
    }

    private static NotificationChannel canal(Context contexte, NotificationManager notifications) {
        NotificationChannel canal = new NotificationChannel(CANAL,
                contexte.getString(R.string.canal_minuteurs), NotificationManager.IMPORTANCE_HIGH);
        canal.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        canal.enableVibration(true);
        canal.setVibrationPattern(new long[] {0, 500, 300, 500});
        canal.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        notifications.createNotificationChannel(canal); // sans effet s'il existe déjà
        return notifications.getNotificationChannel(CANAL);
    }

    static void sonner(Context contexte, String id, String libelle) {
        NotificationManager notifications = contexte.getSystemService(NotificationManager.class);
        canal(contexte, notifications);
        PendingIntent arreter = signal(contexte, ARRETER, id, null);
        Notification notification = new Notification.Builder(contexte, CANAL)
                .setSmallIcon(R.drawable.icone_minuteur)
                .setColor(contexte.getColor(R.color.bleu))
                .setContentTitle(contexte.getString(R.string.minuteur_fini))
                .setContentText(libelle)
                .setCategory(Notification.CATEGORY_ALARM)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setTimeoutAfter(SILENCE_APRES)
                .setContentIntent(ouvrirAppli(contexte))
                .setDeleteIntent(arreter)
                .addAction(new Notification.Action.Builder(null, contexte.getString(R.string.arreter), arreter).build())
                .build();
        notification.flags |= Notification.FLAG_INSISTENT; // la sonnerie se répète jusqu'à ce qu'on l'arrête
        notifications.notify(id, 1, notification);
    }
}
