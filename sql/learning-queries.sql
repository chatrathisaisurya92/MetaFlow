-- Days 22–24. Run against a seeded SQLite database.
-- Demonstrate JOIN, grouping and aggregation.
SELECT c.name, COUNT(o.order_id) AS order_count, COALESCE(SUM(o.quantity), 0) AS total_quantity
FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id
GROUP BY c.customer_id, c.name;

-- Subquery.
SELECT name FROM customers WHERE customer_id IN (SELECT customer_id FROM orders WHERE quantity > 1);

-- Common table expression and window function.
WITH totals AS (
    SELECT customer_id, SUM(quantity) AS total FROM orders GROUP BY customer_id
)
SELECT customer_id, total, DENSE_RANK() OVER (ORDER BY total DESC) AS rank FROM totals;

-- Parameterized metadata lookup joins the three independent sources.
SELECT sc.metadata_json, s.metadata_json, d.data_json
FROM scenarios s JOIN screens sc ON sc.screen_id = s.screen_id
JOIN scenario_data d ON d.scenario_id = s.scenario_id
WHERE s.scenario_id = 'TC001';

-- A transaction demonstrates atomic updates without leaving sample data behind.
BEGIN;
INSERT INTO customers (name, email, country) VALUES ('SQL demo', 'sql-demo@example.test', 'India');
ROLLBACK;

-- Query execution plan for the customer foreign-key index.
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 1;
