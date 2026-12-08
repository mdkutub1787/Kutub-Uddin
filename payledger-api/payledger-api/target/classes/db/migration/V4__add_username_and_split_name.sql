-- Split user name into first_name/last_name and add unique username for email-or-username login

ALTER TABLE users
    ADD COLUMN first_name VARCHAR(60) NULL AFTER id,
    ADD COLUMN last_name VARCHAR(60) NULL AFTER first_name,
    ADD COLUMN username VARCHAR(50) NULL AFTER last_name;

UPDATE users
SET first_name = SUBSTRING_INDEX(full_name, ' ', 1),
    last_name = CASE
        WHEN LOCATE(' ', full_name) > 0 THEN TRIM(SUBSTRING(full_name, LOCATE(' ', full_name) + 1))
        ELSE ''
    END,
    username = CONCAT('user_', id)
WHERE first_name IS NULL OR username IS NULL;

ALTER TABLE users
    MODIFY COLUMN first_name VARCHAR(60) NOT NULL,
    MODIFY COLUMN last_name VARCHAR(60) NOT NULL,
    MODIFY COLUMN username VARCHAR(50) NOT NULL,
    ADD CONSTRAINT uk_users_username UNIQUE (username);
