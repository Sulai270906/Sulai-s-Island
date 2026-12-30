package com.sulai.portfolio;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class ContactController {

    private final ContactMessageRepository repository;

    public ContactController(ContactMessageRepository repository) {
        this.repository = repository;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "ok");
    }

    @PostMapping("/contact")
    public ResponseEntity<Map<String, String>> send(@Valid @RequestBody ContactRequest req) {
        repository.save(new ContactMessage(req.name().trim(), req.email().trim(), req.message().trim()));
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("status", "received"));
    }
}
