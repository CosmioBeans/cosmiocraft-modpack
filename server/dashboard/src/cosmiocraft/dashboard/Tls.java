package cosmiocraft.dashboard;

import java.io.IOException;
import java.io.InputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import javax.net.ssl.KeyManagerFactory;
import javax.net.ssl.SSLContext;

/**
 * HTTPS with a certificate the dashboard makes for itself the first time (with keytool, which comes with Java), for
 * this machine's names and addresses. Browsers ask once whether to trust it, as they do for a router's own pages.
 * A custom certificate can replace it: a PKCS#12 file at cosmiocraft/dashboard/tls.p12, with its
 * password in tls.pass.
 */
public final class Tls {
    private Tls() {}

    public static SSLContext context(Path data) throws IOException, GeneralSecurityException {
        Path store = data.resolve("tls.p12");
        Path pass = data.resolve("tls.pass");
        if (!Files.isRegularFile(store) || !Files.isRegularFile(pass)) make(store, pass);
        char[] password = Files.readString(pass, StandardCharsets.UTF_8).strip().toCharArray();
        KeyStore ks = KeyStore.getInstance("PKCS12");
        try (InputStream in = Files.newInputStream(store)) {
            ks.load(in, password);
        }
        KeyManagerFactory kmf = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
        kmf.init(ks, password);
        SSLContext ctx = SSLContext.getInstance("TLS");
        ctx.init(kmf.getKeyManagers(), null, null);
        return ctx;
    }

    private static void make(Path store, Path pass) throws IOException {
        Files.createDirectories(store.getParent());
        Files.deleteIfExists(store);
        byte[] random = new byte[24];
        new SecureRandom().nextBytes(random);
        String password = Base64.getUrlEncoder().withoutPadding().encodeToString(random);
        Auth.writePrivate(pass, password + "\n");

        String home = System.getProperty("java.home");
        boolean windows = System.getProperty("os.name").toLowerCase(Locale.ROOT).startsWith("windows");
        Path keytool = Path.of(home, "bin", windows ? "keytool.exe" : "keytool");
        if (!Files.isRegularFile(keytool)) {
            throw new IOException("This Java has no keytool, so the dashboard can't make its certificate. Put a "
                + "PKCS#12 certificate at " + store + " and its password in " + pass + ".");
        }
        List<String> cmd = new ArrayList<>(List.of(keytool.toString(), "-genkeypair", "-alias", "dashboard",
            "-keyalg", "EC", "-groupname", "secp256r1", "-sigalg", "SHA256withECDSA", "-validity", "3650",
            "-dname", "CN=CosmioCraft server dashboard", "-ext", "SAN=" + String.join(",", names()),
            "-keystore", store.toString(), "-storetype", "PKCS12", "-storepass:env", "DASHBOARD_TLS_PASS"));
        ProcessBuilder pb = new ProcessBuilder(cmd).redirectErrorStream(true);
        // The password goes in the environment, not on the command line, where other accounts could see it.
        pb.environment().put("DASHBOARD_TLS_PASS", password);
        Process p = pb.start();
        byte[] out = p.getInputStream().readAllBytes();
        try {
            if (!p.waitFor(60, TimeUnit.SECONDS) || p.exitValue() != 0) {
                throw new IOException("keytool couldn't make the certificate: " + new String(out, StandardCharsets.UTF_8).strip());
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IOException("Stopped while making the certificate.");
        }
        try {
            Files.setPosixFilePermissions(store, java.nio.file.attribute.PosixFilePermissions.fromString("rw-------"));
        } catch (UnsupportedOperationException ignored) {
            // Windows
        }
    }

    /** This machine's names and IPv4 addresses, for the certificate. */
    static Set<String> names() {
        Set<String> out = new LinkedHashSet<>();
        out.add("dns:localhost");
        out.add("ip:127.0.0.1");
        try {
            String host = InetAddress.getLocalHost().getHostName();
            if (host.matches("[A-Za-z0-9.-]+") && !host.equals("localhost")) out.add("dns:" + host);
        } catch (IOException ignored) {
            // no name
        }
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (a instanceof Inet4Address) out.add("ip:" + a.getHostAddress());
                }
            }
        } catch (IOException ignored) {
            // the loopback names only
        }
        return out;
    }
}
