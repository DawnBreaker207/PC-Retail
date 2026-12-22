package com.dawn.catalog.controller;

import com.dawn.common.exception.wrapper.InvalidRequestException;
import com.dawn.common.response.ResponseObject;
import com.dawn.common.security.AuthorizationConstants;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.batch.core.Job;
import org.springframework.batch.core.JobParameters;
import org.springframework.batch.core.JobParametersBuilder;
import org.springframework.batch.core.launch.JobLauncher;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;

@Slf4j
@RestController
@RequestMapping("/catalog/import")
@RequiredArgsConstructor
public class ImportController {

    private static final long MAX_IMPORT_BYTES = 20L * 1024 * 1024;
    private static final byte[] XLSX_MAGIC = new byte[]{0x50, 0x4B, 0x03, 0x04};

    private final JobLauncher jobLauncher;
    private final Job skuImportBatchJob;

    @Value("${app.import.allowed-dir:}")
    private String allowedImportDir;

    @PostMapping("/sku")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public ResponseObject<String> importSkus(
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "filePath", required = false) String serverFilePath) throws Exception {
        String targetPath;
        if (file != null && !file.isEmpty()) {
            validateXlsxUpload(file);
            File temp = Files.createTempFile("sku-import-", ".xlsx").toFile();
            file.transferTo(temp);
            targetPath = temp.getAbsolutePath();
        } else if (serverFilePath != null && !serverFilePath.isBlank()) {
            targetPath = resolveSafeImportPath(serverFilePath);
        } else {
            throw new InvalidRequestException("Either 'file' or 'filePath' must be provided");
        }

        JobParameters params = new JobParametersBuilder()
                .addString("filePath", targetPath)
                .addLong("timestamp", System.currentTimeMillis())
                .toJobParameters();

        jobLauncher.run(skuImportBatchJob, params);
        return ResponseObject.success("Import started for: " + Path.of(targetPath).getFileName());
    }

    static void validateXlsxUpload(MultipartFile file) {
        if (file.getSize() > MAX_IMPORT_BYTES) {
            throw new InvalidRequestException("Import file exceeds 20MB limit");
        }
        String originalName = file.getOriginalFilename();
        if (originalName == null || !originalName.toLowerCase().endsWith(".xlsx")) {
            throw new InvalidRequestException("Only .xlsx files are supported for SKU import");
        }
        try (InputStream is = file.getInputStream()) {
            byte[] header = new byte[4];
            int read = is.read(header);
            if (read < 4 || !isXlsxMagic(header)) {
                throw new InvalidRequestException("Invalid .xlsx file signature (magic bytes mismatch)");
            }
        } catch (InvalidRequestException e) {
            throw e;
        } catch (Exception e) {
            throw new InvalidRequestException("Could not read uploaded import file");
        }
    }

    private String resolveSafeImportPath(String serverFilePath) {
        if (allowedImportDir == null || allowedImportDir.isBlank()) {
            throw new InvalidRequestException("Server filePath import is disabled; upload a .xlsx file instead");
        }
        if (serverFilePath.contains("..") || !serverFilePath.toLowerCase().endsWith(".xlsx")) {
            throw new InvalidRequestException("Invalid import file path");
        }
        Path base = Path.of(allowedImportDir).toAbsolutePath().normalize();
        Path resolved = base.resolve(serverFilePath).normalize();
        if (!resolved.startsWith(base)) {
            throw new InvalidRequestException("Import file path escapes allowed directory");
        }
        if (!Files.isRegularFile(resolved)) {
            throw new InvalidRequestException("Import file not found");
        }
        return resolved.toString();
    }

    private static boolean isXlsxMagic(byte[] header) {
        for (int i = 0; i < XLSX_MAGIC.length; i++) {
            if (header[i] != XLSX_MAGIC[i]) {
                return false;
            }
        }
        return true;
    }
}
