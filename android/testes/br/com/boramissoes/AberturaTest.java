package br.com.boramissoes;

import static org.junit.Assert.*;

import android.Manifest;
import android.app.Application;
import android.app.NotificationManager;
import android.content.Intent;
import android.graphics.Rect;
import android.view.Surface;
import android.webkit.WebView;
import android.view.ViewGroup;
import androidx.car.app.SessionInfo;
import androidx.car.app.testing.SessionController;
import androidx.car.app.testing.TestCarContext;
import androidx.lifecycle.Lifecycle;
import androidx.test.core.app.ApplicationProvider;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.Shadows;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;

/** O app abre no celular e no carro, com os arquivos da página dentro. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {28, 34, 35})
public class AberturaTest {
    private final Application app = ApplicationProvider.getApplicationContext();

    @Test
    public void celularAbreAPagina() {
        ActivityController<Principal> c = Robolectric.buildActivity(Principal.class).setup();
        ViewGroup raiz = c.get().findViewById(android.R.id.content);
        WebView w = (WebView) ((ViewGroup) raiz.getChildAt(0)).getChildAt(0);
        assertEquals("https://bora.localhost/index.html", Shadows.shadowOf(w).getLastLoadedUrl());
        c.pause().resume().newIntent(new Intent().putExtra("missao", "x")).pause().stop().destroy();
    }

    @Test
    public void paginasEstaoNoApp() {
        for (String p : new String[]{"/index.html", "/carro.html", "/carro.js", "/navegar.js", "/comum.js", "/lib/maplibre-gl.js"})
            assertEquals(p, 200, Casa.arquivo(app, null, p).getStatusCode());
        assertEquals(404, Casa.arquivo(app, null, "/nada.js").getStatusCode());
    }

    @Test
    public void avisoContinuaFixo() {
        Shadows.shadowOf(app).grantPermissions(Manifest.permission.POST_NOTIFICATIONS);
        Casa.avisos(app, "[{\"id\":\"a\",\"titulo\":\"Feira\",\"local\":\"\",\"data\":\"\",\"hora\":\"\"}]");
        NotificationManager n = app.getSystemService(NotificationManager.class);
        assertEquals(1, Shadows.shadowOf(n).size());
        Casa.avisos(app, "[]");
        assertEquals(0, Shadows.shadowOf(n).size());
    }

    @Test
    public void carroAbreOMapaNaAreaEmprestada() {
        Shadows.shadowOf(app).grantPermissions(Manifest.permission.ACCESS_FINE_LOCATION);
        TestCarContext carro = TestCarContext.createCarContext(app);
        br.com.boramissoes.carro.Carro s = Robolectric.buildService(br.com.boramissoes.carro.Carro.class).create().get();
        assertNotNull(s.createHostValidator());
        SessionController c = new SessionController(s.onCreateSession(SessionInfo.DEFAULT_SESSION_INFO), carro, new Intent());
        c.moveToState(Lifecycle.State.RESUMED);
        androidx.car.app.SurfaceCallback mapa = carro.getCarService(androidx.car.app.testing.TestAppManager.class).getSurfaceCallback();
        Surface area = new Surface(new android.graphics.SurfaceTexture(0));
        androidx.car.app.SurfaceContainer onde = new androidx.car.app.SurfaceContainer(area, 800, 480, 160);
        mapa.onSurfaceAvailable(onde);
        mapa.onVisibleAreaChanged(new Rect(300, 0, 800, 480));
        mapa.onScroll(5, 5);
        mapa.onScale(-1, -1, 2f);
        mapa.onSurfaceAvailable(onde);
        mapa.onSurfaceDestroyed(onde);
        c.moveToState(Lifecycle.State.DESTROYED);
    }
}
