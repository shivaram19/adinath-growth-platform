package in.adinath.verify;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * The five safety invariants of the Adinath growth platform.
 * Each is a universally-quantified property over the execution trace:
 * a single counterexample proves the workflow layer broke its contract.
 */
public final class Invariants {

    private Invariants() {}

    private static String digits(String s) {
        return s == null ? "" : s.replaceAll("\\D", "");
    }

    private static String firstEmail(JsonNode person) {
        JsonNode e = person.path("emails");
        if (e.isObject()) return e.path("primaryEmail").asText(e.path("email").asText(""));
        if (e.isArray() && !e.isEmpty()) {
            JsonNode x = e.get(0);
            return x.isObject() ? x.path("email").asText(x.path("primaryEmail").asText("")) : x.asText("");
        }
        return "";
    }

    private static String firstPhone(JsonNode person) {
        JsonNode p = person.path("phones");
        if (p.isObject()) return p.path("primaryPhoneNumber").asText(p.path("phone").asText(""));
        if (p.isArray() && !p.isEmpty()) {
            JsonNode x = p.get(0);
            return x.isObject() ? x.path("phone").asText(x.path("primaryPhoneNumber").asText("")) : x.asText("");
        }
        return "";
    }

    /** I1 — No orphan campaign leads: every campaign-tagged CRM person has a Mautic contact carrying the same campaign tag. */
    public static final class NoOrphanCampaignLeads implements Invariant {
        @Override public String id() { return "I1-no-orphan-campaign-leads"; }
        @Override public String description() { return "Every campaign-tagged CRM person has a Mautic contact with the same campaign tag"; }

        @Override
        public List<Violation> check(JsonNode s) {
            List<Violation> out = new ArrayList<>();
            for (JsonNode p : s.path("persons")) {
                String campaign = p.path("customFields").path("Campaign").asText("");
                if (campaign.isBlank()) continue;
                String email = firstEmail(p);
                boolean found = false;
                for (JsonNode c : s.path("mauticContacts")) {
                    if (c.path("email").asText("").equals(email)) {
                        for (JsonNode t : c.path("tags")) {
                            if (t.asText("").equals(campaign)) { found = true; break; }
                        }
                    }
                }
                if (!found) {
                    out.add(new Violation(id(),
                            "campaign lead has no matching Mautic contact/tag",
                            p.path("name").asText("?") + " <" + email + "> campaign=" + campaign));
                }
            }
            return out;
        }
    }

    /** I2 — Approval gate: no social-proof post is scheduled without an approved content draft behind it. */
    public static final class ApprovalGate implements Invariant {
        @Override public String id() { return "I2-approval-gate"; }
        @Override public String description() { return "Every social-proof post in Postiz has an approved draft with identical text"; }

        @Override
        public List<Violation> check(JsonNode s) {
            Set<String> approved = new HashSet<>();
            for (JsonNode d : s.path("contentDrafts")) {
                if ("approved".equals(d.path("status").asText(""))) approved.add(d.path("text").asText(""));
            }
            List<Violation> out = new ArrayList<>();
            for (JsonNode post : s.path("postizPosts")) {
                for (JsonNode ch : post.path("posts")) {
                    String content = ch.path("content").asText("");
                    if (content.contains("utm_campaign=social-proof") && !approved.contains(content)) {
                        out.add(new Violation(id(),
                                "social-proof post scheduled without an approved draft",
                                "post " + post.path("id").asText("?") + " channel " + ch.path("integration").asText("?")));
                    }
                }
            }
            return out;
        }
    }

    /** I3 — No null outbound: every outbound WhatsApp message has a recipient and a body. */
    public static final class NoNullOutbound implements Invariant {
        @Override public String id() { return "I3-no-null-outbound"; }
        @Override public String description() { return "Every outbox message has a non-empty recipient and text"; }

        @Override
        public List<Violation> check(JsonNode s) {
            List<Violation> out = new ArrayList<>();
            for (JsonNode m : s.path("outbox")) {
                if (m.path("to").asText("").isBlank() || m.path("text").asText("").isBlank()) {
                    out.add(new Violation(id(), "outbound message with blank recipient or text", m.toString()));
                }
            }
            return out;
        }
    }

    /** I4 — Confirmation after capture: every campaign lead received the WhatsApp confirmation. */
    public static final class ConfirmationAfterCapture implements Invariant {
        @Override public String id() { return "I4-confirmation-after-capture"; }
        @Override public String description() { return "Every campaign-tagged person has a 'registered' WhatsApp confirmation to their phone"; }

        @Override
        public List<Violation> check(JsonNode s) {
            List<Violation> out = new ArrayList<>();
            for (JsonNode p : s.path("persons")) {
                String campaign = p.path("customFields").path("Campaign").asText("");
                if (campaign.isBlank()) continue;
                String phone = digits(firstPhone(p));
                if (phone.isBlank()) continue;
                boolean confirmed = false;
                for (JsonNode m : s.path("outbox")) {
                    if (digits(m.path("to").asText("")).contains(phone)
                            && m.path("text").asText("").toLowerCase().contains("registered")) {
                        confirmed = true;
                        break;
                    }
                }
                if (!confirmed) {
                    out.add(new Violation(id(),
                            "campaign lead never received the WhatsApp confirmation",
                            p.path("name").asText("?") + " phone=" + phone));
                }
            }
            return out;
        }
    }

    /** I5 — Review requests recorded: every review-request message sent is tracked for follow-up. */
    public static final class ReviewRequestRecorded implements Invariant {
        @Override public String id() { return "I5-review-request-recorded"; }
        @Override public String description() { return "Every outbox message containing the GBP review link has a review_requests record"; }

        @Override
        public List<Violation> check(JsonNode s) {
            List<Violation> out = new ArrayList<>();
            for (JsonNode m : s.path("outbox")) {
                if (!m.path("text").asText("").contains("share.google")) continue;
                String to = digits(m.path("to").asText(""));
                boolean recorded = false;
                for (JsonNode r : s.path("reviewRequests")) {
                    if (digits(r.path("to").asText("")).equals(to)) { recorded = true; break; }
                }
                if (!recorded) {
                    out.add(new Violation(id(), "review request sent but not recorded", "to=" + to));
                }
            }
            return out;
        }
    }

    public static List<Invariant> all() {
        return List.of(
                new NoOrphanCampaignLeads(),
                new ApprovalGate(),
                new NoNullOutbound(),
                new ConfirmationAfterCapture(),
                new ReviewRequestRecorded());
    }
}
