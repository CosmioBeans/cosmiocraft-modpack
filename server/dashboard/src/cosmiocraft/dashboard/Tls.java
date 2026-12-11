package cosmiocraft.dashboard;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.Inet4Address;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.KeyStore;
import java.security.Principal;
import java.security.PrivateKey;
import java.security.SecureRandom;
import java.security.cert.Certificate;
import java.security.cert.X509Certificate;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.function.Consumer;
import javax.net.ssl.KeyManager;
import javax.net.ssl.KeyManagerFactory;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLEngine;
import javax.net.ssl.X509ExtendedKeyManager;

/**
 * The dashboard's HTTPS certificate. The first time, the dashboard makes a small certificate authority of its own
 * (authority.p12 in cosmiocraft/dashboard/; its key never leaves the server) and a server certificate it signs
 * (certificate.p12), for this machine's host name and every address it has, IPv4 and IPv6. The certificate is renewed
 * while the dashboard runs: 30 days before it ends, and when the machine has an address it doesn't name. A device that
 * trusts the authority's certificate, which the Server page offers, trusts every certificate it signs.
 *
 * <p>A certificate the owner supplies replaces all of it: a PKCS#12 file at cosmiocraft/dashboard/tls.p12 with its
 * password in tls.pass. The self-signed certificate earlier dashboards made there is set aside (renamed with
 * ".replaced") the first time this one starts.
 */
public final class Tls {
    static final long RENEW_BEFORE_MS = 30 * Certificates.DAY;
    /** Renewals for new addresses are at most this often: addresses some systems rotate shouldn't make one a minute. */
    static final long RENEW_AT_MOST_MS = 3_600_000;
    /** The subject of the certificate earlier dashboards made for themselves with keytool. */
    static final String OLD_SELF_SIGNED = "CN=CosmioCraft server dashboard";
    private static final String CERT_NAME = "CosmioCraft dashboard";

    private final Path data;
    private final Path ownStore;
    private final Path ownPass;
    private final Path authorityFile;
    private final Path certificateFile;
    private final Path keysPass;
    private final Keys keys = new Keys();
    private Certificates.Issued authority;
    private X509Certificate[] chain;
    private boolean own;
    /** Whether the dashboard serves HTTPS with it: not with --http. */
    private boolean serving;
    private long issuedAt;
    private String problem;
    private Consumer<String> onIssue = reason -> {};

    public Tls(Path data) {
        this.data = data;
        this.ownStore = data.resolve("tls.p12");
        this.ownPass = data.resolve("tls.pass");
        this.authorityFile = data.resolve("authority.p12");
        this.certificateFile = data.resolve("certificate.p12");
        this.keysPass = data.resolve("keys.pass");
    }

    /** Called after each new server certificate, with the reason: "new", "addresses" or "ending". */
    public synchronized void onIssue(Consumer<String> r) {
        onIssue = r;
    }

    /** The context the HTTPS server runs with. Its certificate can change later without a restart (see {@link #check}). */
    public synchronized SSLContext context() throws IOException, GeneralSecurityException {
        serving = true;
        setOldAside();
        SSLContext ctx = SSLContext.getInstance("TLS");
        if (Files.isRegularFile(ownStore) && Files.isRegularFile(ownPass)) {
            char[] password = Files.readString(ownPass, StandardCharsets.UTF_8).strip().toCharArray();
            KeyStore ks = KeyStore.getInstance("PKCS12");
            try (InputStream in = Files.newInputStream(ownStore)) {
                ks.load(in, password);
            }
            KeyManagerFactory kmf = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
            kmf.init(ks, password);
            chain = chainOf(ks);
            own = true;
            ctx.init(kmf.getKeyManagers(), null, null);
            return ctx;
        }
        ensure(System.currentTimeMillis());
        ctx.init(new KeyManager[] {keys}, null, null);
        return ctx;
    }

    /** Renews the server certificate when it ends within 30 days or misses one of the machine's addresses. */
    public synchronized void check() {
        if (own || authority == null) return;
        try {
            ensure(System.currentTimeMillis());
            problem = null;
        } catch (IOException | GeneralSecurityException e) {
            problem = String.valueOf(e.getMessage());
        }
    }

    /** The certificate in use, for the Server page. Makes the authority and certificate when there are none yet. */
    public synchronized Map<String, Object> status() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("serving", serving);
        if (!serving) return m;
        if (!own && chain == null) {
            try {
                setOldAside();
                if (!(Files.isRegularFile(ownStore) && Files.isRegularFile(ownPass))) ensure(System.currentTimeMillis());
            } catch (IOException | GeneralSecurityException e) {
                problem = String.valueOf(e.getMessage());
            }
        }
        boolean ownFiles = Files.isRegularFile(ownStore) && Files.isRegularFile(ownPass);
        m.put("own", own);
        // The owner's file is read when the dashboard starts: one put in place since then waits for the next start.
        if (!own && ownFiles) m.put("ownPending", true);
        m.put("file", "cosmiocraft/dashboard/tls.p12");
        if (problem != null) m.put("problem", problem);
        if (chain != null && chain.length > 0) {
            X509Certificate c = chain[0];
            m.put("subject", c.getSubjectX500Principal().getName());
            m.put("issuer", c.getIssuerX500Principal().getName());
            m.put("validFrom", c.getNotBefore().getTime());
            m.put("validUntil", c.getNotAfter().getTime());
            m.put("names", names(c));
            if (!own) m.put("renewsAt", c.getNotAfter().getTime() - RENEW_BEFORE_MS);
        }
        if (!own && authority != null) {
            Map<String, Object> a = new LinkedHashMap<>();
            X509Certificate c = authority.certificate();
            a.put("name", commonName(c.getSubjectX500Principal()));
            a.put("validUntil", c.getNotAfter().getTime());
            a.put("hosts", Certificates.permittedHosts(c));
            try {
                a.put("fingerprint", Certificates.fingerprint(c));
            } catch (GeneralSecurityException ignored) {
                // shown without it
            }
            m.put("authority", a);
        }
        return m;
    }

    /** The authority's certificate as PEM, or null when the owner's own certificate is in use. */
    public synchronized String authorityPem() throws GeneralSecurityException {
        if (own || authority == null) return null;
        return Certificates.pem(authority.certificate());
    }

    // ---- the authority and the certificate ----------------------------------------------------------------------

    /** Loads or makes the authority, then loads, keeps or makes the server certificate. */
    private void ensure(long now) throws IOException, GeneralSecurityException {
        char[] password = password();
        if (authority == null) authority = loadAuthority(password);
        if (authority == null) {
            List<String> hosts = hosts();
            authority = Certificates.authority("CosmioCraft dashboard authority " + randomTag(), hosts, now);
            save(authorityFile, "authority", authority.keys().getPrivate(), new X509Certificate[] {authority.certificate()}, password);
            chain = null;
        }
        if (chain == null) {
            KeyStore ks = load(certificateFile, password);
            if (ks != null) {
                X509Certificate[] found = chainOf(ks);
                PrivateKey key = (PrivateKey) ks.getKey("dashboard", password);
                if (found.length > 0 && key != null && signedBy(found[0], authority.certificate())) {
                    chain = found;
                    keys.use(ks, password);
                }
            }
        }
        String reason = chain == null ? "new" : reason(chain[0], now);
        if (reason == null) return;
        if (reason.equals("addresses") && now - issuedAt < RENEW_AT_MOST_MS) return;
        List<String> permitted = Certificates.permittedHosts(authority.certificate());
        List<String> hosts = new ArrayList<>();
        for (String h : hosts()) if (permitted.isEmpty() || Certificates.permits(permitted, h)) hosts.add(h);
        Certificates.Issued server = Certificates.server(authority, CERT_NAME, hosts, addresses(), now);
        X509Certificate[] newChain = {server.certificate(), authority.certificate()};
        KeyStore ks = save(certificateFile, "dashboard", server.keys().getPrivate(), newChain, password);
        keys.use(ks, password);
        chain = newChain;
        issuedAt = now;
        onIssue.accept(reason);
    }

    /** Why a certificate needs renewing now, or null: "ending" within 30 days, or a new "addresses" of the machine. */
    String reason(X509Certificate cert, long now) {
        if (cert.getNotAfter().getTime() - now < RENEW_BEFORE_MS) return "ending";
        Set<String> named = new TreeSet<>(names(cert));
        for (InetAddress a : addresses()) if (!named.contains(a.getHostAddress())) return "addresses";
        List<String> permitted = authority == null ? List.of() : Certificates.permittedHosts(authority.certificate());
        for (String h : hosts()) {
            if (!named.contains(h) && (permitted.isEmpty() || Certificates.permits(permitted, h))) return "addresses";
        }
        return null;
    }

    private Certificates.Issued loadAuthority(char[] password) throws GeneralSecurityException, IOException {
        KeyStore ks = load(authorityFile, password);
        if (ks == null) return null;
        Certificate c = ks.getCertificate("authority");
        PrivateKey key = (PrivateKey) ks.getKey("authority", password);
        if (!(c instanceof X509Certificate cert) || key == null) return null;
        return new Certificates.Issued(new KeyPair(cert.getPublicKey(), key), cert);
    }

    private static KeyStore load(Path file, char[] password) {
        if (!Files.isRegularFile(file)) return null;
        try (InputStream in = Files.newInputStream(file)) {
            KeyStore ks = KeyStore.getInstance("PKCS12");
            ks.load(in, password);
            return ks;
        } catch (IOException | GeneralSecurityException e) {
            return null;
        }
    }

    private static KeyStore save(Path file, String alias, PrivateKey key, X509Certificate[] chain, char[] password)
        throws IOException, GeneralSecurityException {
        KeyStore ks = KeyStore.getInstance("PKCS12");
        ks.load(null, null);
        ks.setKeyEntry(alias, key, password, chain);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ks.store(out, password);
        writePrivate(file, out.toByteArray());
        return ks;
    }

    /** The password of the dashboard's key stores, made the first time; only the server's account can read it. */
    private char[] password() throws IOException {
        if (Files.isRegularFile(keysPass)) return Files.readString(keysPass, StandardCharsets.UTF_8).strip().toCharArray();
        byte[] random = new byte[24];
        new SecureRandom().nextBytes(random);
        String password = Base64.getUrlEncoder().withoutPadding().encodeToString(random);
        Auth.writePrivate(keysPass, password + "\n");
        // A new password: stores made with an older one can't be read, and are made again.
        return password.toCharArray();
    }

    private static boolean signedBy(X509Certificate cert, X509Certificate authority) {
        try {
            cert.verify(authority.getPublicKey());
            return true;
        } catch (GeneralSecurityException e) {
            return false;
        }
    }

    /** The certificate earlier dashboards made in tls.p12 is set aside, so it isn't taken for the owner's own. */
    private void setOldAside() throws IOException {
        if (!Files.isRegularFile(ownStore) || !Files.isRegularFile(ownPass)) return;
        X509Certificate c;
        try {
            char[] password = Files.readString(ownPass, StandardCharsets.UTF_8).strip().toCharArray();
            KeyStore ks = load(ownStore, password);
            X509Certificate[] found = ks == null ? new X509Certificate[0] : chainOf(ks);
            if (found.length == 0) return;
            c = found[0];
        } catch (GeneralSecurityException e) {
            return;
        }
        if (!isOldSelfSigned(c)) return;
        Files.move(ownStore, ownStore.resolveSibling("tls.p12.replaced"), StandardCopyOption.REPLACE_EXISTING);
        Files.move(ownPass, ownPass.resolveSibling("tls.pass.replaced"), StandardCopyOption.REPLACE_EXISTING);
    }

    static boolean isOldSelfSigned(X509Certificate c) {
        return c.getSubjectX500Principal().getName().equals(OLD_SELF_SIGNED)
            && c.getIssuerX500Principal().equals(c.getSubjectX500Principal());
    }

    private static X509Certificate[] chainOf(KeyStore ks) throws GeneralSecurityException {
        for (String alias : Collections.list(ks.aliases())) {
            if (!ks.isKeyEntry(alias)) continue;
            Certificate[] c = ks.getCertificateChain(alias);
            if (c == null || c.length == 0) continue;
            X509Certificate[] out = new X509Certificate[c.length];
            for (int i = 0; i < c.length; i++) out[i] = (X509Certificate) c[i];
            return out;
        }
        return new X509Certificate[0];
    }

    private static String randomTag() {
        byte[] b = new byte[3];
        new SecureRandom().nextBytes(b);
        return String.format("%02x%02x%02x", b[0] & 0xff, b[1] & 0xff, b[2] & 0xff);
    }

    private static String commonName(Principal p) {
        for (String part : p.getName().split(",")) {
            if (part.startsWith("CN=")) return part.substring(3);
        }
        return p.getName();
    }

    /** A certificate's host names and addresses (addresses in Java's own form, as {@link #addresses} gives them). */
    static List<String> names(X509Certificate cert) {
        List<String> out = new ArrayList<>();
        try {
            Collection<List<?>> alt = cert.getSubjectAlternativeNames();
            if (alt == null) return out;
            for (List<?> n : alt) {
                if (n.size() < 2 || !(n.get(1) instanceof String v)) continue;
                int type = (Integer) n.get(0);
                if (type == 2) out.add(v.toLowerCase(Locale.ROOT));
                if (type == 7) {
                    try {
                        // Literal addresses only: never looked up.
                        out.add(InetAddress.getByAddress(InetAddress.getByName(v).getAddress()).getHostAddress());
                    } catch (IOException ignored) {
                        out.add(v);
                    }
                }
            }
        } catch (GeneralSecurityException ignored) {
            // none
        }
        return out;
    }

    // ---- this machine -------------------------------------------------------------------------------------------

    /** localhost and this machine's host name. */
    static List<String> hosts() {
        Set<String> out = new LinkedHashSet<>();
        out.add("localhost");
        try {
            String host = InetAddress.getLocalHost().getHostName().toLowerCase(Locale.ROOT);
            if (host.matches("[a-z0-9]([a-z0-9-]*[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*")) out.add(host);
        } catch (IOException ignored) {
            // no name
        }
        return new ArrayList<>(out);
    }

    /**
     * The loopback addresses and every address of this machine's interfaces that are up, IPv4 and IPv6, without
     * link-local ones (fe80::, 169.254.), which a browser can't use without the interface's name.
     */
    static List<InetAddress> addresses() {
        Set<InetAddress> out = new LinkedHashSet<>();
        try {
            out.add(InetAddress.getByAddress(new byte[] {127, 0, 0, 1}));
            out.add(InetAddress.getByAddress(loopback6()));
        } catch (IOException ignored) {
            // can't happen with literal bytes
        }
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (a.isLinkLocalAddress() || a.isMulticastAddress() || a.isAnyLocalAddress()) continue;
                    if (!(a instanceof Inet4Address) && !(a instanceof Inet6Address)) continue;
                    // Without the interface's scope: the certificate names the address alone.
                    out.add(InetAddress.getByAddress(a.getAddress()));
                }
            }
        } catch (IOException ignored) {
            // the loopback addresses only
        }
        return new ArrayList<>(out);
    }

    private static byte[] loopback6() {
        byte[] b = new byte[16];
        b[15] = 1;
        return b;
    }

    /** Writes a file only its owner can read, replacing the old one in one step. */
    static void writePrivate(Path file, byte[] bytes) throws IOException {
        Files.createDirectories(file.getParent());
        Path temp = file.resolveSibling(file.getFileName() + ".new");
        Files.deleteIfExists(temp);
        try {
            Files.createFile(temp, PosixFilePermissions.asFileAttribute(PosixFilePermissions.fromString("rw-------")));
        } catch (UnsupportedOperationException e) {
            Files.createFile(temp);
        }
        Files.write(temp, bytes);
        Files.move(temp, file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }

    /** For the tests: a context for a store already made. */
    static SSLContext contextFor(KeyStore ks, char[] password) throws GeneralSecurityException {
        Keys k = new Keys();
        k.use(ks, password);
        SSLContext ctx = SSLContext.getInstance("TLS");
        ctx.init(new KeyManager[] {k}, null, null);
        return ctx;
    }

    /** Reads a PKCS#12 store from bytes. */
    static KeyStore store(byte[] bytes, char[] password) throws IOException, GeneralSecurityException {
        KeyStore ks = KeyStore.getInstance("PKCS12");
        ks.load(new ByteArrayInputStream(bytes), password);
        return ks;
    }

    /** The key manager the HTTPS server keeps; the certificate behind it changes when it is renewed. */
    private static final class Keys extends X509ExtendedKeyManager {
        private volatile X509ExtendedKeyManager now;

        void use(KeyStore ks, char[] password) throws GeneralSecurityException {
            KeyManagerFactory kmf = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
            kmf.init(ks, password);
            for (KeyManager k : kmf.getKeyManagers()) {
                if (k instanceof X509ExtendedKeyManager x) {
                    now = x;
                    return;
                }
            }
            throw new GeneralSecurityException("no X.509 key manager");
        }

        @Override
        public String[] getClientAliases(String keyType, Principal[] issuers) {
            return null;
        }

        @Override
        public String chooseClientAlias(String[] keyType, Principal[] issuers, Socket socket) {
            return null;
        }

        @Override
        public String[] getServerAliases(String keyType, Principal[] issuers) {
            return now.getServerAliases(keyType, issuers);
        }

        @Override
        public String chooseServerAlias(String keyType, Principal[] issuers, Socket socket) {
            return now.chooseServerAlias(keyType, issuers, socket);
        }

        @Override
        public String chooseEngineServerAlias(String keyType, Principal[] issuers, SSLEngine engine) {
            return now.chooseEngineServerAlias(keyType, issuers, engine);
        }

        @Override
        public X509Certificate[] getCertificateChain(String alias) {
            return now.getCertificateChain(alias);
        }

        @Override
        public PrivateKey getPrivateKey(String alias) {
            return now.getPrivateKey(alias);
        }
    }
}
