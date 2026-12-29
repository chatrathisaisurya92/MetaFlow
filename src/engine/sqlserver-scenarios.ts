export const sqlServerScenarios = [
    { scenarioId: "DB001", screenId: "SQLSERVER_ACCOUNTS", name: "Signup API and SQL Server user verification", website: "sqlserver", executionType: "sql" },
    { scenarioId: "DB002", screenId: "SQLSERVER_ACCOUNTS", name: "Login, invalid password, logout and SQL Server session/history verification", website: "sqlserver", executionType: "sql" },
    { scenarioId: "DB003", screenId: "SQLSERVER_ACCOUNTS", name: "Admin access, role changes and SQL Server role verification", website: "sqlserver", executionType: "sql" }
] as const;

export function isSqlServerScenario(id: string): boolean {
    return sqlServerScenarios.some(scenario => scenario.scenarioId === id);
}
