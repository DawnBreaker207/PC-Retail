package com.dawn.catalog.controller;

import com.dawn.common.exception.wrapper.InvalidRequestException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ImportControllerSecurityTest {

    @Test
    void rejectsNonXlsxExtension() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "evil.exe", "application/octet-stream", new byte[]{0x50, 0x4B, 0x03, 0x04});
        assertThrows(InvalidRequestException.class, () -> ImportController.validateXlsxUpload(file));
    }

    @Test
    void rejectsFakeXlsxWithInvalidMagicBytes() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "fake.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                "<html><script>alert(1)</script></html>".getBytes());
        assertThrows(InvalidRequestException.class, () -> ImportController.validateXlsxUpload(file));
    }

    @Test
    void acceptsValidXlsxMagicBytes() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "skus.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                new byte[]{0x50, 0x4B, 0x03, 0x04, 0x14, 0x00});
        assertDoesNotThrow(() -> ImportController.validateXlsxUpload(file));
    }
}
