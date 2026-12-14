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
const dish = document.querySelector('#dish');
const list = document.querySelector('#menu ul');
const cart = document.querySelector('#cart');
const openCart = document.querySelector('#open-cart');
const closeCart = document.querySelector('#close-cart');
const cartList = document.querySelector('#cart-items');
const count = document.querySelector('#count');
const total = document.querySelector('#total');
const message = document.querySelector('#cart-message');
const summary = document.querySelector('#summary');
const backToMenu = document.querySelector('#back-to-menu');
const cartKey = 'coffee-house.cart';
const maxQuantity = 99;
let activeCategory = 0;
const products = categories.flatMap(({items, image}) =>
  items.map(item => ({...item, image}))
);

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
  const {image, alt, items} = categories[index];
  filters.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
  dish.src = 'images/' + image + '.webp';
  dish.alt = alt;
  list.innerHTML = items.map(item => `
    <li data-id="${item.id}">
      <div>${item.name}<small>${item.size}</small></div>
      <span>${priceText(item.price)}</span>
      ${stepper(item)}
    </li>`).join('');
}

function renderCart(ordered = false) {
  let amount = 0;
  let pieces = 0;
  const lines = [];
  for (const product of products) {
    const {id, name, size, price, image} = product;
    const quantity = quantities.get(id);
    if (!quantity) continue;
    amount += price * quantity;
    pieces += quantity;
    lines.push(`<li data-id="${id}">
      <img src="images/${image}.webp" alt="">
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

  const menuRow = list.querySelector(`[data-id="${id}"]`);
  if (menuRow) menuRow.querySelector('.stepper').outerHTML = stepper(item);
  renderCart();
  const updatedRow = event.currentTarget.querySelector(`[data-id="${id}"]`);
  const target = updatedRow?.querySelector(`[data-action="${action}"]:enabled`)
    || updatedRow?.querySelector('.stepper button:enabled')
    || (neighbor && cartList.querySelector(`[data-id="${neighbor.dataset.id}"] .stepper button:enabled`))
    || backToMenu;
  target.focus({preventScroll: !!updatedRow});
  document.querySelector('#announcement').textContent = `${item.name}: ${next}. Итого ${total.textContent}`;
}

filters.forEach((button, i) => button.addEventListener('click', () => showCategory(i)));
list.addEventListener('click', updateOrder);
cartList.addEventListener('click', updateOrder);
openCart.addEventListener('click', () => {
  renderCart();
  cart.showModal();
  cartList.scrollTop = 0;
});
closeCart.addEventListener('click', () => cart.close());
cart.addEventListener('click', event => {
  if (event.target === cart && event.clientX < cart.getBoundingClientRect().left) cart.close();
});
backToMenu.addEventListener('click', () => {
  cart.close();
  location.hash = 'menu';
  document.querySelector('#menu').scrollIntoView();
  document.querySelector('.filters [aria-pressed=true]').focus({preventScroll: true});
});
document.querySelector('#checkout').addEventListener('click', () => {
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
