package com.kutub.payledger.auth.service;

import com.kutub.payledger.auth.enums.OtpPurpose;
import com.kutub.payledger.common.exception.BusinessException;
import com.kutub.payledger.notification.event.TransactionAlertEvent;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import java.time.format.DateTimeFormatter;

/**
 * Sends transactional OTP and post-transaction alert emails via SMTP
 * or logs them in local dev mode.
 */
@Slf4j
@Service
public class EmailService {

    private static final DateTimeFormatter ALERT_TIME_FORMAT =
            DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a");

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final boolean mailEnabled;
    private final String fromAddress;
    private final String fromName;

    public EmailService(
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${app.mail.enabled:false}") boolean mailEnabled,
            @Value("${app.mail.from:no-reply@payledger.local}") String fromAddress,
            @Value("${app.mail.from-name:PayLedger Security}") String fromName) {
        this.mailSenderProvider = mailSenderProvider;
        this.mailEnabled = mailEnabled;
        this.fromAddress = fromAddress;
        this.fromName = fromName;
    }

    public void sendOtpEmail(
            String toEmail,
            String fullName,
            String code,
            long expiryMinutes,
            OtpPurpose purpose) {
        if (!mailEnabled) {
            log.info("[DEV MAIL DISABLED] [{}] OTP code for {} ({}): {} (expires in {} min)",
                    purpose, toEmail, fullName, code, expiryMinutes);
            return;
        }

        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (mailSender == null) {
            throw new BusinessException(
                    "Email service is enabled but JavaMailSender is not configured",
                    HttpStatus.INTERNAL_SERVER_ERROR
            );
        }

        boolean isReset = purpose == OtpPurpose.PASSWORD_RESET;
        String subject = isReset
                ? "PayLedger - Reset Your Password"
                : "PayLedger - Verify Your Email Address";
        String heading = isReset
                ? "Reset your PayLedger password"
                : "Verify your PayLedger account";
        String instruction = isReset
                ? "Use the 6-digit security code below to reset your password:"
                : "Use the 6-digit verification code below to confirm your email address before logging in:";

        try {
            sendHtmlMessage(mailSender, toEmail, subject,
                    buildOtpHtml(fullName, heading, instruction, code, expiryMinutes));
            log.info("{} email sent to {}", purpose, toEmail);
        } catch (MessagingException | MailException | UnsupportedEncodingException ex) {
            log.error("Failed to send {} email to {}", purpose, toEmail, ex);
            throw new BusinessException(
                    "Unable to send email right now. Please try again later.",
                    HttpStatus.SERVICE_UNAVAILABLE
            );
        }
    }

    public void sendTransactionAlertEmail(TransactionAlertEvent event) {
        if (!mailEnabled) {
            log.info("[DEV MAIL DISABLED] [{}] Alert email for {}: {} | New Balance: {} {}",
                    event.type(), event.recipientEmail(), event.message(),
                    event.balanceAfter(), event.currency());
            return;
        }

        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (mailSender == null) {
            log.warn("Transaction alert email skipped for {}: JavaMailSender not configured", event.recipientEmail());
            return;
        }

        String subject = "PayLedger Alert - " + event.title() + " (" + event.amount() + " " + event.currency() + ")";
        try {
            sendHtmlMessage(mailSender, event.recipientEmail(), subject, buildTransactionAlertHtml(event));
            log.info("Transaction alert email sent to {} for ref {}", event.recipientEmail(), event.referenceId());
        } catch (MessagingException | MailException | UnsupportedEncodingException ex) {
            // Never propagate post-commit alert failures back to the financial flow.
            log.error("Failed to send transaction alert email to {}", event.recipientEmail(), ex);
        }
    }

    private void sendHtmlMessage(
            JavaMailSender mailSender,
            String toEmail,
            String subject,
            String htmlBody) throws MessagingException, UnsupportedEncodingException {
        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, false, StandardCharsets.UTF_8.name());
        helper.setTo(toEmail);
        helper.setFrom(fromAddress, fromName);
        helper.setSubject(subject);
        helper.setText(htmlBody, true);
        mailSender.send(message);
    }

    private String buildOtpHtml(
            String fullName,
            String heading,
            String instruction,
            String code,
            long expiryMinutes) {
        String safeName = HtmlUtils.htmlEscape(fullName);
        String safeCode = HtmlUtils.htmlEscape(code);
        return """
                <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 8px;">
                  <h2 style="color: #111827; margin-top: 0;">%s</h2>
                  <p style="color: #374151;">Hello %s,</p>
                  <p style="color: #374151;">%s</p>
                  <div style="margin: 24px 0; padding: 16px; background-color: #f3f4f6; border-radius: 6px; text-align: center; font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #1f2937;">
                    %s
                  </div>
                  <p style="color: #6b7280; font-size: 14px;">This code expires in %d minutes. If you did not request this, please ignore this email.</p>
                </div>
                """.formatted(heading, safeName, instruction, safeCode, expiryMinutes);
    }

    private String buildTransactionAlertHtml(TransactionAlertEvent event) {
        String safeName = HtmlUtils.htmlEscape(event.recipientName());
        String safeTitle = HtmlUtils.htmlEscape(event.title());
        String safeMessage = HtmlUtils.htmlEscape(event.message());
        String safeWallet = HtmlUtils.htmlEscape(event.walletNumber());
        String safeRef = HtmlUtils.htmlEscape(event.referenceId());
        String formattedTime = event.occurredAt().format(ALERT_TIME_FORMAT);

        return """
                <div style="font-family: Arial, sans-serif; max-width: 540px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 8px;">
                  <h2 style="color: #111827; margin-top: 0;">%s</h2>
                  <p style="color: #374151;">Hello %s,</p>
                  <p style="color: #374151;">%s</p>
                  <table style="width: 100%%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
                    <tr><td style="padding: 8px; border-bottom: 1px solid #e5e7eb; color: #6b7280;">Wallet</td><td style="padding: 8px; border-bottom: 1px solid #e5e7eb; font-weight: bold;">%s</td></tr>
                    <tr><td style="padding: 8px; border-bottom: 1px solid #e5e7eb; color: #6b7280;">Amount</td><td style="padding: 8px; border-bottom: 1px solid #e5e7eb; font-weight: bold;">%s %s</td></tr>
                    <tr><td style="padding: 8px; border-bottom: 1px solid #e5e7eb; color: #6b7280;">Updated Balance</td><td style="padding: 8px; border-bottom: 1px solid #e5e7eb; font-weight: bold;">%s %s</td></tr>
                    <tr><td style="padding: 8px; border-bottom: 1px solid #e5e7eb; color: #6b7280;">Reference ID</td><td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">%s</td></tr>
                    <tr><td style="padding: 8px; color: #6b7280;">Date &amp; Time</td><td style="padding: 8px;">%s</td></tr>
                  </table>
                  <p style="color: #6b7280; font-size: 13px;">If you did not authorize this activity, please contact PayLedger support immediately.</p>
                </div>
                """.formatted(
                safeTitle, safeName, safeMessage,
                safeWallet,
                event.amount(), event.currency(),
                event.balanceAfter(), event.currency(),
                safeRef, formattedTime
        );
    }
}
