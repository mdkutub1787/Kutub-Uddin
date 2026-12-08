-- Remove redundant full_name column now that first_name and last_name are stored separately

ALTER TABLE users
    DROP COLUMN full_name;
