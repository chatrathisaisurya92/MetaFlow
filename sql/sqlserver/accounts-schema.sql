SET NOCOUNT ON;
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @lockResult int;
EXEC @lockResult = sp_getapplock @Resource = 'MetaFlowAccountSchema', @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000;
IF @lockResult < 0 THROW 50001, 'Failed to lock the account schema.', 1;

IF OBJECT_ID(N'dbo.users', N'U') IS NULL
CREATE TABLE dbo.users (
    id int IDENTITY(1,1) PRIMARY KEY,
    name nvarchar(100) NOT NULL,
    email nvarchar(254) COLLATE Latin1_General_100_CI_AS NOT NULL UNIQUE,
    password_hash nvarchar(161) NOT NULL,
    role varchar(5) NOT NULL CHECK (role IN ('admin','user')),
    created_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    last_login_at datetime2(3) NULL
);
IF OBJECT_ID(N'dbo.user_sessions', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.user_sessions (
        token_hash char(64) PRIMARY KEY,
        user_id int NOT NULL REFERENCES dbo.users(id) ON DELETE CASCADE,
        expires_at bigint NOT NULL,
        created_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME()
    );
    CREATE INDEX idx_user_sessions_expiry ON dbo.user_sessions(expires_at);
END;
IF OBJECT_ID(N'dbo.login_history', N'U') IS NULL
CREATE TABLE dbo.login_history (
    id bigint IDENTITY(1,1) PRIMARY KEY,
    user_id int NOT NULL REFERENCES dbo.users(id),
    event_type varchar(10) NOT NULL CHECK(event_type IN ('signup','login')),
    role varchar(5) NOT NULL CHECK(role IN ('admin','user')),
    login_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME()
);
IF OBJECT_ID(N'dbo.account_migrations', N'U') IS NULL
CREATE TABLE dbo.account_migrations (name varchar(100) PRIMARY KEY, applied_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME());

-- Import existing SQLite accounts once, without transferring old sessions.
IF NOT EXISTS (SELECT 1 FROM dbo.account_migrations WHERE name = 'sqlite-accounts-v1')
BEGIN
    IF EXISTS (SELECT 1 FROM OPENJSON(@legacy))
    BEGIN
        IF EXISTS (SELECT 1 FROM dbo.users) THROW 50002, 'Existing SQL Server accounts conflict with legacy import.', 1;
        SET IDENTITY_INSERT dbo.users ON;
        INSERT INTO dbo.users(id,name,email,password_hash,role,created_at)
        SELECT id,name,email,password_hash,role,CONVERT(datetime2(3),created_at,127)
        FROM OPENJSON(@legacy) WITH (
            id int, name nvarchar(100), email nvarchar(254), password_hash nvarchar(161), role varchar(5), created_at nvarchar(30)
        );
        SET IDENTITY_INSERT dbo.users OFF;
    END;
    INSERT INTO dbo.account_migrations(name) VALUES ('sqlite-accounts-v1');
END;
COMMIT;
