import type { DatabaseSync } from "node:sqlite";

export interface Customer {
    id: number;
    name: string;
    email: string;
    country: string;
}

export interface Order {
    id: number;
    customerId: number;
    product: string;
    quantity: number;
}

interface OrderSummary {
    customerId: number;
    name: string;
    orderCount: number;
    totalQuantity: number;
}

export class BusinessStore {
    constructor(private readonly database: DatabaseSync) {}

    createCustomer(data: Omit<Customer, "id">): Customer {
        const result = this.database.prepare("INSERT INTO customers (name, email, country) VALUES (?, ?, ?)")
            .run(data.name, data.email, data.country);
        return { id: Number(result.lastInsertRowid), ...data };
    }

    getCustomer(id: number): Customer | undefined {
        const row = this.database.prepare("SELECT customer_id AS id, name, email, country FROM customers WHERE customer_id = ?").get(id);
        return row ? { id: Number(row.id), name: String(row.name), email: String(row.email), country: String(row.country) } : undefined;
    }

    updateCustomerCountry(id: number, country: string): boolean {
        return this.database.prepare("UPDATE customers SET country = ? WHERE customer_id = ?").run(country, id).changes > 0;
    }

    deleteCustomer(id: number): boolean {
        return this.database.prepare("DELETE FROM customers WHERE customer_id = ?").run(id).changes > 0;
    }

    createOrder(data: Omit<Order, "id">): Order {
        const result = this.database.prepare("INSERT INTO orders (customer_id, product, quantity) VALUES (?, ?, ?)")
            .run(data.customerId, data.product, data.quantity);
        return { id: Number(result.lastInsertRowid), ...data };
    }

    getOrder(id: number): Order | undefined {
        const row = this.database.prepare("SELECT order_id AS id, customer_id AS customerId, product, quantity FROM orders WHERE order_id = ?").get(id);
        return row ? { id: Number(row.id), customerId: Number(row.customerId), product: String(row.product), quantity: Number(row.quantity) } : undefined;
    }

    listOrderSummaries(): OrderSummary[] {
        return this.database.prepare(`
            SELECT c.customer_id AS customerId, c.name, COUNT(o.order_id) AS orderCount,
                COALESCE(SUM(o.quantity), 0) AS totalQuantity
            FROM customers c LEFT JOIN orders o ON c.customer_id = o.customer_id
            GROUP BY c.customer_id, c.name ORDER BY totalQuantity DESC, customerId
        `).all().map(row => ({ customerId: Number(row.customerId), name: String(row.name), orderCount: Number(row.orderCount), totalQuantity: Number(row.totalQuantity) }));
    }
}
