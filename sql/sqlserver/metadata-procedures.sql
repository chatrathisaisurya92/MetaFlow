-- Optional SQL Server learning example. Run in a dedicated MetaFlow database.
-- Create once; the executable local project uses its SQLite schema.
CREATE TABLE dbo.MetaFlowScreen (
    screen_id NVARCHAR(100) NOT NULL PRIMARY KEY,
    metadata_json NVARCHAR(MAX) NOT NULL CHECK (ISJSON(metadata_json) = 1)
);
CREATE TABLE dbo.MetaFlowScenario (
    scenario_id NVARCHAR(100) NOT NULL PRIMARY KEY,
    screen_id NVARCHAR(100) NOT NULL REFERENCES dbo.MetaFlowScreen(screen_id),
    name NVARCHAR(250) NOT NULL,
    metadata_json NVARCHAR(MAX) NOT NULL CHECK (ISJSON(metadata_json) = 1)
);
CREATE TABLE dbo.MetaFlowScenarioData (
    scenario_id NVARCHAR(100) NOT NULL PRIMARY KEY REFERENCES dbo.MetaFlowScenario(scenario_id),
    data_json NVARCHAR(MAX) NOT NULL CHECK (ISJSON(data_json) = 1)
);
CREATE INDEX IX_MetaFlowScenario_ScreenId ON dbo.MetaFlowScenario(screen_id);
GO
CREATE OR ALTER PROCEDURE dbo.GetMetaFlowScenario
    @ScenarioId NVARCHAR(100)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT JSON_QUERY(sc.metadata_json) AS screen,
           JSON_QUERY(s.metadata_json) AS scenario,
           JSON_QUERY(d.data_json) AS data
    FROM dbo.MetaFlowScenario AS s
    INNER JOIN dbo.MetaFlowScreen AS sc ON sc.screen_id = s.screen_id
    INNER JOIN dbo.MetaFlowScenarioData AS d ON d.scenario_id = s.scenario_id
    WHERE s.scenario_id = @ScenarioId
    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER;
END;
GO
-- Example: EXEC dbo.GetMetaFlowScenario @ScenarioId = N'TC001';
