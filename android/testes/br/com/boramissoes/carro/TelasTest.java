package br.com.boramissoes.carro;

import static org.junit.Assert.*;

import android.Manifest;
import android.app.Application;
import androidx.car.app.CarContext;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.ListTemplate;
import androidx.car.app.model.MessageTemplate;
import androidx.car.app.model.OnClickDelegate;
import androidx.car.app.model.Row;
import androidx.car.app.navigation.model.MapWithContentTemplate;
import androidx.car.app.navigation.model.MessageInfo;
import androidx.car.app.navigation.model.NavigationTemplate;
import androidx.car.app.navigation.model.RoutingInfo;
import androidx.car.app.testing.ScreenController;
import androidx.car.app.testing.TestCarContext;
import androidx.car.app.testing.TestScreenManager;
import androidx.lifecycle.Lifecycle;
import androidx.test.core.app.ApplicationProvider;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.Shadows;
import org.robolectric.annotation.Config;

/** Monta as telas do carro com a biblioteca de testes do Android Auto, que recusa modelos inválidos. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34)
public class TelasTest {
    private TestCarContext carro;
    private Central central;
    private final List<String> pedidos = new ArrayList<>();

    @Before
    public void preparar() {
        Application a = ApplicationProvider.getApplicationContext();
        Shadows.shadowOf(a).grantPermissions(Manifest.permission.ACCESS_FINE_LOCATION);
        carro = TestCarContext.createCarContext(a);
        central = new Central(carro);
        central.pagina(pedidos::add);
    }

    private static JSONObject missao(String id, int itens) throws Exception {
        JSONArray l = new JSONArray();
        for (int i = 0; i < itens; i++) l.put(new JSONObject().put("t", "Item " + i).put("ok", i == 0));
        return new JSONObject().put("id", id).put("titulo", "Missão " + id).put("tipo", "compras").put("local", "Centro")
                .put("quando", "Hoje às 09:00").put("longe", 440).put("itens", l);
    }

    private static JSONObject estado(JSONObject... m) throws Exception {
        return new JSONObject().put("gps", true).put("missoes", new JSONArray(java.util.Arrays.asList(m)));
    }

    private static List<Row> linhas(MapWithContentTemplate t) {
        ItemList l = ((ListTemplate) t.getContentTemplate()).getSingleList();
        List<Row> r = new ArrayList<>();
        for (Object o : l.getItems()) r.add((Row) o);
        return r;
    }

    private static void tocar(OnClickDelegate d) {
        d.sendClick(new androidx.car.app.OnDoneCallback() {});
        Shadows.shadowOf(android.os.Looper.getMainLooper()).idle();
    }

    private String ultimo() {
        return pedidos.get(pedidos.size() - 1);
    }

    @Test
    public void semPermissaoPedeNoCelular() {
        Shadows.shadowOf((Application) ApplicationProvider.getApplicationContext()).denyPermissions(Manifest.permission.ACCESS_FINE_LOCATION);
        assertTrue(new TelaMissoes(carro, central).onGetTemplate() instanceof MessageTemplate);
    }

    @Test
    public void listaRespeitaLimiteEAbreMissao() throws Exception {
        TelaMissoes t = new TelaMissoes(carro, central);
        new ScreenController(t).moveToState(Lifecycle.State.RESUMED);
        assertTrue(((ListTemplate) ((MapWithContentTemplate) t.onGetTemplate()).getContentTemplate()).isLoading());
        JSONObject[] m = new JSONObject[12];
        for (int i = 0; i < 12; i++) m[i] = missao("" + i, 2);
        central.estado(estado(m));
        List<Row> l = linhas((MapWithContentTemplate) t.onGetTemplate());
        assertEquals(6, l.size());
        tocar(l.get(0).getOnClickDelegate());
        List<androidx.car.app.Screen> p = ((TestScreenManager) carro.getCarService(androidx.car.app.ScreenManager.class)).getScreensPushed();
        assertTrue(p.get(p.size() - 1) instanceof TelaMissao);
    }

    @Test
    public void missaoMarcaItemTracaRotaECumpre() throws Exception {
        central.estado(estado(missao("a", 9)));
        TelaMissao t = new TelaMissao(carro, central, "a");
        new ScreenController(t).moveToState(Lifecycle.State.RESUMED);
        assertTrue(ultimo().contains("carro.abrir(...[\"a\"])"));
        List<Row> l = linhas((MapWithContentTemplate) t.onGetTemplate());
        assertEquals(6, l.size());
        assertEquals("E mais 6 no celular", l.get(4).getTitle().toString());
        tocar(l.get(1).getOnClickDelegate());
        assertTrue(ultimo(), ultimo().contains("carro.item(...[\"a\",1,true])"));
        tocar(l.get(0).getOnClickDelegate());
        assertTrue(ultimo().contains("carro.tracar"));
        tocar(l.get(5).getOnClickDelegate());
        assertTrue(ultimo().contains("carro.cumprir"));
    }

    @Test
    public void rotaMostraCadaEstado() throws Exception {
        central.estado(estado(missao("a", 0)));
        central.tracar(central.missao("a"));
        TelaRota t = new TelaRota(carro, central);
        androidx.car.app.ScreenManager pilha = carro.getCarService(androidx.car.app.ScreenManager.class);
        pilha.push(new TelaMissao(carro, central, "a"));
        pilha.push(t);
        new ScreenController(t).moveToState(Lifecycle.State.RESUMED);
        assertTrue(((RoutingInfo) ((NavigationTemplate) t.onGetTemplate()).getNavigationInfo()).isLoading());
        for (String e : new String[]{"gps", "falhou"}) {
            central.guia(new JSONObject().put("estado", e));
            assertTrue(((NavigationTemplate) t.onGetTemplate()).getNavigationInfo() instanceof MessageInfo);
        }
        for (String i : new String[]{"esquerda", "direita", "leve_esquerda", "leve_direita", "forte_esquerda", "forte_direita", "retorno", "rotatoria", "frente", "chegada"}) {
            central.guia(new JSONObject().put("estado", "indo").put("icone", i).put("texto", "Vire").put("rua", i.equals("chegada") ? "" : "Rua A").put("em", 120)
                    .put("depois", new JSONObject().put("icone", "frente").put("texto", "Siga")).put("restante", 12400).put("seg", 900));
            NavigationTemplate n = (NavigationTemplate) t.onGetTemplate();
            assertEquals(120, (int) ((RoutingInfo) n.getNavigationInfo()).getCurrentDistance().getDisplayDistance());
            assertEquals(12, (int) n.getDestinationTravelEstimate().getRemainingDistance().getDisplayDistance());
        }
        central.guia(new JSONObject().put("estado", "chegou"));
        List<androidx.car.app.Screen> r = ((TestScreenManager) carro.getCarService(androidx.car.app.ScreenManager.class)).getScreensRemoved();
        assertTrue(r.contains(t));
    }

    @Test
    public void encerrarPeloCarroParaARota() throws Exception {
        central.estado(estado(missao("a", 0)));
        central.tracar(central.missao("a"));
        central.encerrar();
        assertNull(central.guia);
        assertTrue(ultimo().contains("carro.encerrar"));
    }
}
