const categories = [
  {
    image: 'filter', alt: 'Фильтр-кофе',
    items: [
      { id: 'espresso', name: 'Эспрессо', size: '40 мл', price: 180 },
      { id: 'filter', name: 'Фильтр-кофе', size: '250 мл', price: 220 },
      { id: 'cappuccino', name: 'Капучино', size: '250 мл', price: 270 },
      { id: 'latte', name: 'Латте', size: '350 мл', price: 310 },
      { id: 'flat-white', name: 'Флэт уайт', size: '200 мл', price: 290 }
    ]
  },
  {
    image: 'ice', alt: 'Айс-латте со льдом',
    items: [
      { id: 'iced-latte', name: 'Айс-латте', size: '350 мл', price: 330 },
      { id: 'cold-brew', name: 'Колд брю', size: '300 мл', price: 280 },
      { id: 'tonic', name: 'Эспрессо-тоник', size: '350 мл', price: 350 },
      { id: 'bumble', name: 'Бамбл', size: '350 мл', price: 370 },
      { id: 'lemonade', name: 'Ягодный лимонад', size: '400 мл', price: 290 }
    ]
  },
  {
    image: 'croissant', alt: 'Сливочный круассан',
    items: [
      { id: 'croissant', name: 'Круассан', size: '80 г', price: 190 },
      { id: 'almond', name: 'Миндальный круассан', size: '120 г', price: 290 },
      { id: 'cinnamon', name: 'Улитка с корицей', size: '110 г', price: 230 },
      { id: 'brioche', name: 'Бриошь с вишней', size: '100 г', price: 250 },
      { id: 'muffin', name: 'Шоколадный маффин', size: '90 г', price: 210 }
    ]
  }
];

const memoryOnly = new Set();
function load(key) {
  if (memoryOnly.has(key)) return undefined;
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    memoryOnly.add(key);
    // When storage is blocked, the current page still holds the order and theme.
  }
}

const themeButton = document.querySelector('#theme');
const themeKey = 'coffee-house.theme';
function setTheme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  themeButton.setAttribute('aria-pressed', dark);
  themeButton.title = dark ? 'Включить светлую тему' : 'Включить тёмную тему';
}

setTheme(load(themeKey) === 'dark');
themeButton.addEventListener('click', () => {
  const dark = !document.documentElement.classList.contains('dark');
  setTheme(dark);
  save(themeKey, dark ? 'dark' : 'light');
});

const filters = document.querySelectorAll('.filters button');
const catalog = document.querySelector('#catalog');
const search = document.querySelector('#search');
const prices = [...document.querySelectorAll('.prices input')];
const priceError = document.querySelector('#price-error');
const resultsStatus = document.querySelector('#results-status');
const favoriteDialog = document.querySelector('#favorites');
const favoriteList = document.querySelector('#favorite-items');
const openFavorites = document.querySelector('#open-favorites');
const favoriteCount = document.querySelector('#favorite-count');
const cart = document.querySelector('#cart');
const openCart = document.querySelector('#open-cart');
const cartList = document.querySelector('#cart-items');
const count = document.querySelector('#count');
const total = document.querySelector('#total');
const message = document.querySelector('#cart-message');
const summary = document.querySelector('#summary');
const backToMenu = document.querySelector('#back-to-menu');
const cartKey = 'coffee-house.cart';
const maxQuantity = 99;
let activeCategory = 0;
const products = categories.flatMap(category => category.items);

let catalogReady = false;

// Keep the local product IDs for images, saved carts and favorites.
// Remote names and sizes are used in both HTML text and quoted attributes.
function escapeHtml(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

async function loadCatalog() {
  const groups = ['coffee', 'cold', 'bakery'];
  let rows;
  try {
    rows = await coffeeApi.catalog();
    // Unknown IDs have no local image yet. Never revive hidden products.
    rows = rows.filter(row => products.some(item => item.id === row.id));
    if (rows.some(row =>
      !groups.includes(row.category) || typeof row.name !== 'string' || typeof row.size !== 'string'
      || !Number.isSafeInteger(row.price) || row.price <= 0)) {
      throw new Error('Invalid catalog');
    }
  } catch {
    // The local menu is already usable, even if the API is unreachable.
    return;
  }

  for (const item of products) item.unavailable = true;
  categories.forEach((category, index) => {
    category.items = rows.filter(row => row.category === groups[index]).map(row => {
      const item = products.find(product => product.id === row.id);
      return Object.assign(item, {name: row.name, size: row.size, price: row.price, unavailable: false});
    });
  });
  catalogReady = true;
  const active = document.activeElement;
  const id = active.closest('#catalog li')?.dataset.id;
  renderCatalog();
  if (id) {
    const selector = active.dataset.action ? `[data-action="${active.dataset.action}"]` : '.favorite';
    const target = catalog.querySelector(`[data-id="${id}"] ${selector}`);
    (target || search).focus({preventScroll: true});
  }
  refresh(favoriteKey);
  refresh(cartKey);
}

function productImage({id}, alt = '') {
  return `<img class="product-photo" src="images/products/${id}.webp" alt="${escapeHtml(alt)}" width="384" height="384">`;
}

const favoriteKey = 'coffee-house.favorites';
const favorites = new Set();
const quantities = new Map();

function restore(key) {
  const saved = load(key);
  if (saved === undefined) return;
  if (key === favoriteKey) {
    favorites.clear();
    if (Array.isArray(saved)) {
      for (const {id} of products) if (saved.includes(id)) favorites.add(id);
    }
    return;
  }
  quantities.clear();
  for (const {id} of products) {
    const quantity = saved?.[id];
    if (Number.isSafeInteger(quantity) && quantity > 0 && quantity <= maxQuantity) {
      quantities.set(id, quantity);
    }
  }
}

// Read and modify the latest snapshot under one same-origin lock.
async function changeStored(key, change) {
  function apply() {
    restore(key);
    const ordered = change() === true;
    save(key, key === cartKey ? Object.fromEntries(quantities) : [...favorites]);
    refresh(key, ordered);
  }
  if (!navigator.locks) return apply();
  try {
    await navigator.locks.request(key, apply);
  } catch (error) {
    if (error.name !== 'SecurityError') throw error;
    apply();
  }
}

restore(cartKey);
restore(favoriteKey);

function priceText(value) {
  return value.toLocaleString('ru-RU') + ' ₽';
}

function stepper({id, name, unavailable}) {
  const quantity = quantities.get(id) || 0;
  return `<div class="stepper" data-quantity="${quantity}">
    ${quantity ? `<button data-action="minus" aria-label="Уменьшить количество: ${escapeHtml(name)}"><svg><use href="#minus"/></svg></button>
    <b>${quantity}</b>` : ''}
    <button data-action="plus" aria-label="Добавить в корзину: ${escapeHtml(name)}" ${quantity === maxQuantity || unavailable ? 'disabled' : ''}>
      <svg><use href="#plus"/></svg>
    </button>
  </div>`;
}

function showCategory(index) {
  activeCategory = index;
  filters.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
  renderCatalog();
}

function readPrices() {
  const values = prices.map(field => field.value.trim());
  const min = values[0] ? Number(values[0]) : 0;
  const max = values[1] ? Number(values[1]) : Infinity;
  const invalid = values.map(value => value !== '' &&
    (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))));
  const reversed = !invalid.some(Boolean) && min > max;
  prices.forEach((field, i) => field.setAttribute('aria-invalid', invalid[i] || reversed));
  priceError.textContent = invalid.some(Boolean)
    ? 'Введите цену в целых рублях, без минуса и других символов.'
    : reversed ? 'Цена «От» не может быть больше цены «До».' : '';
  return priceError.textContent ? null : {min, max};
}

function favoriteButton(item) {
  const active = favorites.has(item.id);
  return `<button class="icon favorite" aria-pressed="${active}" aria-label="В избранное: ${escapeHtml(item.name)}"
    title="${active ? 'Убрать из избранного' : 'В избранное'}">
    <svg><use href="#heart"/></svg>
  </button>`;
}

function renderCatalog() {
  const query = search.value.trim().toLowerCase();
  const range = readPrices();
  let matches = 0;
  catalog.innerHTML = categories.map(({image, alt, items}, i) => {
    if (!range || (activeCategory && activeCategory !== i + 1)) return '';
    const results = items.filter(item => item.name.toLowerCase().includes(query)
      && item.price >= range.min && item.price <= range.max);
    if (!results.length) return '';
    matches += results.length;
    return `<div class="split ${results.length < 3 ? 'compact' : ''}">
      ${results.length === items.length
        ? `<img src="images/${image}.webp" alt="${alt}">`
        : productImage(results[0], results[0].name)}
      <ul aria-label="${filters[i + 1].textContent}">
        ${results.map(item => `<li data-id="${item.id}">
          <div class="menu-product">
            ${productImage(item)}
            <div>${escapeHtml(item.name)}<small>${escapeHtml(item.size)}</small></div>
          </div>
          <span>${priceText(item.price)}</span>
          ${favoriteButton(item)}
          ${stepper(item)}
        </li>`).join('')}
      </ul>
    </div>`;
  }).join('');
  resultsStatus.classList.toggle('visually-hidden', matches > 0);
  resultsStatus.textContent = !range ? '' : matches ? `Найдено позиций: ${matches}`
    : 'В меню нет совпадений. Попробуйте изменить запрос или сбросить фильтры.';
}

function updateFavoriteCount() {
  favoriteCount.hidden = !favorites.size;
  favoriteCount.textContent = favorites.size;
  openFavorites.setAttribute('aria-label', `Избранное, позиций: ${favorites.size}`);
}

function renderFavorites() {
  favoriteList.hidden = !favorites.size;
  document.querySelector('#favorites-empty').hidden = !!favorites.size;
  favoriteList.innerHTML = products.filter(item => favorites.has(item.id)).map(item =>
    `<li data-id="${item.id}">
      ${productImage(item)}
      <div class="details">${escapeHtml(item.name)}<small>${item.unavailable ? 'Недоступно' : escapeHtml(item.size)}</small></div>
      <button class="icon remove" aria-label="Убрать из избранного: ${escapeHtml(item.name)}">
        <svg><use href="#cross"/></svg>
      </button>
      ${stepper(item)}
      <span>${priceText(item.price)}</span>
    </li>`).join('');
}

function toggleFavorite(event) {
  const button = event.target.closest('.favorite, .remove');
  if (!button) return;
  const row = button.closest('li');
  const id = row.dataset.id;
  const item = products.find(product => product.id === id);
  const added = button.getAttribute('aria-pressed') === 'false';
  changeStored(favoriteKey, () => {
    if (added) favorites.add(id);
    else favorites.delete(id);
    notify(`${item.name} — ${added ? 'добавлено в избранное' : 'удалено из избранного'}`, 'heart');
  });
}

const toast = document.querySelector('#toast');
const announcement = document.querySelector('#announcement');
let toastTimer;
function notify(text, icon) {
  clearTimeout(toastTimer);
  const drawer = document.querySelector('.drawer[open]');
  // A modal makes the rest of the document inert, including live regions.
  const host = drawer || document.body;
  if (toast.parentElement !== host) host.append(toast, announcement);
  announcement.textContent = text;
  toast.querySelector('use').setAttribute('href', '#' + icon);
  toast.querySelector('span').textContent = text;
  toast.classList.add('visible');
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 2400);
}

function renderCart(ordered = false) {
  let amount = 0;
  let pieces = 0;
  const lines = [];
  for (const product of products) {
    const {id, name, size, price} = product;
    const quantity = quantities.get(id);
    if (!quantity) continue;
    amount += price * quantity;
    pieces += quantity;
    lines.push(`<li data-id="${id}">
      ${productImage(product)}
      <div class="details">${escapeHtml(name)}<small>${product.unavailable ? 'Недоступно' : escapeHtml(size)} · ${priceText(price)} за шт.</small></div>
      <button class="icon remove" data-action="remove" aria-label="Удалить из корзины: ${escapeHtml(name)}"><svg><use href="#cross"/></svg></button>
      ${stepper(product)}
      <span>${priceText(price * quantity)}</span>
    </li>`);
  }

  cartList.innerHTML = lines.join('');
  count.hidden = !pieces;
  count.textContent = pieces;
  openCart.setAttribute('aria-label', `Корзина, товаров: ${pieces}, сумма: ${priceText(amount)}`);
  total.textContent = priceText(amount);
  summary.hidden = !pieces;
  cartList.hidden = !pieces;
  message.hidden = !!pieces;
  if (!pieces) {
    message.querySelector('h3').textContent = ordered ? 'Демо-заказ оформлен' : 'Корзина пока пуста';
    message.querySelector('p').textContent = ordered
      ? 'Оплата не списана. Заказ не передан в кофейню.'
      : 'Выберите любимый напиток или свежую выпечку в меню.';
  }
}

async function updateOrder(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const row = button.closest('li');
  const id = row.dataset.id;
  const item = products.find(product => product.id === id);
  const action = button.dataset.action;
  await changeStored(cartKey, () => {
    const previous = quantities.get(id) || 0;
    const next = action === 'remove' ? 0
      : Math.max(0, Math.min(maxQuantity, previous + (action === 'plus' ? 1 : -1)));
    if (next) quantities.set(id, next);
    else quantities.delete(id);
  });
  const next = quantities.get(id) || 0;
  if (action === 'plus') notify(`${item.name} в корзине · ${next} шт.`, 'bag');
  else {
    toast.classList.remove('visible');
    announcement.textContent = `${item.name}: ${next}. Итого ${total.textContent}`;
  }
}

function refresh(key, ordered = false) {
  const active = document.activeElement;
  const row = active.closest('li[data-id]');
  const list = row?.parentElement;
  const neighbor = row?.nextElementSibling || row?.previousElementSibling;

  if (key === favoriteKey) {
    updateFavoriteCount();
    for (const heart of catalog.querySelectorAll('.favorite')) {
      const selected = favorites.has(heart.closest('li').dataset.id);
      heart.setAttribute('aria-pressed', selected);
      heart.title = selected ? 'Убрать из избранного' : 'В избранное';
    }
    if (favoriteDialog.open) renderFavorites();
  } else {
    for (const container of [catalog, favoriteList]) {
      for (const control of container.querySelectorAll('.stepper')) {
        const id = control.closest('li').dataset.id;
        if (Number(control.dataset.quantity) !== (quantities.get(id) || 0)) {
          control.outerHTML = stepper(products.find(item => item.id === id));
        }
      }
    }
    renderCart(ordered);
    if (summary.hidden && summary.contains(active)) backToMenu.focus();
  }

  // Keep keyboard focus when a local or remote change replaces a row.
  if (!list || active.isConnected) return;
  const updated = list.querySelector(`[data-id="${row.dataset.id}"]`);
  const target = active.dataset.action ? `[data-action="${active.dataset.action}"]:enabled` : '.remove';
  const fallback = list.closest('dialog')?.querySelector('.return-menu');
  (updated?.querySelector(target) || updated?.querySelector('.stepper button:enabled')
    || list.querySelector(`[data-id="${neighbor?.dataset.id}"] button:enabled`) || fallback)?.focus({preventScroll: !!updated});
}

window.addEventListener('storage', event => {
  for (const key of [cartKey, favoriteKey]) {
    if (event.key === key || event.key === null) {
      restore(key);
      refresh(key);
    }
  }
});

filters.forEach((button, i) => button.addEventListener('click', () => showCategory(i)));
for (const input of [search, ...prices]) input.addEventListener('input', renderCatalog);
document.querySelector('#reset-filters').addEventListener('click', () => {
  for (const input of [search, ...prices]) input.value = '';
  showCategory(0);
});

for (const container of [catalog, favoriteList]) {
  container.addEventListener('click', toggleFavorite);
  container.addEventListener('click', updateOrder);
}
cartList.addEventListener('click', updateOrder);

function setupDrawer(dialog, trigger, render) {
  trigger.addEventListener('click', () => {
    toast.classList.remove('visible');
    render();
    dialog.showModal();
    dialog.querySelector('ul').scrollTop = 0;
  });
  dialog.querySelector('.close-drawer').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog && event.clientX < dialog.getBoundingClientRect().left) dialog.close();
  });
  dialog.querySelector('.return-menu').addEventListener('click', () => {
    dialog.close();
    location.hash = 'menu';
    document.querySelector('#menu').scrollIntoView();
    filters[activeCategory].focus({preventScroll: true});
  });
  dialog.addEventListener('close', () => {
    toast.classList.remove('visible');
    document.body.append(toast, announcement);
  });
}

setupDrawer(cart, openCart, renderCart);
setupDrawer(favoriteDialog, openFavorites, renderFavorites);
updateFavoriteCount();
const checkout = document.querySelector('#checkout');


function cartItems() {
  return [...quantities].sort(([a], [b]) => a.localeCompare(b))
    .map(([product_id, quantity]) => ({product_id, quantity}));
}

async function submitOrder(items, owner, pendingKey) {
  if (account.current !== owner) return;
  restore(cartKey);
  const snapshot = JSON.stringify(items);
  if (!items.length || snapshot !== JSON.stringify(cartItems())) {
    refresh(cartKey);
    notify('Корзина изменилась в другой вкладке. Проверьте заказ.', 'bag');
    return;
  }

  // Persist the exact RPC payload before sending, including across reloads.
  const pending = load(pendingKey);
  const retry = JSON.stringify(pending?.p_items) === snapshot && isUuid(pending.p_request_id);
  const request = {p_request_id: retry ? pending.p_request_id : crypto.randomUUID(), p_items: items};
  if (!retry) {
    if (!catalogReady || products.some(item => item.unavailable && quantities.has(item.id))) {
      notify('Проверьте наличие. Обновите страницу.', 'bag');
      return;
    }
    localStorage.setItem(pendingKey, JSON.stringify(request));
  }

  const result = await coffeeApi.order(request, owner.id);
  if (account.current !== owner) return;
  let cleared = false;
  await changeStored(cartKey, () => {
    if (account.current !== owner || snapshot !== JSON.stringify(cartItems())) return false;
    quantities.clear();
    cleared = true;
    return true;
  });
  if (account.current !== owner) return;
  if (!memoryOnly.has(cartKey) && load(pendingKey)?.p_request_id === request.p_request_id) {
    localStorage.removeItem(pendingKey);
  }
  const amount = priceText(result.total_amount);
  if (cleared) {
    message.querySelector('p').textContent = 'Итого ' + amount + '. Оплата не списана. Заказ не передан в кофейню.';
  } else {
    notify('Демо-заказ оформлен на ' + amount + '. Изменённая корзина сохранена.', 'bag');
  }
}

checkout.addEventListener('click', async () => {
  if (checkout.disabled) return;
  const owner = account.current;
  if (!owner) {
    account.open(true);
    return;
  }
  const pendingKey = 'coffee-house.pendingOrder.' + owner.id;
  const hadFocus = document.activeElement === checkout;
  checkout.disabled = true;
  toast.classList.remove('visible');
  const items = cartItems();
  try {
    // Separate from the cart lock so other tabs can still edit the cart.
    if (navigator.locks) await navigator.locks.request(pendingKey, () => submitOrder(items, owner, pendingKey));
    else await submitOrder(items, owner, pendingKey);
  } catch (error) {
    if (account.current !== owner) return;
    if (account.expired(error)) {
      account.open(true);
      return;
    }
    const denied = error.code === '42501' || error.code === 'PGRST202';
    notify(denied ? 'Оформление временно закрыто.'
      : 'Нет подтверждения. Повторите попытку.', 'bag');
  } finally {
    checkout.disabled = false;
    if (hadFocus && cart.open && [document.body, cart].includes(document.activeElement)) {
      (summary.hidden ? backToMenu : checkout).focus();
    }
  }
});

showCategory(0);
renderCart();
loadCatalog();

const slides = document.querySelectorAll('.slides img');
const controls = document.querySelector('.controls');
let current = 0;

function showSlide(index) {
  current = (index + slides.length) % slides.length;
  slides.forEach((slide, i) => {
    slide.classList.toggle('current', i === current);
    slide.setAttribute('aria-hidden', i !== current);
  });
  document.querySelector('#number').textContent = String(current + 1).padStart(2, '0');
  controls.style.setProperty('--progress', (current + 1) / slides.length * 100 + '%');
}

controls.querySelectorAll('button').forEach((button, i) => {
  button.addEventListener('click', () => showSlide(current + (i ? 1 : -1)));
});
showSlide(0);

const toggle = document.querySelector('.toggle');
const nav = document.querySelector('nav');
const links = [...nav.querySelectorAll('a')];

function setNavigation(open) {
  toggle.setAttribute('aria-expanded', open);
  nav.classList.toggle('open', open);
  if (open) links[0].focus();
}

toggle.addEventListener('click', () => setNavigation(!nav.classList.contains('open')));
document.addEventListener('click', event => {
  if (!nav.classList.contains('open') || toggle.contains(event.target)) return;
  const link = event.target.closest('nav a');
  setNavigation(false);
  if (link) document.querySelector(link.hash).focus({preventScroll: true});
  else if (document.activeElement === document.body) toggle.focus();
});
matchMedia('(max-width: 760px)').addEventListener('change', () => setNavigation(false));
document.addEventListener('focusin', event => {
  if (nav.classList.contains('open') && !nav.contains(event.target) && event.target !== toggle) {
    setNavigation(false);
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    setNavigation(false);
    toggle.focus();
  }
});

const header = document.querySelector('header');
const sections = links.map(link => document.querySelector(link.hash));

function updateHeader() {
  header.classList.toggle('scrolled', window.scrollY > 24);
  const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  const active = atBottom ? sections.length - 1
    : sections.findLastIndex(section => section.getBoundingClientRect().top <= 100);
  if (links[active]?.hasAttribute('aria-current')) return;
  links.forEach((link, index) => {
    if (index === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}

window.addEventListener('scroll', updateHeader, {passive: true});
window.addEventListener('resize', updateHeader);
updateHeader();
