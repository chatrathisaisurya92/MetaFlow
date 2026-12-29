param([string]$BaseUrl='http://127.0.0.1:4182', [string]$Server='localhost\SQLEXPRESS', [string]$Database='MetaFlowDB_TestSmoke')
$ErrorActionPreference='Stop'
if ($Database -notmatch '^MetaFlowDB_Test[A-Za-z0-9_]*$') { throw 'Use an isolated MetaFlowDB_Test database.' }
function Assert-Equal($Actual,$Expected,[string]$Message) {
    if ($Actual -ne $Expected) { throw "$Message (expected $Expected; got $Actual)" }
}
function Expect-Status([int]$Expected,[scriptblock]$Request) {
    try { & $Request | Out-Null; throw "Expected HTTP $Expected but request succeeded" }
    catch { if ($null -eq $_.Exception.Response -or [int]$_.Exception.Response.StatusCode -ne $Expected) { throw } }
}
$admin = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$user = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$password = 'SqlTestPassword-123!'
$adminBody = @{name='SQL Test Admin'; email='sql-admin@example.test'; password=$password} | ConvertTo-Json
$userBody = @{name='SQL Test User'; email='sql-user@example.test'; password=$password;role='admin'} | ConvertTo-Json
Expect-Status 401 { Invoke-RestMethod "$BaseUrl/api/admin/users" }
$first = Invoke-RestMethod "$BaseUrl/api/auth/signup" -Method Post -ContentType 'application/json' -Body $adminBody -WebSession $admin
Assert-Equal $first.role 'admin' 'First signup role'
$second = Invoke-RestMethod "$BaseUrl/api/auth/signup" -Method Post -ContentType 'application/json' -Body $userBody -WebSession $user
Assert-Equal $second.role 'user' 'Second signup role'
Expect-Status 409 { Invoke-RestMethod "$BaseUrl/api/auth/signup" -Method Post -ContentType 'application/json' -Body $userBody }
Expect-Status 403 { Invoke-RestMethod "$BaseUrl/api/admin/users" -WebSession $user }
$users = Invoke-RestMethod "$BaseUrl/api/admin/users" -WebSession $admin
Assert-Equal $users.Count 2 'Admin user list'
$role = Invoke-RestMethod "$BaseUrl/api/admin/users/$($second.id)/role" -Method Patch -ContentType 'application/json' -Body '{"role":"admin"}' -WebSession $admin
Assert-Equal $role.role 'admin' 'Promotion'
$role = Invoke-RestMethod "$BaseUrl/api/admin/users/$($second.id)/role" -Method Patch -ContentType 'application/json' -Body '{"role":"user"}' -WebSession $admin
Assert-Equal $role.role 'user' 'Demotion'
Invoke-RestMethod "$BaseUrl/api/auth/logout" -Method Post -WebSession $user | Out-Null
Expect-Status 401 { Invoke-RestMethod "$BaseUrl/api/auth/me" -WebSession $user }
Expect-Status 401 { Invoke-RestMethod "$BaseUrl/api/auth/login" -Method Post -ContentType 'application/json' -Body '{"email":"sql-user@example.test","password":"wrong"}' -WebSession $user }
$credentials = @{email='SQL-USER@example.test';password=$password} | ConvertTo-Json
$logged = Invoke-RestMethod "$BaseUrl/api/auth/login" -Method Post -ContentType 'application/json' -Body $credentials -WebSession $user
Assert-Equal $logged.id $second.id 'Login user ID'
$me=Invoke-RestMethod "$BaseUrl/api/auth/me" -WebSession $user
Assert-Equal $me.role 'user' 'Session role'
$builder=New-Object System.Data.SqlClient.SqlConnectionStringBuilder
$builder['Data Source']=$Server; $builder['Initial Catalog']=$Database; $builder['Integrated Security']=$true; $builder['TrustServerCertificate']=$true
$connection=New-Object System.Data.SqlClient.SqlConnection $builder.ConnectionString
try {
    $connection.Open()
    $command=$connection.CreateCommand()
    $command.CommandText="SELECT COUNT(*) FROM dbo.users WHERE password_hash <> @password AND LEN(password_hash)=161 AND last_login_at IS NOT NULL"
    $command.Parameters.AddWithValue('@password',$password) | Out-Null
    Assert-Equal $command.ExecuteScalar() 2 'Hashed password and last login SQL rows'
    $command.Parameters.Clear()
    $command.CommandText="SELECT COUNT(*) FROM dbo.login_history WHERE event_type='login' AND user_id=@id AND role='user'"
    $command.Parameters.AddWithValue('@id',[int]$second.id) | Out-Null
    Assert-Equal $command.ExecuteScalar() 1 'Persisted successful login history'
    $command.CommandText="SELECT COUNT(*) FROM dbo.user_sessions WHERE user_id=@id AND LEN(token_hash)=64"
    Assert-Equal $command.ExecuteScalar() 1 'Persisted hashed session'
    Write-Output 'PASS: SQL Server signup, duplicate registration, login, logout, role management and SQL database verification.'
} finally { $connection.Dispose() }
