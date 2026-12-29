package com.netevo.spring.websocket;

import org.springframework.stereotype.Component;
import org.springframework.web.socket.BinaryMessage;
import org.springframework.web.socket.WebSocketMessage;
import org.springframework.web.socket.WebSocketSession;

import java.io.IOException;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class RoomManager {

    private final Map<String, Set<WebSocketSession>> rooms = new ConcurrentHashMap<>();

    public void join(String documentId, WebSocketSession session) {
        rooms.compute(documentId, (id, members) -> {
            if (members == null) {
                members = ConcurrentHashMap.newKeySet();
            }
            members.add(session);
            return members;
        });
    }

    public void leave(String documentId, WebSocketSession session) {
        rooms.computeIfPresent(documentId, (id, members) -> {
            members.remove(session);
            return members.isEmpty() ? null : members;
        });
    }

    public void broadcast(String documentId, WebSocketSession sender, WebSocketMessage<?> message) {
        for (WebSocketSession member : rooms.getOrDefault(documentId, Set.of())) {
            if (member.getId().equals(sender.getId()) || !member.isOpen()) {
                continue;
            }
            try {
                synchronized (member) {
                    if (message instanceof BinaryMessage binary) {
                        member.sendMessage(new BinaryMessage(binary.getPayload().duplicate()));
                    } else {
                        member.sendMessage(message);
                    }
                }
            } catch (IOException e) {
                leave(documentId, member);
            }
        }
    }
}