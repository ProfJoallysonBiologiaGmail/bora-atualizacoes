package br.com.boramissoes;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.cert.CertificateFactory;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONObject;

/** De onde saem as páginas do app. Em comum entre a tela do celular e a do carro. */
public final class Casa {
    /** Endereço interno: nunca vai à internet. Precisa ser https para o Android liberar a localização. */
    public static final String ENDERECO = "bora.localhost";
    private static final String ATUALIZACOES = "https://raw.githubusercontent.com/ProfJoallysonBiologiaGmail/bora-atualizacoes/main/publicado/";
    private static final Map<String, String> TIPOS = new HashMap<>();
    static {
        TIPOS.put("html", "text/html");
        TIPOS.put("css", "text/css");
        TIPOS.put("js", "text/javascript");
        TIPOS.put("json", "application/json");
        TIPOS.put("woff2", "font/woff2");
    }

    private Casa() {}

    @SuppressLint("SetJavaScriptEnabled")
    public static void configurar(WebView web) {
        web.setBackgroundColor(0xFF3CC3DC);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setGeolocationEnabled(true);
        s.setSupportMultipleWindows(false);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " BoraMissoes/2.0");
    }

    /** pasta: pacote baixado, ou null para usar o que veio dentro do app. */
    public static WebResourceResponse arquivo(Context c, File pasta, String caminho) {
        Map<String, String> semCopia = new HashMap<>();
        semCopia.put("Cache-Control", "no-store");
        try {
            InputStream dados = pasta != null ? new FileInputStream(new File(pasta, caminho)) : c.getAssets().open("web" + caminho);
            String tipo = TIPOS.get(caminho.substring(caminho.lastIndexOf('.') + 1));
            return new WebResourceResponse(tipo, "font/woff2".equals(tipo) ? null : "utf-8", 200, "OK", semCopia, dados);
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", semCopia, null);
        }
    }

    static Atualizador atualizador(Context c) {
        try (InputStream i = c.getAssets().open("web/pacote.json")) {
            byte[] b = new byte[i.available()];
            int n = i.read(b);
            int embutido = new JSONObject(new String(b, 0, n, StandardCharsets.UTF_8)).getInt("pacote");
            @SuppressWarnings("deprecation")
            PackageInfo p = c.getPackageManager().getPackageInfo(c.getPackageName(), PackageManager.GET_SIGNATURES);
            return new Atualizador(new File(c.getFilesDir(), "pacotes"), embutido, p.versionCode,
                    CertificateFactory.getInstance("X.509")
                            .generateCertificate(new ByteArrayInputStream(p.signatures[0].toByteArray())).getPublicKey(),
                    ATUALIZACOES);
        } catch (Exception e) {
            Log.w("Bora", "atualizador indisponível", e);
            return null;
        }
    }

    /** Pacote baixado mais novo, ou null. */
    public static File pasta(Context c) {
        Atualizador a = atualizador(c);
        return a == null ? null : a.pasta();
    }

    public static boolean temGps(Context c) {
        return c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || c.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    public static void avisos(Context c, String lista) {
        Avisos.guardar(c, lista);
    }

    @SuppressWarnings("deprecation")
    static boolean veioDaPlay(Context c) {
        try {
            String quem = Build.VERSION.SDK_INT >= 30 ? c.getPackageManager().getInstallSourceInfo(c.getPackageName()).getInstallingPackageName()
                    : c.getPackageManager().getInstallerPackageName(c.getPackageName());
            return "com.android.vending".equals(quem);
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }
}
