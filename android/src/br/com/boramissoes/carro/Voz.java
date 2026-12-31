package br.com.boramissoes.carro;

import android.content.Context;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import java.util.Locale;

/** Fala as instruções em português, abaixando a música enquanto fala. */
final class Voz {
    private static final AudioAttributes TIPO = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();

    private final AudioManager audio;
    private final SharedPreferences guardado;
    private final AudioFocusRequest foco = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
            .setAudioAttributes(TIPO).build();
    private final TextToSpeech tts;
    private volatile int vez;
    private boolean pronta;
    private String esperando;

    Voz(Context c) {
        audio = c.getSystemService(AudioManager.class);
        guardado = c.getSharedPreferences("carro", Context.MODE_PRIVATE);
        tts = new TextToSpeech(c.getApplicationContext(), r -> preparar(r == TextToSpeech.SUCCESS));
    }

    private void preparar(boolean deu) {
        if (!deu) return;
        tts.setLanguage(new Locale("pt", "BR"));
        tts.setAudioAttributes(TIPO);
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override
            public void onStart(String id) {}

            @Override
            public void onDone(String id) {
                if (id.equals("" + vez)) audio.abandonAudioFocusRequest(foco);
            }

            @Override
            public void onError(String id) {
                onDone(id);
            }
        });
        pronta = true;
        if (esperando != null) falar(esperando);
        esperando = null;
    }

    void falar(String t) {
        if (mudo()) return;
        if (!pronta) {
            esperando = t;
            return;
        }
        if (audio.requestAudioFocus(foco) == AudioManager.AUDIOFOCUS_REQUEST_FAILED) return;
        tts.speak(t, TextToSpeech.QUEUE_FLUSH, null, "" + ++vez);
    }

    boolean mudo() {
        return guardado.getBoolean("mudo", false);
    }

    void mudo(boolean m) {
        guardado.edit().putBoolean("mudo", m).apply();
        if (m) {
            tts.stop();
            audio.abandonAudioFocusRequest(foco);
        }
    }

    void fechar() {
        audio.abandonAudioFocusRequest(foco);
        tts.shutdown();
    }
}
