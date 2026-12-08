package com.kutub.payledger.notification.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.Map;

/**
 * Dispatches transactional SMS alerts via a configured HTTP gateway webhook
 * or logs SMS payloads locally when SMS delivery is disabled.
 */
@Slf4j
@Service
public class SmsService {

    private final boolean smsEnabled;
    private final String gatewayUrl;
    private final String apiKey;
    private final String senderId;
    private final RestClient restClient;

    public SmsService(
            @Value("${app.sms.enabled:false}") boolean smsEnabled,
            @Value("${app.sms.gateway-url:}") String gatewayUrl,
            @Value("${app.sms.api-key:}") String apiKey,
            @Value("${app.sms.sender-id:PayLedger}") String senderId) {
        this.smsEnabled = smsEnabled;
        this.gatewayUrl = gatewayUrl;
        this.apiKey = apiKey;
        this.senderId = senderId;
        this.restClient = RestClient.create();
    }

    public void sendTransactionAlertSms(String phoneNumber, String messageText) {
        if (phoneNumber == null || phoneNumber.isBlank()) {
            return;
        }
        if (!smsEnabled) {
            log.info("[DEV SMS DISABLED] To {}: {}", phoneNumber, messageText);
            return;
        }
        if (gatewayUrl == null || gatewayUrl.isBlank()) {
            log.warn("SMS alert skipped for {}: app.sms.enabled=true but app.sms.gateway-url is blank", phoneNumber);
            return;
        }

        try {
            RestClient.RequestBodySpec requestSpec = restClient.post()
                    .uri(gatewayUrl)
                    .contentType(MediaType.APPLICATION_JSON);
            if (apiKey != null && !apiKey.isBlank()) {
                requestSpec.header(HttpHeaders.AUTHORIZATION, "Bearer " + apiKey);
            }
            requestSpec
                    .body(Map.of(
                            "senderId", senderId,
                            "to", phoneNumber,
                            "message", messageText
                    ))
                    .retrieve()
                    .toBodilessEntity();
            log.info("Transaction SMS alert sent to {}", phoneNumber);
        } catch (Exception ex) {
            log.error("Failed to send transaction SMS alert to {}", phoneNumber, ex);
        }
    }
}
