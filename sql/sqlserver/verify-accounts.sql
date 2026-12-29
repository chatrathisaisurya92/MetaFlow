USE MetaFlowDB;
GO
SELECT id, name, email, role, created_at, last_login_at
FROM dbo.users ORDER BY id;

SELECT id, name, email, role
FROM dbo.users WHERE role = 'admin';

SELECT h.id, u.email, h.event_type, h.role, h.login_at
FROM dbo.login_history AS h JOIN dbo.users AS u ON u.id = h.user_id
ORDER BY h.login_at DESC;

SELECT u.email, s.created_at, DATEADD(SECOND, CONVERT(int, s.expires_at / 1000),
       CONVERT(datetime2, '1970-01-01')) AS expires_at_utc
FROM dbo.user_sessions AS s JOIN dbo.users AS u ON u.id = s.user_id;

SELECT COUNT(*) AS accounts_with_password_hash FROM dbo.users WHERE LEN(password_hash) = 161;
