USE citguard;

CREATE TABLE IF NOT EXISTS users (
    id             BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    username       VARCHAR(50)  NOT NULL UNIQUE,
    display_name   VARCHAR(100) NOT NULL,
    role           ENUM('admin', 'operator') NOT NULL DEFAULT 'operator',
    password_hash  CHAR(128)    NOT NULL,
    password_salt  CHAR(32)     NOT NULL,
    active         BOOLEAN      NOT NULL DEFAULT TRUE,
    last_login_at  DATETIME(3),
    created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS refresh_tokens (
    token_hash  CHAR(64)    NOT NULL PRIMARY KEY,
    user_id     BIGINT      NOT NULL,
    expires_at  DATETIME(3) NOT NULL,
    revoked_at  DATETIME(3),
    created_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX refresh_tokens_user (user_id, expires_at),
    INDEX refresh_tokens_expiry (expires_at, revoked_at)
) ENGINE=InnoDB;
