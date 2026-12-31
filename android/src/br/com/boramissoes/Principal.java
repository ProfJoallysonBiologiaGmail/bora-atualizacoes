package br.com.boramissoes;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.webkit.*;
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

/** Mostra o app (pasta web/) em tela cheia e liga o GPS, o botão voltar e os links externos. */
public class Principal extends Activity {
    // Endereço interno: nunca vai à internet, os arquivos saem de dentro do próprio app.
    // Precisa ser https para o Android liberar a localização.
    private static final String CASA = "bora.localhost";
    private static final String ATUALIZACOES = "https://raw.githubusercontent.com/ProfJoallysonBiologiaGmail/bora-atualizacoes/main/publicado/";
    private static final long INTERVALO = 60 * 60 * 1000;
    private static final Map<String, String> TIPOS = new HashMap<>();
    static {
        TIPOS.put("html", "text/html");
        TIPOS.put("css", "text/css");
        TIPOS.put("js", "text/javascript");
        TIPOS.put("json", "application/json");
        TIPOS.put("woff2", "font/woff2");
    }

    private static long ultimaQueda;

    private WebView web;
    private GeolocationPermissions.Callback pedidoGps;
    private String origemGps;
    private boolean pedindo;
    private boolean pediuAvisos;
    private String abrirMissao;
    private Atualizador atualizador;
    private volatile File pasta;
    private long conferidoEm;
    private volatile boolean conferindo;

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        atualizador = criarAtualizador();
        web = new WebView(this);
        web.setBackgroundColor(0xFF1488C9);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setGeolocationEnabled(true);
        s.setSupportMultipleWindows(false);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " BoraMissoes/1.6");
        web.addJavascriptInterface(new Ponte(), "Bora");
        abrirMissao = getIntent().getStringExtra("missao");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return CASA.equals(r.getUrl().getHost()) ? arquivo(r.getUrl().getPath()) : null;
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                conferirSeAbriu();
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                // O Android pode encerrar a página por falta de memória. Reabre uma vez em vez de fechar o app.
                long agora = System.currentTimeMillis();
                boolean repetiu = agora - ultimaQueda < 60000;
                ultimaQueda = agora;
                if (repetiu) finish(); else recreate();
                return true;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (CASA.equals(r.getUrl().getHost())) return false;
                if ("https".equals(r.getUrl().getScheme())) abrirFora(r.getUrl());
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origem, GeolocationPermissions.Callback resposta) {
                if (temGps()) {
                    resposta.invoke(origem, true, false);
                } else {
                    origemGps = origem;
                    pedidoGps = resposta;
                    pedindo = true;
                    requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 1);
                }
            }
        });
        web.loadUrl("https://" + CASA + "/index.html");
    }

    private Atualizador criarAtualizador() {
        try (InputStream i = getAssets().open("web/pacote.json")) {
            byte[] b = new byte[i.available()];
            int n = i.read(b);
            int embutido = new JSONObject(new String(b, 0, n, StandardCharsets.UTF_8)).getInt("pacote");
            @SuppressWarnings("deprecation")
            PackageInfo p = getPackageManager().getPackageInfo(getPackageName(), PackageManager.GET_SIGNATURES);
            return new Atualizador(new File(getFilesDir(), "pacotes"), embutido, p.versionCode,
                    CertificateFactory.getInstance("X.509")
                            .generateCertificate(new ByteArrayInputStream(p.signatures[0].toByteArray())).getPublicKey(),
                    ATUALIZACOES);
        } catch (Exception e) {
            Log.w("Bora", "atualizador indisponível", e);
            return null;
        }
    }

    private void procurarAtualizacao() {
        long agora = System.currentTimeMillis();
        if (atualizador == null || conferindo || agora - conferidoEm < INTERVALO) return;
        conferindo = true;
        new Thread(() -> {
            try {
                JSONObject r = atualizador.conferir();
                conferidoEm = agora;
                Log.i("Bora", "atualização: " + r);
                if (r.getBoolean("novo") || r.has("apk")) {
                    runOnUiThread(() -> web.evaluateJavascript("window.versaoNova&&versaoNova(" + r + ")", null));
                }
            } catch (Exception e) {
                Log.i("Bora", "sem atualização: " + e);
            } finally {
                conferindo = false;
            }
        }).start();
    }

    /** Se um pacote baixado não abrir direito, volta para a versão que veio no app. */
    private void conferirSeAbriu() {
        web.evaluateJavascript("typeof window.voltar", r -> {
            File ruim = pasta;
            if ("\"function\"".equals(r)) {
                mostrarMissao();
                procurarAtualizacao();
            } else if (ruim != null) {
                try {
                    atualizador.recusar(ruim);
                } catch (IOException e) {
                    Log.w("Bora", "pacote não removido", e);
                }
                web.reload();
            }
        });
    }

    private WebResourceResponse arquivo(String caminho) {
        // A versão só troca quando a página inteira é aberta, para nunca misturar arquivos de duas versões.
        if (caminho.equals("/index.html")) pasta = atualizador == null ? null : atualizador.pasta();
        File origem = pasta;
        Map<String, String> semCopia = new HashMap<>();
        semCopia.put("Cache-Control", "no-store");
        try {
            InputStream dados = origem != null ? new FileInputStream(new File(origem, caminho)) : getAssets().open("web" + caminho);
            String tipo = TIPOS.get(caminho.substring(caminho.lastIndexOf('.') + 1));
            return new WebResourceResponse(tipo, "font/woff2".equals(tipo) ? null : "utf-8", 200, "OK", semCopia, dados);
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", semCopia, null);
        }
    }

    private void abrirFora(Uri endereco) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, endereco));
        } catch (ActivityNotFoundException e) {
            android.widget.Toast.makeText(this, "Nenhum aplicativo abre este link.", android.widget.Toast.LENGTH_LONG).show();
        }
    }

    /** O que a página pode pedir ao Android. Só a página do próprio app abre aqui dentro. */
    private class Ponte {
        @JavascriptInterface
        public void missoes(String lista) {
            Avisos.guardar(getApplicationContext(), lista);
            runOnUiThread(Principal.this::pedirAvisos);
        }
    }

    // O Android mostra um pedido de permissão por vez: se o da localização estiver aberto, este espera.
    private void pedirAvisos() {
        if (Build.VERSION.SDK_INT < 33 || pedindo || pediuAvisos || !Avisos.haMissoes(this)
                || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return;
        pedindo = pediuAvisos = true;
        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 2);
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        abrirMissao = i.getStringExtra("missao");
        mostrarMissao();
    }

    private void mostrarMissao() {
        if (abrirMissao == null) return;
        web.evaluateJavascript("window.abrirPeloAviso&&abrirPeloAviso(" + JSONObject.quote(abrirMissao) + ")", null);
        abrirMissao = null;
    }

    private boolean temGps() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int codigo, String[] permissoes, int[] respostas) {
        if (pedidoGps != null) {
            pedidoGps.invoke(origemGps, temGps(), false);
            pedidoGps = null;
        }
        pedindo = false;
        if (codigo == 2) Avisos.mostrar(this);
        else pedirAvisos();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("window.voltar&&window.voltar()", r -> {
            if (!"true".equals(r)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        if (web.getProgress() == 100) procurarAtualizacao();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
