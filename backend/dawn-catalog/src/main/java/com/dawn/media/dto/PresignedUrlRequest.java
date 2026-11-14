package com.dawn.media.dto;

public record PresignedUrlRequest(
        String filename,
        String contentType,
        String purpose,
        String folderPath
) {
    public PresignedUrlRequest(String filename, String contentType, String purpose) {
        this(filename, contentType, purpose, null);
    }
}
