INSERT INTO product (id, display_order, name, category, colour, price, badge, description, features) VALUES
('ridge', 1, 'Ridge 28L Backpack', 'Backpacks', 'Burnt orange', 3499, 'Bestseller',
 'Room for a day on the trail, with a padded hip belt to keep the load close. The front bungee holds a wet layer outside the main compartment.',
 '28 L capacity|Ripstop nylon|Two stretch bottle pockets'),
('drift', 2, 'Drift Shell Jacket', 'Apparel', 'Sage green', 4999, 'New',
 'A light shell for windy ridgelines and passing rain. The adjustable hood sits close in a headwind and zipped pockets keep small essentials dry.',
 'Waterproof fabric|Adjustable hood|Relaxed unisex fit'),
('cairn', 3, 'Cairn Hiking Boots', 'Footwear', 'Sandstone', 5999, NULL,
 'A supportive mid-cut boot for rocky paths. A rubber toe cap protects the suede upper, while deep lugs grip loose ground on the way down.',
 'Suede and mesh upper|High-traction sole|UK sizing, sold as a pair'),
('ember', 4, 'Ember Insulated Bottle', 'Accessories', 'Sunflower', 1299, NULL,
 'A double-wall steel bottle for cold water on hot walks and warm drinks at camp. The wide mouth makes it easy to fill and clean.',
 '750 ml capacity|Stainless steel|Leak-resistant screw cap'),
('pine', 5, 'Pine Trail Cap', 'Accessories', 'Forest green', 899, NULL,
 'A soft cotton cap with a curved brim for sunny approaches. The low crown fits comfortably under a hood and an adjustable strap secures the fit.',
 'Cotton twill|Embroidered peak|Adjustable strap'),
('highland', 6, 'Highland Fleece', 'Apparel', 'Oat', 2999, 'Bestseller',
 'A high-pile fleece for chilly starts and cold evenings at camp. Wear it over a tee or zip it up under a shell when the temperature drops.',
 'Soft sherpa fleece|Zip chest pocket|Relaxed unisex fit'),
('roam', 7, 'Roam Sling 4L', 'Backpacks', 'Midnight blue', 1799, NULL,
 'A compact crossbody bag for short walks and travel days. Swing it around to reach your phone, wallet and keys without taking it off.',
 '4 L capacity|Adjustable crossbody strap|Water-resistant nylon'),
('stride', 8, 'Stride Trail Runners', 'Footwear', 'Charcoal olive', 4499, 'New',
 'Lightweight shoes for moving quickly on mixed terrain. A breathable mesh upper and cushioned sole soften the transition from road to trail.',
 'Breathable mesh|Cushioned midsole|UK sizing, sold as a pair');

INSERT INTO variant (product_id, option_name, sort_order, stock) VALUES
('ridge', '28 L', 1, 45), ('ember', '750 ml', 1, 60),
('pine', 'One size', 1, 30), ('roam', '4 L', 1, 24);
INSERT INTO variant (product_id, option_name, sort_order, stock)
SELECT p.id, s.label, s.position_no, 15 FROM product p
CROSS JOIN (VALUES ('XS', 1), ('S', 2), ('M', 3), ('L', 4), ('XL', 5), ('XXL', 6)) AS s(label, position_no)
WHERE p.category = 'Apparel';
INSERT INTO variant (product_id, option_name, sort_order, stock)
SELECT p.id, s.label, s.position_no, 12 FROM product p
CROSS JOIN (VALUES ('UK 5', 1), ('UK 6', 2), ('UK 7', 3), ('UK 8', 4), ('UK 9', 5), ('UK 10', 6), ('UK 11', 7)) AS s(label, position_no)
WHERE p.category = 'Footwear';
