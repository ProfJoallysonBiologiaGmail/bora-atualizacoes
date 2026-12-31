package br.com.boramissoes;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.File;
import java.io.IOException;
import org.json.JSONObject;

/** Mostra o app (pasta web/) em tela cheia e liga o GPS, o botão voltar e os links externos. */
public class Principal extends Activity {
    private static final long INTERVALO = 60 * 60 * 1000;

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
        atualizador = Casa.atualizador(this);
        web = new WebView(this);
        setContentView(moldura(web));
        Casa.configurar(web);
        web.addJavascriptInterface(new Ponte(), "Bora");
        abrirMissao = getIntent().getStringExtra("missao");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (!Casa.ENDERECO.equals(r.getUrl().getHost())) return null;
                String caminho = r.getUrl().getPath();
                // A versão só troca quando a página inteira é aberta, para nunca misturar arquivos de duas versões.
                if (caminho.equals("/index.html")) pasta = atualizador == null ? null : atualizador.pasta();
                return Casa.arquivo(Principal.this, pasta, caminho);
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
                if (Casa.ENDERECO.equals(r.getUrl().getHost())) return false;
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
        web.loadUrl("https://" + Casa.ENDERECO + "/index.html");
    }

    /** No Android 15 e mais novos o app ocupa a tela toda: afasta a página das barras e do teclado. */
    private View moldura(View dentro) {
        FrameLayout f = new FrameLayout(this);
        f.setBackgroundColor(getColor(R.color.noite));
        f.addView(dentro);
        if (Build.VERSION.SDK_INT >= 35) f.setOnApplyWindowInsetsListener((v, i) -> {
            Insets b = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(b.left, b.top, b.right, b.bottom);
            return WindowInsets.CONSUMED;
        });
        return f;
    }

    private void procurarAtualizacao() {
        long agora = System.currentTimeMillis();
        if (atualizador == null || conferindo || agora - conferidoEm < INTERVALO) return;
        conferindo = true;
        new Thread(() -> {
            try {
                JSONObject r = atualizador.conferir();
                conferidoEm = agora;
                // Quem instalou pela Play Store recebe os instaladores por ela.
                if (Casa.veioDaPlay(this)) r.remove("apk");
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
        return Casa.temGps(this);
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
