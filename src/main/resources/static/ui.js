const shapes = {
  search: '<circle cx="10.8" cy="10.8" r="7.4"/><path d="m16.4 16.4 4.7 4.7"/>',
  heart: '<path d="M20.8 4.9a5.6 5.6 0 0 0-7.9 0l-.9.9-.9-.9a5.6 5.6 0 0 0-7.9 7.9l.9.9 7.9 7.4 7.9-7.4.9-.9a5.6 5.6 0 0 0 0-7.9Z"/>',
  bag: '<path d="M4 7h16l1 14H3L4 7Z"/><path d="M8 9V6a4 4 0 0 1 8 0v3"/>',
  spark: '<path d="M10 3c1.2 6.3 2.7 7.8 9 9-6.3 1.2-7.8 2.7-9 9-1.2-6.3-2.7-7.8-9-9 6.3-1.2 7.8-2.7 9-9ZM19 1v6m-3-3h6m-2 13v4m-2-2h4"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  backpack: '<rect x="4" y="5" width="16" height="17" rx="5"/><path d="M9 5V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1M8 22v-6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v6M9 10h6m-1 0v2"/>',
  shirt: '<path d="m8 3-6 3 2 5 3-1v11h10V10l3 1 2-5-6-3a4 4 0 0 1-8 0Z"/>',
  shoe: '<path d="M3 14c-1 1-1 4 0 5h18c1-4-1-6-4-6-2-.2-5-3-7-6L7 9c-1 1-3 1-4 0zm0 2h18M12 9l-2 2m5 0-2 2"/>',
  compass: '<circle cx="12" cy="12" r="9.5"/><path d="m16.5 7.5-3 6-6 3 3-6Z"/>',
  sort: '<path d="M8 4v16m-4-4 4 4 4-4m4 4V4m-4 4 4-4 4 4"/>',
  down: '<path d="m6 9 6 6 6-6"/>', left: '<path d="m15 6-6 6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>', close: '<path d="m6 6 12 12M6 18 18 6"/>',
  plus: '<path d="M5 12h14M12 5v14"/>', minus: '<path d="M5 12h14"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3m-9 0 1 15h10l1-15m-8 4v7m4-7v7"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  box: '<path d="m3 7 9-5 9 5v10l-9 5-9-5Zm0 0 9 5 9-5m-9 5v10M7.5 4.5l9 5"/>',
  truck: '<path d="M2 17V5h12v12H8m6-9h4l4 5v4h-2m-4 0h-2"/><circle cx="6" cy="17" r="2"/><circle cx="18" cy="17" r="2"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  print: '<path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6Zm11-3h1"/>'
};

export const icon = (name, size = 20) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${shapes[name]}</svg>`;

export const money = value => '₹' + value.toLocaleString('en-IN');
export const esc = value => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);

export const photo = (item, lazy = true) =>
  `<img src="/images/${item.productId || item.id}.webp" alt="${esc(item.name)} in ${esc(item.colour)}"
    width="627" height="627" ${lazy ? 'loading="lazy"' : ''}>`;

export function quantity(value, max, target) {
  return `<div class="stepper">
    <button type="button" data-action="minus" data-target="${target}" aria-label="Decrease quantity" ${value <= 1 ? 'disabled' : ''}>${icon('minus', 16)}</button>
    <span>${value}</span>
    <button type="button" data-action="plus" data-target="${target}" aria-label="Increase quantity" ${value >= max ? 'disabled' : ''}>${icon('plus', 16)}</button>
  </div>`;
}

export function totals({subtotal, shipping, total}) {
  return `<div class="totals">
    <p><span>Subtotal</span><span>${money(subtotal)}</span></p>
    <p><span>Standard delivery</span><span>${shipping ? money(shipping) : 'Free'}</span></p>
    <p class="total"><span>Total</span><span>${money(total)}</span></p>
  </div>`;
}

export function empty(symbol, title, description) {
  return `<div class="empty">${icon(symbol, 38)}<h2>${title}</h2><p>${description}</p>
    <button class="primary" data-action="home">Browse gear</button></div>`;
}

export async function api(path, method = 'GET', payload) {
  const response = await fetch('/api/' + path, {
    method, headers: {'X-Waymark':'1', ...(payload ? {'Content-Type':'application/json'} : {})},
    body: payload ? JSON.stringify(payload) : undefined
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = response.status === 400 ? 'Check the details and try again.' :
      data.detail || 'Something went wrong. Please try again.';
    throw Object.assign(new Error(message), {status: response.status});
  }
  return data;
}
