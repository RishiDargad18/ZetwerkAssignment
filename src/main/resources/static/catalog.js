import {esc, icon, money, photo, quantity, empty} from './ui.js';

const categories = {'All gear':'grid', Backpacks:'backpack', Apparel:'shirt', Footwear:'shoe', Accessories:'compass'};
const slides = [
  ['summit', 'The trail collection', 'Made for the wild.', 'Trail-ready gear for your next adventure.', 'Shop collection', 'All gear'],
  ['forest', 'Weatherproof layers', 'Into the mist.', 'Shells and fleece for changing conditions.', 'Shop apparel', 'Apparel'],
  ['trail', 'On the move', 'Find your footing.', 'Grip and support for the miles ahead.', 'Shop footwear', 'Footwear']
];

export function header() {
  return `<button class="menu-btn icon-btn" data-action="menu" aria-label="Open menu">${icon('menu',24)}</button>
    <a class="brand" href="#shop" data-action="home"><img src="/mark.svg" width="42" height="36" alt="">Waymark</a>
    <nav><a href="#shop" data-action="home" class="shop-link">Shop</a>
      <a href="#orders" class="orders-link">My orders</a>
      <button data-action="guide" class="guide-link">${icon('spark',19)} AI Gear Guide</button>
    </nav>
    <label class="search">${icon('search')}<input type="search" name="search" id="search" autocomplete="off"
      placeholder="Search gear..." aria-label="Search gear" maxlength="80"></label>
    <button class="icon-btn wish" data-action="saved" aria-label="Wishlist">${icon('heart',23)}</button>
    <button data-action="cart" class="cart-btn">${icon('bag',23)}<span>Cart</span><b id="count">0</b></button>`;
}

export function hero(index) {
  const [image, eyebrow, title, subtitle, label, category] = slides[index];
  return `<img class="scenery" src="/images/${image}.webp" alt="" fetchpriority="high">
    <div class="hero-copy">
      <div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${subtitle}</p>
      <button class="hero-cta" data-action="collection" data-value="${category}">${label}</button>
    </div>
    <div class="slides">
      <button aria-label="Previous slide" data-action="prev">${icon('left')}</button>
      <button aria-label="Next slide" data-action="next">${icon('right')}</button>
    </div>
    <div class="indicators">${slides.map((s,i) => `<button data-action="slide" aria-label="Show ${s[1]}" data-value="${i}" aria-pressed="${index === i}"></button>`).join('')}</div>`;
}

export function storefront(state) {
  return `<section id="hero" aria-label="Featured collections" aria-roledescription="carousel">${hero(state.slide)}</section>
    <section id="catalog" aria-label="Shop gear">
      <div class="toolbar">
        <div class="filters" aria-label="Categories">${Object.entries(categories).map(([name,symbol]) =>
          `<button data-action="category" data-value="${name}" aria-pressed="${state.category === name}">${icon(symbol,18)}${name}</button>`).join('')}
        </div>
        <label class="sort">${icon('sort',18)}<span>Sort by</span>
          <select id="sort" aria-label="Sort by">
            ${Object.entries({featured:'Featured', low:'Price, low to high', high:'Price, high to low', name:'Name, A–Z'})
              .map(([key,label]) => `<option value="${key}" ${key === state.sort ? 'selected' : ''}>${label}</option>`).join('')}
          </select>${icon('down',16)}
        </label>
      </div>
      <div id="results"></div>
    </section>`;
}

export function heart(p, saved) {
  return `<button class="save icon-btn" aria-label="Save ${esc(p.name)}" data-action="save" data-value="${p.id}" aria-pressed="${saved.has(p.id)}">${icon('heart',19)}</button>`;
}

export function grid(state, savedOnly) {
  const term = state.query.trim().toLowerCase();
  const products = state.products.filter(p => savedOnly ? state.saved.has(p.id) :
    (state.category === 'All gear' || state.category === p.category) &&
    [p.name,p.category,p.colour,...p.features].join(' ').toLowerCase().includes(term));
  if (state.sort === 'low') products.sort((a,b) => a.price-b.price);
  if (state.sort === 'high') products.sort((a,b) => b.price-a.price);
  if (state.sort === 'name') products.sort((a,b) => a.name.localeCompare(b.name));
  if (!products.length) return savedOnly ? empty('heart','Your wishlist is empty','Tap the heart on a product to save it here.') :
    empty('search','No gear found','Try another search or browse the full collection.');
  return `<div class="product-grid">${products.map((p,i) => {
    const available = p.variants.some(v => v.stock);
    const badge = available ? p.badge : 'Sold out';
    return `<article class="product">
      <a class="tile" href="#product/${p.id}" aria-label="View ${esc(p.name)}">${photo(p,i>=4)}
        ${badge ? `<span class="badge ${badge === 'New' ? 'fresh':''}">${esc(badge)}</span>` : ''}
      </a>
      ${heart(p,state.saved)}
      <div class="card-text"><div><a href="#product/${p.id}">${esc(p.name)}</a>
        <p>${money(p.price)}</p></div>
        <button class="quick icon-btn" data-action="quick" data-value="${p.id}" aria-label="Add ${esc(p.name)} to cart" ${available?'':'disabled'}>${icon('plus',21)}</button>
      </div>
    </article>`;
  }).join('')}</div>`;
}

export function detail(p,state) {
  const current = p.variants.find(v => v.size === state.size);
  const available = p.variants.some(v => v.stock);
  return `<div class="crumb"><a href="#shop">Shop</a>${icon('right',14)}<button data-action="collection" data-value="${p.category}">${p.category}</button>${icon('right',14)}${esc(p.name)}</div>
    <section class="detail">
      <div class="detail-image">${photo(p,false)}${heart(p,state.saved)}</div>
      <div class="detail-info"><div class="eyebrow">${p.category}</div>
        <h1>${esc(p.name)}</h1><strong class="price">${money(p.price)}</strong>
        <p class="description">${esc(p.description)}</p>
        <p><b>Colour</b> &nbsp; ${esc(p.colour)}</p>
        ${p.variants.length === 1 ? `<p><b>Size</b> &nbsp; ${esc(state.size)}</p>` :
          `<fieldset><legend>Choose a size</legend><div class="sizes">${p.variants.map(v =>
          `<button data-action="size" data-value="${v.size}" aria-pressed="${state.size === v.size}" ${v.stock?'':'disabled'}>${v.size}</button>`).join('')}</div></fieldset>`}
        <div class="purchase">${quantity(state.amount,Math.min(10,current?.stock ?? 10),'detail')}
          <button data-action="add" data-value="${p.id}" class="primary" ${available?'':'disabled'}>${icon('bag')} ${available?'Add to cart':'Sold out'}</button>
        </div>
        <p class="shipping">${icon('truck',19)} Free delivery on orders of ${money(state.freeShippingFrom)} or more</p>
        <ul>${p.features.map(feature => `<li>${icon('check',17)}${esc(feature)}</li>`).join('')}</ul>
      </div>
    </section>`;
}
