package com.dawn.common.security;

import java.nio.charset.StandardCharsets;

/**
 * Defensive file inspection: blocks web-shells, script injections, polyglots, and executable binaries
 * disguised under legitimate MIME types (e.g. image/jpeg, image/png).
 */
public final class FileSignatureValidator {

    private FileSignatureValidator() {}

    public static boolean isSafe(byte[] headerBytes, String declaredContentType) {
        if (headerBytes == null || headerBytes.length == 0) {
            return false;
        }
        return !hasExecutableSignature(headerBytes) && !hasScriptPayload(headerBytes);
    }

    private static boolean hasExecutableSignature(byte[] data) {
        if (data.length >= 2 && data[0] == 0x4D && data[1] == 0x5A) {
            return true;
        }
        if (data.length >= 4 && data[0] == 0x7F && data[1] == 'E' && data[2] == 'L' && data[3] == 'F') {
            return true;
        }
        if (data.length >= 4 && data[0] == (byte) 0xCA && data[1] == (byte) 0xFE
                && data[2] == (byte) 0xBA && data[3] == (byte) 0xBE) {
            return true;
        }
        return data.length >= 2 && data[0] == '#' && data[1] == '!';
    }

    private static boolean hasScriptPayload(byte[] data) {
        int checkLen = Math.min(data.length, 512);
        String headerAscii = new String(data, 0, checkLen, StandardCharsets.ISO_8859_1).toLowerCase();
        return headerAscii.contains("<html")
                || headerAscii.contains("<!doc")
                || headerAscii.contains("<script")
                || headerAscii.contains("<?php")
                || headerAscii.contains("<svg")
                || headerAscii.contains("<?xml")
                || headerAscii.contains("<%@")
                || headerAscii.contains("javascript:")
                || headerAscii.contains("vbscript:");
    }
}
