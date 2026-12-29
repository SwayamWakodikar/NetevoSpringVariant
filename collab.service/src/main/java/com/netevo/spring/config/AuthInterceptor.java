package com.netevo.spring.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;
import java.util.UUID;

@Component
public class AuthInterceptor implements HandshakeInterceptor {

    private final HttpClient client = HttpClient.newHttpClient();
    private final String workspaceUrl;

    public AuthInterceptor(@Value("${workspace.url:http://localhost:8083}") String workspaceUrl) {
        this.workspaceUrl = workspaceUrl;
    }

    @Override
    public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response,
                                   WebSocketHandler handler, Map<String, Object> attributes) throws Exception {
        // path: /ws/documents/{workspaceId}/{documentId}
        String[] parts = request.getURI().getPath().split("/");
        String token = UriComponentsBuilder.fromUri(request.getURI())
                .build().getQueryParams().getFirst("token");

        if (token != null && parts.length == 5) {
            UUID workspaceId = UUID.fromString(parts[3]);
            HttpRequest check = HttpRequest.newBuilder(
                            URI.create(workspaceUrl + "/api/workspace/" + workspaceId))
                    .header("Authorization", "Bearer " + token)
                    .build();

            if (client.send(check, HttpResponse.BodyHandlers.discarding()).statusCode() == 200) {
                attributes.put("documentId", workspaceId + ":" + parts[4]);
                return true;
            }
        }
        response.setStatusCode(HttpStatus.FORBIDDEN);
        return false;
    }

    @Override
    public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response,
                               WebSocketHandler handler, Exception exception) {
    }
}