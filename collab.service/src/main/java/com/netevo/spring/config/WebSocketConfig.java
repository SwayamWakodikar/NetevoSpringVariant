package com.netevo.spring.config;

import com.netevo.spring.websocket.DocumentHandler;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

    private final DocumentHandler documentHandler;

    public WebSocketConfig(DocumentHandler documentHandler) {
        this.documentHandler = documentHandler;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(documentHandler, "/ws/documents/*")
                .setAllowedOrigins("http://localhost:5173");
    }
}