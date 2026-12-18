# AI in Waymark

Waymark uses a small recommendation model at runtime. Codex also helped build the application and its tests, and the built-in OpenAI image generator produced the store photography.

## Try the Gear Guide

Open **AI Gear Guide** and enter **Rainy mountain trek** with a ₹5,500 budget. With the original stock and prices, the guide recommends the Drift Shell Jacket for ₹4,999. Open the suggestion to check its features, choose a size and add it to your cart. The budget applies to merchandise before delivery.

The guide accepts short English descriptions. It matches activities and conditions such as camping, rain or heat. It has a small vocabulary and can miss synonyms, negation or unusual itineraries. It does not generate trip safety advice. A separate numeric field makes the spending limit explicit.

## How suggestions work

1. [GearGuide.java](../src/main/java/in/waymark/shop/GearGuide.java) defines 32 short, labelled examples for the eight products. At startup it computes inverse document frequencies for the example vocabulary.
2. It represents the query and each example as vectors of unique terms weighted by those frequencies. It scores each product by summing the two highest cosine similarities among that product’s examples.
3. The guide removes unavailable and zero-score products. It considers combinations of up to three products from the top twelve matches, then chooses the highest total relevance score within budget.
4. The API returns product identifiers and a subtotal drawn from the catalog. The shopper chooses the size and decides what to add. Checkout recalculates prices and checks inventory independently.

The model runs inside the Spring Boot process. A request sends only the trip text and optional budget to the store. The application does not store that text, call an external model, train on orders or require an API key.

## What testing changed

| Observation | Change | Verification |
| --- | --- | --- |
| The first ranking put fleece ahead of a rain shell for a rainy mountain trek. One example accounted for the terrain while another matched the rain. | Sum the top two similarities for each product so both clues count. | [GearGuideTest](../src/test/java/in/waymark/shop/GearGuideTest.java) checks the rain shell, stock exclusions, budget combinations and unknown inputs. |
| A retry can arrive after an order has consumed the cart. | Check the guest’s request ID under a cart lock before comparing revisions. | [ShopIntegrationTest](../src/test/java/in/waymark/shop/ShopIntegrationTest.java) races two identical requests and verifies one stock deduction. It also races different buyers for the last unit. |
| A 320-pixel browser put the cart button on a second row. | Tighten the smallest header layout and keep search on its own row. | [Browser checks](../e2e/flow.mjs) exercise the entire flow at four widths and check page overflow. |

Codex assisted with translating the shopping flow into a data model, writing the Java and browser code, generating test cases and inspecting local test results. The scenarios above are reproducible in the repository. The store uses fictional merchandise and generated photography.

## Image generation record

The following prompts were used with the built-in image generator. The two four-product sheets were separated into individual catalog tiles. The final [WebP files](../src/main/resources/static/images) ship in the application, so customers never need an image service.

<details>
<summary>summit.webp</summary>

> Use case: photorealistic-natural. A single breathtaking cinematic panoramic editorial photograph for a premium alpine outdoor clothing homepage. Extra-wide 3:1 landscape composition, edge to edge, no writing or graphics. Early golden sunrise in the high Alps, muted filmic natural tones, distant jagged towering mountains with flecks of snow and layers of sunlit ochre and hazy blue-gray mountain ridges descending to a deep green valley. In the RIGHT quarter (x=73%), an adult hiker seen from behind and a little in profile with short dark tousled hair, wearing a richly textured burnt orange technical shell jacket and a large dark charcoal hiking backpack with realistic straps and buckles, looking toward the peaks on the left. This hiker is the visual focus, framed from about the hips upwards occupying about 72 percent of image height, head a good 20 percent below top edge, lower body cropped naturally by bottom edge. A natural rocky grassy alpine slope on the right, strong golden side lighting on jacket, hair and rim of backpack. The left 42 percent should show mostly darker layered hazy shadowed mountains and forest for later type overlay. Warm pale sky above dramatic peaks, detailed rugged terrain and atmospheric depth. Real high-end outdoor brand campaign photography, authentic, tactile and subtly grainy, no HDR. No text, no letters, no borders, no logo, no watermark, no graphic elements. Compose for a very wide and shallow website masthead.

</details>

<details>
<summary>ridge.webp, drift.webp, cairn.webp, ember.webp</summary>

> Use case: product-mockup. Create a perfectly square e-commerce studio product photo contact sheet, a precise 2 by 2 grid with four distinct separate products. No lines between cells, no typography, no border, no logos. ONE product beautifully centered in each exact square quadrant, no overlap, consistent generous margin on all four sides of each product, each fills around 73% of its individual tile's height OR width whichever dimension is greater. Continuous seamless solid very light warm gray (#f6f6f4) studio background uniform across the entire sheet. Ultra-real crisp premium outdoor gear catalog photography, subtle soft natural shadows underneath, lifelike, beautifully lit textures. TOP LEFT: One burnt orange technical 28 liter hiking backpack, upright, front three-quarter angle, deep black webbing straps, black side mesh pockets and adjustable buckles, black zippers, premium detailed robust design. TOP RIGHT: One sage olive green lightweight technical zip-up hooded trail shell jacket with dark waterproof zipper, ghost mannequin front view, sleeves naturally sloping down slightly spaced, hood up and hollow, crisp folds, no wearer. BOTTOM LEFT: One single sand and tan suede hiking mid boot with deep black rubber tread and toe cap, orange lace details, three quarter view with toe facing LEFT. BOTTOM RIGHT: one butter yellow insulated metal water bottle, matte satin, wide black lid with a black loop handle, upright, sporty black base detail. Make the output square with accurate equal quarters and no text, extra objects or humans.

</details>

<details>
<summary>pine.webp, highland.webp, roam.webp, stride.webp</summary>

> Use case: product-mockup. One perfectly square e-commerce catalog contact sheet. EXACT 2x2 grid, each of the four equal square cells contains ONE product centered horizontally and vertically on the same seamless solid very light warm gray (#f6f6f4) background. NO grid lines, NO border, NO writing, no logos or labels. Each item occupies 73 percent of its own quadrant on its longest side, ample blank margins all around. Crisp premium outdoors studio photography, gentle natural shadows immediately under products, hyperreal details. TOP LEFT: a single dark pine forest green low profile 6 panel unstructured canvas hiking cap, curved bill to the left, three-quarter front view, tiny stitched mountain emblem. TOP RIGHT: A single warm oat cream deep pile sherpa fleece pullover jacket with black zippers on collar and contrast moss green nylon chest pocket. Ghost mannequin facing front, sleeves down, no wearer. BOTTOM LEFT: A compact navy technical crossbody hiking sling pack, diagonal strap looped loosely upwards behind it, black zipper and small orange pull cord, three-quarter front angle. BOTTOM RIGHT: A single technical low hiking trail running shoe charcoal with deep olive overlays, orange laces and a thick pale stone midsole, aggressive black tread, toe facing left in 3/4 view. Photorealistic editorial commercial render of premium technical outdoor gear, no people or other objects.

</details>

<details>
<summary>forest.webp</summary>

> Use case: photorealistic-natural. A single cinematic panoramic extra wide 3:1 landscape outdoor apparel campaign photograph for an alpine equipment storefront, edge to edge, absolutely no logos, no typography, no graphics. On RIGHT third of frame ONLY an adult woman with dark hair tied back looking off to her left, wearing a beautiful sage olive green lightweight zipped waterproof hiking shell with raised adjustable hood and black waterproof center zipper, in a mossy evergreen forest in light fine rain. Mid torso up, hood fully in frame, head 20% below top edge. Show three-quarter profile and a visible part of her face, natural authentic skin. Moody soft directional morning light catching fine droplets of water, dew and realistic creases on the olive fabric. Behind her layers of misty mountains and gorgeous hazy conifer trees and golden green moss. Left half of photo deep shadowy pine forest, low contrast and darker to allow a text overlay later. Atmospheric, tactile, real outdoor editorial photography on fine grain film, high-end outdoor brand. No buttons, no text, no grid.

</details>

<details>
<summary>trail.webp</summary>

> Use case: photorealistic-natural. One ultra-wide panoramic 3:1 landscape outdoor footwear campaign photo, edge to edge with no text. Close-up low angle photograph of the feet of a hiker crossing a rocky mountain path at sunrise, wearing beautiful tan and sand suede mid-height hiking boots with dark black toe caps and chunky dark sole and orange laces, charcoal hiking socks, rolled up technical olive hiking pants. Tight focus on the detailed boot planted on a rock in the RIGHT THIRD x=72%, toe facing left; one second foot blurred mid step behind it on far right. Legs crop off at the top. Entire hero boot fully inside the frame. Warm sunlight onto the boots. Left half of the image should be dark, softly blurred moody scenery of a beautiful Appalachian landscape with deep rich forested ridges and mountains rolling off into the morning light. Tactile grit and earth. Premium outdoor brand editorial photography with muted alpine greens, warm highlights and rich contrast. No text, no UI, no logos, no graphics. No disembodied shoes.

</details>
