package in.waymark.shop;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** API values are whole Indian rupees throughout this catalog. */
final class Store {
    private Store() {}

    record Variant(String size, int stock) {}
    record Product(String id, String name, String category, String colour, int price,
                   String badge, String description, List<String> features, List<Variant> variants) {}
    record Item(String productId, String name, String colour, String size, int price, int quantity) {
        long amount() { return (long) price * quantity; }
    }

    record Totals(long subtotal, int shipping, long total) {
        static final int FREE_FROM = 5000;
        static final int STANDARD = 149;

        static Totals calculate(List<Item> items) {
            long subtotal = items.stream().mapToLong(Item::amount).sum();
            int shipping = subtotal == 0 || subtotal >= FREE_FROM ? 0 : STANDARD;
            return new Totals(subtotal, shipping, subtotal + shipping);
        }
    }

    record Cart(long revision, List<Item> items, Totals totals) {}
    record Session(List<Product> products, Cart cart, int freeShippingFrom, int standardShipping) {}
    record Edit(@NotBlank @Size(max = 32) String productId,
                @NotBlank @Size(max = 16) String size,
                @NotNull @Min(0) @Max(10) Integer quantity,
                @NotNull @PositiveOrZero Long revision) {}

    record Address(
            @NotBlank @Size(min = 2, max = 80) String name,
            @NotBlank @Email @Size(max = 160) @Pattern(regexp = ".+@.+[.].+") String email,
            @NotBlank @Pattern(regexp = "[6-9][0-9]{9}") String phone,
            @NotBlank @Size(min = 5, max = 180) String street,
            @NotBlank @Size(min = 2, max = 80) String city,
            @NotBlank @Size(min = 2, max = 80) String state,
            @NotBlank @Pattern(regexp = "[1-9][0-9]{5}") String pin) {
        public Address {
            name = trim(name);
            email = trim(email);
            phone = trim(phone);
            street = trim(street);
            city = trim(city);
            state = trim(state);
            pin = trim(pin);
        }

        private static String trim(String input) {
            return input == null ? null : input.strip();
        }
    }

    record Checkout(@NotNull UUID requestId, @NotNull @PositiveOrZero Long revision,
                    @NotNull @Positive Long expectedTotal, @Valid @NotNull Address address) {}
    record Receipt(UUID id, Instant placedAt, Address address, List<Item> items, Totals totals) {}
    record OrderSummary(UUID id, Instant placedAt, long total, int quantity) {}
}
