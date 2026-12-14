package cosmiocraft.build;

import org.gradle.api.DefaultTask;
import org.gradle.api.GradleException;
import org.gradle.api.file.ConfigurableFileCollection;
import org.gradle.api.file.FileVisitDetails;
import org.gradle.api.file.RegularFileProperty;
import org.gradle.api.provider.ListProperty;
import org.gradle.api.provider.Property;
import org.gradle.api.tasks.Input;
import org.gradle.api.tasks.InputFiles;
import org.gradle.api.tasks.Optional;
import org.gradle.api.tasks.OutputFile;
import org.gradle.api.tasks.PathSensitive;
import org.gradle.api.tasks.PathSensitivity;
import org.gradle.api.tasks.TaskAction;

import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

/**
 * Fails when compiled classes outside the mod's client package refer to client-only code. A dedicated server has no
 * client classes, so such a reference can crash it as soon as the class loads. The check reads each class file's
 * constant pool, which names every class, field and method the class uses.
 *
 * <p>It cannot see a call to a client-only method of a class that exists on both sides; keep such calls in the
 * client package too.
 */
public abstract class CheckClientIsolation extends DefaultTask {
    /** Compiled classes to check. */
    @InputFiles
    @PathSensitive(PathSensitivity.RELATIVE)
    public abstract ConfigurableFileCollection getClassesDirectories();

    /**
     * The mod's client package in internal form, for example {@code io/github/example/mod/client/}. Classes in it may
     * use client code. Without it, no class may.
     */
    @Input
    @Optional
    public abstract Property<String> getClientPackage();

    /** Package prefixes, in internal form, that exist only in the client. */
    @Input
    public abstract ListProperty<String> getClientOnlyPrefixes();

    @OutputFile
    public abstract RegularFileProperty getReport();

    @TaskAction
    public void check() throws IOException {
        String clientPackage = getClientPackage().getOrNull();
        List<String> forbidden = new ArrayList<>(getClientOnlyPrefixes().get());
        if (clientPackage != null) {
            forbidden.add(clientPackage);
        }

        List<String> problems = new ArrayList<>();
        int[] checked = {0};
        getClassesDirectories().getAsFileTree().visit(details -> {
            if (details.isDirectory() || !details.getName().endsWith(".class")) {
                return;
            }
            String path = details.getRelativePath().getPathString();
            if (clientPackage != null && path.startsWith(clientPackage)) {
                return;
            }
            checked[0]++;
            Set<String> found = clientReferences(details, forbidden);
            if (!found.isEmpty()) {
                problems.add(path + " uses " + String.join(", ", found));
            }
        });

        if (!problems.isEmpty()) {
            StringBuilder message = new StringBuilder(clientPackage == null
                    ? "This mod runs only on a dedicated server, but these classes use client-only code:"
                    : "These classes are outside " + clientPackage + " but use client-only code, which crashes a dedicated server:");
            for (String problem : problems) {
                message.append(System.lineSeparator()).append("  ").append(problem);
            }
            throw new GradleException(message.toString());
        }
        Files.writeString(getReport().get().getAsFile().toPath(),
                "Classes checked: " + checked[0] + "; none uses client-only code" + System.lineSeparator(),
                StandardCharsets.UTF_8);
    }

    private static Set<String> clientReferences(FileVisitDetails details, List<String> forbidden) {
        Set<String> found = new TreeSet<>();
        try (InputStream in = new BufferedInputStream(details.open())) {
            for (String text : constantPoolTexts(new DataInputStream(in))) {
                for (String prefix : forbidden) {
                    int at = text.indexOf(prefix);
                    if (at >= 0) {
                        int end = at;
                        while (end < text.length() && text.charAt(end) != ';' && text.charAt(end) != ')') {
                            end++;
                        }
                        found.add(text.substring(at, end).replace('/', '.'));
                    }
                }
            }
        } catch (IOException e) {
            throw new GradleException("Could not read " + details.getRelativePath(), e);
        }
        return found;
    }

    /** Returns the UTF-8 entries of a class file's constant pool: class names, descriptors and signatures. */
    private static List<String> constantPoolTexts(DataInputStream in) throws IOException {
        if (in.readInt() != 0xCAFEBABE) {
            throw new IOException("not a class file");
        }
        in.readUnsignedShort(); // minor version
        in.readUnsignedShort(); // major version
        int count = in.readUnsignedShort();
        List<String> texts = new ArrayList<>();
        for (int index = 1; index < count; index++) {
            int tag = in.readUnsignedByte();
            switch (tag) {
                case 1 -> texts.add(in.readUTF()); // Utf8
                case 7, 8, 16, 19, 20 -> in.skipNBytes(2); // Class, String, MethodType, Module, Package
                case 15 -> in.skipNBytes(3); // MethodHandle
                case 3, 4, 9, 10, 11, 12, 17, 18 -> in.skipNBytes(4); // Integer, Float, refs, NameAndType, dynamic
                case 5, 6 -> { // Long and Double take two entries
                    in.skipNBytes(8);
                    index++;
                }
                default -> throw new IOException("unknown constant pool tag " + tag);
            }
        }
        return texts;
    }
}
