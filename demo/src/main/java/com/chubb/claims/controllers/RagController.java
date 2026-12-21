package com.chubb.claims.controllers;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.chubb.claims.services.DocumentService;
import com.chubb.claims.services.RagService;

import java.util.Map;

@RestController
@RequestMapping("/api/rag")
public class RagController {

    private final DocumentService documentService;
    private final RagService ragService;

    public RagController(
            DocumentService documentService,
            RagService ragService) {

        this.documentService = documentService;
        this.ragService = ragService;
    }

    @PostMapping("/ingest")
    public ResponseEntity<String> ingest(
            @RequestBody Map<String, String> request)
            throws Exception {

        documentService.ingest(request.get("text"));

        return ResponseEntity.ok(
                "Document ingested successfully"
        );
    }

    @PostMapping("/ask")
    public ResponseEntity<String> ask(
            @RequestBody Map<String, String> request)
            throws Exception {

        String answer = ragService.askQuestion(
                request.get("question")
        );

        return ResponseEntity.ok(answer);
    }
}