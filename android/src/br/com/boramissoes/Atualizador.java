package br.com.boramissoes;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;
import java.util.Base64;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.json.JSONObject;

/**
 * Baixa pacotes novos da pasta web/ sem reinstalar o app.
 * Só aceita pacote assinado com a mesma chave do APK. Só baixa arquivos públicos: nada sai do celular.
 */
final class Atualizador {
    private static final int LIMITE = 20 * 1024 * 1024;

    private final File base;
    private final int embutido;
    private final int versaoApp;
    private final PublicKey chave;
    private final String endereco;

    Atualizador(File base, int embutido, int versaoApp, PublicKey chave, String endereco) {
        this.base = base;
        this.embutido = embutido;
        this.versaoApp = versaoApp;
        this.chave = chave;
        this.endereco = endereco;
    }

    /** Pasta do pacote baixado mais novo que o embutido, ou null para usar o embutido. */
    synchronized File pasta() {
        int maior = embutido;
        File melhor = null;
        File[] todas = base.listFiles();
        if (todas == null) return null;
        for (File f : todas) {
            int n = numero(f);
            if (n > maior && new File(f, "index.html").isFile()) {
                maior = n;
                melhor = f;
            }
        }
        return melhor;
    }

    /** Descarta um pacote que não abriu e não o baixa de novo. */
    synchronized void recusar(File pasta) throws IOException {
        int n = numero(pasta);
        apagar(pasta);
        base.mkdirs();
        new File(base, "recusado-" + n).createNewFile();
    }

    /** Confere e baixa. Devolve {pacote, versao, novo, apk}: novo = pacote baixado agora; apk = endereço, se há instalador mais novo. */
    JSONObject conferir() throws Exception {
        JSONObject envelope = new JSONObject(new String(baixar("versao.json?t=" + System.currentTimeMillis()), StandardCharsets.UTF_8));
        byte[] dados = Base64.getDecoder().decode(envelope.getString("dados"));
        Signature s = Signature.getInstance("SHA256withRSA");
        s.initVerify(chave);
        s.update(dados);
        if (!s.verify(Base64.getDecoder().decode(envelope.getString("assinatura")))) throw new IOException("assinatura não confere");
        JSONObject info = new JSONObject(new String(dados, StandardCharsets.UTF_8));
        int pacote = info.getInt("pacote");
        JSONObject r = new JSONObject().put("pacote", pacote).put("versao", info.getString("versao")).put("novo", false);
        if (info.getInt("versaoApk") > versaoApp) r.put("apk", info.getString("apk"));
        File atual = pasta();
        boolean serve = pacote > (atual == null ? embutido : numero(atual))
                && info.getInt("appMinimo") <= versaoApp && !new File(base, "recusado-" + pacote).exists();
        if (serve) {
            byte[] zip = baixar(info.getString("arquivo"));
            if (!info.getString("sha256").equals(sha256(zip))) throw new IOException("pacote corrompido");
            instalar(pacote, zip);
            r.put("novo", true);
        }
        return r;
    }

    private synchronized void instalar(int pacote, byte[] zip) throws IOException {
        File destino = new File(base, "web-" + pacote);
        File tmp = new File(base, "baixando");
        apagar(tmp);
        apagar(destino);
        String raiz = tmp.getCanonicalPath() + File.separator;
        try (ZipInputStream z = new ZipInputStream(new ByteArrayInputStream(zip))) {
            for (ZipEntry e; (e = z.getNextEntry()) != null; ) {
                if (e.isDirectory()) continue;
                File f = new File(tmp, e.getName());
                if (!f.getCanonicalPath().startsWith(raiz)) throw new IOException("caminho inválido no pacote");
                f.getParentFile().mkdirs();
                try (FileOutputStream o = new FileOutputStream(f)) {
                    copiar(z, o);
                }
            }
        }
        if (!new File(tmp, "index.html").isFile() || !tmp.renameTo(destino)) throw new IOException("pacote incompleto");
        // Guarda só o pacote novo e o anterior, que pode estar aberto agora.
        for (File f : base.listFiles()) {
            int n = numero(f);
            if (n > 0 && n < pacote - 1 && !f.equals(anterior(pacote))) apagar(f);
        }
    }

    private File anterior(int pacote) {
        File melhor = null;
        for (File f : base.listFiles()) {
            int n = numero(f);
            if (n > 0 && n < pacote && (melhor == null || n > numero(melhor))) melhor = f;
        }
        return melhor;
    }

    private byte[] baixar(String arquivo) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(endereco + arquivo).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setUseCaches(false);
        try (InputStream i = c.getInputStream()) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            copiar(i, o);
            return o.toByteArray();
        } finally {
            c.disconnect();
        }
    }

    private static void copiar(InputStream i, java.io.OutputStream o) throws IOException {
        byte[] b = new byte[16384];
        int total = 0;
        for (int n; (n = i.read(b)) > 0; ) {
            if ((total += n) > LIMITE) throw new IOException("arquivo grande demais");
            o.write(b, 0, n);
        }
    }

    private static int numero(File f) {
        String n = f.getName();
        return n.matches("web-\\d{1,9}") ? Integer.parseInt(n.substring(4)) : 0;
    }

    private static String sha256(byte[] b) throws Exception {
        StringBuilder s = new StringBuilder();
        for (byte x : MessageDigest.getInstance("SHA-256").digest(b)) s.append(String.format("%02x", x));
        return s.toString();
    }

    private static void apagar(File f) throws IOException {
        File[] dentro = f.listFiles();
        if (dentro != null) for (File d : dentro) apagar(d);
        Files.deleteIfExists(f.toPath());
    }
}
