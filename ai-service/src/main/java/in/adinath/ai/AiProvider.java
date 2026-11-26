package in.adinath.ai;

import java.util.List;

/**
 * AI provider abstraction. MockAiProvider is deterministic (default, no key
 * needed); HttpAiProvider calls an OpenAI-compatible API when ai.provider=http.
 */
public interface AiProvider {

    String name();

    DraftResult draftPost(String reviewText, String author, int rating);

    ReplyResult draftReviewReply(String reviewText, String author, int rating);

    FaqResult faqAnswer(String question);

    EmailResult nurtureEmail(String name, int day, String campaign);

    ScoreResult scoreLead(String source, String campaign, int messageCount, boolean responded);

    record DraftResult(String text) {}

    record ReplyResult(String text) {}

    record FaqResult(boolean matched, String answer) {}

    record EmailResult(String subject, String body) {}

    record ScoreResult(int score, String grade, List<String> reasons) {}
}
