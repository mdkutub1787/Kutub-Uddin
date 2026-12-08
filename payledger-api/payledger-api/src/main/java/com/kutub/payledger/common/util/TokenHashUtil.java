package com.kutub.payledger.common.util;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

/**
 * Cryptographic SHA-256 hashing and constant-time comparison helpers for OTPs and refresh tokens.
 */
public final class TokenHashUtil {

    private TokenHashUtil() {
    }

    public static String sha256Hex(String rawValue) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(rawValue.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", ex);
        }
    }

    public static boolean matchesSha256(String rawValue, String expectedHex) {
        byte[] candidate = sha256Hex(rawValue).getBytes(StandardCharsets.UTF_8);
        byte[] expected = expectedHex.getBytes(StandardCharsets.UTF_8);
        return MessageDigest.isEqual(candidate, expected);
    }
}
