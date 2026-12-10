package cosmiocraft.dashboard;

/** Network addresses as the game writes them in its log. */
final class Net {
    private Net() {}

    /**
     * The address without its port and the slash Java puts in front: "/203.0.113.7:51234" is 203.0.113.7, and
     * "/[2001:db8:0:0:0:0:0:1]:51234" (how Java writes an IPv6 address with a port) is 2001:db8:0:0:0:0:0:1. An IPv6
     * address without brackets has no port to take off. Null for null or blank.
     */
    static String withoutPort(String address) {
        if (address == null) return null;
        String a = address.strip();
        int slash = a.indexOf('/');
        if (slash >= 0) a = a.substring(slash + 1);
        if (a.startsWith("[")) {
            int close = a.indexOf(']');
            return close > 1 ? a.substring(1, close) : null;
        }
        int colon = a.indexOf(':');
        if (colon > 0 && colon == a.lastIndexOf(':')) a = a.substring(0, colon);
        return a.isEmpty() ? null : a;
    }
}
