import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Arrays;
import java.util.Base64;
import java.util.HexFormat;

/**
 * The Ed25519 work of tools/sign-release.py, which runs this file with "java tools/ReleaseKey.java" (Java 17 or
 * newer; Python has no Ed25519 of its own, and the build needs Java anyway).
 *
 * <pre>
 *   new FILE                      makes a key pair in FILE, which must not exist, and prints the public key
 *   public FILE                   prints the public key of the pair in FILE
 *   sign FILE DATA                prints the signature of the file DATA by the private key in FILE
 *   verify PUBLIC DATA SIGNATURE  exit status 0 when SIGNATURE is PUBLIC's signature of the file DATA, else 1
 * </pre>
 *
 * A public key is the base64 of its 32 bytes, as pack/release-keys.json lists it; a signature is the base64 of its
 * 64 bytes, as SHA256SUMS.sig holds it. FILE holds both keys of the pair as PEM (PKCS#8 and SubjectPublicKeyInfo),
 * which openssl reads too; the private key is not encrypted, so the file is for its owner alone.
 */
public class ReleaseKey {
    /** What comes before the 32 bytes of a public key in its SubjectPublicKeyInfo form. */
    private static final byte[] KEY_HEAD = HexFormat.of().parseHex("302a300506032b6570032100");

    public static void main(String[] a) throws Exception {
        String command = a.length == 0 ? "" : a[0];
        if (command.equals("new") && a.length == 2) {
            KeyPair pair = KeyPairGenerator.getInstance("Ed25519").generateKeyPair();
            String text = pem("PRIVATE KEY", pair.getPrivate().getEncoded()) + pem("PUBLIC KEY", pair.getPublic().getEncoded());
            Path file = Path.of(a[1]);
            Files.writeString(file, text, StandardCharsets.US_ASCII, StandardOpenOption.CREATE_NEW);
            try {
                Files.setPosixFilePermissions(file, PosixFilePermissions.fromString("rw-------"));
            } catch (UnsupportedOperationException e) {
                // Windows: the file has the rights of the folder it is in
            }
            System.out.println(raw(pair.getPublic().getEncoded()));
        } else if (command.equals("public") && a.length == 2) {
            System.out.println(raw(block(Files.readString(Path.of(a[1])), "PUBLIC KEY")));
        } else if (command.equals("sign") && a.length == 3) {
            PrivateKey key = KeyFactory.getInstance("Ed25519")
                .generatePrivate(new PKCS8EncodedKeySpec(block(Files.readString(Path.of(a[1])), "PRIVATE KEY")));
            Signature s = Signature.getInstance("Ed25519");
            s.initSign(key);
            s.update(Files.readAllBytes(Path.of(a[2])));
            System.out.println(Base64.getEncoder().encodeToString(s.sign()));
        } else if (command.equals("verify") && a.length == 4) {
            byte[] rawKey = Base64.getDecoder().decode(a[1]);
            if (rawKey.length != 32) throw new IllegalArgumentException("a public key is 32 bytes");
            byte[] encoded = Arrays.copyOf(KEY_HEAD, KEY_HEAD.length + 32);
            System.arraycopy(rawKey, 0, encoded, KEY_HEAD.length, 32);
            PublicKey key = KeyFactory.getInstance("Ed25519").generatePublic(new X509EncodedKeySpec(encoded));
            Signature s = Signature.getInstance("Ed25519");
            s.initVerify(key);
            s.update(Files.readAllBytes(Path.of(a[2])));
            boolean ok;
            try {
                ok = s.verify(Base64.getDecoder().decode(a[3].strip()));
            } catch (IllegalArgumentException | java.security.SignatureException e) {
                ok = false;
            }
            System.exit(ok ? 0 : 1);
        } else {
            System.err.println("usage: new FILE | public FILE | sign FILE DATA | verify PUBLIC DATA SIGNATURE");
            System.exit(2);
        }
    }

    private static String pem(String what, byte[] der) {
        return "-----BEGIN " + what + "-----\n" + Base64.getMimeEncoder(64, new byte[] {'\n'}).encodeToString(der)
            + "\n-----END " + what + "-----\n";
    }

    private static byte[] block(String text, String what) {
        String begin = "-----BEGIN " + what + "-----";
        int from = text.indexOf(begin);
        int to = text.indexOf("-----END " + what + "-----");
        if (from < 0 || to < from) throw new IllegalArgumentException("the file has no " + what);
        return Base64.getMimeDecoder().decode(text.substring(from + begin.length(), to));
    }

    /** The 32 bytes of a public key, in base64, from its SubjectPublicKeyInfo form. */
    private static String raw(byte[] encoded) {
        if (encoded.length != KEY_HEAD.length + 32) throw new IllegalArgumentException("not an Ed25519 public key");
        return Base64.getEncoder().encodeToString(Arrays.copyOfRange(encoded, KEY_HEAD.length, encoded.length));
    }
}
