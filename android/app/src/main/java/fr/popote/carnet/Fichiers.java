package fr.popote.carnet;

import android.content.Context;
import android.util.AtomicFile;

import org.json.JSONArray;
import org.json.JSONException;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/** Le carnet : un petit fichier par sujet (recettes, courses, minuteurs…), dans la mémoire privée de l'appli. */
final class Fichiers {
    static final int TAILLE_MAX = 50 * 1024 * 1024;

    private Fichiers() { }

    private static AtomicFile fichier(Context contexte, String cle) throws IOException {
        if (!cle.matches("[a-zA-Z]{1,30}")) throw new IOException("Nom refusé : " + cle);
        File dossier = new File(contexte.getFilesDir(), "carnet");
        if (!dossier.isDirectory() && !dossier.mkdirs()) throw new IOException("Dossier impossible à créer");
        return new AtomicFile(new File(dossier, cle + ".json"));
    }

    static synchronized String lire(Context contexte, String cle) throws IOException {
        AtomicFile fichier = fichier(contexte, cle);
        try {
            return new String(fichier.readFully(), StandardCharsets.UTF_8);
        } catch (java.io.FileNotFoundException absent) {
            return null;
        }
    }

    /** Écriture en deux temps : une coupure au mauvais moment laisse l'ancienne version intacte. */
    static synchronized void ecrire(Context contexte, String cle, String texte) throws IOException {
        AtomicFile fichier = fichier(contexte, cle);
        FileOutputStream sortie = fichier.startWrite();
        try {
            sortie.write(texte.getBytes(StandardCharsets.UTF_8));
            fichier.finishWrite(sortie);
        } catch (IOException erreur) {
            fichier.failWrite(sortie);
            throw erreur;
        }
    }

    /** Un minuteur arrêté depuis la notification alors que l'appli est fermée. */
    static synchronized void oublierMinuteur(Context contexte, String id) throws IOException, JSONException {
        String texte = lire(contexte, "minuteurs");
        if (texte == null) return;
        JSONArray minuteurs = new JSONArray(texte);
        for (int i = minuteurs.length() - 1; i >= 0; i--) {
            if (id.equals(minuteurs.getJSONObject(i).optString("id"))) minuteurs.remove(i);
        }
        ecrire(contexte, "minuteurs", minuteurs.toString());
    }

    static byte[] toutLire(InputStream entree) throws IOException {
        ByteArrayOutputStream tout = new ByteArrayOutputStream();
        byte[] bloc = new byte[16384];
        for (int n; (n = entree.read(bloc)) > 0; ) {
            tout.write(bloc, 0, n);
            if (tout.size() > TAILLE_MAX) throw new IOException("Fichier trop gros");
        }
        return tout.toByteArray();
    }
}
