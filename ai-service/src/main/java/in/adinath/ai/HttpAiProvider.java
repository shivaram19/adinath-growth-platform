package in.adinath.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;

/**
 * OpenAI-compatible provider (any /chat/completions endpoint). Active when
 * ai.provider=http and ai.api.key is set; the resource falls back to mock on error.
 */
@ApplicationScoped
public class HttpAiProvider implements AiProvider {

    @ConfigProperty(name = "ai.base.url", defaultValue = "https://api.openai.com/v1")
    String baseUrl;

    @ConfigProperty(name = "ai.api.key")
    java.util.Optional<String> apiKey;

    @ConfigProperty(name = "ai.model", defaultValue = "gpt-4o-mini")
    String model;

    @Inject
    ObjectMapper mapper;

    @Inject
    MockAiProvider fallback;

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    @Override
    public String name() {
        return "http:" + model;
    }

    private String complete(String system, String user) {
        try {
            var body = mapper.writeValueAsString(mapper.createObjectNode()
                    .put("model", model)
                    .set("messages", mapper.createArrayNode()
                            .add(mapper.createObjectNode().put("role", "system").put("content", system))
                            .add(mapper.createObjectNode().put("role", "user").put("content", user))));
            var req = HttpRequest.newBuilder(URI.create(baseUrl + "/chat/completions"))
                    .timeout(Duration.ofSeconds(30))
                    .header("content-type", "application/json")
                    .header("authorization", "Bearer " + apiKey.orElse(""))
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            var res = http.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() != 200) throw new RuntimeException("LLM HTTP " + res.statusCode());
            JsonNode root = mapper.readTree(res.body());
            return root.path("choices").path(0).path("message").path("content").asText();
        } catch (Exception e) {
            throw new RuntimeException("LLM call failed: " + e.getMessage(), e);
        }
    }

    @Override
    public DraftResult draftPost(String reviewText, String author, int rating) {
        String text = complete(
                "You write short, warm Instagram testimonials for a yoga studio. Keep the review verbatim, add attribution and a UTM link.",
                "Turn this " + rating + "-star Google review by " + author + " into an Instagram testimonial post with link "
                        + "https://adinath.mydomainbook.com?utm_source=google&utm_medium=review&utm_campaign=social-proof:\n" + reviewText);
        return new DraftResult(text);
    }

    @Override
    public ReplyResult draftReviewReply(String reviewText, String author, int rating) {
        var mock = fallback.draftReviewReply(reviewText, author, rating);
        try {
            String text = complete(
                    "You write short, gracious owner replies to Google reviews for a yoga studio. Never defensive; for low ratings, take it offline.",
                    "Write an owner reply to this " + rating + "-star review by " + author + ":\n" + reviewText);
            return new ReplyResult(text);
        } catch (RuntimeException e) {
            return mock;
        }
    }

    @Override
    public FaqResult faqAnswer(String question) {
        // deterministic FAQ first; LLM only as phrasing fallback
        FaqResult kb = fallback.faqAnswer(question);
        if (kb.matched()) return kb;
        String answer = complete(
                "You are the WhatsApp assistant for Adinath Yoga & Meditation, Bengaluru. Answer briefly and warmly; say the team will follow up for anything uncertain.",
                question);
        return new FaqResult(true, answer);
    }

    @Override
    public EmailResult nurtureEmail(String name, int day, String campaign) {
        var mock = fallback.nurtureEmail(name, day, campaign);
        String body = complete(
                "You write short nurture emails for a yoga studio's 21-day challenge. Warm, concise, no hype.",
                "Write day-" + day + " nurture email for " + name + " in campaign " + campaign + ". Base it on:\n" + mock.body());
        return new EmailResult(mock.subject(), body);
    }

    @Override
    public ScoreResult scoreLead(String source, String campaign, int messageCount, boolean responded) {
        return fallback.scoreLead(source, campaign, messageCount, responded); // scoring stays deterministic
    }
}
