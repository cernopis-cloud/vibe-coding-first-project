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

function load(key) {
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

function productImage({id, name}) {
  return `<img class="product-photo" src="images/products/${id}.webp" alt="${name}" width="384" height="384">`;
}

const favoriteKey = 'coffee-house.favorites';
const storedFavorites = load(favoriteKey);
const favorites = new Set(Array.isArray(storedFavorites)
  ? storedFavorites.filter(id => products.some(item => item.id === id)) : []);

// Only quantities are restored. Names and current prices always come from the menu.
const saved = load(cartKey);
const quantities = new Map();
for (const {id} of products) {
  const quantity = saved?.[id];
  if (Number.isSafeInteger(quantity) && quantity > 0 && quantity <= maxQuantity) {
    quantities.set(id, quantity);
  }
}

function priceText(value) {
  return value.toLocaleString('ru-RU') + ' ₽';
}

function stepper({id, name}) {
  const quantity = quantities.get(id) || 0;
  return `<div class="stepper">
    ${quantity ? `<button data-action="minus" aria-label="Уменьшить количество: ${name}"><svg><use href="#minus"/></svg></button>
    <b>${quantity}</b>` : ''}
    <button data-action="plus" aria-label="Добавить в корзину: ${name}" ${quantity === maxQuantity ? 'disabled' : ''}>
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
  return `<button class="icon favorite" aria-pressed="${active}" aria-label="В избранное: ${item.name}"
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
        : productImage(results[0])}
      <ul aria-label="${filters[i + 1].textContent}">
        ${results.map(item => `<li data-id="${item.id}">
          <div class="menu-product">
            ${productImage(item)}
            <div>${item.name}<small>${item.size}</small></div>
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
      <div class="details">${item.name}<small>${item.size}</small></div>
      <button class="icon remove" aria-label="Убрать из избранного: ${item.name}">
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
  const added = !favorites.has(id);
  if (added) favorites.add(id);
  else favorites.delete(id);
  save(favoriteKey, [...favorites]);
  updateFavoriteCount();

  const heart = catalog.querySelector(`[data-id="${id}"] .favorite`);
  if (heart) {
    heart.setAttribute('aria-pressed', added);
    heart.title = added ? 'Убрать из избранного' : 'В избранное';
  }
  if (favoriteDialog.open) {
    const neighbor = row.nextElementSibling || row.previousElementSibling;
    row.remove();
    if (!favorites.size) renderFavorites();
    (neighbor?.querySelector('.remove') || favoriteDialog.querySelector('.return-menu')).focus();
  }
  notify(`${item.name} — ${added ? 'добавлено в избранное' : 'удалено из избранного'}`, 'heart');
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
      <div class="details">${name}<small>${size} · ${priceText(price)} за шт.</small></div>
      <button class="icon remove" data-action="remove" aria-label="Удалить из корзины: ${name}"><svg><use href="#cross"/></svg></button>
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

function updateOrder(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const row = button.closest('li');
  const id = row.dataset.id;
  const item = products.find(product => product.id === id);
  const action = button.dataset.action;
  const neighbor = row.nextElementSibling || row.previousElementSibling;
  const previous = quantities.get(id) || 0;
  const next = action === 'remove' ? 0 : previous + (action === 'plus' ? 1 : -1);
  if (next) quantities.set(id, next);
  else quantities.delete(id);
  save(cartKey, Object.fromEntries(quantities));

  for (const container of [catalog, favoriteList]) {
    const control = container.querySelector(`[data-id="${id}"] .stepper`);
    if (control) control.outerHTML = stepper(item);
  }
  renderCart();
  const updatedRow = event.currentTarget.querySelector(`[data-id="${id}"]`);
  const target = updatedRow?.querySelector(`[data-action="${action}"]:enabled`)
    || updatedRow?.querySelector('.stepper button:enabled')
    || (neighbor && cartList.querySelector(`[data-id="${neighbor.dataset.id}"] .stepper button:enabled`))
    || backToMenu;
  target.focus({preventScroll: !!updatedRow});
  if (action === 'plus') notify(`${item.name} в корзине · ${next} шт.`, 'bag');
  else {
    toast.classList.remove('visible');
    announcement.textContent = `${item.name}: ${next}. Итого ${total.textContent}`;
  }
}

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
document.querySelector('#checkout').addEventListener('click', () => {
  toast.classList.remove('visible');
  quantities.clear();
  save(cartKey, {});
  showCategory(activeCategory);
  renderCart(true);
  backToMenu.focus();
});
showCategory(0);
renderCart();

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

function setNavigation(open) {
  toggle.setAttribute('aria-expanded', open);
  nav.classList.toggle('open', open);
}

toggle.addEventListener('click', () => setNavigation(!nav.classList.contains('open')));
document.addEventListener('click', event => {
  if (!toggle.contains(event.target)) setNavigation(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    setNavigation(false);
    toggle.focus();
  }
});

const header = document.querySelector('header');
const links = [...nav.querySelectorAll('a')];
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
