package in.waymark.shop;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

import static in.waymark.shop.Store.Product;

/**
 * Local nearest-example text classifier. Each labelled example describes a use
 * case for one product. A separate budget search chooses up to three matches.
 */
@Service
class GearGuide {
    record Query(@NotBlank @Size(max = 240) String trip, @Min(1) @Max(1000000) Integer budget) {}
    record Result(List<String> productIds, int subtotal, boolean overBudget) {}
    private record Example(String label, Set<String> words) {}
    private record Match(Product product, double score) {}

    private static final Set<String> STOP_WORDS = Set.of("for", "and", "the", "with", "need", "want",
            "from", "some", "out", "into", "going", "what", "gear", "trip", "that", "this", "day");
    private final List<Example> examples = new ArrayList<>();
    private final Map<String, Double> weights = new HashMap<>();

    GearGuide() {
        train("ridge", "backpack pack trail hiking hike", "carry gear overnight camping camp",
                "weekend trek multi day trekking mountain expedition", "long walk daypack bag storage");
        train("drift", "rain rainy wet monsoon showers waterfall", "wind windy storm mountain trek hiking",
                "waterproof raincoat shell jacket", "drizzle cold weather protection");
        train("cairn", "rocky hike hiking mountain trek trekking", "wet muddy paths rain slippery",
                "boots boot footwear ankle support", "steep rough terrain climbing snow");
        train("ember", "hot sunny day hike summer", "water bottle hydration thirsty drink",
                "camp camping picnic coffee tea", "long distance walk running heat desert");
        train("pine", "sunny hike sunshine sun shade", "hot summer beach desert heat",
                "hat cap head protection", "outdoor cricket sports running");
        train("highland", "cold camping camp winter freezing snow", "warm layer fleece pullover sweater",
                "chilly evening morning mountain trek", "cosy warmth high altitude overnight");
        train("roam", "city travel sightseeing urban commute", "light short walk essentials",
                "sling small bag crossbody phone wallet", "festival weekend cycling bike");
        train("stride", "trail run running runners jog jogging", "shoes sneakers footwear walking",
                "fast light hike hiking", "city travel long walk daily commute");

        for (var example : examples) {
            for (String word : example.words) weights.merge(word, 1.0, Double::sum);
        }
        weights.replaceAll((word, frequency) -> Math.log((examples.size() + 1) / (frequency + 1)) + 1);
    }

    private void train(String label, String... phrases) {
        for (String phrase : phrases) examples.add(new Example(label, tokens(phrase)));
    }

    private Set<String> tokens(String phrase) {
        return Arrays.stream(phrase.toLowerCase(Locale.ROOT).split("[^a-z]+"))
                .filter(word -> word.length() > 2 && !STOP_WORDS.contains(word)).collect(Collectors.toSet());
    }

    private double norm(Set<String> words) {
        return Math.sqrt(words.stream().mapToDouble(w -> Math.pow(weights.getOrDefault(w, 0d), 2)).sum());
    }

    private double similarity(Set<String> input, Set<String> example) {
        double dot = example.stream().filter(input::contains).mapToDouble(w -> Math.pow(weights.get(w), 2)).sum();
        return dot == 0 ? 0 : dot / (norm(input) * norm(example));
    }

    Result recommend(Query query, List<Product> catalog) {
        Set<String> input = tokens(query.trip);
        Map<String, List<Double>> scores = new HashMap<>();
        for (Example example : examples) {
            scores.computeIfAbsent(example.label, ignored -> new ArrayList<>())
                    .add(similarity(input, example.words));
        }
        // Pool two neighbours so a weather match and an activity match can reinforce each other.
        var matches = catalog.stream()
                .filter(p -> p.variants().stream().anyMatch(v -> v.stock() > 0))
                .map(p -> new Match(p, scores.getOrDefault(p.id(), List.of()).stream()
                        .sorted(Comparator.reverseOrder()).limit(2).mapToDouble(Double::doubleValue).sum()))
                .filter(m -> m.score > 0)
                .sorted(Comparator.comparingDouble(Match::score).reversed())
                .limit(12).toList();

        double best = 0;
        Result result = new Result(List.of(), 0, !matches.isEmpty());
        // At most 298 subsets of size 1–3 for the capped candidate pool.
        for (int mask = 1; mask < (1 << matches.size()); mask++) {
            if (Integer.bitCount(mask) > 3) continue;
            int cost = 0;
            double score = 0;
            List<String> ids = new ArrayList<>();
            for (int i = 0; i < matches.size(); i++) {
                if ((mask & (1 << i)) == 0) continue;
                Match match = matches.get(i);
                cost += match.product.price();
                score += match.score;
                ids.add(match.product.id());
            }
            if (score > best && (query.budget == null || cost <= query.budget)) {
                best = score;
                result = new Result(List.copyOf(ids), cost, false);
            }
        }
        return result;
    }
}
