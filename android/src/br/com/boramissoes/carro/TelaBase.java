package br.com.boramissoes.carro;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.model.Action;
import androidx.car.app.model.ActionStrip;
import androidx.car.app.model.CarColor;
import androidx.car.app.model.OnClickListener;
import androidx.lifecycle.DefaultLifecycleObserver;
import androidx.lifecycle.LifecycleOwner;
import br.com.boramissoes.R;

/** Atualiza a tela quando a página manda novidades e oferece os botões do mapa. */
abstract class TelaBase extends Screen implements DefaultLifecycleObserver {
    static final CarColor ROSA = CarColor.createCustom(0xFFFF3F8E, 0xFFFF3F8E);
    final Central central;

    TelaBase(CarContext c, Central central) {
        super(c);
        this.central = central;
        getLifecycle().addObserver(this);
    }

    @Override
    public void onStart(@NonNull LifecycleOwner d) {
        central.ouvir(this::mudou);
        mudou();
    }

    void mudou() {
        invalidate();
    }

    Action botao(int desenho, OnClickListener f) {
        return new Action.Builder().setIcon(Guia.icone(getCarContext(), desenho)).setOnClickListener(f).build();
    }

    ActionStrip botoesDoMapa() {
        return new ActionStrip.Builder().addAction(Action.PAN)
                .addAction(botao(R.drawable.carro_centrar, () -> central.pedir("centrar")))
                .addAction(botao(R.drawable.carro_mais, () -> central.pedir("escala", -1, -1, 2)))
                .addAction(botao(R.drawable.carro_menos, () -> central.pedir("escala", -1, -1, .5))).build();
    }
}
