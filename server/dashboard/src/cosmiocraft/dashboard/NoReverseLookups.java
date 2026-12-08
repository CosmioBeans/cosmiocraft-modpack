package cosmiocraft.dashboard;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.net.spi.InetAddressResolver;
import java.net.spi.InetAddressResolverProvider;
import java.util.stream.Stream;

/**
 * Java's own name lookups, without reverse lookups (from an address to a name). Java's HTTPS server looks up the
 * name of every address that connects before the TLS handshake starts. On a machine whose DNS server leaves those
 * lookups unanswered (a router that isn't reachable while a VPN is up, for example), every new connection then
 * waits for the DNS timeout, 10 seconds with systemd-resolved, and browsers give up. The dashboard never uses those
 * names: the jar registers this class in META-INF/services/java.net.spi.InetAddressResolverProvider
 * (tools/build-dashboard.py writes it), so it applies whenever the dashboard runs from its jar.
 */
public final class NoReverseLookups extends InetAddressResolverProvider {
    @Override
    public InetAddressResolver get(Configuration configuration) {
        return around(configuration.builtinResolver());
    }

    @Override
    public String name() {
        return "CosmioCraft dashboard: no reverse lookups";
    }

    /** The name lookups of the given resolver, and no reverse lookups: an address stays an address. */
    static InetAddressResolver around(InetAddressResolver names) {
        return new InetAddressResolver() {
            @Override
            public Stream<InetAddress> lookupByName(String host, LookupPolicy policy) throws UnknownHostException {
                return names.lookupByName(host, policy);
            }

            @Override
            public String lookupByAddress(byte[] address) throws UnknownHostException {
                throw new UnknownHostException("the dashboard does no reverse lookups");
            }
        };
    }
}
