package br.com.boramissoes.carro;

import android.content.Context;
import androidx.car.app.model.CarColor;
import androidx.car.app.model.CarIcon;
import androidx.car.app.model.DateTimeWithZone;
import androidx.car.app.model.Distance;
import androidx.car.app.navigation.model.Destination;
import androidx.car.app.navigation.model.Maneuver;
import androidx.car.app.navigation.model.RoutingInfo;
import androidx.car.app.navigation.model.Step;
import androidx.car.app.navigation.model.TravelEstimate;
import androidx.car.app.navigation.model.Trip;
import androidx.core.graphics.drawable.IconCompat;
import br.com.boramissoes.R;
import java.time.Duration;
import java.time.ZonedDateTime;
import org.json.JSONObject;

/** Traduz a instrução da página para os modelos do Android Auto. */
final class Guia {
    private Guia() {}

    static CarIcon icone(Context c, int desenho) {
        return new CarIcon.Builder(IconCompat.createWithResource(c, desenho)).build();
    }

    static Distance distancia(int metros) {
        if (metros < 950) return Distance.create(Math.max(10, Math.round(metros / 10f) * 10), Distance.UNIT_METERS);
        if (metros < 10000) return Distance.create(Math.round(metros / 100f) / 10., Distance.UNIT_KILOMETERS_P1);
        return Distance.create(Math.round(metros / 1000f), Distance.UNIT_KILOMETERS);
    }

    private static Maneuver manobra(Context c, String nome) {
        int tipo, desenho;
        switch (nome) {
            case "esquerda": tipo = Maneuver.TYPE_TURN_NORMAL_LEFT; desenho = R.drawable.rota_esquerda; break;
            case "direita": tipo = Maneuver.TYPE_TURN_NORMAL_RIGHT; desenho = R.drawable.rota_direita; break;
            case "leve_esquerda": tipo = Maneuver.TYPE_TURN_SLIGHT_LEFT; desenho = R.drawable.rota_leve_esquerda; break;
            case "leve_direita": tipo = Maneuver.TYPE_TURN_SLIGHT_RIGHT; desenho = R.drawable.rota_leve_direita; break;
            case "forte_esquerda": tipo = Maneuver.TYPE_TURN_SHARP_LEFT; desenho = R.drawable.rota_forte_esquerda; break;
            case "forte_direita": tipo = Maneuver.TYPE_TURN_SHARP_RIGHT; desenho = R.drawable.rota_forte_direita; break;
            case "retorno": tipo = Maneuver.TYPE_U_TURN_LEFT; desenho = R.drawable.rota_retorno; break;
            // O tipo "rotatória" do Android Auto exige o número da saída; o texto já diz qual é.
            case "rotatoria": tipo = Maneuver.TYPE_UNKNOWN; desenho = R.drawable.rota_rotatoria; break;
            case "chegada": tipo = Maneuver.TYPE_DESTINATION; desenho = R.drawable.rota_chegada; break;
            default: tipo = Maneuver.TYPE_STRAIGHT; desenho = R.drawable.rota_frente;
        }
        return new Maneuver.Builder(tipo).setIcon(icone(c, desenho)).build();
    }

    private static Step passo(Context c, JSONObject g) {
        String rua = g.optString("rua"), texto = g.optString("texto", "Siga em frente");
        Step.Builder s = new Step.Builder(rua.isEmpty() ? texto : texto + " · " + rua).setManeuver(manobra(c, g.optString("icone")));
        if (!rua.isEmpty()) s.setRoad(rua);
        return s.build();
    }

    static RoutingInfo instrucao(Context c, JSONObject g) {
        RoutingInfo.Builder r = new RoutingInfo.Builder();
        String estado = g.optString("estado");
        if (!estado.equals("indo") && !g.has("texto")) return r.setLoading(true).build();
        r.setCurrentStep(passo(c, g), distancia(g.optInt("em")));
        JSONObject depois = g.optJSONObject("depois");
        if (depois != null) r.setNextStep(passo(c, depois));
        return r.build();
    }

    private static TravelEstimate estimativa(int metros, long segundos) {
        return new TravelEstimate.Builder(distancia(metros), DateTimeWithZone.create(ZonedDateTime.now().plusSeconds(segundos)))
                .setRemainingTime(Duration.ofSeconds(segundos)).setRemainingTimeColor(CarColor.GREEN).build();
    }

    static TravelEstimate chegada(JSONObject g) {
        return estimativa(g.optInt("restante"), g.optLong("seg"));
    }

    static Trip viagem(Context c, JSONObject g, String destino) {
        int restante = Math.max(1, g.optInt("restante"));
        long ate = Math.round(g.optDouble("seg", 0) * g.optInt("em") / restante);
        return new Trip.Builder().addStep(passo(c, g), estimativa(g.optInt("em"), ate))
                .addDestination(new Destination.Builder().setName(destino).build(), chegada(g)).build();
    }
}
