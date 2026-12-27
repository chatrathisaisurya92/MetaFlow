PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS screens (
    screen_id TEXT PRIMARY KEY,
    metadata_json TEXT NOT NULL CHECK (json_valid(metadata_json))
);
CREATE TABLE IF NOT EXISTS scenarios (
    scenario_id TEXT PRIMARY KEY,
    screen_id TEXT NOT NULL REFERENCES screens(screen_id),
    name TEXT NOT NULL,
    metadata_json TEXT NOT NULL CHECK (json_valid(metadata_json))
);
CREATE TABLE IF NOT EXISTS scenario_data (
    scenario_id TEXT PRIMARY KEY REFERENCES scenarios(scenario_id) ON DELETE CASCADE,
    data_json TEXT NOT NULL CHECK (json_valid(data_json))
);
CREATE INDEX IF NOT EXISTS idx_scenarios_screen ON scenarios(screen_id);

CREATE TABLE IF NOT EXISTS customers (
    customer_id INTEGER PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    email TEXT NOT NULL UNIQUE,
    country TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
    order_id INTEGER PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
    product TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0)
);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
