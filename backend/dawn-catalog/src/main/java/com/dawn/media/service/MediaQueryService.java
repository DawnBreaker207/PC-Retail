package com.dawn.media.service;

import com.dawn.common.exception.wrapper.InvalidRequestException;
import com.dawn.media.config.S3Config;
import com.dawn.media.dto.PresignedUrlRequest;
import com.dawn.media.dto.PresignedUrlResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.PresignedPutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

import java.time.Duration;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class MediaQueryService {

    private static final Duration PRESIGN_TTL = Duration.ofMinutes(15);
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf");
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            ".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf");

    private final S3Client s3Client;
    private final S3Presigner s3Presigner;
    private final S3Config s3Config;

    @Transactional(readOnly = true)
    public PresignedUrlResponse generatePresignedUrl(PresignedUrlRequest req) {
        String contentType = req.contentType() != null ? req.contentType().trim().toLowerCase() : "";
        if (!ALLOWED_CONTENT_TYPES.contains(contentType)) {
            throw new InvalidRequestException("Unsupported media content type: " + contentType);
        }

        String extension = extractExtension(req.filename()).toLowerCase();
        if (!extension.isEmpty() && !ALLOWED_EXTENSIONS.contains(extension)) {
            throw new InvalidRequestException("Unsupported file extension: " + extension);
        }

        String objectKey;
        if (req.folderPath() != null && !req.folderPath().isBlank()) {
            String cleanFolder = sanitizePathSegment(req.folderPath().replaceAll("^/+|/+$", ""));
            String filename = (req.filename() != null && !req.filename().isBlank())
                    ? sanitizePathSegment(req.filename().replaceAll("^/+", ""))
                    : UUID.randomUUID() + extension;
            objectKey = cleanFolder + "/" + filename;
        } else {
            String purpose = req.purpose() != null ? sanitizePathSegment(req.purpose().toLowerCase()) : "general";
            objectKey = purpose + "/" + UUID.randomUUID() + extension;
        }

        PutObjectPresignRequest presignRequest = PutObjectPresignRequest.builder()
                .signatureDuration(PRESIGN_TTL)
                .putObjectRequest(r -> r
                        .bucket(s3Config.getBucket())
                        .key(objectKey)
                        .contentType(contentType))
                .build();

        PresignedPutObjectRequest presigned = s3Presigner.presignPutObject(presignRequest);
        return new PresignedUrlResponse(presigned.url().toString(), objectKey, (int) PRESIGN_TTL.toSeconds());
    }

    @Transactional(readOnly = true)
    public boolean isHealthy() {
        try {
            s3Client.headBucket(r -> r.bucket(s3Config.getBucket()));
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private static String sanitizePathSegment(String value) {
        if (value == null || value.isBlank() || value.contains("..") || value.contains("\\")) {
            throw new InvalidRequestException("Invalid media path");
        }
        return value;
    }

    private String extractExtension(String filename) {
        if (filename == null) return "";
        int dot = filename.lastIndexOf('.');
        return dot >= 0 ? filename.substring(dot) : "";
    }
}
