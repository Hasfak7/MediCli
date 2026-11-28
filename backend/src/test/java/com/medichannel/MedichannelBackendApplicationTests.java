package com.medichannel;

import com.medichannel.util.CryptoUtil;
import org.junit.jupiter.api.Test;

class MedichannelBackendApplicationTests {

    @Test
    void testHmac() {
        System.out.println("HMAC_FOR_ADMIN: " + CryptoUtil.hmacSha256Hex("admin@medichannel.lk"));
    }
}
