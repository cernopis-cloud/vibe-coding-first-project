const categories = [
  {
    image: 'filter', alt: 'Фильтр-кофе',
    items: [
      ['Эспрессо', '40 мл', 180],
      ['Фильтр-кофе', '250 мл', 220],
      ['Капучино', '250 мл', 270],
      ['Латте', '350 мл', 310],
      ['Флэт уайт', '200 мл', 290]
    ]
  },
  {
    image: 'ice', alt: 'Айс-латте со льдом',
    items: [
      ['Айс-латте', '350 мл', 330],
      ['Колд брю', '300 мл', 280],
      ['Эспрессо-тоник', '350 мл', 350],
      ['Бамбл', '350 мл', 370],
      ['Ягодный лимонад', '400 мл', 290]
    ]
  },
  {
    image: 'croissant', alt: 'Сливочный круассан',
    items: [
      ['Круассан', '80 г', 190],
      ['Миндальный круассан', '120 г', 290],
      ['Улитка с корицей', '110 г', 230],
      ['Бриошь с вишней', '100 г', 250],
      ['Шоколадный маффин', '90 г', 210]
    ]
  }
];

const filters = document.querySelectorAll('.filters button');
const dish = document.querySelector('#dish');
const list = document.querySelector('#menu ul');

function showCategory(index) {
  const {image, alt, items} = categories[index];
  filters.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
  dish.src = 'images/' + image + '.webp';
  dish.alt = alt;
  list.innerHTML = items.map(([name, size, price]) =>
    `<li><div>${name}<small>${size}</small></div><span>${price} ₽</span></li>`
  ).join('');
}

filters.forEach((button, i) => button.addEventListener('click', () => showCategory(i)));
showCategory(0);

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
