package com.dawn.engagement.port.out;

import com.dawn.engagement.entity.Article;
import java.util.List;
import java.util.Optional;

public interface ArticlePort {
    Optional<Article> findById(Long id);
    Article save(Article article);
    List<Article> findByStatusAndDeletedAtIsNull(String status);
    Optional<Article> findBySlugAndDeletedAtIsNull(String slug);
}
