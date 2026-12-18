package in.waymark.shop;

import org.junit.jupiter.api.Test;

import java.util.List;

import static in.waymark.shop.Store.*;
import static org.assertj.core.api.Assertions.assertThat;

class GearGuideTest {
    private final GearGuide guide = new GearGuide();
    private final List<Product> catalog = List.of(item("drift", 4999, 5), item("highland", 2999, 3),
            item("ember", 1299, 10), item("pine", 899, 2), item("cairn", 5999, 0));

    private Product item(String id, int price, int stock) {
        return new Product(id, id, "", "", price, "", "", List.of(), List.of(new Variant("M",stock)));
    }

    @Test
    void matchesWeatherAndActivityWithoutOutOfStockOptions() {
        var result = guide.recommend(new GearGuide.Query("Rainy mountain trek",null),catalog);
        assertThat(result.productIds()).startsWith("drift").doesNotContain("cairn");
        assertThat(result.productIds()).hasSizeLessThanOrEqualTo(3);
    }

    @Test
    void choosesTheHighestScoringCombinationWithinBudget() {
        var result = guide.recommend(new GearGuide.Query("Sunny hike in the summer heat",2200),catalog);
        assertThat(result.productIds()).containsExactlyInAnyOrder("pine","ember");
        assertThat(result.subtotal()).isEqualTo(2198);
        var cheap = guide.recommend(new GearGuide.Query("Sunny hike",1000),catalog);
        assertThat(cheap.productIds()).containsExactly("pine");
    }

    @Test
    void distinguishesBudgetProblemsFromAnUnknownRequest() {
        var tooCheap = guide.recommend(new GearGuide.Query("waterproof jacket",500),catalog);
        assertThat(tooCheap.overBudget()).isTrue();
        assertThat(tooCheap.productIds()).isEmpty();
        var unknown = guide.recommend(new GearGuide.Query("Fountain pens",null),catalog);
        assertThat(unknown.overBudget()).isFalse();
        assertThat(unknown.productIds()).isEmpty();
    }

    @Test
    void shippingIsFreeExactlyAtTheThresholdAndOnAnEmptyCart() {
        assertThat(Totals.calculate(List.of())).isEqualTo(new Totals(0,0,0));
        var items = List.of(new Item("sample","Example","Blue","M",2500,2));
        assertThat(Totals.calculate(items)).isEqualTo(new Totals(5000,0,5000));
    }
}
