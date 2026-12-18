const account = (() => {
  const dialog = document.querySelector('#account');
  const trigger = document.querySelector('#open-account');
  const form = document.querySelector('#auth-form');
  const email = document.querySelector('#auth-email');
  const password = document.querySelector('#auth-password');
  const submit = form.querySelector('[type=submit]');
  const switchMode = document.querySelector('#auth-switch');
  const status = document.querySelector('#account-status');
  const profile = document.querySelector('#profile');
  const address = document.querySelector('#account-email');
  const signOut = document.querySelector('#sign-out');
  const historyList = document.querySelector('#order-history');
  const historyStatus = document.querySelector('#history-status');
  const more = document.querySelector('#load-orders');
  const returnCart = document.querySelector('#account-cart');
  const auth = coffeeApi.auth;
  const confirmationError = /[?#&]error(_code)?=/.test(location.hash);
  const confirming = /[#&]type=signup(?:&|$)/.test(location.hash);
  const pageSize = 10;
  let current = null;
  let revision = 0;
  let registering = false;
  let fromCart = false;

  function setMode(register) {
    registering = register;
    password.value = '';
    password.autocomplete = register ? 'new-password' : 'current-password';
    password.minLength = register ? 6 : 1;
    document.querySelector('#auth-title').textContent = register ? 'Регистрация' : 'Вход';
    submit.textContent = register ? 'Зарегистрироваться' : 'Войти';
    switchMode.textContent = register ? 'Уже есть аккаунт? Войти' : 'Создать аккаунт';
  }

  function clearHistory() {
    revision++;
    historyList.replaceChildren();
    historyStatus.textContent = '';
    more.hidden = true;
  }

  function setUser(user) {
    if (user?.is_anonymous) user = null;
    if (current?.id === user?.id) {
      if (current) address.textContent = user.email || '';
      return;
    }
    current = user ? {id: user.id} : null;
    clearHistory();
    form.reset();
    setMode(false);
    form.hidden = !!current;
    profile.hidden = !current;
    trigger.classList.toggle('signed-in', !!current);
    address.textContent = user?.email || '';
    status.textContent = current && fromCart ? 'Вы вошли. Вернитесь в корзину, чтобы проверить заказ.' : '';
    if (dialog.open) {
      (current ? (fromCart ? returnCart : signOut) : email).focus();
      // Auth callbacks run under the SDK lock. Query only after the callback returns.
      if (current) setTimeout(() => {
        if (dialog.open && current?.id === user.id) loadHistory();
      }, 0);
    }
  }

  function expired(error) {
    if (error.cause !== 401 && error.status !== 401 && error.code !== 'session_not_found') return false;
    setUser(null);
    status.textContent = 'Сессия истекла. Войдите снова.';
    return true;
  }

  function orderRow(order) {
    const li = document.createElement('li');
    const heading = document.createElement('div');
    heading.className = 'total';
    const date = document.createElement('time');
    date.dateTime = order.created_at;
    date.textContent = new Date(order.created_at).toLocaleString('ru-RU', {dateStyle:'short', timeStyle:'short'});
    heading.append(date, priceText(order.total_amount).replaceAll(' ', '\u00a0'));
    li.append(heading);
    for (const item of order.order_items) {
      const product = products.find(p => p.id === item.product_id);
      const line = document.createElement('p');
      line.textContent = (product?.name || item.product_id) + ' · ' + item.quantity + ' × ' + priceText(item.unit_price);
      li.append(line);
    }
    return li;
  }

  async function loadHistory() {
    const ticket = ++revision;
    const offset = historyList.children.length;
    more.hidden = true;
    historyStatus.textContent = 'Загружаем заказы…';
    try {
      const orders = await coffeeApi.history(current.id, offset, pageSize + 1);
      if (ticket !== revision) return;
      historyList.append(...orders.slice(0, pageSize).map(orderRow));
      historyStatus.textContent = historyList.children.length ? '' : 'У вас пока нет заказов.';
      more.hidden = orders.length <= pageSize;
      more.textContent = 'Показать ещё';
    } catch (error) {
      if (ticket !== revision || expired(error)) return;
      historyStatus.textContent = 'Не удалось загрузить заказы.';
      more.textContent = 'Повторить';
      more.hidden = false;
    }
  }

  function open(viaCart = false) {
    fromCart = viaCart;
    if (cart.open) cart.close();
    toast.classList.remove('visible');
    if (!dialog.open) {
      setMode(false);
      returnCart.textContent = viaCart ? 'Вернуться в корзину' : 'Открыть корзину';
      if (viaCart && !current && !status.textContent) {
        status.textContent = 'Войдите для оформления заказа. Корзина сохранена.';
      }
      dialog.showModal();
      if (current) loadHistory();
      else email.focus();
    }
  }

  trigger.addEventListener('click', () => open());
  dialog.querySelector('.close-drawer').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog && event.clientX < dialog.getBoundingClientRect().left) dialog.close();
  });
  dialog.addEventListener('close', () => {
    clearHistory();
    form.reset();
    status.textContent = '';
    fromCart = false;
  });
  returnCart.addEventListener('click', () => {
    dialog.close();
    openCart.click();
  });
  more.addEventListener('click', loadHistory);
  switchMode.addEventListener('click', () => {
    setMode(!registering);
    status.textContent = '';
    email.focus();
  });

  const messages = {
    invalid_credentials: 'Проверьте почту и пароль.',
    email_not_confirmed: 'Подтвердите почту по ссылке из письма.',
    weak_password: 'Выберите более надёжный пароль.',
    over_email_send_rate_limit: 'Слишком много писем. Повторите попытку позже.',
    signup_disabled: 'Регистрация временно закрыта.',
    email_address_invalid: 'Проверьте адрес электронной почты.',
    over_request_rate_limit: 'Слишком много попыток. Попробуйте позже.',
    user_already_exists: 'Попробуйте войти с этим адресом.'
  };

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const ticket = revision;
    const credentials = {email: email.value.trim(), password: password.value};
    submit.disabled = switchMode.disabled = true;
    status.textContent = registering ? 'Создаём аккаунт…' : 'Входим…';
    try {
      const {data, error} = registering
        ? await auth.signUp({...credentials, options: {emailRedirectTo: location.origin + location.pathname}})
        : await auth.signInWithPassword(credentials);
      if (error) throw error;
      if (ticket !== revision) return;
      if (data.session) setUser(data.session.user);
      else {
        setMode(false);
        status.textContent = 'Проверьте почту. Для подтверждения откройте ссылку из письма.';
      }
    } catch (error) {
      if (ticket !== revision) return;
      status.textContent = messages[error.code] || 'Не удалось продолжить. Проверьте соединение и повторите попытку.';
    } finally {
      password.value = '';
      submit.disabled = switchMode.disabled = false;
    }
  });

  signOut.addEventListener('click', async () => {
    const owner = current;
    clearHistory();
    signOut.disabled = true;
    status.textContent = 'Выходим…';
    try {
      const {error} = await auth.signOut({scope:'local'});
      if (error) throw error;
      if (current === owner) setUser(null);
    } catch (error) {
      if (current === owner && !expired(error)) status.textContent = 'Выход не выполнен. Проверьте сеть и повторите попытку.';
    } finally {
      signOut.disabled = false;
    }
  });

  auth.onAuthStateChange((event, session) => {
    const wasSignedIn = !!current;
    setUser(session?.user);
    if (event === 'INITIAL_SESSION' && (confirmationError || confirming)) {
      setTimeout(() => {
        open();
        status.textContent = confirming && current && !confirmationError
          ? 'Почта подтверждена. Вы вошли в аккаунт.'
          : 'Ссылка недействительна или устарела. Попробуйте войти снова.';
      }, 0);
    }
    if (event === 'SIGNED_OUT' && wasSignedIn && !signOut.disabled) {
      status.textContent = 'Сеанс завершён. Войдите снова.';
    }
  });

  return {open, expired, get current() { return current; }};
})();
