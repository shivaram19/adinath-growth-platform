package in.adinath.ai;

import io.quarkus.test.junit.QuarkusTest;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;
import static org.hamcrest.CoreMatchers.*;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;

@QuarkusTest
class AiResourceTest {

    @Test
    void draftPostContainsAuthorUtmAndMarker() {
        given()
                .contentType("application/json")
                .body("{\"reviewText\":\"Best yoga studio in Bengaluru!\",\"author\":\"Test Reviewer\",\"rating\":5}")
                .when().post("/ai/draft-post")
                .then().statusCode(200)
                .body("provider", equalTo("mock"))
                .body("text", containsString("Test Reviewer"))
                .body("text", containsString("utm_campaign=social-proof"))
                .body("text", containsString("#AdinathYoga"));
    }

    @Test
    void draftReviewReplyAdaptsToRating() {
        given().contentType("application/json")
                .body("{\"reviewText\":\"Loved it\",\"author\":\"Priya Sharma\",\"rating\":5}")
                .when().post("/ai/draft-review-reply")
                .then().statusCode(200)
                .body("text", containsString("Priya"))
                .body("text", containsString("Team Adinath"));
        given().contentType("application/json")
                .body("{\"reviewText\":\"Not good\",\"author\":\"Arun\",\"rating\":1}")
                .when().post("/ai/draft-review-reply")
                .then().statusCode(200)
                .body("text", containsString("sorry"))
                .body("text", containsString("make it right"));
    }

    @Test
    void faqAnswerMatchesFeesQuestion() {
        given().contentType("application/json").body("{\"question\":\"what are the fees?\"}")
                .when().post("/ai/faq-answer")
                .then().statusCode(200)
                .body("matched", equalTo(true))
                .body("answer", containsString("2,500"));
    }

    @Test
    void faqAnswerDeclinesUnknownQuestion() {
        given().contentType("application/json").body("{\"question\":\"do you teach aerial yoga for kids\"}")
                .when().post("/ai/faq-answer")
                .then().statusCode(200)
                .body("matched", equalTo(false));
    }

    @Test
    void nurtureEmailDayZeroWelcomesByName() {
        given().contentType("application/json")
                .body("{\"name\":\"Anita Deshpande\",\"day\":0,\"campaign\":\"new-year-2027\"}")
                .when().post("/ai/nurture-email")
                .then().statusCode(200)
                .body("subject", containsString("Anita"))
                .body("body", containsString("21-Day Challenge"));
    }

    @Test
    void scoreLeadGradesHotLeadA() {
        given().contentType("application/json")
                .body("{\"source\":\"whatsapp\",\"campaign\":\"new-year-2027\",\"messageCount\":2,\"responded\":true}")
                .when().post("/ai/score-lead")
                .then().statusCode(200)
                .body("score", greaterThanOrEqualTo(70))
                .body("grade", equalTo("A"));
    }

    @Test
    void scoreLeadGradesColdLeadC() {
        given().contentType("application/json")
                .body("{\"source\":\"unknown\",\"campaign\":\"\",\"messageCount\":0,\"responded\":false}")
                .when().post("/ai/score-lead")
                .then().statusCode(200)
                .body("grade", equalTo("C"));
    }
}
