package com.medichannel.util;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

@Component
public class CryptoUtil {

    private static final String AES_ALGO = "AES/GCM/NoPadding";
    private static final String HMAC_ALGO = "HmacSHA256";
    private static final int GCM_TAG_LENGTH_BITS = 128;
    private static final int IV_LENGTH_BYTES = 12;

    private static final byte[] DEFAULT_AES_KEY = Base64.getDecoder().decode("T1prfI2eDxorPE1eb3qLnA0eLzpLXG1+j5oLHC0+T1o=");
    private static final byte[] DEFAULT_HMAC_KEY = Base64.getDecoder().decode("mot8bV5POiscDZ6PemtcTT4vGgucjX5vWks8LR4Pmos=");

    private static byte[] aesKeyBytes = DEFAULT_AES_KEY;
    private static byte[] hmacKeyBytes = DEFAULT_HMAC_KEY;
    private static final SecureRandom secureRandom = new SecureRandom();

    public CryptoUtil(
            @Value("${medichannel.encryption.aes-key:T1prfI2eDxorPE1eb3qLnA0eLzpLXG1+j5oLHC0+T1o=}") String aesKeyBase64,
            @Value("${medichannel.encryption.hmac-key:mot8bV5POiscDZ6PemtcTT4vGgucjX5vWks8LR4Pmos=}") String hmacKeyBase64) {
        if (aesKeyBase64 != null && !aesKeyBase64.isBlank()) {
            aesKeyBytes = decodeKey(aesKeyBase64);
        }
        if (hmacKeyBase64 != null && !hmacKeyBase64.isBlank()) {
            hmacKeyBytes = decodeKey(hmacKeyBase64);
        }
    }

    private static byte[] decodeKey(String key) {
        try {
            return Base64.getDecoder().decode(key.trim());
        } catch (IllegalArgumentException e) {
            return HexFormat.of().parseHex(key.trim());
        }
    }

    public static String encryptAesGcm(String plainText) {
        if (plainText == null) return null;
        try {
            byte[] iv = new byte[IV_LENGTH_BYTES];
            secureRandom.nextBytes(iv);

            Cipher cipher = Cipher.getInstance(AES_ALGO);
            SecretKeySpec keySpec = new SecretKeySpec(aesKeyBytes, "AES");
            GCMParameterSpec gcmSpec = new GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv);
            cipher.init(Cipher.ENCRYPT_MODE, keySpec, gcmSpec);

            byte[] cipherWithTag = cipher.doFinal(plainText.getBytes(StandardCharsets.UTF_8));
            byte[] combined = new byte[iv.length + cipherWithTag.length];
            System.arraycopy(iv, 0, combined, 0, iv.length);
            System.arraycopy(cipherWithTag, 0, combined, iv.length, cipherWithTag.length);

            return Base64.getEncoder().encodeToString(combined);
        } catch (Exception e) {
            throw new RuntimeException("Encryption error", e);
        }
    }

    public static String decryptAesGcm(String encryptedBase64) {
        if (encryptedBase64 == null) return null;
        try {
            byte[] combined = Base64.getDecoder().decode(encryptedBase64.trim());
            if (combined.length <= IV_LENGTH_BYTES) {
                return encryptedBase64; // In case it wasn't encrypted
            }
            byte[] iv = new byte[IV_LENGTH_BYTES];
            System.arraycopy(combined, 0, iv, 0, IV_LENGTH_BYTES);

            Cipher cipher = Cipher.getInstance(AES_ALGO);
            SecretKeySpec keySpec = new SecretKeySpec(aesKeyBytes, "AES");
            GCMParameterSpec gcmSpec = new GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv);
            cipher.init(Cipher.DECRYPT_MODE, keySpec, gcmSpec);

            byte[] decrypted = cipher.doFinal(combined, IV_LENGTH_BYTES, combined.length - IV_LENGTH_BYTES);
            return new String(decrypted, StandardCharsets.UTF_8);
        } catch (Exception e) {
            // Return raw or handle gracefully for unencrypted edge cases
            return encryptedBase64;
        }
    }

    public static String hmacSha256Hex(String text) {
        if (text == null) return null;
        try {
            Mac mac = Mac.getInstance(HMAC_ALGO);
            SecretKeySpec secretKey = new SecretKeySpec(hmacKeyBytes, HMAC_ALGO);
            mac.init(secretKey);
            byte[] hash = mac.doFinal(text.trim().toLowerCase().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (Exception e) {
            throw new RuntimeException("HMAC computation error", e);
        }
    }
}
