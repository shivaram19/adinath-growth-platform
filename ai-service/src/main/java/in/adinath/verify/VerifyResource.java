package in.adinath.verify;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

/**
 * Formal verification endpoints.
 *   GET  /verify/run   — pull the live trace from ghost and check all invariants
 *   POST /verify/check — check an externally supplied trace (used by tests)
 */
@Path("/verify")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class VerifyResource {

    @ConfigProperty(name = "ghost.url", defaultValue = "http://127.0.0.1:8765")
    String ghostUrl;

    @Inject
    TraceChecker checker;

    @Inject
    com.fasterxml.jackson.databind.ObjectMapper mapper;

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    @GET
    @Path("/run")
    public Response run() {
        try {
            var req = HttpRequest.newBuilder(URI.create(ghostUrl + "/state")).timeout(Duration.ofSeconds(10)).GET().build();
            var res = http.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() != 200) {
                return Response.status(502).entity("{\"error\":\"ghost /state returned " + res.statusCode() + "\"}").build();
            }
            JsonNode state = mapper.readTree(res.body());
            return Response.ok(checker.check(state)).build();
        } catch (Exception e) {
            return Response.status(502).entity("{\"error\":\"trace fetch failed: " + e.getMessage() + "\"}").build();
        }
    }

    @POST
    @Path("/check")
    public ObjectNode check(JsonNode state) {
        return checker.check(state);
    }
}
