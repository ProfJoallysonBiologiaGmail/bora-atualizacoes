package br.com.boramissoes.carro;

import android.Manifest;
import android.text.SpannableString;
import android.text.Spanned;
import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.CarToast;
import androidx.car.app.constraints.ConstraintManager;
import androidx.car.app.model.Action;
import androidx.car.app.model.CarIcon;
import androidx.car.app.model.DistanceSpan;
import androidx.car.app.model.Header;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.ListTemplate;
import androidx.car.app.model.MessageTemplate;
import androidx.car.app.model.ParkedOnlyOnClickListener;
import androidx.car.app.model.Row;
import androidx.car.app.model.Template;
import androidx.car.app.navigation.model.MapController;
import androidx.car.app.navigation.model.MapWithContentTemplate;
import androidx.core.graphics.drawable.IconCompat;
import br.com.boramissoes.Casa;
import br.com.boramissoes.R;
import java.util.Arrays;

/** Primeira tela: missões abertas ao lado do mapa. */
final class TelaMissoes extends TelaBase {
    TelaMissoes(CarContext c, Central central) {
        super(c, central);
    }

    @Override
    public void onStart(@NonNull androidx.lifecycle.LifecycleOwner d) {
        super.onStart(d);
        central.pedir("lista");
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        if (!Casa.temGps(getCarContext())) {
            // O pedido aparece na tela do celular, por isso só com o carro parado.
            return new MessageTemplate.Builder("Permita a localização no celular para ver a distância e a rota até as missões.")
                    .setHeader(new Header.Builder().setTitle("Bora!").setStartHeaderAction(Action.APP_ICON).build())
                    .addAction(new Action.Builder().setTitle("Permitir").setOnClickListener(ParkedOnlyOnClickListener.create(() -> {
                        CarToast.makeText(getCarContext(), "Responda no celular", CarToast.LENGTH_LONG).show();
                        getCarContext().requestPermissions(Arrays.asList(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION),
                                (sim, nao) -> invalidate());
                    })).build()).build();
        }
        ListTemplate.Builder l = new ListTemplate.Builder()
                .setHeader(new Header.Builder().setTitle("Bora! Missões").setStartHeaderAction(Action.APP_ICON).build());
        if (!central.pronta) l.setLoading(true);
        else l.setSingleList(lista());
        return new MapWithContentTemplate.Builder().setContentTemplate(l.build())
                .setMapController(new MapController.Builder().setMapActionStrip(botoesDoMapa()).build()).build();
    }

    private ItemList lista() {
        int limite = getCarContext().getCarService(ConstraintManager.class).getContentLimit(ConstraintManager.CONTENT_LIMIT_TYPE_LIST);
        ItemList.Builder l = new ItemList.Builder().setNoItemsMessage("Nenhuma missão aberta. Marque uma no celular.");
        for (int i = 0; i < Math.min(limite, central.missoes.size()); i++) {
            Central.Missao m = central.missoes.get(i);
            Row.Builder r = new Row.Builder().setTitle(m.titulo).setBrowsable(true)
                    .setImage(new CarIcon.Builder(IconCompat.createWithResource(getCarContext(), desenho(m.tipo))).setTint(ROSA).build(), Row.IMAGE_TYPE_ICON)
                    .setOnClickListener(() -> getScreenManager().push(new TelaMissao(getCarContext(), central, m.id)));
            String resto = !m.quando.isEmpty() ? m.quando : m.local;
            if (m.longe >= 0) {
                SpannableString t = new SpannableString(resto.isEmpty() ? " " : "  · " + resto);
                t.setSpan(DistanceSpan.create(Guia.distancia(m.longe)), 0, 1, Spanned.SPAN_INCLUSIVE_INCLUSIVE);
                r.addText(t);
            } else if (!resto.isEmpty()) {
                r.addText(resto);
            }
            l.addItem(r.build());
        }
        return l.build();
    }

    static int desenho(String tipo) {
        switch (tipo) {
            case "compras": return R.drawable.tipo_compras;
            case "escola": return R.drawable.tipo_escola;
            case "festa": return R.drawable.tipo_festa;
            case "comida": return R.drawable.tipo_comida;
            case "saude": return R.drawable.tipo_saude;
            case "banco": return R.drawable.tipo_banco;
            case "casa": return R.drawable.tipo_casa;
            case "carro": return R.drawable.tipo_carro;
            case "roupa": return R.drawable.tipo_roupa;
            case "treino": return R.drawable.tipo_treino;
            case "igreja": return R.drawable.tipo_igreja;
            default: return R.drawable.tipo_outra;
        }
    }
}
