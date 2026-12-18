import {api, esc, icon, empty} from './ui.js';
import {header, storefront, hero, grid, detail} from './catalog.js';
import {cartPanel, cartCount, checkout, receipt, historyPage} from './checkout.js';
import {guideForm, picks} from './guide.js';

const $ = selector => document.querySelector(selector);
const main = $('#main');
const panel = $('#panel');
const state = {
  products: [], query: '', category: 'All gear', sort: 'featured', slide: 0,
  saved: new Set(), draft: {}, size: '', amount: 1, latest: null
};
try {
  state.saved = new Set(JSON.parse(localStorage.getItem('waymark-wishlist') || '[]'));
} catch { /* A private browser may not allow persistent storage. */ }

let notification, pending = false, routeId = 0, checkoutId;
const route = () => location.hash.slice(1).split('/')[0] || 'shop';
const product = id => state.products.find(p => p.id === id);
const selected = () => product(location.hash.split('/')[1]);

function notify(message) {
  const box = $('#notice');
  box.textContent = message;
  box.hidden = false;
  if (panel.open) panel.append(box);
  else document.body.append(box);
  clearTimeout(notification);
  notification = setTimeout(() => { box.hidden = true; }, 4000);
}

function syncHeader() {
  $('#count').textContent = cartCount(state.cart);
  $('.cart-btn').setAttribute('aria-label', 'Cart, ' + cartCount(state.cart) + ' items');
  $('.wish').classList.toggle('has-saved', state.saved.size > 0);
  $('.shop-link').classList.toggle('selected', ['shop','product'].includes(route()));
  $('.orders-link').classList.toggle('selected', ['orders','order'].includes(route()));
}

async function refresh() {
  Object.assign(state, await api('session'));
  syncHeader();
}

function displayGrid() {
  if ($('#results')) $('#results').innerHTML = grid(state, route() === 'saved');
}

function openPanel(title, content, kind) {
  const notice = $('#notice');
  if (notice && panel.contains(notice)) document.body.append(notice);
  const oldScroll = panel.querySelector('.cart-items')?.scrollTop || 0;
  panel.className = kind;
  panel.innerHTML = `<div class="panel-content">
    <div class="spread panel-head"><h2 id="panel-title">${title}</h2>
    <button class="icon-btn" data-action="close" aria-label="Close">${icon('close',24)}</button></div>
    ${content}</div>`;
  if (!panel.open) panel.showModal();
  if (kind === 'cart') $('.cart-items')?.scrollTo(0,oldScroll);
}

panel.addEventListener('close', () => {
  if (panel.contains($('#notice'))) document.body.append($('#notice'));
  panel.innerHTML = '';
});
panel.addEventListener('click', e => {
  if (e.target === panel || e.target.closest('a')) panel.close();
});

function showCart() {
  openPanel('Your cart (' + cartCount(state.cart) + ')', cartPanel(state), 'cart');
}

function showDetail() {
  main.innerHTML = detail(selected(),state);
}

async function render() {
  const sequence = ++routeId;
  panel.close();
  const page = route();
  const id = location.hash.split('/')[1];
  syncHeader();
  $('#search').value = page === 'shop' ? state.query : '';
  window.scrollTo(0,0);
  main.focus({preventScroll:true});
  const titles = {shop:'Outdoor gear', product:selected()?.name, saved:'Wishlist', checkout:'Checkout',
    orders:'My orders', order:'Order summary'};
  document.title = (titles[page] || 'Shop') + ' — Waymark';
  switch (page) {
    case 'shop':
      main.innerHTML = storefront(state);
      displayGrid();
      if (state.query) $('#hero').hidden = true;
      break;
    case 'product':
      if (!selected()) { main.innerHTML = empty('search','Product not found','Try another item.'); break; }
      state.amount = 1;
      state.size = selected().variants.length === 1 ? selected().variants[0].size : '';
      showDetail();
      break;
    case 'saved':
      main.innerHTML = '<div class="page-head"><h1>Wishlist</h1></div><div id="results"></div>';
      displayGrid();
      break;
    case 'checkout':
      checkoutId = crypto.randomUUID();
      main.innerHTML = checkout(state.cart,state.draft);
      break;
    case 'orders':
    case 'order': {
      main.innerHTML = '<p class="empty" role="status">Loading orders…</p>';
      const data = await api(page === 'orders' ? 'orders' : 'orders/' + encodeURIComponent(id));
      if (sequence === routeId) main.innerHTML = page === 'orders' ? historyPage(data) : receipt(data,id === state.latest);
      break;
    }
    default: location.hash = 'shop';
  }
}

function navigate(hash) {
  panel.close();
  if (location.hash === '#' + hash) return render();
  location.hash = hash;
}

function browse(category, scroll) {
  state.category = category;
  state.query = '';
  $('#search').value = '';
  if (route() !== 'shop') {
    location.hash = 'shop';
    if (scroll) window.addEventListener('hashchange', () => $('#catalog')?.scrollIntoView(), {once:true});
  } else {
    panel.close();
    main.innerHTML = storefront(state);
    displayGrid();
    if (scroll) $('#catalog').scrollIntoView({behavior: 'smooth'});
    else window.scrollTo(0,0);
  }
}

async function updateCart(productId, size, quantity) {
  if (pending) return;
  if (quantity > 10) return notify('You can order up to 10 of each size.');
  pending = true;
  try {
    state.cart = await api('cart/items', 'PUT', {productId,size,quantity,revision:state.cart.revision});
    syncHeader();
    if (route() === 'checkout') main.innerHTML = checkout(state.cart,state.draft);
    showCart();
  } finally { pending = false; }
}

function add(p, size, count) {
  if (!size) {
    $('.sizes button:not(:disabled)')?.focus();
    return notify('Choose a size first.');
  }
  const existing = state.cart.items.find(i => i.productId === p.id && i.size === size);
  return updateCart(p.id,size,(existing?.quantity || 0) + count);
}

function save(id, button) {
  if (state.saved.has(id)) state.saved.delete(id);
  else state.saved.add(id);
  try { localStorage.setItem('waymark-wishlist', JSON.stringify([...state.saved])); }
  catch { notify('Your wishlist is available in this tab only.'); }
  button.setAttribute('aria-pressed',state.saved.has(id));
  syncHeader();
  if (route() === 'saved') displayGrid();
}

async function act(button) {
  const {action,value,target} = button.dataset;
  switch (action) {
    case 'home': state.slide = 0; state.sort = 'featured'; return browse('All gear',false);
    case 'close': return panel.close();
    case 'menu': return openPanel('Menu', `<nav><button data-action="home">Shop</button><a href="#orders">My orders</a>
      <button data-action="guide">${icon('spark')} AI Gear Guide</button></nav>`, 'mobile-menu');
    case 'guide': return openPanel(icon('spark',24) + ' AI Gear Guide',guideForm(),'guide');
    case 'suggest': $('#guide textarea').value = value; return $('#guide textarea').focus();
    case 'save': return save(value,button);
    case 'saved': return navigate('saved');
    case 'prev': case 'next': case 'slide': {
      state.slide = action === 'slide' ? Number(value) : (state.slide + (action === 'next' ? 1 : 2)) % 3;
      $('#hero').innerHTML = hero(state.slide);
      $('#hero [data-action="' + action + '"]' + (action === 'slide' ? '[data-value="' + value + '"]' : ''))?.focus({preventScroll:true});
      return;
    }
    case 'collection': return browse(value,true);
    case 'category':
      state.category = value;
      document.querySelectorAll('.filters button').forEach(b => b.setAttribute('aria-pressed', b === button));
      displayGrid();
      return;
    case 'size':
      state.size = value;
      state.amount = 1;
      showDetail();
      $('.sizes [aria-pressed="true"]').focus({preventScroll:true});
      return;
    case 'quick': {
      const p = product(value);
      return p.variants.length > 1 ? navigate('product/' + value) : add(p,p.variants[0].size,1);
    }
    case 'add': return add(product(value),state.size,state.amount);
    case 'plus': case 'minus': case 'remove': {
      const change = action === 'plus' ? 1 : -1;
      if (target === 'detail') {
        state.amount += change;
        showDetail();
        return;
      }
      const item = state.cart.items[target ?? value];
      const stock = product(item.productId).variants.find(v => v.size === item.size).stock;
      const next = action === 'remove' ? 0 : Math.min(stock, item.quantity + change);
      return updateCart(item.productId,item.size,next);
    }
    case 'cart': return showCart();
    case 'checkout': return navigate('checkout');
    case 'print': return window.print();
  }
}

async function submit(form) {
  if (pending) return;
  const data = Object.fromEntries(new FormData(form));
  const submitButton = form.querySelector('[type="submit"]');
  submitButton.disabled = true;
  pending = true;
  try {
    if (form.id === 'guide') {
      const result = await api('guide','POST',{trip:data.trip,budget:data.budget ? Number(data.budget) : null});
      if (form.isConnected) $('#picks').innerHTML = picks(result,state.products);
    } else {
      const order = await api('orders','POST',{
        address:data, requestId:checkoutId, revision:state.cart.revision, expectedTotal:state.cart.totals.total
      });
      state.draft = {};
      state.latest = order.id;
      state.cart = {items:[], revision:state.cart.revision + 1, totals:{total:0, subtotal:0, shipping:0}};
      navigate('order/' + order.id);
      await refresh();
    }
  } finally {
    pending = false;
    submitButton.disabled = false;
  }
}

async function handleError(error) {
  if (error.status === 409) {
    try {
      await refresh();
      if (route() === 'checkout') main.innerHTML = checkout(state.cart,state.draft);
      showCart();
    } catch { notify('Couldn’t refresh the cart. Reload to reconnect.'); return; }
  } else if (['orders','order'].includes(route()) && !panel.open) {
    main.innerHTML = empty('box','Unable to load orders','Check your connection or try again in the original browser.');
  }
  notify(error.status ? error.message : 'Something went wrong. Check your connection and retry.');
}

async function start() {
  $('#header').innerHTML = header();
  try {
    await refresh();
  } catch {
    main.innerHTML = '<div class="empty"><h2>The store is offline</h2><p>Please reload to try again.</p><button class="primary" id="retry">Reload store</button></div>';
    $('#retry').onclick = () => location.reload();
    return;
  }

  window.addEventListener('hashchange', () => render().catch(handleError));
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    event.preventDefault();
    act(button).catch(handleError);
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'sort') { state.sort = e.target.value; displayGrid(); }
  });
  document.addEventListener('input', e => {
    if (e.target.form?.id === 'checkout') state.draft[e.target.name] = e.target.value;
    if (e.target.id !== 'search') return;
    state.query = e.target.value;
    if (route() !== 'shop') {
      state.category = 'All gear';
      location.hash = 'shop';
      window.addEventListener('hashchange', () => $('#search').focus(), {once:true});
      return;
    }
    $('#hero').hidden = !!state.query;
    displayGrid();
  });
  document.addEventListener('submit', e => {
    e.preventDefault();
    submit(e.target).catch(handleError);
  });
  await render().catch(handleError);
}

start();
