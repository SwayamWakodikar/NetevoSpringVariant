package com.netevo.spring.websocket;

import org.springframework.stereotype.Component;
import org.springframework.web.socket.BinaryMessage;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.BinaryWebSocketHandler;

@Component
public class DocumentHandler extends BinaryWebSocketHandler {

    private final RoomManager roomManager;

    public DocumentHandler(RoomManager roomManager) {
        this.roomManager = roomManager;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        String path = session.getUri().getPath();
        String documentId = path.substring(path.lastIndexOf('/') + 1);

        session.getAttributes().put("documentId", documentId);
        session.setBinaryMessageSizeLimit(1024 * 1024);
        roomManager.join(documentId, session);
    }

    @Override
    protected void handleBinaryMessage(WebSocketSession session, BinaryMessage message) {
        roomManager.broadcast(documentId(session), session, message);
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        roomManager.leave(documentId(session), session);
    }

    private String documentId(WebSocketSession session) {
        return (String) session.getAttributes().get("documentId");
    }
}