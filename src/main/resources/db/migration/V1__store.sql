CREATE TABLE product (
    id VARCHAR(32) PRIMARY KEY,
    display_order INT NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    category VARCHAR(32) NOT NULL,
    colour VARCHAR(32) NOT NULL,
    price INT NOT NULL CHECK (price > 0),
    badge VARCHAR(24),
    description VARCHAR(600) NOT NULL,
    features VARCHAR(400) NOT NULL
);

CREATE TABLE variant (
    product_id VARCHAR(32) NOT NULL REFERENCES product(id),
    option_name VARCHAR(16) NOT NULL,
    sort_order INT NOT NULL,
    stock INT NOT NULL CHECK (stock >= 0),
    PRIMARY KEY (product_id, option_name)
);

CREATE TABLE cart (
    id UUID PRIMARY KEY,
    revision BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE cart_item (
    cart_id UUID NOT NULL REFERENCES cart(id) ON DELETE CASCADE,
    product_id VARCHAR(32) NOT NULL,
    option_name VARCHAR(16) NOT NULL,
    quantity INT NOT NULL CHECK (quantity BETWEEN 1 AND 10),
    PRIMARY KEY (cart_id, product_id, option_name),
    FOREIGN KEY (product_id, option_name) REFERENCES variant(product_id, option_name)
);

CREATE TABLE purchase_order (
    id UUID PRIMARY KEY,
    cart_id UUID NOT NULL REFERENCES cart(id),
    request_id UUID NOT NULL,
    placed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    full_name VARCHAR(80) NOT NULL,
    email VARCHAR(160) NOT NULL,
    phone VARCHAR(10) NOT NULL,
    street VARCHAR(180) NOT NULL,
    city VARCHAR(80) NOT NULL,
    region VARCHAR(80) NOT NULL,
    pin VARCHAR(6) NOT NULL,
    subtotal BIGINT NOT NULL CHECK (subtotal > 0),
    delivery INT NOT NULL CHECK (delivery >= 0),
    UNIQUE (cart_id, request_id)
);
CREATE INDEX order_history ON purchase_order(cart_id, placed_at DESC);

-- Keep the original merchandise details and prices even if the catalog changes.
CREATE TABLE order_item (
    order_id UUID NOT NULL REFERENCES purchase_order(id),
    product_id VARCHAR(32) NOT NULL,
    option_name VARCHAR(16) NOT NULL,
    product_name VARCHAR(100) NOT NULL,
    colour VARCHAR(32) NOT NULL,
    unit_price INT NOT NULL CHECK (unit_price > 0),
    quantity INT NOT NULL CHECK (quantity BETWEEN 1 AND 10),
    PRIMARY KEY (order_id, product_id, option_name)
);
