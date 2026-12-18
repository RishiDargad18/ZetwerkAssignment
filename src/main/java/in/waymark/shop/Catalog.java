package in.waymark.shop;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.stream.Collectors;

import static in.waymark.shop.Store.*;

@Repository
class Catalog {
    private final JdbcClient db;

    Catalog(JdbcClient db) {
        this.db = db;
    }

    private record Option(String productId, String optionName, int stock) {}

    List<Product> products() {
        var sizes = db.sql("""
                SELECT product_id AS "productId", option_name AS "optionName", stock
                FROM variant ORDER BY sort_order
                """)
                .query(Option.class).list().stream()
                .collect(Collectors.groupingBy(Option::productId, Collectors.mapping(
                        row -> new Variant(row.optionName, row.stock), Collectors.toList())));
        return db.sql("SELECT * FROM product ORDER BY display_order")
                .query((rs, index) -> new Product(rs.getString("id"), rs.getString("name"),
                        rs.getString("category"), rs.getString("colour"), rs.getInt("price"),
                        rs.getString("badge"), rs.getString("description"),
                        List.of(rs.getString("features").split("[|]")),
                        sizes.getOrDefault(rs.getString("id"), List.of()))).list();
    }
}
