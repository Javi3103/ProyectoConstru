package ec.espe.interviewai.auth.security;

import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

final class JsonErrorWriter {

    private JsonErrorWriter() {
    }

    static void escribir(HttpServletResponse response, int status, String mensaje) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        String json = "{\"error\":\"" + mensaje.replace("\"", "'") + "\",\"status\":" + status + "}";
        response.getWriter().write(json);
    }
}
