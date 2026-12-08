-- Optional dev-only plaintext OTP column for phpMyAdmin inspection (NULL when disabled)

ALTER TABLE email_verification_codes
    ADD COLUMN otp_code VARCHAR(6) NULL AFTER code_hash;
