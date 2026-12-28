package br.com.boramissoes;

import java.io.File;
import java.io.FileInputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.PublicKey;

/** Uso: TesteAtualizador chave.p12 senha http://servidor/ pasta-servida (com o pacote 3, app mínimo 2, APK 9). */
public class TesteAtualizador {
    static void ok(boolean b, String nome) {
        if (!b) throw new AssertionError(nome);
        System.out.println("ok " + nome);
    }

    static boolean falha(Atualizador a) {
        try {
            a.conferir();
            return false;
        } catch (Exception e) {
            System.out.println("   (" + e.getMessage() + ")");
            return true;
        }
    }

    public static void main(String[] x) throws Exception {
        KeyStore k = KeyStore.getInstance("PKCS12");
        k.load(new FileInputStream(x[0]), x[1].toCharArray());
        PublicKey p = k.getCertificate("bora").getPublicKey();
        PublicKey outra = KeyPairGenerator.getInstance("RSA").generateKeyPair().getPublic();
        Path t = Files.createTempDirectory("bora");
        Atualizador a = new Atualizador(new File(t.toFile(), "a"), 2, 2, p, x[2]);
        ok(a.pasta() == null, "começa no pacote embutido");
        ok(a.conferir().getBoolean("novo") && a.pasta().getName().equals("web-3"), "baixa e passa a usar o pacote novo");
        ok(a.conferir().has("apk") && !a.conferir().getBoolean("novo"), "não baixa de novo e avisa do instalador");
        a.recusar(a.pasta());
        ok(a.pasta() == null && !a.conferir().getBoolean("novo"), "pacote recusado não volta");
        ok(new Atualizador(new File(t.toFile(), "a"), 3, 2, p, x[2]).pasta() == null, "embutido igual ou mais novo vence");
        ok(!new Atualizador(new File(t.toFile(), "b"), 2, 1, p, x[2]).conferir().getBoolean("novo"), "app antigo demais não recebe o pacote");
        ok(falha(new Atualizador(new File(t.toFile(), "c"), 2, 2, outra, x[2])), "assinatura de outra chave é recusada");
        Path zip = Path.of(x[3], "web-3.zip");
        byte[] bom = Files.readAllBytes(zip);
        Files.write(zip, "estragado".getBytes(StandardCharsets.UTF_8));
        Atualizador d = new Atualizador(new File(t.toFile(), "d"), 2, 2, p, x[2]);
        ok(falha(d) && d.pasta() == null, "pacote estragado é recusado");
        Files.write(zip, bom);
    }
}
