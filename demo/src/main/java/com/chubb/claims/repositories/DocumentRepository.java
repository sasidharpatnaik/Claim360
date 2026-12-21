package com.chubb.claims.repositories;

import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import com.chubb.claims.entities.Document;

import java.util.List;

@Repository
public interface DocumentRepository
        extends JpaRepository<Document, Long> {

    @Modifying
    @Transactional
    @Query(value = """
        INSERT INTO documents
            (content, metadata, embedding)
        VALUES
            (:content, :metadata,
             CAST(:embedding AS VECTOR(768)))
        """, nativeQuery = true)
    void insertDocument(
            @Param("content") String content,
            @Param("metadata") String metadata,
            @Param("embedding") String embedding
    );

    @Query(value = """
        SELECT TOP (5)
            id,
            content,
            metadata,
            VECTOR_DISTANCE(
                'cosine',
                embedding,
                CAST(:embedding AS VECTOR(768))
            ) AS distance
        FROM documents
        ORDER BY distance ASC
        """, nativeQuery = true)
    List<Object[]> searchSimilarDocuments(
            @Param("embedding") String embedding
    );
}