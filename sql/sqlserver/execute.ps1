param([Parameter(Mandatory=$true)][string]$Server,[Parameter(Mandatory=$true)][string]$Database)
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$connection = $null
try {
    $request = [Console]::In.ReadToEnd() | ConvertFrom-Json
    $builder = New-Object System.Data.SqlClient.SqlConnectionStringBuilder
    $builder["Data Source"] = $Server
    $builder["Initial Catalog"] = $Database
    $builder["Integrated Security"] = $true
    $builder["TrustServerCertificate"] = $true
    $builder["Connect Timeout"] = 10
    $builder["Application Name"] = 'MetaFlow'
    $connection = New-Object System.Data.SqlClient.SqlConnection $builder.ConnectionString
    $connection.Open()
    $command = $connection.CreateCommand()
    $command.CommandText = $request.sql
    $command.CommandTimeout = 30
    foreach ($property in $request.parameters.PSObject.Properties) {
        $value = $property.Value
        if ($value -is [long] -or $value -is [int]) {
            $parameter = $command.Parameters.Add('@' + $property.Name, [System.Data.SqlDbType]::BigInt)
        } else {
            $parameter = $command.Parameters.Add('@' + $property.Name, [System.Data.SqlDbType]::NVarChar, -1)
        }
        $parameter.Value = if ($null -eq $value) { [DBNull]::Value } else { $value }
    }
    $reader = $command.ExecuteReader()
    $rows = New-Object 'System.Collections.Generic.List[Object]'
    do {
        while ($reader.Read()) {
            $row = [ordered]@{}
            for ($index = 0; $index -lt $reader.FieldCount; $index++) {
                $row[$reader.GetName($index)] = if ($reader.IsDBNull($index)) { $null } else { $reader.GetValue($index) }
            }
            $rows.Add($row)
        }
    } while ($reader.NextResult())
    $reader.Close()
    [Console]::WriteLine((ConvertTo-Json -InputObject @($rows.ToArray()) -Depth 10 -Compress))
} catch {
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 1
} finally {
    if ($null -ne $connection) { $connection.Dispose() }
}
