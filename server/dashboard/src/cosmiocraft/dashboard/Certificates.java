package cosmiocraft.dashboard;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.math.BigInteger;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.security.spec.ECGenParameterSpec;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

/**
 * Certificates for the dashboard's HTTPS, made with the JDK's own key and signature classes: a small certificate
 * authority, made once, and the server certificates it signs. The JDK has no public way to make a certificate, so the
 * few DER structures one needs (RFC 5280) are written here.
 *
 * <p>The authority may only sign for the host names it was made with (a name constraint), so its key, which sits on
 * the server, can't vouch for any other site on a device that trusts it. Addresses aren't constrained: they change.
 * A server certificate lasts {@link #SERVER_DAYS} days, under the 825 Apple accepts, and is for server authentication
 * only, as Apple also requires.
 */
final class Certificates {
    static final long DAY = 86_400_000L;
    static final int SERVER_DAYS = 800;
    static final int AUTHORITY_DAYS = 3650;
    private static final SecureRandom RANDOM = new SecureRandom();

    private static final String SIGNATURE = "SHA256withECDSA";
    private static final String ECDSA_SHA256 = "1.2.840.10045.4.3.2";
    private static final String COMMON_NAME = "2.5.4.3";
    private static final String ORGANIZATION = "2.5.4.10";
    private static final String SUBJECT_KEY_ID = "2.5.29.14";
    private static final String KEY_USAGE = "2.5.29.15";
    private static final String ALT_NAMES = "2.5.29.17";
    private static final String BASIC_CONSTRAINTS = "2.5.29.19";
    private static final String NAME_CONSTRAINTS = "2.5.29.30";
    private static final String AUTHORITY_KEY_ID = "2.5.29.35";
    private static final String EXTENDED_KEY_USAGE = "2.5.29.37";
    private static final String SERVER_AUTH = "1.3.6.1.5.5.7.3.1";

    private Certificates() {}

    /** A key pair and the certificate for it. */
    record Issued(KeyPair keys, X509Certificate certificate) {}

    /** An EC key pair on P-256. */
    static KeyPair keys() throws GeneralSecurityException {
        KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
        g.initialize(new ECGenParameterSpec("secp256r1"), RANDOM);
        return g.generateKeyPair();
    }

    /** A certificate authority named name, which may sign for these host names (and any address). */
    static Issued authority(String name, List<String> hosts, long now) throws GeneralSecurityException {
        return authority(name, hosts, now, null);
    }

    /**
     * A certificate authority, signed by parent (null: by itself). It signs only server certificates (no authority
     * below it) for these host names; hosts null: for any name, and authorities below it, which only the tests use.
     */
    static Issued authority(String name, List<String> hosts, long now, Issued parent) throws GeneralSecurityException {
        KeyPair keys = keys();
        byte[] subject = name(name);
        byte[] spki = keys.getPublic().getEncoded();
        List<byte[]> ext = new ArrayList<>();
        ext.add(extension(BASIC_CONSTRAINTS, true, hosts == null ? seq(bool(true)) : seq(bool(true), integer(BigInteger.ZERO))));
        ext.add(extension(KEY_USAGE, true, bits(1, new byte[] {0x06})));
        ext.add(extension(SUBJECT_KEY_ID, false, octets(keyId(spki))));
        if (parent != null) {
            ext.add(extension(AUTHORITY_KEY_ID, false, seq(tlv(0x80, keyId(parent.keys().getPublic().getEncoded())))));
        }
        if (hosts != null) {
            List<byte[]> permitted = new ArrayList<>();
            for (String h : hosts) permitted.add(seq(tlv(0x82, h.getBytes(StandardCharsets.US_ASCII))));
            ext.add(extension(NAME_CONSTRAINTS, true, seq(tlv(0xa0, permitted.toArray(new byte[0][])))));
        }
        long from = now - 3_600_000;
        byte[] issuer = parent == null ? subject : parent.certificate().getSubjectX500Principal().getEncoded();
        X509Certificate cert = sign(issuer, subject, spki, from, from + AUTHORITY_DAYS * DAY, seq(ext.toArray(new byte[0][])),
            parent == null ? keys : parent.keys());
        return new Issued(keys, cert);
    }

    /** A server certificate, signed by the authority, for these host names and addresses. */
    static Issued server(Issued authority, String name, List<String> hosts, List<InetAddress> addresses, long now)
        throws GeneralSecurityException {
        KeyPair keys = keys();
        byte[] spki = keys.getPublic().getEncoded();
        List<byte[]> alt = new ArrayList<>();
        for (String h : hosts) alt.add(tlv(0x82, h.getBytes(StandardCharsets.US_ASCII)));
        for (InetAddress a : addresses) alt.add(tlv(0x87, a.getAddress()));
        byte[] extensions = seq(
            extension(BASIC_CONSTRAINTS, true, seq()),
            extension(KEY_USAGE, true, bits(7, new byte[] {(byte) 0x80})),
            extension(EXTENDED_KEY_USAGE, false, seq(oid(SERVER_AUTH))),
            extension(ALT_NAMES, false, seq(alt.toArray(new byte[0][]))),
            extension(SUBJECT_KEY_ID, false, octets(keyId(spki))),
            extension(AUTHORITY_KEY_ID, false, seq(tlv(0x80, keyId(authority.keys().getPublic().getEncoded())))));
        long from = now - 3_600_000;
        byte[] issuer = authority.certificate().getSubjectX500Principal().getEncoded();
        X509Certificate cert = sign(issuer, name(name), spki, from, from + SERVER_DAYS * DAY, extensions, authority.keys());
        return new Issued(keys, cert);
    }

    private static X509Certificate sign(byte[] issuer, byte[] subject, byte[] spki, long from, long until,
                                        byte[] extensions, KeyPair signer) throws GeneralSecurityException {
        byte[] serial = new byte[16];
        RANDOM.nextBytes(serial);
        serial[0] = (byte) ((serial[0] & 0x7f) | 0x01);
        byte[] algorithm = seq(oid(ECDSA_SHA256));
        byte[] tbs = seq(
            tlv(0xa0, integer(BigInteger.TWO)),
            integer(new BigInteger(1, serial)),
            algorithm,
            issuer,
            seq(time(from), time(until)),
            subject,
            spki,
            tlv(0xa3, extensions));
        Signature s = Signature.getInstance(SIGNATURE);
        s.initSign(signer.getPrivate(), RANDOM);
        s.update(tbs);
        byte[] der = seq(tbs, algorithm, bits(0, s.sign()));
        X509Certificate cert = (X509Certificate) CertificateFactory.getInstance("X.509")
            .generateCertificate(new ByteArrayInputStream(der));
        cert.verify(signer.getPublic());
        return cert;
    }

    /** The host names an authority may sign for, from its name constraint; empty when it has none. */
    static List<String> permittedHosts(X509Certificate authority) {
        List<String> out = new ArrayList<>();
        byte[] ext = authority.getExtensionValue(NAME_CONSTRAINTS);
        if (ext == null) return out;
        try {
            Reader octet = new Reader(ext);
            Reader constraints = new Reader(octet.next(0x04));
            Reader nc = new Reader(constraints.next(0x30));
            while (nc.more()) {
                int tag = nc.peek();
                byte[] subtrees = nc.next(tag);
                if (tag != 0xa0) continue;
                Reader list = new Reader(subtrees);
                while (list.more()) {
                    Reader subtree = new Reader(list.next(0x30));
                    if (subtree.peek() == 0x82) out.add(new String(subtree.next(0x82), StandardCharsets.US_ASCII));
                }
            }
        } catch (IllegalArgumentException e) {
            out.clear();
        }
        return out;
    }

    /** Whether host falls under a permitted name: the name itself, or a name under it. */
    static boolean permits(List<String> permitted, String host) {
        for (String p : permitted) if (host.equals(p) || host.endsWith("." + p)) return true;
        return false;
    }

    /** A certificate in PEM, for devices to import. */
    static String pem(X509Certificate cert) throws GeneralSecurityException {
        return "-----BEGIN CERTIFICATE-----\n"
            + java.util.Base64.getMimeEncoder(64, "\n".getBytes(StandardCharsets.US_ASCII)).encodeToString(cert.getEncoded())
            + "\n-----END CERTIFICATE-----\n";
    }

    /** SHA-256 of the certificate, as pairs of hex digits joined by colons, as devices show it. */
    static String fingerprint(X509Certificate cert) throws GeneralSecurityException {
        byte[] d = MessageDigest.getInstance("SHA-256").digest(cert.getEncoded());
        StringBuilder out = new StringBuilder();
        for (byte b : d) {
            if (out.length() > 0) out.append(':');
            out.append(String.format("%02X", b & 0xff));
        }
        return out.toString();
    }

    private static byte[] keyId(byte[] spki) throws GeneralSecurityException {
        return MessageDigest.getInstance("SHA-1").digest(spki);
    }

    private static byte[] name(String commonName) {
        return seq(
            set(seq(oid(ORGANIZATION), tlv(0x0c, "CosmioCraft".getBytes(StandardCharsets.UTF_8)))),
            set(seq(oid(COMMON_NAME), tlv(0x0c, commonName.getBytes(StandardCharsets.UTF_8)))));
    }

    // ---- DER ----------------------------------------------------------------------------------------------------

    static byte[] tlv(int tag, byte[]... parts) {
        int length = 0;
        for (byte[] p : parts) length += p.length;
        ByteArrayOutputStream out = new ByteArrayOutputStream(length + 6);
        out.write(tag);
        if (length < 0x80) {
            out.write(length);
        } else if (length < 0x100) {
            out.write(0x81);
            out.write(length);
        } else if (length < 0x10000) {
            out.write(0x82);
            out.write(length >> 8);
            out.write(length);
        } else {
            out.write(0x83);
            out.write(length >> 16);
            out.write(length >> 8);
            out.write(length);
        }
        for (byte[] p : parts) out.writeBytes(p);
        return out.toByteArray();
    }

    static byte[] seq(byte[]... parts) {
        return tlv(0x30, parts);
    }

    static byte[] set(byte[]... parts) {
        return tlv(0x31, parts);
    }

    static byte[] integer(BigInteger v) {
        return tlv(0x02, v.toByteArray());
    }

    static byte[] bool(boolean v) {
        return tlv(0x01, new byte[] {(byte) (v ? 0xff : 0)});
    }

    static byte[] octets(byte[] b) {
        return tlv(0x04, b);
    }

    static byte[] bits(int unused, byte[] b) {
        byte[] all = new byte[b.length + 1];
        all[0] = (byte) unused;
        System.arraycopy(b, 0, all, 1, b.length);
        return tlv(0x03, all);
    }

    static byte[] oid(String dotted) {
        String[] arcs = dotted.split("\\.");
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        base128(out, Long.parseLong(arcs[0]) * 40 + Long.parseLong(arcs[1]));
        for (int i = 2; i < arcs.length; i++) base128(out, Long.parseLong(arcs[i]));
        return tlv(0x06, out.toByteArray());
    }

    private static void base128(ByteArrayOutputStream out, long v) {
        int groups = 1;
        for (long x = v >>> 7; x > 0; x >>>= 7) groups++;
        for (int g = groups - 1; g >= 0; g--) {
            int b = (int) ((v >>> (7 * g)) & 0x7f);
            out.write(g > 0 ? b | 0x80 : b);
        }
    }

    /** UTCTime until 2049, GeneralizedTime from 2050, as RFC 5280 asks. */
    static byte[] time(long ms) {
        var t = Instant.ofEpochMilli(ms).atZone(ZoneOffset.UTC);
        if (t.getYear() < 2050) {
            return tlv(0x17, t.format(DateTimeFormatter.ofPattern("yyMMddHHmmss'Z'")).getBytes(StandardCharsets.US_ASCII));
        }
        return tlv(0x18, t.format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss'Z'")).getBytes(StandardCharsets.US_ASCII));
    }

    private static byte[] extension(String id, boolean critical, byte[] value) {
        return critical ? seq(oid(id), bool(true), octets(value)) : seq(oid(id), octets(value));
    }

    /** Reads DER one element at a time; only what {@link #permittedHosts} needs. */
    private static final class Reader {
        private final byte[] b;
        private int at;

        Reader(byte[] b) {
            this.b = b;
        }

        boolean more() {
            return at < b.length;
        }

        int peek() {
            if (at >= b.length) throw new IllegalArgumentException("end of DER");
            return b[at] & 0xff;
        }

        byte[] next(int tag) {
            if (peek() != tag) throw new IllegalArgumentException("unexpected DER tag");
            at++;
            int length = b[at++] & 0xff;
            if (length >= 0x80) {
                int n = length & 0x7f;
                if (n < 1 || n > 3) throw new IllegalArgumentException("DER length");
                length = 0;
                for (int i = 0; i < n; i++) length = (length << 8) | (b[at++] & 0xff);
            }
            if (at + length > b.length) throw new IllegalArgumentException("DER length");
            byte[] out = java.util.Arrays.copyOfRange(b, at, at + length);
            at += length;
            return out;
        }
    }
}
