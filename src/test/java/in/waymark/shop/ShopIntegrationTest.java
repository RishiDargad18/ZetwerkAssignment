package in.waymark.shop;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static in.waymark.shop.Store.*;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:tests;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;LOCK_TIMEOUT=10000",
        "spring.datasource.username=sa", "spring.datasource.password=", "shop.secure-cookie=false"
})
@AutoConfigureMockMvc
class ShopIntegrationTest {
    private static final String COOKIE = "waymark_guest";
    private static final Address ADDRESS = new Address("Demo User", "demo@example.com",
            "9000000000", "12 Test Road", "Pune", "Maharashtra", "411001");

    @Autowired MockMvc http;
    @Autowired ObjectMapper json;
    @Autowired CartService carts;
    @Autowired OrderService orders;
    @Autowired JdbcClient db;

    private Cookie session() throws Exception {
        return http.perform(get("/api/session")).andExpect(status().isOk())
                .andExpect(cookie().httpOnly(COOKIE, true))
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.products.length()").value(8))
                .andExpect(jsonPath("$.cart.items").isEmpty())
                .andReturn().getResponse().getCookie(COOKIE);
    }

    private Checkout input(Cart cart) {
        return new Checkout(UUID.randomUUID(), cart.revision(), cart.totals().total(), ADDRESS);
    }

    @Test
    void storefrontIsServedWithSameOriginPolicy() throws Exception {
        http.perform(get("/")).andExpect(status().isOk())
                .andExpect(header().exists("Content-Security-Policy"));
        http.perform(put("/api/cart/items").cookie(session()).contentType(MediaType.APPLICATION_JSON)
                .content("{}")).andExpect(status().isForbidden());
    }

    @Test
    void quantityChangesPersistAndZeroRemovesTheLine() throws Exception {
        Cookie owner = session();
        long revision = 0;
        for (int quantity : List.of(1, 2, 0)) {
            var edit = new Edit("ridge", "28 L", quantity, revision);
            http.perform(put("/api/cart/items").cookie(owner).header("X-Waymark","1")
                            .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(edit)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.revision").value(++revision))
                    .andExpect(jsonPath("$.items.length()").value(quantity == 0 ? 0 : 1))
                    .andExpect(jsonPath("$.totals.subtotal").value(3499 * quantity))
                    .andExpect(jsonPath("$.totals.shipping").value(quantity == 1 ? 149 : 0));
            http.perform(get("/api/session").cookie(owner))
                    .andExpect(jsonPath("$.cart.revision").value(revision));
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"-1", "11", "1.5", "null"})
    void invalidQuantitiesAreRejected(String quantity) throws Exception {
        http.perform(put("/api/cart/items").cookie(session()).header("X-Waymark","1")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"productId":"ridge","size":"28 L","revision":0,"quantity":%s}
                        """.formatted(quantity))).andExpect(status().isBadRequest());
    }

    @Test
    void rejectsUnknownSizesAndInjectedPrices() throws Exception {
        Cookie owner = session();
        for (String payload : List.of(
                """
                {"productId":"drift","size":"40","revision":0,"quantity":1}
                """,
                """
                {"productId":"drift","size":"M","revision":0,"quantity":1,"price":1}
                """)) {
            http.perform(put("/api/cart/items").cookie(owner).header("X-Waymark","1")
                    .contentType(MediaType.APPLICATION_JSON).content(payload)).andExpect(status().isBadRequest());
        }
        assertThat(carts.current(UUID.fromString(owner.getValue())).items()).isEmpty();
    }

    @Test
    void badContactDetailsCannotPlaceAnOrder() throws Exception {
        Cookie owner = session();
        var invalid = new Address("  ", "bad", "123", "a", "", "", "000000");
        var request = new Checkout(UUID.randomUUID(), 0L, 100L, invalid);
        http.perform(post("/api/orders").cookie(owner).header("X-Waymark","1")
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(request)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void staleCartAndStaleTotalsCannotOverwriteTheCurrentCart() {
        var owner = carts.resolve(null);
        var original = carts.edit(owner, new Edit("drift", "S", 1, 0L));
        var updated = carts.edit(owner, new Edit("drift", "M", 1, 1L));
        assertThat(updated.items()).hasSize(2);
        assertThatThrownBy(() -> carts.edit(owner,new Edit("drift","M",0,1L))).isInstanceOf(ShopException.class);
        assertThatThrownBy(() -> orders.place(owner, input(original))).isInstanceOf(ShopException.class);
        var wrongTotal = new Checkout(UUID.randomUUID(), updated.revision(), 1L, ADDRESS);
        assertThatThrownBy(() -> orders.place(owner,wrongTotal)).isInstanceOf(ShopException.class);
        assertThat(carts.current(owner)).isEqualTo(updated);
        assertThat(orders.history(owner)).isEmpty();
    }

    @Test
    void emptyCartCannotBeCheckedOut() {
        var owner = carts.resolve(null);
        var request = new Checkout(UUID.randomUUID(), 0L, 149L, ADDRESS);
        assertThatThrownBy(() -> orders.place(owner,request)).isInstanceOf(ShopException.class)
                .hasMessageContaining("Add an item");
    }

    @Test
    void receiptsArePrivateAndRetainTheirOriginalPrice() throws Exception {
        Cookie owner = session();
        var id = UUID.fromString(owner.getValue());
        Cart cart = carts.edit(id, new Edit("pine", "One size", 1, 0L));
        var response = http.perform(post("/api/orders").cookie(owner).header("X-Waymark","1")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(input(cart))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totals.total").value(1048))
                .andReturn().getResponse();
        var order = json.readValue(response.getContentAsByteArray(),Receipt.class);
        assertThat(carts.current(id).items()).isEmpty();
        Cookie stranger = session();
        http.perform(get("/api/orders/{id}",order.id()).cookie(stranger)).andExpect(status().isNotFound());
        http.perform(get("/api/orders").cookie(stranger)).andExpect(jsonPath("$").isEmpty());
        db.sql("UPDATE product SET price = 1999 WHERE id = 'pine'").update();
        try {
            http.perform(get("/api/orders/{id}",order.id()).cookie(owner))
                    .andExpect(jsonPath("$.items[0].price").value(899))
                    .andExpect(jsonPath("$.totals.total").value(1048));
        } finally {
            db.sql("UPDATE product SET price = 899 WHERE id = 'pine'").update();
        }
    }

    @Test
    void concurrentRetriesCreateOnlyOneOrder() throws Exception {
        var owner = carts.resolve(null);
        var request = input(carts.edit(owner, new Edit("ember", "750 ml", 1, 0L)));
        int before = stock("ember");
        var results = race(() -> orders.place(owner,request).id(), () -> orders.place(owner,request).id());
        assertThat(results.getFirst()).isEqualTo(results.getLast());
        assertThat(orders.history(owner)).hasSize(1);
        assertThat(stock("ember")).isEqualTo(before - 1);
        var next = carts.edit(owner, new Edit("ember","750 ml",1,2L));
        assertThat(orders.place(owner,request).id()).isEqualTo(results.getFirst());
        assertThat(carts.current(owner)).isEqualTo(next);
    }

    @Test
    void twoBuyersCannotBothClaimTheLastUnit() throws Exception {
        var first = carts.resolve(null);
        var second = carts.resolve(null);
        var before = stock("roam");
        db.sql("UPDATE variant SET stock = 1 WHERE product_id = 'roam'").update();
        try {
            var edit = new Edit("roam", "4 L", 1, 0L);
            var a = input(carts.edit(first,edit));
            var b = input(carts.edit(second,edit));
            assertThat(race(() -> buy(first,a), () -> buy(second,b))).containsExactlyInAnyOrder(true,false);
            assertThat(stock("roam")).isZero();
            assertThat(orders.history(first).size() + orders.history(second).size()).isOne();
            assertThat(carts.current(first).items().size() + carts.current(second).items().size()).isOne();
        } finally {
            db.sql("UPDATE variant SET stock = ? WHERE product_id = 'roam'").param(before).update();
        }
    }

    @Test
    void aLateStockFailureRollsBackEarlierDeductionsAndPreservesTheCart() {
        var owner = carts.resolve(null);
        carts.edit(owner,new Edit("ridge","28 L",1,0L));
        var cart = carts.edit(owner,new Edit("ember","750 ml",1,1L));
        var original = stock("ridge");
        var remaining = stock("ember");
        db.sql("UPDATE variant SET stock = 0 WHERE product_id = 'ember'").update();
        try {
            assertThatThrownBy(() -> orders.place(owner,input(cart))).isInstanceOf(ShopException.class);
            assertThat(stock("ridge")).isEqualTo(original);
            assertThat(orders.history(owner)).isEmpty();
            assertThat(carts.current(owner)).isEqualTo(cart);
        } finally {
            db.sql("UPDATE variant SET stock = ? WHERE product_id = 'ember'").param(remaining).update();
        }
    }

    private int stock(String product) {
        return db.sql("SELECT stock FROM variant WHERE product_id = ?").param(product).query(Integer.class).single();
    }

    private boolean buy(UUID owner, Checkout request) {
        try {
            orders.place(owner, request);
            return true;
        } catch (ShopException ex) {
            assertThat(ex.getMessage()).contains("stock");
            return false;
        }
    }

    private <T> List<T> race(Callable<T> first, Callable<T> second) throws Exception {
        var start = new CyclicBarrier(2);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var a = pool.submit(() -> { start.await(5,TimeUnit.SECONDS); return first.call(); });
            var b = pool.submit(() -> { start.await(5,TimeUnit.SECONDS); return second.call(); });
            return List.of(a.get(15,TimeUnit.SECONDS), b.get(15,TimeUnit.SECONDS));
        }
    }
}
