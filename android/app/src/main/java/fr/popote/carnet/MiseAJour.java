package fr.popote.carnet;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Popote se met à jour depuis les publications GitHub du projet. version.json annonce la dernière
 * version ; l'APK est vérifié (empreinte), puis confié à Android, qui n'accepte que notre signature.
 */
final class MiseAJour {
    private static final String TAG = "Popote";
    private static final ExecutorService EN_FOND = Executors.newSingleThreadExecutor();
    private static final Handler ECRAN = new Handler(Looper.getMainLooper());
    private static JSONObject disponible;
    /** Android affiche sa demande de confirmation. Fil principal seulement. */
    static boolean aConfirmer;

    private MiseAJour() { }

    /** Une recherche automatique qui échoue (hors connexion…) reste silencieuse. */
    static void chercher(boolean manuel) {
        EN_FOND.execute(() -> {
            try {
                JSONObject derniere = new JSONObject(new String(telecharger("version.json"), StandardCharsets.UTF_8));
                if (derniere.getInt("numero") > BuildConfig.VERSION_CODE) {
                    disponible = derniere;
                    proposer();
                } else if (manuel) {
                    prevenir("aJour", null, null, null);
                }
            } catch (IOException | JSONException erreur) {
                Log.i(TAG, "Pas de réponse sur les mises à jour : " + erreur);
                if (manuel) prevenir("erreur", null, null, null);
            }
        });
    }

    private static void proposer() {
        prevenir("disponible", disponible.optString("version"), disponible.optString("nouveautes"), null);
    }

    /** De retour dans l'appli : si la confirmation a été refermée sans réponse, on repropose. */
    static void reprendre() {
        if (!aConfirmer) return;
        aConfirmer = false;
        EN_FOND.execute(() -> {
            if (disponible != null) proposer();
        });
    }

    static void installer(Context contexte) {
        Context appli = contexte.getApplicationContext();
        EN_FOND.execute(() -> {
            if (disponible == null) return;
            try {
                byte[] apk = telecharger(disponible.getString("apk"));
                if (!empreinte(apk).equals(disponible.getString("sha256").toLowerCase(Locale.ROOT))) {
                    throw new IOException("Le fichier reçu est abîmé");
                }
                confier(appli, apk);
            } catch (IOException | JSONException | GeneralSecurityException | RuntimeException erreur) {
                Log.w(TAG, "Mise à jour impossible", erreur);
                echec("La mise à jour n’a pas pu être téléchargée. Réessayer plus tard, avec une bonne connexion.");
            }
        });
    }

    private static byte[] telecharger(String nom) throws IOException {
        HttpURLConnection lien = (HttpURLConnection) new URL(BuildConfig.ADRESSE_MISES_A_JOUR + nom).openConnection();
        lien.setConnectTimeout(15000);
        lien.setReadTimeout(30000);
        lien.setUseCaches(false);
        try {
            if (lien.getResponseCode() != 200) throw new IOException("Réponse " + lien.getResponseCode());
            try (InputStream entree = lien.getInputStream()) {
                return Fichiers.toutLire(entree);
            }
        } finally {
            lien.disconnect();
        }
    }

    private static String empreinte(byte[] contenu) throws GeneralSecurityException {
        StringBuilder texte = new StringBuilder();
        for (byte b : MessageDigest.getInstance("SHA-256").digest(contenu)) texte.append(String.format("%02x", b));
        return texte.toString();
    }

    private static void confier(Context appli, byte[] apk) throws IOException {
        PackageInstaller installeur = appli.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams demande =
                new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        demande.setAppPackageName(appli.getPackageName());
        demande.setSize(apk.length);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            // Android peut se passer de confirmation quand une appli se met elle-même à jour.
            demande.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        }
        int numero = installeur.createSession(demande);
        try (PackageInstaller.Session session = installeur.openSession(numero)) {
            try (OutputStream sortie = session.openWrite("popote.apk", 0, apk.length)) {
                sortie.write(apk);
                session.fsync(sortie);
            }
            int modifiable = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0;
            session.commit(PendingIntent.getBroadcast(appli, numero, new Intent(appli, InstallationReceiver.class),
                    PendingIntent.FLAG_UPDATE_CURRENT | modifiable).getIntentSender());
        } catch (IOException | RuntimeException erreur) {
            installeur.abandonSession(numero);
            throw erreur;
        }
    }

    static void echec(String message) {
        prevenir("erreur", null, null, message);
    }

    private static void prevenir(String etat, String version, String nouveautes, String message) {
        try {
            String donnees = new JSONObject().put("etat", etat).put("version", version)
                    .put("nouveautes", nouveautes).put("message", message).toString();
            ECRAN.post(() -> PrincipaleActivity.prevenir("maj", donnees));
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }
}
