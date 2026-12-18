package in.waymark.shop;

import org.springframework.http.HttpStatus;

class ShopException extends RuntimeException {
    final HttpStatus status;

    ShopException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    static ShopException staleCart() {
        return new ShopException(HttpStatus.CONFLICT, "Your cart changed. Review the updated total and try again.");
    }

    static ShopException outOfStock() {
        return new ShopException(HttpStatus.CONFLICT, "There isn’t enough stock for this quantity. Please adjust your cart.");
    }
}
