package com.netevo.spring.websocket;

import org.springframework.stereotype.Component;
import org.springframework.web.socket.BinaryMessage;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.BinaryWebSocketHandler;

import java.io.IOException;
import java.nio.ByteBuffer;

@Component
public class DocumentHandler extends BinaryWebSocketHandler {

    private final RoomManager roomManager;
    private final DocumentStore store;

    public DocumentHandler(RoomManager roomManager, DocumentStore store) {
        this.roomManager = roomManager;
        this.store = store;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws IOException {
        session.setBinaryMessageSizeLimit(1024 * 1024);
        roomManager.join(room(session), session);

        // naye user ko purane saare changes bhejo
        for (byte[] data : store.load(room(session))) {
            synchronized (session) {
                session.sendMessage(new BinaryMessage(data));
            }
        }
    }

    @Override
    protected void handleBinaryMessage(WebSocketSession session, BinaryMessage message) {
        ByteBuffer buffer = message.getPayload().duplicate();
        byte[] data = new byte[buffer.remaining()];
        buffer.get(data);

        // Yjs: byte0 = 0 matlab sync; byte1 = 1 ya 2 matlab document change
        if (data.length > 1 && data[0] == 0 && (data[1] == 1 || data[1] == 2)) {
            store.save(room(session), data);
        }
        roomManager.broadcast(room(session), session, message);
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        roomManager.leave(room(session), session);
    }

    private String room(WebSocketSession session) {
        return (String) session.getAttributes().get("documentId");
    }
}