package com.dawn.engagement.infra.persistence;

import com.dawn.engagement.entity.Article;
import com.dawn.engagement.port.out.ArticlePort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface JpaArticleRepository extends JpaRepository<Article, Long>, ArticlePort {
    @Override
    List<Article> findByStatusAndDeletedAtIsNull(String status);

    @Override
    Optional<Article> findBySlugAndDeletedAtIsNull(String slug);
}
