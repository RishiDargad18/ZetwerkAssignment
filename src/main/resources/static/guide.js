import {esc, icon, money, photo} from './ui.js';

export function guideForm() {
  return `<form id="guide">
    <p>Tell us about your plans. Our local recommendation model will pick up to three in-stock items for your trip.</p>
    <label>Where are you headed?
      <textarea required name="trip" rows="3" maxlength="240" placeholder="A rainy weekend trek in the hills"></textarea>
    </label>
    <div class="suggestions">${['Rainy trek','Sunny hike','Cold camping trip'].map(text =>
      `<button type="button" data-action="suggest" data-value="${text}">${text}</button>`).join('')}</div>
    <label>Gear budget in ₹ (optional)
      <input name="budget" type="number" min="1" max="1000000" step="1" placeholder="Excludes delivery">
    </label>
    <button type="submit" class="primary full">${icon('spark',18)} Find my gear</button>
  </form>
  <div id="picks" aria-live="polite"></div>`;
}

export function picks(result, products) {
  if (!result.productIds.length) return `<p>${result.overBudget ? 'No matches within this budget. Try a higher amount.' :
    'No matching gear. Try describing the weather or activity, like a sunny hike.'}</p>`;
  return `<div class="spread"><h3>Suggested gear</h3><b>${money(result.subtotal)}</b></div>
    ${result.productIds.map(id => {
      const p = products.find(item => item.id === id);
      return `<a class="line-item" href="#product/${id}">
        <div class="mini-image">${photo(p,false)}</div>
        <div class="line-body"><b>${esc(p.name)}</b><p>${esc(p.features[0])} · ${money(p.price)}</p></div>
        ${icon('right',18)}</a>`;
    }).join('')}`;
}
