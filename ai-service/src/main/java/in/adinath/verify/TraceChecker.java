package in.adinath.verify;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import java.time.Instant;
import java.util.List;

/**
 * Runs every safety invariant against an execution trace and produces a
 * verification report. A trace is the ghost /state snapshot — the complete
 * observable history of the workflow layer's effects.
 */
@ApplicationScoped
public class TraceChecker {

    @Inject
    ObjectMapper mapper;

    public ObjectNode check(JsonNode state) {
        ObjectNode report = mapper.createObjectNode();
        ArrayNode results = mapper.createArrayNode();
        boolean allOk = true;
        for (Invariant inv : Invariants.all()) {
            List<Violation> violations = inv.check(state);
            ObjectNode r = mapper.createObjectNode();
            r.put("id", inv.id());
            r.put("description", inv.description());
            r.put("ok", violations.isEmpty());
            ArrayNode vs = mapper.createArrayNode();
            for (Violation v : violations) {
                ObjectNode vn = mapper.createObjectNode();
                vn.put("message", v.message());
                vn.put("evidence", v.evidence());
                vs.add(vn);
            }
            r.set("violations", vs);
            results.add(r);
            allOk &= violations.isEmpty();
        }
        report.put("ok", allOk);
        report.put("checkedAt", Instant.now().toString());
        report.put("invariantsChecked", results.size());
        report.set("results", results);
        return report;
    }
}
