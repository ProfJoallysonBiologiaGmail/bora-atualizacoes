package br.com.boramissoes.carro;

import android.content.Context;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.navigation.NavigationManager;
import androidx.car.app.navigation.NavigationManagerCallback;
import br.com.boramissoes.Casa;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Liga a página do mapa (que tem as missões e calcula a rota) às telas, à voz e ao Android Auto. */
final class Central {
    static final class Missao {
        String id, titulo, tipo, local, quando;
        int longe;
        final List<String> itens = new ArrayList<>();
        final List<Boolean> feitos = new ArrayList<>();
    }

    interface Pagina {
        void executar(String js);
    }

    final CarContext carro;
    final List<Missao> missoes = new ArrayList<>();
    boolean pronta, gps, semPermissao;
    /** Última instrução da rota, ou null se não há rota. */
    JSONObject guia;
    String destino;

    private final Handler tela = new Handler(Looper.getMainLooper());
    private final Voz voz;
    private final NavigationManager navegacao;
    private Pagina pagina;
    private Runnable aoMudar = () -> {};
    private boolean navegando;

    Central(CarContext c) {
        carro = c;
        voz = new Voz(c);
        navegacao = c.getCarService(NavigationManager.class);
        navegacao.setNavigationManagerCallback(new NavigationManagerCallback() {
            @Override
            public void onStopNavigation() {
                encerrar();
            }

            @Override
            public void onAutoDriveEnabled() {
                pedir("simular");
            }
        });
    }

    void pagina(Pagina p) {
        pagina = p;
        if (p == null) pronta = false;
    }

    /** Cada tela, ao aparecer, passa a ser avisada das mudanças. */
    void ouvir(Runnable r) {
        aoMudar = r;
    }

    /** Chama uma função de web/carro.js. */
    void pedir(String funcao, Object... valores) {
        if (pagina == null) return;
        JSONArray a = new JSONArray();
        for (Object v : valores) a.put(v);
        pagina.executar("window.carro&&carro." + funcao + "(..." + a + ")");
    }

    void tracar(Missao m) {
        destino = m.titulo;
        guia = new JSONObject();
        if (!navegando) {
            navegando = true;
            navegacao.navigationStarted();
            Percurso.ligar(carro, m.titulo);
        }
        pedir("tracar", m.id);
    }

    void encerrar() {
        parar();
        pedir("encerrar");
        aoMudar.run();
    }

    private void parar() {
        guia = null;
        if (!navegando) return;
        navegando = false;
        navegacao.navigationEnded();
        Percurso.desligar(carro);
    }

    boolean mudo() {
        return voz.mudo();
    }

    void trocarVoz() {
        voz.mudo(!voz.mudo());
        aoMudar.run();
    }

    Missao missao(String id) {
        for (Missao m : missoes) if (m.id.equals(id)) return m;
        return null;
    }

    void fechar() {
        parar();
        navegacao.clearNavigationManagerCallback();
        voz.fechar();
    }

    // As funções abaixo chegam da página, já na linha principal.

    void estado(JSONObject e) throws JSONException {
        pronta = true;
        gps = e.optBoolean("gps");
        semPermissao = e.optBoolean("semPermissao");
        if (!semPermissao) {
            missoes.clear();
            JSONArray l = e.getJSONArray("missoes");
            for (int i = 0; i < l.length(); i++) {
                JSONObject o = l.getJSONObject(i);
                Missao m = new Missao();
                m.id = o.getString("id");
                m.titulo = o.optString("titulo", "Missão");
                m.tipo = o.optString("tipo");
                m.local = o.optString("local");
                m.quando = o.optString("quando");
                m.longe = o.optInt("longe", -1);
                JSONArray itens = o.optJSONArray("itens");
                for (int j = 0; itens != null && j < itens.length(); j++) {
                    m.itens.add(itens.getJSONObject(j).optString("t"));
                    m.feitos.add(itens.getJSONObject(j).optBoolean("ok"));
                }
                missoes.add(m);
            }
        }
        aoMudar.run();
    }

    void guia(JSONObject g) {
        if (!navegando) return;
        guia = g;
        if ("indo".equals(g.optString("estado"))) {
            try {
                navegacao.updateTrip(Guia.viagem(carro, g, destino));
            } catch (RuntimeException e) {
                Log.w("Bora", "painel do carro não atualizado", e);
            }
        } else if ("chegou".equals(g.optString("estado"))) {
            parar();
            guia = g;
        }
        aoMudar.run();
    }

    void receber(String funcao, String dados) {
        tela.post(() -> {
            try {
                switch (funcao) {
                    case "estado": estado(new JSONObject(dados)); break;
                    case "guia": guia(new JSONObject(dados)); break;
                    case "falar": voz.falar(dados); break;
                    case "avisos": Casa.avisos(carro.getApplicationContext(), dados); break;
                    default: break;
                }
            } catch (JSONException e) {
                Log.w("Bora", "recado da página ilegível: " + funcao, e);
            }
        });
    }
}
