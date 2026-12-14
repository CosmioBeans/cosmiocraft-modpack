package io.github.cosmiobeans.cosmiocraft_server.net;

import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.SocketAddress;
import java.util.Locale;
import java.util.UUID;

/** Account kinds and addresses as the files write them. Never looks anything up in DNS. */
public final class Accounts {
    public static final String MICROSOFT = "microsoft";
    public static final String OFFLINE = "offline";
    public static final String UNKNOWN = "unknown";

    private Accounts() {
    }

    /**
     * The account kind a UUID claims: version 4 is a Microsoft (Mojang) account, version 3 is the name-based UUID
     * of an offline account. It is what the client claims, not a proof.
     */
    public static String kind(UUID uuid) {
        if (uuid == null) {
            return UNKNOWN;
        }
        return switch (uuid.version()) {
            case 4 -> MICROSOFT;
            case 3 -> OFFLINE;
            default -> UNKNOWN;
        };
    }

    /** The remote address as text, without port or IPv6 scope; "local" for in-memory connections. */
    public static String address(SocketAddress socket) {
        if (socket instanceof InetSocketAddress inet) {
            InetAddress address = inet.getAddress();
            String text = address != null ? address.getHostAddress() : inet.getHostString();
            int scope = text.indexOf('%');
            return (scope >= 0 ? text.substring(0, scope) : text).toLowerCase(Locale.ROOT);
        }
        return socket == null ? UNKNOWN : "local";
    }

    /**
     * The network an address belongs to, for limits that a client could otherwise escape by changing its address: an
     * IPv6 address's /64 (one household or phone, which can pick any address in it), an IPv4 address itself.
     * {@link #address} writes IPv6 with all eight groups.
     */
    public static String group(String address) {
        if (address == null) {
            return null;
        }
        String[] parts = address.split(":", -1);
        if (parts.length != 8) {
            return address;
        }
        return parts[0] + ':' + parts[1] + ':' + parts[2] + ':' + parts[3] + "::/64";
    }

    /** The key names are compared by: Minecraft names are case-insensitive. */
    public static String nameKey(String name) {
        return name == null ? "" : name.toLowerCase(Locale.ROOT);
    }
}
