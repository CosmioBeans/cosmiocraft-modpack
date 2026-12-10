package cosmiocraft.dashboard;

import java.io.IOException;

/**
 * A request the dashboard refused or couldn't carry out, with its problem for the page. Every part that acts on a
 * request (the players, server control, backups, the web side) throws this one.
 */
public final class RequestError extends Exception {
    private final Problem problem;

    public RequestError(String code, String english, Object... values) {
        this(new Problem(code, english, values));
    }

    public RequestError(Problem problem) {
        super(problem.getMessage(), problem);
        this.problem = problem;
    }

    public static RequestError of(IOException e) {
        return new RequestError(Problem.of(e));
    }

    public Problem problem() {
        return problem;
    }
}
