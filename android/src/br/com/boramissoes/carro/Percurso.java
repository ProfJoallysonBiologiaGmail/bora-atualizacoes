package br.com.boramissoes.carro;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.util.Log;
import br.com.boramissoes.Casa;
import br.com.boramissoes.R;

/** Mantém a localização ligada durante a rota, mesmo com o celular bloqueado. */
public class Percurso extends Service {
    private static final int ID = 2;

    static void ligar(Context c, String destino) {
        if (!Casa.temGps(c)) return;
        try {
            c.startForegroundService(new Intent(c, Percurso.class).putExtra("destino", destino));
        } catch (RuntimeException e) {
            // O Android pode recusar com o app em segundo plano. A rota segue enquanto o carro mantiver o app aberto.
            Log.w("Bora", "serviço da rota recusado", e);
        }
    }

    static void desligar(Context c) {
        c.stopService(new Intent(c, Percurso.class));
    }

    @Override
    public int onStartCommand(Intent i, int f, int id) {
        getSystemService(NotificationManager.class)
                .createNotificationChannel(new NotificationChannel("rota", "Rota no carro", NotificationManager.IMPORTANCE_LOW));
        Notification n = new Notification.Builder(this, "rota").setSmallIcon(R.drawable.aviso).setColor(getColor(R.color.rosa))
                .setContentTitle("Rota no carro").setContentText(i == null ? null : i.getStringExtra("destino"))
                .setCategory(Notification.CATEGORY_NAVIGATION).setOngoing(true).build();
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            else startForeground(ID, n);
        } catch (RuntimeException e) {
            Log.w("Bora", "serviço da rota recusado", e);
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }
}
