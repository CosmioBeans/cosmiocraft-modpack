package cosmiocraft.build;

import com.google.gson.stream.JsonReader;
import com.google.gson.stream.JsonToken;
import org.gradle.api.DefaultTask;
import org.gradle.api.GradleException;
import org.gradle.api.file.ConfigurableFileCollection;
import org.gradle.api.file.RegularFileProperty;
import org.gradle.api.provider.ListProperty;
import org.gradle.api.tasks.Input;
import org.gradle.api.tasks.InputFiles;
import org.gradle.api.tasks.OutputFile;
import org.gradle.api.tasks.PathSensitive;
import org.gradle.api.tasks.PathSensitivity;
import org.gradle.api.tasks.TaskAction;

import java.io.File;
import java.io.IOException;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Checks a mod's language files against en_us.json: the same keys, no duplicate or empty entries, the same number of
 * format placeholders in each text, and exactly the expected set of languages.
 */
public abstract class CheckLanguageFiles extends DefaultTask {
    private static final String REFERENCE = "en_us";
    private static final Pattern PLACEHOLDER = Pattern.compile("%(?:\\d+\\$)?[sd]");

    /** Language files, or folders holding them. Every *.json file found counts as one language. */
    @InputFiles
    @PathSensitive(PathSensitivity.RELATIVE)
    public abstract ConfigurableFileCollection getLanguageFiles();

    /** Every language the mod must ship, en_us included, as game locale codes. */
    @Input
    public abstract ListProperty<String> getExpectedLanguages();

    /** A short summary, written when the check passes, so Gradle can skip an unchanged check. */
    @OutputFile
    public abstract RegularFileProperty getReport();

    @TaskAction
    public void check() throws IOException {
        List<String> problems = new ArrayList<>();
        Map<String, File> files = new TreeMap<>();
        for (File file : getLanguageFiles().getAsFileTree().getFiles()) {
            if (!file.getName().endsWith(".json")) {
                continue;
            }
            String language = file.getName().substring(0, file.getName().length() - ".json".length());
            File previous = files.put(language, file);
            if (previous != null) {
                problems.add(language + ": two files, " + previous + " and " + file
                        + " (the build makes the Spanish copies from es_es.json; only es_es.json belongs in src)");
            }
        }

        Set<String> expected = new TreeSet<>(getExpectedLanguages().get());
        for (String language : expected) {
            if (!files.containsKey(language)) {
                problems.add(language + ": missing (every mod ships " + expected.size() + " language files)");
            }
        }
        for (String language : files.keySet()) {
            if (!expected.contains(language)) {
                problems.add(language + ": not one of the expected languages " + expected);
            }
        }

        Map<String, Map<String, String>> tables = new TreeMap<>();
        for (Map.Entry<String, File> entry : files.entrySet()) {
            tables.put(entry.getKey(), read(entry.getKey(), entry.getValue(), problems));
        }

        Map<String, String> reference = tables.get(REFERENCE);
        if (reference == null) {
            problems.add(REFERENCE + ".json: missing; it is the reference every other file is checked against");
        } else {
            for (Map.Entry<String, Map<String, String>> entry : tables.entrySet()) {
                if (!entry.getKey().equals(REFERENCE)) {
                    compare(entry.getKey(), reference, entry.getValue(), problems);
                }
            }
        }

        if (!problems.isEmpty()) {
            StringBuilder message = new StringBuilder("Language files do not match en_us.json:");
            for (String problem : problems) {
                message.append(System.lineSeparator()).append("  ").append(problem);
            }
            throw new GradleException(message.toString());
        }

        int keys = reference == null ? 0 : reference.size();
        String summary = "Language files: " + files.size() + "; keys in each: " + keys + System.lineSeparator();
        Files.writeString(getReport().get().getAsFile().toPath(), summary, StandardCharsets.UTF_8);
    }

    private static Map<String, String> read(String language, File file, List<String> problems) throws IOException {
        Map<String, String> table = new LinkedHashMap<>();
        try (Reader reader = Files.newBufferedReader(file.toPath(), StandardCharsets.UTF_8);
             JsonReader json = new JsonReader(reader)) {
            json.beginObject();
            while (json.hasNext()) {
                String key = json.nextName();
                if (json.peek() != JsonToken.STRING) {
                    problems.add(language + ": " + key + " is not a text");
                    json.skipValue();
                    continue;
                }
                String value = json.nextString();
                if (table.containsKey(key)) {
                    problems.add(language + ": " + key + " appears twice");
                }
                if (value.isBlank()) {
                    problems.add(language + ": " + key + " is empty");
                }
                table.put(key, value);
            }
            json.endObject();
            if (json.peek() != JsonToken.END_DOCUMENT) {
                problems.add(language + ": text after the closing brace");
            }
        } catch (IllegalStateException | java.io.EOFException | com.google.gson.stream.MalformedJsonException e) {
            problems.add(language + ": not valid JSON (" + e.getMessage() + ")");
        }
        return table;
    }

    private static void compare(String language, Map<String, String> reference, Map<String, String> table,
                                List<String> problems) {
        for (String key : reference.keySet()) {
            if (!table.containsKey(key)) {
                problems.add(language + ": missing " + key);
            }
        }
        for (String key : table.keySet()) {
            if (!reference.containsKey(key)) {
                problems.add(language + ": " + key + " is not in en_us.json");
            }
        }
        for (Map.Entry<String, String> entry : reference.entrySet()) {
            String translated = table.get(entry.getKey());
            if (translated != null && placeholders(translated) != placeholders(entry.getValue())) {
                problems.add(language + ": " + entry.getKey() + " has a different number of placeholders (%s, %d)"
                        + " than en_us.json: " + placeholders(translated) + " instead of " + placeholders(entry.getValue()));
            }
        }
    }

    private static int placeholders(String text) {
        Matcher matcher = PLACEHOLDER.matcher(text.replace("%%", ""));
        int count = 0;
        while (matcher.find()) {
            count++;
        }
        return count;
    }
}
