package in.adinath.ai;

import jakarta.annotation.PostConstruct;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.util.HashMap;
import java.util.Map;

/**
 * AI workflow endpoints called by the n8n integration layer.
 * Mock provider by default; falls back to mock if the HTTP provider errors.
 */
@Path("/ai")
@ApplicationScoped
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class AiResource {

    @ConfigProperty(name = "ai.provider", defaultValue = "mock")
    String providerKind;

    @Inject
    MockAiProvider mock;

    @Inject
    HttpAiProvider http;

    AiProvider ai;

    @PostConstruct
    void selectProvider() {
        ai = "http".equalsIgnoreCase(providerKind) ? http : mock;
    }

    public record DraftReq(String reviewText, String author, Integer rating) {}

    public record FaqReq(String question) {}

    public record EmailReq(String name, Integer day, String campaign) {}

    public record ScoreReq(String source, String campaign, Integer messageCount, Boolean responded) {}

    @POST
    @Path("/draft-post")
    public Map<String, Object> draftPost(DraftReq r) {
        var res = call(() -> ai.draftPost(r.reviewText(), r.author(), r.rating() == null ? 5 : r.rating()),
                () -> mock.draftPost(r.reviewText(), r.author(), r.rating() == null ? 5 : r.rating()));
        return Map.of("text", res.value().text(), "provider", res.provider());
    }

    @POST
    @Path("/draft-review-reply")
    public Map<String, Object> draftReviewReply(DraftReq r) {
        var res = call(() -> ai.draftReviewReply(r.reviewText(), r.author(), r.rating() == null ? 5 : r.rating()),
                () -> mock.draftReviewReply(r.reviewText(), r.author(), r.rating() == null ? 5 : r.rating()));
        return Map.of("text", res.value().text(), "provider", res.provider());
    }

    @POST
    @Path("/faq-answer")
    public Map<String, Object> faqAnswer(FaqReq r) {
        var res = call(() -> ai.faqAnswer(r.question()), () -> mock.faqAnswer(r.question()));
        Map<String, Object> out = new HashMap<>();
        out.put("matched", res.value().matched());
        out.put("answer", res.value().answer());
        out.put("provider", res.provider());
        return out;
    }

    @POST
    @Path("/nurture-email")
    public Map<String, Object> nurtureEmail(EmailReq r) {
        int day = r.day() == null ? 0 : r.day();
        var res = call(() -> ai.nurtureEmail(r.name(), day, r.campaign()),
                () -> mock.nurtureEmail(r.name(), day, r.campaign()));
        return Map.of("subject", res.value().subject(), "body", res.value().body(), "provider", res.provider());
    }

    @POST
    @Path("/score-lead")
    public Map<String, Object> scoreLead(ScoreReq r) {
        var res = call(
                () -> ai.scoreLead(r.source(), r.campaign(), r.messageCount() == null ? 0 : r.messageCount(), Boolean.TRUE.equals(r.responded())),
                () -> mock.scoreLead(r.source(), r.campaign(), r.messageCount() == null ? 0 : r.messageCount(), Boolean.TRUE.equals(r.responded())));
        return Map.of("score", res.value().score(), "grade", res.value().grade(),
                "reasons", res.value().reasons(), "provider", res.provider());
    }

    private record WithProvider<T>(T value, String provider) {}

    private <T> WithProvider<T> call(java.util.function.Supplier<T> primary, java.util.function.Supplier<T> fallbackCall) {
        try {
            return new WithProvider<>(primary.get(), ai.name());
        } catch (RuntimeException e) {
            return new WithProvider<>(fallbackCall.get(), "mock-fallback");
        }
    }
}
