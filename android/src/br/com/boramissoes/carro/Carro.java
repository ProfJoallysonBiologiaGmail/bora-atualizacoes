package br.com.boramissoes.carro;

import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.res.Configuration;
import androidx.annotation.NonNull;
import androidx.car.app.CarAppService;
import androidx.car.app.Screen;
import androidx.car.app.Session;
import androidx.car.app.validation.HostValidator;
import androidx.lifecycle.DefaultLifecycleObserver;
import androidx.lifecycle.LifecycleOwner;

/** Entrada do Android Auto. O carro desenha os botões e as listas; o mapa é o do próprio Bora! (web/carro.html). */
public class Carro extends CarAppService {
    @NonNull
    @Override
    public HostValidator createHostValidator() {
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) return HostValidator.ALLOW_ALL_HOSTS_VALIDATOR;
        return new HostValidator.Builder(getApplicationContext()).addAllowedHosts(androidx.car.app.R.array.hosts_allowlist_sample).build();
    }

    @NonNull
    @Override
    public Session onCreateSession() {
        return new Sessao();
    }

    static final class Sessao extends Session {
        private Central central;

        @NonNull
        @Override
        public Screen onCreateScreen(@NonNull Intent i) {
            central = new Central(getCarContext());
            new MapaCarro(getCarContext(), central).ligar(getLifecycle());
            getLifecycle().addObserver(new DefaultLifecycleObserver() {
                @Override
                public void onDestroy(@NonNull LifecycleOwner d) {
                    central.fechar();
                }
            });
            return new TelaMissoes(getCarContext(), central);
        }

        @Override
        public void onCarConfigurationChanged(@NonNull Configuration nova) {
            if (central != null) central.pedir("noite", getCarContext().isDarkMode());
        }
    }
}
