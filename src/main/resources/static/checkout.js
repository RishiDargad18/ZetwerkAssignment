import {esc, icon, money, photo, quantity, totals, empty} from './ui.js';

const date = value => new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'});
const orderNo = id => 'WM-' + id.slice(0,8).toUpperCase();
const count = items => items.reduce((sum,item) => sum + item.quantity,0);
export const cartCount = cart => count(cart.items);

function lines(items, products) {
  return items.map((item,index) => {
    const available = products?.find(p => p.id === item.productId)?.variants.find(v => v.size === item.size)?.stock;
    return `<div class="line-item">
      <a class="mini-image" href="#product/${item.productId}">${photo(item,false)}</a>
      <div class="line-body">
        <div class="spread"><a href="#product/${item.productId}">${esc(item.name)}</a><strong>${money(item.price*item.quantity)}</strong></div>
        <p>${esc(item.colour)} · ${esc(item.size)}${products ? '' : ' · Qty ' + item.quantity}</p>
        ${products ? `<div class="spread">${quantity(item.quantity, Math.min(10,available),index)}
          <button data-action="remove" data-value="${index}" class="remove" aria-label="Remove ${esc(item.name)}">${icon('trash',18)}</button></div>
          ${available < item.quantity ? `<small class="error">Only ${available} left. Reduce the quantity or remove this item.</small>` : ''}` : ''}
      </div>
    </div>`;
  }).join('');
}

export function cartPanel({cart,products,freeShippingFrom}) {
  if (!cart.items.length) return empty('bag','Your cart is empty','Find something for your next trip.');
  const remaining = freeShippingFrom - cart.totals.subtotal;
  const canBuy = cart.items.every(i => products.find(p => p.id === i.productId)
    ?.variants.some(v => v.size === i.size && v.stock >= i.quantity));
  return `<div class="delivery">${icon('truck')} ${remaining > 0 ? 'Add ' + money(remaining) + ' more for free delivery.' : 'Your order qualifies for free delivery.'}</div>
    <div class="cart-items">${lines(cart.items,products)}</div>
    <div class="cart-foot">${totals(cart.totals)}
      <button class="primary full" data-action="checkout" ${canBuy?'':'disabled'}>Checkout · ${money(cart.totals.total)}</button>
      <button class="text-link" data-action="close">Continue shopping</button>
    </div>`;
}

const fields = [
  ['name','Full name','name','minlength="2" maxlength="80"','wide'],
  ['email','Email address','email','type="email" maxlength="160" pattern=".+@.+[.].+"',''],
  ['phone','Mobile number','tel-national','type="tel" inputmode="numeric" pattern="[6-9][0-9]{9}" maxlength="10" placeholder="10-digit mobile number" title="Enter a 10-digit Indian mobile number"',''],
  ['street','Street address','street-address','minlength="5" maxlength="180" placeholder="House number, street and locality"','wide'],
  ['city','City','address-level2','minlength="2" maxlength="80"',''],
  ['state','State or union territory','address-level1','minlength="2" maxlength="80"',''],
  ['pin','PIN code','postal-code','inputmode="numeric" pattern="[1-9][0-9]{5}" maxlength="6" title="Enter a six-digit PIN code"','']
];

export function checkout(cart, draft) {
  if (!cart.items.length) return empty('bag','Your cart is empty','Choose an item before checking out.');
  return `<div class="page-head"><button class="back" data-action="cart">${icon('left',17)} Back to cart</button><h1>Checkout</h1></div>
    <form class="two-col" id="checkout">
      <section class="address"><h2>Delivery details</h2>
        <div class="fields">${fields.map(([key,label,autocomplete,attrs,style]) =>
          `<label class="${style}">${label}<input name="${key}" autocomplete="${autocomplete}" ${attrs} value="${esc(draft[key] || '')}" required></label>`).join('')}
          <label>Country<input value="India" disabled></label>
        </div>
      </section>
      <section class="summary"><div class="spread"><h2>Order summary</h2><button class="text-link" type="button" data-action="cart">Edit cart</button></div>
        ${lines(cart.items)}${totals(cart.totals)}
        <button class="primary full" type="submit">Place order · ${money(cart.totals.total)}</button>
        <p class="hint">Demo checkout. No payment will be taken.</p>
      </section>
    </form>`;
}

export function receipt(order, justPlaced) {
  const a = order.address;
  return `<div class="page-head">
      <a class="back" href="#orders">${icon('left',17)} My orders</a>
      <h1>${justPlaced?'Order confirmed':'Order summary'}</h1>
      <p>${orderNo(order.id)} · Placed ${date(order.placedAt)}</p>
    </div>
    <div class="two-col">
      <section>
        <div class="delivery">${icon('check',22)} Your order was placed successfully.</div>
        <h2>Delivery details</h2>
        <address><b>${esc(a.name)}</b><br>${esc(a.street)}<br>${esc(a.city)}, ${esc(a.state)} ${esc(a.pin)}<br>India<br><br>${esc(a.email)}<br>+91 ${esc(a.phone)}</address>
        <div class="receipt-actions"><button class="primary" data-action="home">Continue shopping</button>
          <button class="secondary" data-action="print">${icon('print',18)} Print order</button></div>
      </section>
      <section class="summary"><h2>Order summary</h2>${lines(order.items)}${totals(order.totals)}</section>
    </div>`;
}

export function historyPage(orders) {
  return `<div class="page-head"><h1>My orders</h1><p>Orders placed in this browser.</p></div>
    ${orders.length ? `<div class="history">${orders.map(o =>
      `<a href="#order/${o.id}">${icon('box',24)}<b>${orderNo(o.id)}</b><span>${date(o.placedAt)}</span>
        <span>${o.quantity} ${o.quantity===1?'item':'items'}</span><strong>${money(o.total)}</strong>${icon('right',18)}</a>`).join('')}</div>` :
      empty('box','No orders yet','Once you check out, you’ll find your order summary here.')}`;
}
