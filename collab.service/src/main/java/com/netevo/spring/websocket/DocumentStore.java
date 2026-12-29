package com.netevo.spring.websocket;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class DocumentStore {

    private final JdbcTemplate jdbc;

    public DocumentStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void save(String room, byte[] data) {
        jdbc.update("insert into document_updates (room, data) values (?, ?)", room, data);
    }

    public List<byte[]> load(String room) {
        return jdbc.query("select data from document_updates where room = ? order by id",
                (rs, i) -> rs.getBytes("data"), room);
    }
}