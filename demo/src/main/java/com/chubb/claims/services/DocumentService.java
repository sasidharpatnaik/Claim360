package com.chubb.claims.services;

import com.chubb.claims.repositories.DocumentRepository;

import tools.jackson.databind.ObjectMapper;

import org.springframework.stereotype.Service;

@Service
public class DocumentService {

    private final EmbeddingService embeddingService;
    private final DocumentRepository repository;
    private final ObjectMapper objectMapper;

    public DocumentService(
            EmbeddingService embeddingService,
            DocumentRepository repository,
            ObjectMapper objectMapper) {

        this.embeddingService = embeddingService;
        this.repository = repository;
        this.objectMapper = objectMapper;
    }

    public void ingest(String text) throws Exception {

        int chunkSize = 1000;
        int overlap = 200;

        int start = 0;

        while (start < text.length()) {

            int end = Math.min(
                    start + chunkSize,
                    text.length()
            );

            String chunk = text.substring(start, end);

            // Generate embedding
            float[] vector =
                    embeddingService.generateEmbedding(chunk);

            // Convert float array into JSON
            String embedding =
                    objectMapper.writeValueAsString(vector);

            // Store using JPA repository
            repository.insertDocument(
                    chunk,
                    null,
                    embedding
            );

            if (end == text.length()) {
                break;
            }

            start = end - overlap;
        }
    }
}
