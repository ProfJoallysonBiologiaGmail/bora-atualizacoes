package br.com.boramissoes.carro;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.CarToast;
import androidx.car.app.model.Action;
import androidx.car.app.model.ActionStrip;
import androidx.car.app.model.CarColor;
import androidx.car.app.model.Template;
import androidx.car.app.navigation.model.MessageInfo;
import androidx.car.app.navigation.model.NavigationTemplate;
import br.com.boramissoes.R;
import org.json.JSONObject;

/** Navegação curva a curva sobre o mapa do Bora!. */
final class TelaRota extends TelaBase {
    TelaRota(CarContext c, Central central) {
        super(c, central);
        // O botão voltar do carro também encerra a rota.
        c.getOnBackPressedDispatcher().addCallback(this, new androidx.activity.OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                central.encerrar();
            }
        });
    }

    @Override
    void mudou() {
        if (central.guia == null || "chegou".equals(central.guia.optString("estado"))) {
            // Chegou ou encerrou: volta para a missão, com os itens para marcar.
            if (central.guia != null) CarToast.makeText(getCarContext(), "Você chegou", CarToast.LENGTH_LONG).show();
            finish();
        } else {
            invalidate();
        }
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        JSONObject g = central.guia == null ? new JSONObject() : central.guia;
        NavigationTemplate.Builder t = new NavigationTemplate.Builder().setBackgroundColor(CarColor.createCustom(0xFFC2185B, 0xFF9C1450))
                .setMapActionStrip(botoesDoMapa())
                .setActionStrip(new ActionStrip.Builder()
                        .addAction(botao(central.mudo() ? R.drawable.carro_mudo : R.drawable.carro_voz, central::trocarVoz))
                        .addAction(new Action.Builder().setTitle("Encerrar").setOnClickListener(central::encerrar).build()).build());
        String estado = g.optString("estado");
        if (estado.equals("falhou")) {
            t.setNavigationInfo(new MessageInfo.Builder("Rota indisponível").setText("Sem internet? Vou tentar de novo sozinho.").build());
        } else if (estado.equals("gps")) {
            t.setNavigationInfo(new MessageInfo.Builder("Procurando sua localização").build());
        } else {
            t.setNavigationInfo(Guia.instrucao(getCarContext(), g));
            if (g.has("seg")) t.setDestinationTravelEstimate(Guia.chegada(g));
        }
        return t.build();
    }
}
