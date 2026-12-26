package io.github.hosseinzamaninasab.bookworm.beta;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.Locale;
import java.util.Arrays;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "BookWormNative")
public class BookWormNative extends Plugin {
    private static final int CHUNK_LIMIT = 256 * 1024;
    private static final long FREE_RESERVE = 16L * 1024 * 1024;
    private static final java.util.List<String> EXPORT_TYPES = Arrays.asList("application/octet-stream", "text/plain", "text/csv");
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private ExportSession export;
    private TextToSpeech tts;
    private boolean ttsReady, ttsStarting;
    private PluginCall speaking;
    private String speechId;

    private static final class ExportSession {
        final File file;
        final String token, filename, type;
        final long expected;
        long written;
        boolean choosing;
        ExportSession(File file, String filename, String type, long expected) {
            this.file = file; this.filename = filename; this.type = type; this.expected = expected;
            this.token = UUID.randomUUID().toString();
        }
    }

    private File stagingDir() {
        return new File(getContext().getCacheDir(), "bookworm-export");
    }
    private void clearExport() {
        if (export != null) {
            // This is an app-created temporary staging file, never an imported book.
            //noinspection ResultOfMethodCallIgnored
            export.file.delete();
            export = null;
        }
    }
    @Override public void load() {
        File[] old = stagingDir().listFiles();
        if (old != null) for (File f : old) {
            if (f.isFile() && f.getName().startsWith("bookworm-") && f.getName().endsWith(".part")
                    && System.currentTimeMillis() - f.lastModified() > 86400000L) {
                //noinspection ResultOfMethodCallIgnored
                f.delete();
            }
        }
    }

    private static Long integer(PluginCall call, String key) {
        Long value = call.getLong(key);
        if (value != null) return value;
        Integer small = call.getInt(key);
        return small == null ? null : small.longValue();
    }

    @PluginMethod public void info(PluginCall call) {
        try {
            android.content.pm.PackageInfo pkg = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            JSObject out = new JSObject(); out.put("version", pkg.versionName); out.put("packageId", pkg.packageName);
            call.resolve(out);
        } catch (Exception e) { call.reject("Unable to determine the app version."); }
    }

    @PluginMethod public void beginExport(PluginCall call) {
        io.execute(() -> {
            if (export != null) { call.reject("Another export is already in progress."); return; }
            Long expected = integer(call,"size");
            String filename = call.getString("filename", "Book-Worm.smartbook");
            String type = call.getString("mimeType", "application/octet-stream");
            if (expected == null || expected < 0 || !EXPORT_TYPES.contains(type)) {
                call.reject("Invalid export parameters."); return;
            }
            filename = filename.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
            if (filename.length() > 160) filename = filename.substring(0, 160);
            if (filename.isEmpty() || filename.equals(".") || filename.equals("..")) filename = "Book-Worm-export";
            try {
                File dir = stagingDir();
                if (!dir.isDirectory() && !dir.mkdirs()) throw new IllegalStateException("Cannot create export staging folder");
                if (expected > Math.max(0L, dir.getUsableSpace() - FREE_RESERVE)) {
                    call.reject("There is not enough free space to prepare this export."); return;
                }
                export = new ExportSession(File.createTempFile("bookworm-", ".part", dir), filename, type, expected);
                JSObject out = new JSObject(); out.put("token", export.token); call.resolve(out);
            } catch (Exception e) {
                clearExport(); call.reject("Unable to prepare the export.");
            }
        });
    }

    @PluginMethod public void appendExport(PluginCall call) {
        io.execute(() -> {
            String token = call.getString("token"), encoded = call.getString("base64");
            Long offset = integer(call,"offset");
            if (export == null || export.choosing || !export.token.equals(token)
                    || offset == null || offset != export.written || encoded == null
                    || encoded.length() > ((CHUNK_LIMIT + 2) / 3) * 4) {
                call.reject("Invalid export chunk."); return;
            }
            try {
                byte[] bytes = Base64.decode(encoded, Base64.NO_WRAP);
                if (bytes.length == 0 || bytes.length > CHUNK_LIMIT || bytes.length > export.expected - export.written)
                    throw new IllegalArgumentException("Invalid export chunk length");
                try (FileOutputStream out = new FileOutputStream(export.file, true)) { out.write(bytes); }
                export.written += bytes.length;
                JSObject out = new JSObject(); out.put("written", export.written); call.resolve(out);
            } catch (Exception e) { clearExport(); call.reject("Could not prepare the full export."); }
        });
    }

    @PluginMethod public void finishExport(PluginCall call) {
        io.execute(() -> {
            if (export == null || export.choosing || !export.token.equals(call.getString("token"))
                    || export.written != export.expected || export.file.length() != export.expected) {
                call.reject("The export is incomplete."); return;
            }
            export.choosing = true;
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType(export.type);
            intent.putExtra(Intent.EXTRA_TITLE, export.filename);
            getActivity().runOnUiThread(() -> {
                try { startActivityForResult(call, intent, "saveExportResult"); }
                catch (Exception e) { io.execute(() -> { clearExport(); call.reject("Android could not open the Save dialog."); }); }
            });
        });
    }
    @ActivityCallback private void saveExportResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        io.execute(() -> {
            try {
                if (export == null || !export.choosing) { call.reject("The staged export is unavailable."); return; }
                Intent data = result.getData();
                Uri uri = data == null ? null : data.getData();
                if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
                    JSObject answer = new JSObject(); answer.put("saved", false); call.resolve(answer); return;
                }
                try (BufferedInputStream in = new BufferedInputStream(new FileInputStream(export.file))) {
                    OutputStream raw = getContext().getContentResolver().openOutputStream(uri, "w");
                    if (raw == null) throw new IllegalStateException("Cannot open document");
                    try (BufferedOutputStream out = new BufferedOutputStream(raw)) {
                        byte[] buffer = new byte[65536]; int n;
                        while ((n = in.read(buffer)) != -1) out.write(buffer, 0, n);
                        out.flush();
                    }
                }
                JSObject answer = new JSObject(); answer.put("saved", true); call.resolve(answer);
            } catch (Exception e) {
                call.reject("The document could not be saved completely. If a partial file appears, remove it and try again.");
            } finally { clearExport(); }
        });
    }
    @PluginMethod public void cancelExport(PluginCall call) {
        io.execute(() -> {
            if (export != null && export.token.equals(call.getString("token")) && !export.choosing) clearExport();
            call.resolve();
        });
    }

    // Use only installed, non-network Android voices. No text is sent to an online
    // speech service. Missing language packs remain a user-controlled device setting.
    @PluginMethod public void speak(PluginCall call) {
        String text = call.getString("text", "").trim();
        String lang = call.getString("language", "en-US");
        if (text.isEmpty() || text.length() > TextToSpeech.getMaxSpeechInputLength()) {
            call.reject("Select a shorter passage to listen."); return;
        }
        getActivity().runOnUiThread(() -> {
            stopCurrentSpeech();
            speaking = call;
            speechId = UUID.randomUUID().toString();
            if (ttsReady) { playLocal(text, lang); return; }
            if (ttsStarting) return; // The pending request will be handled on initialization.
            ttsStarting = true;
            tts = new TextToSpeech(getContext(), status -> getActivity().runOnUiThread(() -> {
                ttsStarting = false;
                ttsReady = status == TextToSpeech.SUCCESS;
                if (speaking == null) return;
                if (!ttsReady) { rejectSpeech("Android text-to-speech is unavailable."); return; }
                installSpeechListener();
                playLocal(speaking.getString("text", ""), speaking.getString("language", "en-US"));
            }));
        });
    }
    private void installSpeechListener() {
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) {}
            @Override public void onDone(String id) { settleSpeech(id, null); }
            @Override public void onError(String id) { settleSpeech(id, "Speech playback failed."); }
            @Override public void onStop(String id, boolean interrupted) { settleSpeech(id, null); }
        });
    }
    private void settleSpeech(String id, String error) {
        getActivity().runOnUiThread(() -> {
            if (speaking == null || !id.equals(speechId)) return;
            PluginCall done = speaking; speaking = null; speechId = null;
            if (error == null) done.resolve(); else done.reject(error);
        });
    }
    private void rejectSpeech(String reason) {
        PluginCall current = speaking; speaking = null; speechId = null;
        if (current != null) current.reject(reason);
    }
    private void playLocal(String text, String lang) {
        Locale locale = Locale.forLanguageTag(lang);
        Voice best = null;
        Set<Voice> voices = tts.getVoices();
        if (voices != null) for (Voice voice : voices) {
            if (!voice.getLocale().getLanguage().equals(locale.getLanguage()) || voice.isNetworkConnectionRequired()) continue;
            if (voice.getFeatures() != null && voice.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
            if (best == null || voice.getLocale().equals(locale)) best = voice;
        }
        if (best == null || tts.setVoice(best) != TextToSpeech.SUCCESS) {
            rejectSpeech("No installed offline voice for this language. Add one in Android text-to-speech settings."); return;
        }
        if (tts.speak(text.trim(), TextToSpeech.QUEUE_FLUSH, null, speechId) == TextToSpeech.ERROR)
            rejectSpeech("Speech playback failed.");
    }
    private void stopCurrentSpeech() {
        PluginCall old = speaking; speaking = null; speechId = null;
        if (tts != null && ttsReady) tts.stop();
        if (old != null) old.resolve();
    }
    @PluginMethod public void stopSpeech(PluginCall call) {
        getActivity().runOnUiThread(() -> { stopCurrentSpeech(); call.resolve(); });
    }
    @Override protected void handleOnDestroy() {
        io.execute(this::clearExport);
        io.shutdown();
        if (tts != null) { tts.stop(); tts.shutdown(); }
        super.handleOnDestroy();
    }
}
