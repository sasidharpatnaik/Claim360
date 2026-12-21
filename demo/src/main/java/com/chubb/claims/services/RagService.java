package com.chubb.claims.services;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.stereotype.Service;

import com.chubb.claims.repositories.DocumentRepository;

import tools.jackson.databind.ObjectMapper;

import java.util.List;

@Service
public class RagService {

    private final EmbeddingService embeddingService;
    private final DocumentRepository repository;
    private final ObjectMapper objectMapper;
    private final ChatClient chatClient;

    public RagService(
            EmbeddingService embeddingService,
            DocumentRepository repository,
            ObjectMapper objectMapper,
            ChatClient.Builder chatClientBuilder) {

        this.embeddingService = embeddingService;
        this.repository = repository;
        this.objectMapper = objectMapper;
        this.chatClient = chatClientBuilder.build();
    }

    public String askQuestion(String question) throws Exception {

        // 1. Generate query embedding
        float[] queryVector =
                embeddingService.generateEmbedding(question);

        String embedding =
                objectMapper.writeValueAsString(queryVector);

        // 2. Search similar documents in SQL Server
        List<Object[]> results =
                repository.searchSimilarDocuments(embedding);

        if (results.isEmpty()) {
            return "No relevant information found.";
        }

        // 3. Prepare retrieved context
        StringBuilder context = new StringBuilder();

        for (Object[] result : results) {
            context.append(result[1]).append("\n\n");
        }

        // 4. Send context and question to LLM
        return chatClient.prompt()
                .system("""
                    You are an intelligent assistant.

                    Answer questions using only the
                    information provided in the context.

                    If the context does not contain the
                    answer, say that you do not have
                    sufficient information.
                    """)
                .user("""
                    Context:
                    %s

                    Question:
                    %s
                    """.formatted(context, question))
                .call()
                .content();
    }
}
