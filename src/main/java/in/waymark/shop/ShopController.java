package in.waymark.shop;

import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

import static in.waymark.shop.Store.*;

@RestController
@RequestMapping("/api")
class ShopController {
    private static final String COOKIE = "waymark_guest";
    private final Catalog catalog;
    private final CartService carts;
    private final OrderService orders;
    private final GearGuide guide;
    private final boolean secure;

    ShopController(Catalog catalog, CartService carts, OrderService orders, GearGuide guide,
                   @Value("${shop.secure-cookie}") boolean secure) {
        this.catalog = catalog;
        this.carts = carts;
        this.orders = orders;
        this.guide = guide;
        this.secure = secure;
    }

    @GetMapping("/session")
    Session session(@CookieValue(value = COOKIE, required = false) String cookie, HttpServletResponse response) {
        UUID guest = null;
        if (cookie != null) {
            try {
                guest = UUID.fromString(cookie);
            } catch (IllegalArgumentException ignored) {
                // Replace invalid guest cookies with a fresh server-generated identifier.
            }
        }
        UUID owner = carts.resolve(guest);
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from(COOKIE, owner.toString())
                .path("/api").httpOnly(true).secure(secure).sameSite("Lax").maxAge(Duration.ofDays(30))
                .build().toString());
        return new Session(catalog.products(), carts.current(owner), Totals.FREE_FROM, Totals.STANDARD);
    }

    @PutMapping("/cart/items")
    Cart edit(@CookieValue(COOKIE) UUID owner, @Valid @RequestBody Edit edit) {
        return carts.edit(owner, edit);
    }

    @PostMapping("/orders")
    Receipt place(@CookieValue(COOKIE) UUID owner, @Valid @RequestBody Checkout input) {
        return orders.place(owner, input);
    }

    @GetMapping("/orders")
    List<OrderSummary> history(@CookieValue(COOKIE) UUID owner) {
        return orders.history(owner);
    }

    @GetMapping("/orders/{id}")
    Receipt receipt(@CookieValue(COOKIE) UUID owner, @PathVariable UUID id) {
        return orders.receipt(owner, id);
    }

    @PostMapping("/guide")
    GearGuide.Result recommend(@Valid @RequestBody GearGuide.Query input) {
        return guide.recommend(input, catalog.products());
    }

    @ExceptionHandler(ShopException.class)
    ProblemDetail problem(ShopException exception) {
        return ProblemDetail.forStatusAndDetail(exception.status, exception.getMessage());
    }
}
