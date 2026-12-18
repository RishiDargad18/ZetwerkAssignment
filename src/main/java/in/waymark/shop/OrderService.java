package in.waymark.shop;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import static in.waymark.shop.Store.*;
import static org.springframework.http.HttpStatus.*;

@Service
class OrderService {
    private final JdbcClient db;
    private final CartService carts;

    OrderService(JdbcClient db, CartService carts) {
        this.db = db;
        this.carts = carts;
    }

    @Transactional
    Receipt place(UUID owner, Checkout input) {
        long revision = carts.lock(owner);
        // A retry can arrive after the first transaction cleared the cart.
        var previous = db.sql("SELECT id FROM purchase_order WHERE cart_id = ? AND request_id = ?")
                .params(owner, input.requestId()).query(UUID.class).optional();
        if (previous.isPresent()) return receipt(owner, previous.get());
        if (revision != input.revision()) throw ShopException.staleCart();

        var cart = carts.snapshot(owner, revision);
        if (cart.items().isEmpty()) throw new ShopException(CONFLICT, "Add an item before placing an order.");
        if (cart.totals().total() != input.expectedTotal()) throw ShopException.staleCart();

        UUID order = UUID.randomUUID();
        var address = input.address();
        db.sql("""
                INSERT INTO purchase_order (id, cart_id, request_id, full_name, email, phone, street,
                                            city, region, pin, subtotal, delivery)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """).params(order, owner, input.requestId(), address.name(), address.email(), address.phone(),
                address.street(), address.city(), address.state(), address.pin(),
                cart.totals().subtotal(), cart.totals().shipping()).update();

        // Cart snapshots are sorted consistently so overlapping orders acquire stock in the same order.
        for (var item : cart.items()) {
            int changed = db.sql("""
                    UPDATE variant SET stock = stock - ?
                    WHERE product_id = ? AND option_name = ? AND stock >= ?
                    """).params(item.quantity(), item.productId(), item.size(), item.quantity()).update();
            if (changed != 1) throw ShopException.outOfStock();
            db.sql("""
                    INSERT INTO order_item (order_id, product_id, option_name, product_name, colour, unit_price, quantity)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """).params(order, item.productId(), item.size(), item.name(), item.colour(),
                    item.price(), item.quantity()).update();
        }
        carts.clear(owner);
        return receipt(owner, order);
    }

    @Transactional(readOnly = true)
    Receipt receipt(UUID owner, UUID order) {
        var items = db.sql("""
                SELECT i.product_id AS "productId", i.product_name AS name, i.colour, i.option_name AS size,
                       i.unit_price AS price, i.quantity
                FROM order_item i JOIN purchase_order o ON o.id = i.order_id
                WHERE o.cart_id = ? AND o.id = ? ORDER BY i.product_name, i.option_name
                """).params(owner, order).query(Item.class).list();
        return db.sql("SELECT * FROM purchase_order WHERE cart_id = ? AND id = ?")
                .params(owner, order).query((rs, row) -> {
                    var address = new Address(rs.getString("full_name"), rs.getString("email"),
                            rs.getString("phone"), rs.getString("street"), rs.getString("city"),
                            rs.getString("region"), rs.getString("pin"));
                    long subtotal = rs.getLong("subtotal");
                    int shipping = rs.getInt("delivery");
                    return new Receipt(order, rs.getTimestamp("placed_at").toInstant(), address,
                            items, new Totals(subtotal, shipping, subtotal + shipping));
                }).optional().orElseThrow(() -> new ShopException(NOT_FOUND, "Order not found in this browser."));
    }

    List<OrderSummary> history(UUID owner) {
        return db.sql("""
                SELECT o.id, o.placed_at, o.subtotal + o.delivery AS total, SUM(i.quantity) AS units
                FROM purchase_order o JOIN order_item i ON o.id = i.order_id
                WHERE o.cart_id = ? GROUP BY o.id, o.placed_at, o.subtotal, o.delivery
                ORDER BY o.placed_at DESC
                """).param(owner).query((rs, row) -> new OrderSummary(rs.getObject("id", UUID.class),
                rs.getTimestamp("placed_at").toInstant(), rs.getLong("total"), rs.getInt("units"))).list();
    }
}
