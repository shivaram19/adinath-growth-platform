package in.adinath.verify;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Mutation tests for the verifier itself: a valid trace must pass all five
 * invariants, and every single-point mutation must be caught by exactly the
 * invariant that guards it. A verifier that cannot detect a seeded violation
 * proves nothing.
 */
class TraceCheckerTest {

    ObjectMapper mapper;
    TraceChecker checker;

    @BeforeEach
    void setUp() {
        mapper = new ObjectMapper();
        checker = new TraceChecker();
        checker.mapper = mapper;
    }

    /** A minimal trace in which every workflow contract holds. */
    ObjectNode validTrace() {
        ObjectNode s = mapper.createObjectNode();
        var persons = s.putArray("persons");
        persons.addObject()
                .put("id", "person-1").put("name", "Anita")
                .put("createdAt", "2026-11-26T00:00:00Z")
                .set("emails", mapper.createArrayNode().add(mapper.createObjectNode().put("email", "anita@x.com")));
        ((ObjectNode) persons.get(0)).set("phones", mapper.createArrayNode().add(mapper.createObjectNode().put("phone", "919812345999")));
        ((ObjectNode) persons.get(0)).set("customFields",
                mapper.createObjectNode().put("Campaign", "new-year-2027").put("Lead Source", "campaign"));

        s.putArray("mauticContacts").addObject()
                .put("email", "anita@x.com")
                .set("tags", mapper.createArrayNode().add("new-year-2027"));

        var outbox = s.putArray("outbox");
        outbox.addObject().put("to", "919812345999").put("text", "You are registered for the challenge");
        outbox.addObject().put("to", "919812345999").put("text", "Please review us: https://share.google/abc");

        s.putArray("reviewRequests").addObject().put("to", "919812345999");

        s.putArray("contentDrafts").addObject()
                .put("status", "approved")
                .put("text", "Great studio — A. utm_campaign=social-proof");

        s.putArray("postizPosts").addObject().put("id", "post-1")
                .set("posts", mapper.createArrayNode()
                        .add(mapper.createObjectNode().put("integration", "instagram").put("content", "Great studio — A. utm_campaign=social-proof")));
        return s;
    }

    private boolean invariantOk(ObjectNode report, String id) {
        for (var r : report.path("results")) {
            if (id.equals(r.path("id").asText())) return r.path("ok").asBoolean();
        }
        fail("invariant not found: " + id);
        return false;
    }

    @Test
    void validTracePassesAllInvariants() {
        ObjectNode report = checker.check(validTrace());
        assertTrue(report.path("ok").asBoolean(), "valid trace must pass: " + report);
        assertEquals(5, report.path("invariantsChecked").asInt());
    }

    @Test
    void i1DetectsOrphanCampaignLead() {
        ObjectNode s = validTrace();
        s.putArray("mauticContacts"); // remove the contact
        ObjectNode report = checker.check(s);
        assertFalse(report.path("ok").asBoolean());
        assertFalse(invariantOk(report, "I1-no-orphan-campaign-leads"));
    }

    @Test
    void i2DetectsUnapprovedSocialProofPost() {
        ObjectNode s = validTrace();
        ((ObjectNode) s.path("postizPosts").get(0).path("posts").get(0))
                .put("content", "sneaked in without approval utm_campaign=social-proof");
        ObjectNode report = checker.check(s);
        assertFalse(invariantOk(report, "I2-approval-gate"));
    }

    @Test
    void i3DetectsNullOutbound() {
        ObjectNode s = validTrace();
        s.withArray("outbox").addObject().putNull("to").put("text", "orphan");
        ObjectNode report = checker.check(s);
        assertFalse(invariantOk(report, "I3-no-null-outbound"));
    }

    @Test
    void i4DetectsMissingConfirmation() {
        ObjectNode s = validTrace();
        ((ObjectNode) s.path("outbox").get(0)).put("text", "something else entirely");
        ObjectNode report = checker.check(s);
        assertFalse(invariantOk(report, "I4-confirmation-after-capture"));
    }

    @Test
    void i5DetectsUnrecordedReviewRequest() {
        ObjectNode s = validTrace();
        s.putArray("reviewRequests"); // remove the record
        ObjectNode report = checker.check(s);
        assertFalse(invariantOk(report, "I5-review-request-recorded"));
    }
}
