package in.adinath.ai;

import jakarta.enterprise.context.ApplicationScoped;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Deterministic AI provider — the mock-mode default, same philosophy as the
 * ghost mocks: production-shaped behavior, zero external dependencies.
 * Every output carries markers (#AdinathYoga) so tests can prove the AI path ran.
 */
@ApplicationScoped
public class MockAiProvider implements AiProvider {

    private static final String LANDING = "https://adinath.mydomainbook.com";

    private static final Map<String[], String> FAQ = Map.of(
            new String[]{"fee", "fees", "price", "cost", "charges"},
            "Our regular classes are Rs 2,500/month (online or in-studio). The January 21-Day Challenge early-bird is Rs 1,999. Details: " + LANDING,
            new String[]{"timing", "timings", "schedule", "batch"},
            "Batches: Morning 6:30 & 7:30 AM, Evening 6:00 & 7:00 PM (Mon-Sat). Sunday: guided meditation 8 AM.",
            new String[]{"location", "address", "where", "direction"},
            "We are at Adinath Yoga & Meditation, Bengaluru. Reply here and we will send you the location pin.",
            new String[]{"trial", "demo", "first class", "free class"},
            "Yes! Your first class is free. Tell us morning or evening and we will book your trial slot.",
            new String[]{"parking"},
            "Two-wheeler parking is available at the studio; car parking is on the street nearby.",
            new String[]{"online", "zoom", "virtual"},
            "Yes, all regular batches run hybrid — join on Zoom from anywhere. The 21-Day Challenge is fully online-friendly.",
            new String[]{"teacher training", "ttc", "certification", "instructor course"},
            "Our 200-hour Teacher Training cohort starts in March. Reply TTC and we will send the syllabus and fees.",
            new String[]{"personal", "1-on-1", "one on one", "private", "individual"},
            "1-on-1 sessions with a senior teacher are available — Rs 1,200/session, online or in-studio. We will share slots once you tell us your preferred time.",
            new String[]{"meditation", "breathwork", "pranayama"},
            "Daily breathwork & meditation sessions run every morning. The January 21-Day Challenge is built entirely around them."
    );

    @Override
    public String name() {
        return "mock";
    }

    @Override
    public DraftResult draftPost(String reviewText, String author, int rating) {
        String quote = reviewText == null ? "" : reviewText.trim();
        String stars = "⭐".repeat(Math.max(1, Math.min(5, rating)));
        String text = quote + "\n\n— " + author + ", on Google " + stars + "\n\n"
                + "Practise with us at Adinath Yoga & Meditation, Bengaluru.\n"
                + LANDING + "?utm_source=google&utm_medium=review&utm_campaign=social-proof\n\n"
                + "#AdinathYoga #YogaBengaluru #NewYearNewYou";
        return new DraftResult(text);
    }

    @Override
    public ReplyResult draftReviewReply(String reviewText, String author, int rating) {
        String first = author == null || author.isBlank() ? "there" : author.split(" ")[0];
        String text;
        if (rating >= 4) {
            text = "Thank you so much, " + first + "! It means a lot to our small studio that the practice helped. "
                    + "We look forward to seeing you on the mat again. — Team Adinath";
        } else if (rating == 3) {
            text = "Thank you for the honest feedback, " + first + ". We are glad parts of the experience worked for you, "
                    + "and we would love to hear what we could do better — please message us directly. — Team Adinath";
        } else {
            text = "We are sorry we fell short, " + first + ". This is not the experience we want anyone to have. "
                    + "Please reach us directly so we can make it right personally. — Team Adinath";
        }
        return new ReplyResult(text);
    }

    @Override
    public FaqResult faqAnswer(String question) {
        String q = question == null ? "" : question.toLowerCase();
        for (var entry : FAQ.entrySet()) {
            for (String key : entry.getKey()) {
                if (q.contains(key)) {
                    return new FaqResult(true, entry.getValue());
                }
            }
        }
        return new FaqResult(false, null);
    }

    @Override
    public EmailResult nurtureEmail(String name, int day, String campaign) {
        String first = name == null || name.isBlank() ? "there" : name.split(" ")[0];
        return switch (day) {
            case 0 -> new EmailResult(
                    "Welcome to the 21-Day Challenge, " + first + "!",
                    "Namaste " + first + ",\n\nYour seat in the Adinath 21-Day Challenge (" + campaign + ") is confirmed. "
                            + "Day 1 starts with 10 minutes of morning breathwork — we will send the practice link on WhatsApp.\n\n"
                            + "— Team Adinath");
            case 2 -> new EmailResult(
                    first + ", here is what past challengers say",
                    "Namaste " + first + ",\n\n\"I have started every January for years. This is the first one that stuck.\" — Priya, Indiranagar\n\n"
                            + "The difference: 15 minutes a day, a teacher who knows your name, and a group that notices when you skip.\n\n— Team Adinath");
            case 5 -> new EmailResult(
                    "Early-bird ends soon, " + first,
                    "Namaste " + first + ",\n\nEarly-bird pricing (Rs 1,999) for the 21-Day Challenge ends Dec 31. "
                            + "Reserve your seat: " + LANDING + "/join\n\n— Team Adinath");
            default -> new EmailResult(
                    "Your practice check-in, " + first,
                    "Namaste " + first + ",\n\nA gentle reminder from Adinath Yoga — consistency beats intensity. See you on the mat.\n\n— Team Adinath");
        };
    }

    @Override
    public ScoreResult scoreLead(String source, String campaign, int messageCount, boolean responded) {
        int score = switch (source == null ? "" : source) {
            case "whatsapp" -> 30;
            case "instagram" -> 25;
            case "campaign" -> 25;
            case "facebook" -> 20;
            case "web_widget" -> 15;
            default -> 10;
        };
        List<String> reasons = new ArrayList<>();
        reasons.add("source=" + source + " (+" + score + ")");
        if (campaign != null && !campaign.isBlank()) {
            score += 20;
            reasons.add("campaign-tagged (+" + 20 + ")");
        }
        if (messageCount > 0) {
            score += 10;
            reasons.add("sent a message (+" + 10 + ")");
        }
        if (responded) {
            score += 20;
            reasons.add("we responded (+" + 20 + ")");
        }
        score = Math.min(100, score);
        String grade = score >= 70 ? "A" : score >= 45 ? "B" : "C";
        return new ScoreResult(score, grade, reasons);
    }
}
