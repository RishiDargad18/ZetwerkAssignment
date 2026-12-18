package in.waymark.shop;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static in.waymark.shop.Store.*;
import static org.springframework.http.HttpStatus.*;

@Service
class CartService {
    private final JdbcClient db;

    CartService(JdbcClient db) {
        this.db = db;
    }

    UUID resolve(UUID cookie) {
        if (cookie != null && db.sql("SELECT id FROM cart WHERE id = ?")
                .param(cookie).query(UUID.class).optional().isPresent()) {
            return cookie;
        }
        UUID id = UUID.randomUUID();
        db.sql("INSERT INTO cart (id) VALUES (?)").param(id).update();
        return id;
    }

    // All writes, including checkout, acquire the cart lock first.
    long lock(UUID id) {
        return db.sql("SELECT revision FROM cart WHERE id = ? FOR UPDATE").param(id)
                .query(Long.class).optional()
                .orElseThrow(() -> new ShopException(UNAUTHORIZED, "Refresh the page to start a new cart."));
    }

    @Transactional
    Cart current(UUID id) {
        return snapshot(id, lock(id));
    }

    Cart snapshot(UUID id, long revision) {
        var items = db.sql("""
                SELECT p.id AS "productId", p.name, p.colour, c.option_name AS size, p.price, c.quantity
                FROM cart_item c JOIN product p ON p.id = c.product_id
                WHERE c.cart_id = ? ORDER BY p.display_order, c.option_name
                """).param(id).query(Item.class).list();
        return new Cart(revision, items, Totals.calculate(items));
    }

    @Transactional
    Cart edit(UUID id, Edit edit) {
        long revision = lock(id);
        if (edit.revision() != revision) throw ShopException.staleCart();

        int stock = db.sql("SELECT stock FROM variant WHERE product_id = ? AND option_name = ?")
                .params(edit.productId(), edit.size()).query(Integer.class).optional()
                .orElseThrow(() -> new ShopException(BAD_REQUEST, "Choose a valid product and size."));
        if (stock < edit.quantity()) throw ShopException.outOfStock();

        db.sql("DELETE FROM cart_item WHERE cart_id = ? AND product_id = ? AND option_name = ?")
                .params(id, edit.productId(), edit.size()).update();
        if (edit.quantity() > 0) {
            db.sql("INSERT INTO cart_item (cart_id, product_id, option_name, quantity) VALUES (?, ?, ?, ?)")
                    .params(id, edit.productId(), edit.size(), edit.quantity()).update();
        }
        advance(id);
        return snapshot(id, revision + 1);
    }

    void clear(UUID id) {
        db.sql("DELETE FROM cart_item WHERE cart_id = ?").param(id).update();
        advance(id);
    }

    private void advance(UUID id) {
        db.sql("UPDATE cart SET revision = revision + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
                .param(id).update();
    }
}
