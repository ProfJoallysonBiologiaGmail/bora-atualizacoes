package br.com.boramissoes.carro;

import android.app.Presentation;
import android.content.Context;
import android.graphics.Rect;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.util.Log;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.annotation.NonNull;
import androidx.car.app.AppManager;
import androidx.car.app.CarContext;
import androidx.car.app.SurfaceCallback;
import androidx.car.app.SurfaceContainer;
import androidx.lifecycle.DefaultLifecycleObserver;
import androidx.lifecycle.Lifecycle;
import androidx.lifecycle.LifecycleOwner;
import br.com.boramissoes.Casa;
import java.io.File;

/** Desenha web/carro.html na área de mapa que o carro empresta e repassa os gestos. */
final class MapaCarro implements SurfaceCallback, DefaultLifecycleObserver {
    private final CarContext carro;
    private final Central central;
    private VirtualDisplay tela;
    private Presentation janela;
    private WebView web;
    private File pasta;
    private Rect visivel;
    private int largura, altura;
    private float escala = 1;
    private boolean aberta;
    private long ultimaQueda;

    MapaCarro(CarContext c, Central central) {
        carro = c;
        this.central = central;
    }

    void ligar(Lifecycle vida) {
        carro.getCarService(AppManager.class).setSurfaceCallback(this);
        vida.addObserver(this);
    }

    @Override
    public void onDestroy(@NonNull LifecycleOwner d) {
        soltar();
    }

    @Override
    public void onSurfaceAvailable(@NonNull SurfaceContainer s) {
        if (s.getSurface() == null || s.getWidth() <= 0 || s.getHeight() <= 0) return;
        largura = s.getWidth();
        altura = s.getHeight();
        escala = Math.max(.5f, s.getDpi() / 160f);
        soltar();
        tela = carro.getSystemService(DisplayManager.class)
                .createVirtualDisplay("Bora", largura, altura, s.getDpi(), s.getSurface(), 0);
        abrir();
    }

    private void abrir() {
        aberta = false;
        janela = new Presentation(carro, tela.getDisplay());
        web = new WebView(janela.getContext());
        Casa.configurar(web);
        web.addJavascriptInterface(new Ponte(), "Carro");
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origem, GeolocationPermissions.Callback resposta) {
                resposta.invoke(origem, Casa.temGps(carro), false);
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (!Casa.ENDERECO.equals(r.getUrl().getHost())) return null;
                String caminho = r.getUrl().getPath();
                if (caminho.equals("/carro.html")) {
                    pasta = Casa.pasta(carro);
                    if (pasta != null && !new File(pasta, "carro.html").isFile()) pasta = null;
                }
                return Casa.arquivo(carro, pasta, caminho);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return true;
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                aberta = true;
                central.pagina(js -> {
                    if (web != null) web.evaluateJavascript(js, null);
                });
                central.pedir("noite", carro.isDarkMode());
                enviarArea();
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                // Falta de memória derruba a página, não o app: abre de novo, no máximo uma vez por minuto.
                Log.w("Bora", "a página do carro caiu");
                long agora = System.currentTimeMillis();
                boolean repetiu = agora - ultimaQueda < 60000;
                ultimaQueda = agora;
                central.encerrar();
                fecharJanela();
                if (!repetiu && tela != null) abrir();
                return true;
            }
        });
        janela.setContentView(web);
        janela.show();
        web.loadUrl("https://" + Casa.ENDERECO + "/carro.html");
    }

    @Override
    public void onVisibleAreaChanged(@NonNull Rect area) {
        visivel = area;
        enviarArea();
    }

    private void enviarArea() {
        if (!aberta || visivel == null || visivel.isEmpty()) return;
        central.pedir("area", px(visivel.top), px(largura - visivel.right), px(altura - visivel.bottom), px(visivel.left));
    }

    private int px(float v) {
        return Math.max(0, Math.round(v / escala));
    }

    @Override
    public void onScroll(float x, float y) {
        central.pedir("rolar", Math.round(x / escala), Math.round(y / escala));
    }

    @Override
    public void onScale(float x, float y, float fator) {
        if (fator > 0) central.pedir("escala", Math.round(x / escala), Math.round(y / escala), (double) fator);
    }

    @Override
    public void onSurfaceDestroyed(@NonNull SurfaceContainer s) {
        soltar();
    }

    private void fecharJanela() {
        aberta = false;
        central.pagina(null);
        if (janela != null) janela.dismiss();
        if (web != null) web.destroy();
        janela = null;
        web = null;
    }

    private void soltar() {
        fecharJanela();
        if (tela != null) tela.release();
        tela = null;
    }

    /** O que a página do carro manda para o Android. */
    private final class Ponte {
        @JavascriptInterface
        public void estado(String j) {
            central.receber("estado", j);
        }

        @JavascriptInterface
        public void guia(String j) {
            central.receber("guia", j);
        }

        @JavascriptInterface
        public void falar(String t) {
            central.receber("falar", t);
        }

        @JavascriptInterface
        public void avisos(String j) {
            central.receber("avisos", j);
        }
    }
}
