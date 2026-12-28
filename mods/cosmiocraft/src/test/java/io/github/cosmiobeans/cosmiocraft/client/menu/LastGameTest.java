package io.github.cosmiobeans.cosmiocraft.client.menu;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft.client.menu.LastGame.Answer;
import io.github.cosmiobeans.cosmiocraft.client.menu.LastGame.Game;
import io.github.cosmiobeans.cosmiocraft.client.menu.LastGame.Kind;
import java.io.IOException;
import java.net.ConnectException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class LastGameTest {
    @Test
    void aRecordIsReadBackAsItWasWritten() {
        Game server = new Game(Kind.SERVER, "play.example.org:25570", "Friends \"and\" Family");
        assertEquals(Optional.of(server), LastGame.parse(LastGame.text(server)));
        Game world = new Game(Kind.WORLD, "New World (2)", "New World");
        assertEquals(Optional.of(world), LastGame.parse(LastGame.text(world)));
    }

    @Test
    void aRecordWithoutANameIsCalledByItsAddressOrFolder() {
        assertEquals(Optional.of(new Game(Kind.WORLD, "Base", "Base")), LastGame.parse("{\"kind\":\"world\",\"id\":\"Base\"}"));
    }

    @Test
    void textOfAnotherShapeIsNoRecord() {
        for (String text : new String[] {"", "[]", "{", "{\"kind\":\"realm\",\"id\":\"a\",\"name\":\"b\"}",
                "{\"kind\":\"server\",\"id\":\"\",\"name\":\"b\"}", "{\"kind\":\"server\",\"id\":7,\"name\":\"b\"}",
                "{\"kind\":\"server\",\"id\":\"" + "a".repeat(LastGame.LONGEST + 1) + "\",\"name\":\"b\"}"}) {
            assertTrue(LastGame.parse(text).isEmpty(), text);
        }
    }

    @Test
    void theRecordIsKeptInTheGameFolder(@TempDir Path folder) throws IOException {
        assertTrue(LastGame.read(folder).isEmpty());
        Game game = new Game(Kind.SERVER, "127.0.0.1:25590", "Test Server");
        LastGame.write(folder, game);
        LastGame.write(folder, game);
        assertEquals(Optional.of(game), LastGame.read(folder));
        assertTrue(Files.isRegularFile(folder.resolve(LastGame.FILE)));
        Files.writeString(folder.resolve(LastGame.FILE), "not a record");
        assertTrue(LastGame.read(folder).isEmpty());
    }

    @Test
    void aServerIsCheckedUntilItAnswersOrTheQuestionFails() {
        assertEquals(Answer.CHECKING, LastGame.answer(false, false, true, false));
        assertEquals(Answer.ONLINE, LastGame.answer(false, true, true, false));
        assertEquals(Answer.OTHER_VERSION, LastGame.answer(false, true, false, false));
        assertEquals(Answer.OFFLINE, LastGame.answer(true, false, true, false));
        // A server from before 1.7 hangs up on the question and answers the older one.
        assertEquals(Answer.OTHER_VERSION, LastGame.answer(true, false, true, true));
    }

    @Test
    void aQuestionThatFailsOnTheWayOutIsNotSentWhateverItFailsWith() {
        assertTrue(LastGame.sent(() -> {
        }));
        // What the game throws for a server that refuses the connection, which its method does not declare.
        assertFalse(LastGame.sent(() -> {
            throw new ConnectException("Connection refused");
        }));
        assertFalse(LastGame.sent(() -> {
            throw new IllegalStateException();
        }));
    }
}
