package br.com.boramissoes.carro;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.CarToast;
import androidx.car.app.constraints.ConstraintManager;
import androidx.car.app.model.Action;
import androidx.car.app.model.CarIcon;
import androidx.car.app.model.Header;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.ListTemplate;
import androidx.car.app.model.Row;
import androidx.car.app.model.Template;
import androidx.car.app.navigation.model.MapController;
import androidx.car.app.navigation.model.MapWithContentTemplate;
import androidx.core.graphics.drawable.IconCompat;
import br.com.boramissoes.R;

/** Missão aberta: o mapa se aproxima em 3D; ao lado, rota, itens para marcar e cumprir. */
final class TelaMissao extends TelaBase {
    private final String id;

    TelaMissao(CarContext c, Central central, String id) {
        super(c, central);
        this.id = id;
    }

    @Override
    public void onStart(@NonNull androidx.lifecycle.LifecycleOwner d) {
        super.onStart(d);
        central.pedir("abrir", id);
    }

    @Override
    void mudou() {
        // Cumprida ou apagada no celular: volta para a lista.
        if (central.pronta && central.missao(id) == null) finish();
        else invalidate();
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        Central.Missao m = central.missao(id);
        ListTemplate.Builder l = new ListTemplate.Builder().setHeader(new Header.Builder()
                .setTitle(m == null ? "Missão" : m.titulo).setStartHeaderAction(Action.BACK).build());
        if (m == null) l.setLoading(true);
        else l.setSingleList(lista(m));
        return new MapWithContentTemplate.Builder().setContentTemplate(l.build())
                .setMapController(new MapController.Builder().setMapActionStrip(botoesDoMapa()).build()).build();
    }

    private ItemList lista(Central.Missao m) {
        int limite = getCarContext().getCarService(ConstraintManager.class).getContentLimit(ConstraintManager.CONTENT_LIMIT_TYPE_LIST);
        Row.Builder ir = linha("Traçar rota", R.drawable.carro_rota).setOnClickListener(() -> {
            central.tracar(m);
            getScreenManager().push(new TelaRota(getCarContext(), central));
        });
        String detalhe = m.quando.isEmpty() ? m.local : m.local.isEmpty() ? m.quando : m.quando + " · " + m.local;
        if (!detalhe.isEmpty()) ir.addText(detalhe);
        ItemList.Builder l = new ItemList.Builder().addItem(ir.build());
        int cabem = Math.max(0, limite - 2), total = m.itens.size();
        // Primeiro o que falta; se não couber tudo, a última linha diz quantos ficaram de fora.
        int[] ordem = new int[total];
        int n = 0;
        for (int i = 0; i < total; i++) if (!m.feitos.get(i)) ordem[n++] = i;
        for (int i = 0; i < total; i++) if (m.feitos.get(i)) ordem[n++] = i;
        int mostra = total <= cabem ? total : Math.max(0, cabem - 1);
        for (int k = 0; k < mostra; k++) {
            int i = ordem[k];
            boolean feito = m.feitos.get(i);
            l.addItem(linha(m.itens.get(i).isEmpty() ? "Item" : m.itens.get(i), feito ? R.drawable.carro_marcado : R.drawable.carro_vazio)
                    .setOnClickListener(() -> central.pedir("item", id, i, !feito)).build());
        }
        if (mostra < total) l.addItem(new Row.Builder().setTitle("E mais " + (total - mostra) + " no celular").build());
        l.addItem(linha("Cumprir missão", R.drawable.carro_certo).setOnClickListener(() -> {
            CarToast.makeText(getCarContext(), "Missão cumprida!", CarToast.LENGTH_LONG).show();
            central.pedir("cumprir", id);
        }).build());
        return l.build();
    }

    private Row.Builder linha(String titulo, int desenho) {
        return new Row.Builder().setTitle(titulo).setImage(new CarIcon.Builder(IconCompat.createWithResource(getCarContext(), desenho))
                .setTint(ROSA).build(), Row.IMAGE_TYPE_ICON);
    }
}
