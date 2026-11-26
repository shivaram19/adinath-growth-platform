package in.adinath.verify;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.List;

/**
 * A formal safety invariant over a platform execution trace (ghost /state).
 * Invariants are safety properties: they must hold in EVERY reachable state,
 * so a single violation is a proof that the workflow layer misbehaved.
 */
public interface Invariant {

    String id();

    String description();

    List<Violation> check(JsonNode state);
}
