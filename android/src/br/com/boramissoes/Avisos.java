package br.com.boramissoes;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Notificação fixa e silenciosa enquanto houver missão aberta.
 * O receptor a recoloca quando é dispensada, quando o celular liga, quando o app é atualizado e à meia-noite
 * (para "Amanhã" virar "Hoje").
 */
public class Avisos extends BroadcastReceiver {
    private static final String CANAL = "missoes";
    private static final int ID = 1;

    @Override
    public void onReceive(Context c, Intent i) {
        mostrar(c);
    }

    /** lista: [{id, titulo, local, data, hora}], já na ordem em que deve aparecer. */
    static void guardar(Context c, String lista) {
        c.getSharedPreferences("avisos", Context.MODE_PRIVATE).edit().putString("missoes", lista).apply();
        mostrar(c);
    }

    static boolean haMissoes(Context c) {
        return !lista(c).equals("[]");
    }

    private static String lista(Context c) {
        return c.getSharedPreferences("avisos", Context.MODE_PRIVATE).getString("missoes", "[]");
    }

    static void mostrar(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        try {
            JSONArray l = new JSONArray(lista(c));
            if (l.length() == 0) {
                nm.cancel(ID);
                return;
            }
            NotificationChannel canal = new NotificationChannel(CANAL, "Missões para fazer", NotificationManager.IMPORTANCE_LOW);
            canal.setShowBadge(false);
            nm.createNotificationChannel(canal);

            Intent abrir = new Intent(c, Principal.class);
            Notification.Builder b = new Notification.Builder(c, CANAL)
                    .setSmallIcon(R.drawable.aviso)
                    .setColor(c.getColor(R.color.rosa))
                    .setOngoing(true)
                    .setOnlyAlertOnce(true)
                    .setShowWhen(false)
                    .setCategory(Notification.CATEGORY_REMINDER)
                    .setDeleteIntent(chamar(c));
            JSONObject primeira = l.getJSONObject(0);
            if (l.length() == 1) {
                String detalhe = juntar(quando(primeira), primeira.optString("local"));
                b.setContentTitle(primeira.getString("titulo")).setContentText(detalhe.isEmpty() ? "Missão para fazer" : detalhe);
                abrir.putExtra("missao", primeira.getString("id"));
            } else {
                Notification.InboxStyle linhas = new Notification.InboxStyle();
                for (int i = 0; i < Math.min(l.length(), 6); i++) linhas.addLine(linha(l.getJSONObject(i)));
                if (l.length() > 6) linhas.setSummaryText("e mais " + (l.length() - 6));
                b.setContentTitle(l.length() + " missões para fazer").setContentText(linha(primeira)).setStyle(linhas);
            }
            b.setContentIntent(PendingIntent.getActivity(c, 0, abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            nm.notify(ID, b.build());

            long meiaNoite = LocalDate.now().plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli();
            c.getSystemService(AlarmManager.class).set(AlarmManager.RTC, meiaNoite + 5000, chamar(c));
        } catch (JSONException e) {
            Log.w("Bora", "lista de missões ilegível", e);
        }
    }

    private static PendingIntent chamar(Context c) {
        return PendingIntent.getBroadcast(c, 0, new Intent(c, Avisos.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static String linha(JSONObject m) throws JSONException {
        return juntar(quando(m), m.getString("titulo"));
    }

    private static String juntar(String a, String b) {
        return a.isEmpty() ? b : b.isEmpty() ? a : a + " · " + b;
    }

    private static String quando(JSONObject m) {
        if (m.optString("data").isEmpty()) return "";
        LocalDate d = LocalDate.parse(m.optString("data")), hoje = LocalDate.now();
        String dia = d.equals(hoje) ? "Hoje" : d.equals(hoje.plusDays(1)) ? "Amanhã" : d.format(DateTimeFormatter.ofPattern("dd/MM"));
        return m.optString("hora").isEmpty() ? dia : dia + " às " + m.optString("hora");
    }
}
