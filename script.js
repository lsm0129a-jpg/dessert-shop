const PRODUCTS = [
  { id: 1, name: "딸기 생크림 케이크", category: "케이크", price: 8900, stock: 30, image: "./img/strawberry-cake.jpg", description: "폭신한 바닐라 시트에 생크림과 딸기를 층층이 올린 조각 케이크예요." },
  { id: 2, name: "바스크 치즈케이크", category: "케이크", price: 7900, stock: 24, image: "./img/basque-cheesecake.jpg", description: "노릇하게 구운 겉면과 부드럽고 진한 크림치즈 속이 어우러지는 조각 케이크예요." },
  { id: 3, name: "레몬 마들렌 3개입", category: "구움과자", price: 6900, stock: 32, image: "./img/lemon-madeleine.jpg", description: "조개 모양 마들렌에 상큼한 레몬 글레이즈를 입혔어요. 한 세트에 세 개가 들어 있어요." },
  { id: 4, name: "아몬드 휘낭시에 2개입", category: "구움과자", price: 5900, stock: 28, image: "./img/almond-financier.jpg", description: "갈색 버터의 고소한 향에 얇은 아몬드를 더한 휘낭시에 두 개예요." },
  { id: 5, name: "두바이 피스타치오 초콜릿", category: "두바이", price: 11900, stock: 20, image: "./img/dubai-chocolate.jpg", description: "밀크 초콜릿 속에 피스타치오 크림과 바삭하게 볶은 카다이프를 채웠어요." },
  { id: 6, name: "두바이 쫀득 쿠키", category: "두바이", price: 6500, stock: 26, image: "./img/dubai-cookie.jpg", description: "코코아를 입힌 쫀득한 쿠키 속에서 피스타치오와 카다이프가 바삭하게 씹혀요." },
  { id: 7, name: "카라멜 커스터드 푸딩", category: "푸딩", price: 5300, stock: 28, image: "./img/caramel-pudding.jpg", description: "부드러운 커스터드 푸딩 위에 쌉싸름하게 끓인 카라멜을 더했어요." },
  { id: 8, name: "말차 크림 푸딩", category: "푸딩", price: 5800, stock: 25, image: "./img/matcha-pudding.jpg", description: "진한 말차 푸딩에 부드러운 우유 크림을 올렸어요. 차갑게 즐기면 맛있어요." }
];

const MEMBER_TIERS = [
  { id: 1, name: "슈가", minimumSpend: 0, earnRate: 1 },
  { id: 2, name: "버터", minimumSpend: 50000, earnRate: 3 },
  { id: 3, name: "크림", minimumSpend: 150000, earnRate: 5 },
  { id: 4, name: "슈프림", minimumSpend: 300000, earnRate: 7 }
];

const STORAGE_KEY = "sanmi-dessertgram:store:v1";
const WELCOME_POINTS = 3000;
const SLIDE_INTERVAL = 6000;
const numberFormat = new Intl.NumberFormat("ko-KR");
const dateFormat = new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short" });
const byId = id => document.getElementById(id);
const won = value => `${numberFormat.format(value)}원`;
const points = value => `${numberFormat.format(value)}P`;
const productById = id => PRODUCTS.find(product => product.id === id);

const grid = byId("product-grid");
const search = byId("product-search");
const panel = byId("panel");
const panelTitle = byId("panel-title");
const panelBody = byId("panel-body");
const toast = byId("toast");

let selectedCategory = "전체";
let currentView = "";
let returnToCart = false;
let toastTimer;

function emptyStore() {
  return { members: [], guestCart: [], memberId: null };
}

function readStore() {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? JSON.parse(saved) : emptyStore();
}

let store = emptyStore();
try {
  store = readStore();
} catch {
  notify("브라우저에 저장된 데이터를 열 수 없습니다.");
}

// Replace these storage operations with database calls when adding a backend.
function updateStore(change) {
  const commit = () => {
    const latest = readStore();
    const result = change(latest);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(latest));
    store = latest;
    renderHeader();
    return result;
  };
  return navigator.locks ? navigator.locks.request(STORAGE_KEY, commit) : Promise.resolve().then(commit);
}

function activeMember(data = store) {
  return data.members.find(member => member.id === data.memberId);
}

function activeCart(data = store) {
  return activeMember(data)?.cart ?? data.guestCart;
}

function requireMember(data) {
  const member = activeMember(data);
  if (!member) throw new StoreError("로그인 후 체험 주문을 할 수 있어요.");
  return member;
}

function memberTier(member) {
  const spent = member.orders.reduce((total, order) => total + order.total, 0);
  return MEMBER_TIERS.findLast(tier => spent >= tier.minimumSpend);
}

function remainingStock(product, data = store) {
  let sold = 0;
  for (const member of data.members) {
    for (const order of member.orders) {
      sold += order.items.find(item => item.productId === product.id)?.quantity ?? 0;
    }
  }
  return Math.max(0, product.stock - sold);
}

class StoreError extends Error {}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = String(value);
  return div.innerHTML;
}

function notify(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("is-visible");
  toastTimer = setTimeout(() => {
    toast.classList.remove("is-visible");
    toast.textContent = "";
  }, 3500);
}

function showError(error, target) {
  const message = error instanceof StoreError ? error.message : "저장하거나 불러오지 못했어요. 브라우저 저장소를 확인한 뒤 다시 시도해 주세요.";
  if (target?.isConnected) target.textContent = message;
  else notify(message);
}

function renderStore() {
  renderHeader();
  renderProducts();
}

function renderHeader() {
  byId("account-label").textContent = activeMember() ? "마이페이지" : "로그인";
  byId("cart-count").textContent = activeCart().reduce((count, item) => count + item.quantity, 0);
}

function renderProducts() {
  const terms = search.value.toLocaleLowerCase("ko-KR").split(/\s+/).filter(Boolean);
  const matches = PRODUCTS.filter(product => {
    const inCategory = selectedCategory === "전체" || product.category === selectedCategory;
    const label = `${product.name} ${product.category}`.toLocaleLowerCase("ko-KR").replace(/\s/g, "");
    return inCategory && terms.every(term => label.includes(term));
  });
  byId("result-count").textContent = `상품 ${matches.length}개`;
  if (!matches.length) {
    grid.innerHTML = '<p class="empty-state">해당하는 디저트가 없어요. 다른 이름으로 검색해 보세요.</p>';
    return;
  }

  grid.innerHTML = matches.map(product => {
    const available = remainingStock(product);
    return `
      <article class="product-card">
        <button class="product-open" type="button" data-product="${product.id}" aria-label="${product.name} 상세 보기">
          <span class="product-photo">
            <img src="${product.image}" width="444" height="444" alt="" loading="lazy">
            ${available ? "" : '<span class="stock-tag">품절</span>'}
          </span>
          <span class="product-info">
            <span class="product-category">${product.category}</span>
            <strong class="product-name">${product.name}</strong>
            <span class="product-price">${won(product.price)}</span>
          </span>
        </button>
        <button class="quick-add" type="button" data-add="${product.id}" aria-label="${product.name} 장바구니 담기" ${available ? "" : "disabled"}>+</button>
      </article>`;
  }).join("");
}

function chooseCategory(category, resetSearch = false) {
  selectedCategory = category;
  if (resetSearch) search.value = "";
  document.body.classList.toggle("is-dubai", category === "두바이");
  document.querySelectorAll(".filters [data-category]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.category === category));
  });
  document.querySelectorAll(".main-nav [data-category]").forEach(link => {
    if (link.dataset.category === category) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
  renderProducts();
}

document.querySelectorAll("[data-category]").forEach(control => {
  control.addEventListener("click", () => chooseCategory(control.dataset.category, control.tagName === "A"));
});
byId("home-link").addEventListener("click", () => chooseCategory("전체", true));
search.addEventListener("input", renderProducts);

function setupSlideshow() {
  const slides = [...document.querySelectorAll("[data-slide]")];
  const dots = [...document.querySelectorAll("[data-slide-index]")];
  const pauseButton = byId("pause-slide");
  let index = 0;
  let timer;
  let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function schedule() {
    clearTimeout(timer);
    if (!paused && !document.hidden && !panel.open) {
      timer = setTimeout(() => {
        if (paused || document.hidden || panel.open) return;
        // Leave the current link in place while someone is using it with the keyboard.
        if (slides[index].contains(document.activeElement)) schedule();
        else show(index + 1);
      }, SLIDE_INTERVAL);
    }
  }

  function show(nextIndex) {
    index = (nextIndex + slides.length) % slides.length;
    slides.forEach((slide, position) => {
      const selected = position === index;
      slide.classList.toggle("is-active", selected);
      slide.inert = !selected;
      slide.setAttribute("aria-hidden", String(!selected));
      dots[position].setAttribute("aria-current", String(selected));
    });
    schedule();
  }

  function updatePauseButton() {
    pauseButton.setAttribute("aria-label", paused ? "자동 재생 시작" : "자동 재생 멈춤");
    pauseButton.firstElementChild.textContent = paused ? "▶" : "Ⅱ";
    schedule();
  }

  byId("prev-slide").addEventListener("click", () => show(index - 1));
  byId("next-slide").addEventListener("click", () => show(index + 1));
  dots.forEach((dot, position) => dot.addEventListener("click", () => show(position)));
  pauseButton.addEventListener("click", () => {
    paused = !paused;
    updatePauseButton();
  });
  document.addEventListener("visibilitychange", schedule);
  panel.addEventListener("close", schedule);
  updatePauseButton();
}

function openPanel(view, title, content) {
  currentView = view;
  panelTitle.textContent = title;
  panelBody.innerHTML = content;
  if (!panel.open) panel.showModal();
  panelTitle.tabIndex = -1;
  panelTitle.focus();
  panel.scrollTop = 0;
}

function addToCart(id, quantity) {
  return updateStore(data => {
    const product = productById(id);
    const cart = activeCart(data);
    const item = cart.find(line => line.productId === id);
    const next = (item?.quantity ?? 0) + quantity;
    if (!Number.isInteger(quantity) || quantity < 1 || next > remainingStock(product, data)) {
      throw new StoreError("장바구니 수량과 현재 재고를 확인해 주세요.");
    }
    if (item) item.quantity = next;
    else cart.push({ productId: id, quantity });
  });
}

function showDetail(id) {
  const product = productById(id);
  const stock = remainingStock(product);
  openPanel("detail", product.name, `
    <img class="detail-image" src="${product.image}" alt="${product.name}">
    <div class="detail-meta"><span class="product-category">${product.category}</span><strong>${won(product.price)}</strong></div>
    <p>${product.description}</p>
    <p class="panel-note">${stock ? `남은 수량 ${stock}개` : "품절"}</p>
    <form class="detail-actions" id="detail-form">
      <label class="field">수량 <input name="quantity" type="number" value="1" min="1" max="${Math.max(1, stock)}" required ${stock ? "" : "disabled"}></label>
      <button class="button button-primary" type="submit" ${stock ? "" : "disabled"}>장바구니 담기</button>
    </form>
    <p class="form-message" id="detail-message" role="alert"></p>`);

  byId("detail-form").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector("button");
    const message = byId("detail-message");
    submit.disabled = true;
    try {
      await addToCart(id, Number(form.elements.quantity.value));
      if (form.isConnected && panel.open) panel.close();
      notify("장바구니에 담았어요.");
    } catch (error) {
      showError(error, message);
    } finally {
      submit.disabled = false;
    }
  });
}

grid.addEventListener("click", async event => {
  const detailButton = event.target.closest("[data-product]");
  if (detailButton) showDetail(Number(detailButton.dataset.product));

  const addButton = event.target.closest("[data-add]");
  if (!addButton || addButton.disabled) return;
  addButton.disabled = true;
  try {
    await addToCart(Number(addButton.dataset.add), 1);
    notify("장바구니에 담았어요.");
  } catch (error) {
    showError(error);
  } finally {
    addButton.disabled = false;
  }
});

function itemTotal(cart) {
  return cart.reduce((total, item) => total + productById(item.productId).price * item.quantity, 0);
}

function showCart(focusAction, focusId) {
  const cart = activeCart();
  if (!cart.length) {
    openPanel("cart", "장바구니", '<p class="empty-state">장바구니가 비어 있어요.</p><button class="button button-primary full-width" type="button" data-panel-action="browse">디저트 보러 가기</button>');
    return;
  }

  const member = activeMember();
  const rate = member ? memberTier(member).earnRate : 0;
  const total = itemTotal(cart);
  const lines = cart.map(item => {
    const product = productById(item.productId);
    return `
      <li class="cart-row">
        <img src="${product.image}" alt="">
        <div>
          <h3>${product.name}</h3>
          <p class="panel-note">${won(product.price)} / 개</p>
          <div class="quantity" role="group" aria-label="${product.name} 수량">
            <button type="button" data-cart="minus" data-id="${product.id}" aria-label="${product.name} 수량 줄이기" ${item.quantity <= 1 ? "disabled" : ""}>−</button>
            <output>${item.quantity}</output>
            <button type="button" data-cart="plus" data-id="${product.id}" aria-label="${product.name} 수량 늘리기" ${item.quantity >= remainingStock(product) ? "disabled" : ""}>+</button>
          </div>
        </div>
        <div>
          <p><strong>${won(product.price * item.quantity)}</strong></p>
          <button class="text-button" type="button" data-cart="remove" data-id="${product.id}" aria-label="${product.name} 삭제">삭제</button>
        </div>
      </li>`;
  }).join("");

  openPanel("cart", "장바구니", `
    <ul class="cart-list">${lines}</ul>
    <div class="cart-total"><span>상품 합계</span><strong>${won(total)}</strong></div>
    <p class="panel-note">${member ? `예상 적립 ${points(Math.floor(total * rate / 100))} · 현재 등급 ${rate}%` : "체험 주문을 하려면 로그인해 주세요."}</p>
    <p class="form-message" id="cart-message" role="alert"></p>
    <button class="button button-primary full-width" type="button" data-panel-action="${member ? "checkout" : "login-cart"}">${member ? "체험 결제 계속하기" : "로그인하고 주문하기"}</button>`);

  if (focusAction && focusId) {
    const control = panelBody.querySelector(`[data-cart="${focusAction}"][data-id="${focusId}"]:not(:disabled)`);
    const fallback = panelBody.querySelector(`[data-cart="remove"][data-id="${focusId}"]`);
    (control ?? fallback)?.focus();
  }
}

function changeCart(id, action) {
  return updateStore(data => {
    const cart = activeCart(data);
    const index = cart.findIndex(item => item.productId === id);
    if (index < 0) throw new StoreError("장바구니를 다시 열어 상품을 확인해 주세요.");
    if (action === "remove") {
      cart.splice(index, 1);
      return;
    }
    const item = cart[index];
    const next = item.quantity + (action === "plus" ? 1 : -1);
    if (next < 1 || (action === "plus" && next > remainingStock(productById(id), data))) {
      throw new StoreError("선택한 수량을 적용할 수 없어요. 현재 재고를 확인해 주세요.");
    }
    item.quantity = next;
  });
}

function showCheckout() {
  const member = activeMember();
  if (!member || !member.cart.length) {
    showCart();
    return;
  }
  const total = itemTotal(member.cart);
  openPanel("checkout", "체험 결제", `
    <p>결제를 완료하면 마이페이지에 체험 주문이 기록돼요. 실제 청구는 없어요.</p>
    <div class="cart-total"><span>상품 합계</span><strong>${won(total)}</strong></div>
    <p class="panel-note">예상 적립 ${points(Math.floor(total * memberTier(member).earnRate / 100))}</p>
    <p class="form-message" id="cart-message" role="alert"></p>
    <button class="button button-primary full-width" type="button" data-panel-action="place-order">체험 결제 완료하기</button>
    <button class="button button-secondary full-width" type="button" data-panel-action="cart">장바구니로 돌아가기</button>`);
}

function createOrder() {
  return updateStore(data => {
    const member = requireMember(data);
    if (!member.cart.length) throw new StoreError("장바구니가 비어 있어요.");
    const items = member.cart.map(item => {
      const product = productById(item.productId);
      if (item.quantity > remainingStock(product, data)) {
        throw new StoreError(`${product.name}의 재고가 부족해요. 장바구니에서 수량을 바꿔 주세요.`);
      }
      return { productId: product.id, name: product.name, price: product.price, quantity: item.quantity };
    });
    const total = itemTotal(member.cart);
    const earned = Math.floor(total * memberTier(member).earnRate / 100);
    const order = { id: crypto.randomUUID(), date: new Date().toISOString(), items, total, earned };
    member.orders.unshift(order);
    member.points += earned;
    member.cart = [];
    return order;
  });
}

function showOrderSuccess(order) {
  openPanel("complete", "체험 주문 완료", `
    <p>주문을 기록했어요. 적립된 포인트와 주문 내역은 마이페이지에서 볼 수 있어요.</p>
    <div class="cart-total"><span>적립 포인트</span><strong>+${points(order.earned)}</strong></div>
    <button class="button button-primary full-width" type="button" data-panel-action="account">마이페이지에서 확인하기</button>`);
}

function showAccount() {
  const member = activeMember();
  if (!member) {
    showAuth(false);
    return;
  }
  const tier = memberTier(member);
  const tierRows = MEMBER_TIERS.map(level => `
    <li ${tier.id === level.id ? 'aria-current="true"' : ""}>
      <strong>${level.name}${tier.id === level.id ? " (현재)" : ""}</strong>
      <span>누적 ${won(level.minimumSpend)} 이상 · ${level.earnRate}%</span>
    </li>`).join("");
  const orders = member.orders.map(order => `
    <li class="order-card">
      <details>
        <summary>${dateFormat.format(new Date(order.date))} · ${won(order.total)}</summary>
        <p class="panel-note">체험 주문 ${escapeHtml(order.id.slice(0, 8).toUpperCase())}</p>
        <ul class="order-items">${order.items.map(item => `<li>${escapeHtml(item.name)} × ${item.quantity} · ${won(item.price * item.quantity)}</li>`).join("")}</ul>
        <p>적립 ${points(order.earned)}</p>
      </details>
    </li>`).join("");

  openPanel("account", "마이페이지", `
    <div class="account-card">
      <p>${escapeHtml(member.name)} 님 <span class="panel-note">· ${tier.name} 등급</span></p>
      <p class="panel-note">${escapeHtml(member.email)}</p>
      <strong>${points(member.points)}</strong>
    </div>
    <section class="panel-section" aria-labelledby="orders-heading">
      <h3 id="orders-heading">주문 내역</h3>
      ${orders ? `<ul class="order-list">${orders}</ul>` : '<p class="empty-state">아직 체험 주문 내역이 없어요.</p>'}
    </section>
    <section class="panel-section" aria-labelledby="tier-heading">
      <h3 id="tier-heading">회원 등급과 적립률</h3>
      <p class="panel-note">누적 주문액으로 등급이 올라가요. 새 적립률은 다음 주문부터 적용돼요.</p>
      <ul class="tier-list">${tierRows}</ul>
    </section>
    <p class="form-message" id="account-message" role="alert"></p>
    <button class="button button-secondary full-width" type="button" data-panel-action="logout">로그아웃</button>`);
}

async function derivePassword(password, salt) {
  if (!crypto.subtle) throw new StoreError("이 브라우저에서는 안전한 로그인 기능을 사용할 수 없어요. GitHub Pages 또는 localhost에서 열어 주세요.");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const derived = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" }, key, 256);
  return Array.from(new Uint8Array(derived));
}

function mergeGuestCart(data, member) {
  for (const line of data.guestCart) {
    const product = productById(line.productId);
    const inCart = member.cart.find(item => item.productId === line.productId);
    const room = remainingStock(product, data) - (inCart?.quantity ?? 0);
    const quantity = Math.min(line.quantity, Math.max(room, 0));
    if (!quantity) continue;
    if (inCart) inCart.quantity += quantity;
    else member.cart.push({ productId: line.productId, quantity });
  }
  data.guestCart = [];
}

async function authenticate(values, signup) {
  const email = values.get("email").trim().toLowerCase();
  const password = values.get("password");
  if (signup) {
    const name = values.get("name").trim();
    if (!name) throw new StoreError("이름을 입력해 주세요.");
    if (password !== values.get("confirmation")) throw new StoreError("두 비밀번호가 같아야 해요.");
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await derivePassword(password, salt);
    await updateStore(data => {
      if (data.members.some(member => member.email === email)) throw new StoreError("이미 가입한 이메일이에요. 로그인해 주세요.");
      const member = { id: crypto.randomUUID(), name, email, salt: Array.from(salt), hash, points: WELCOME_POINTS, cart: [], orders: [] };
      data.members.push(member);
      data.memberId = member.id;
      mergeGuestCart(data, member);
    });
    return;
  }

  const member = readStore().members.find(record => record.email === email);
  if (!member) throw new StoreError("이메일이나 비밀번호를 확인해 주세요.");
  const hash = await derivePassword(password, Uint8Array.from(member.salt));
  if (!hash.every((byte, index) => byte === member.hash[index])) throw new StoreError("이메일이나 비밀번호를 확인해 주세요.");
  await updateStore(data => {
    const account = data.members.find(record => record.id === member.id);
    if (!account) throw new StoreError("이 계정을 찾을 수 없어요. 다시 로그인해 주세요.");
    data.memberId = account.id;
    mergeGuestCart(data, account);
  });
}

function showAuth(signup) {
  const title = signup ? "회원가입" : "로그인";
  openPanel("auth", title, `
    <p class="panel-note">${signup ? "가입하면 3,000P를 드려요. 이 브라우저에 저장할 체험용 계정을 만들어 주세요." : "이 브라우저에 가입한 체험 계정으로 로그인해 주세요."}</p>
    <form class="form" id="auth-form">
      ${signup ? '<label class="field">이름 <input name="name" autocomplete="name" maxlength="30" required></label>' : ""}
      <label class="field">이메일 <input name="email" type="email" autocomplete="username" maxlength="120" placeholder="dessert@example.com" required></label>
      <label class="field">비밀번호 <input name="password" type="password" autocomplete="${signup ? "new-password" : "current-password"}" ${signup ? 'minlength="8" placeholder="8자 이상"' : ""} maxlength="128" required></label>
      ${signup ? '<label class="field">비밀번호 확인 <input name="confirmation" type="password" autocomplete="new-password" maxlength="128" required></label>' : ""}
      <p class="form-message" id="auth-message" role="alert"></p>
      <button class="button button-primary" type="submit">${title}</button>
    </form>
    <div class="account-switch">
      <span>${signup ? "이미 회원이신가요?" : "아직 회원이 아니신가요?"}</span>
      <button class="text-button" type="button" data-panel-action="${signup ? "login" : "signup"}">${signup ? "로그인" : "회원가입"}</button>
    </div>`);

  byId("auth-form").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector("button");
    const message = byId("auth-message");
    const goToCart = returnToCart;
    submit.disabled = true;
    message.textContent = "";
    try {
      await authenticate(new FormData(form), signup);
      if (!form.isConnected || !panel.open) return;
      returnToCart = false;
      if (goToCart) showCart();
      else showAccount();
    } catch (error) {
      showError(error, message);
    } finally {
      submit.disabled = false;
    }
  });
}

byId("account-button").addEventListener("click", () => {
  returnToCart = false;
  showAccount();
});
byId("cart-button").addEventListener("click", () => showCart());
byId("close-panel").addEventListener("click", () => panel.close());
panel.addEventListener("click", event => {
  if (event.target !== panel) return;
  const bounds = panel.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) panel.close();
});
panel.addEventListener("close", () => {
  currentView = "";
  returnToCart = false;
});

panelBody.addEventListener("click", async event => {
  const button = event.target.closest("button");
  if (!button || button.disabled) return;
  const cartAction = button.dataset.cart;

  if (cartAction) {
    const id = Number(button.dataset.id);
    button.disabled = true;
    try {
      await changeCart(id, cartAction);
      if (button.isConnected && panel.open) showCart(cartAction, id);
    } catch (error) {
      showError(error, byId("cart-message"));
    } finally {
      button.disabled = false;
    }
    return;
  }

  switch (button.dataset.panelAction) {
    case "browse":
      panel.close();
      byId("menu").scrollIntoView();
      break;
    case "login-cart":
      returnToCart = true;
      showAuth(false);
      break;
    case "login":
      showAuth(false);
      break;
    case "signup":
      showAuth(true);
      break;
    case "checkout":
      showCheckout();
      break;
    case "cart":
      showCart();
      break;
    case "account":
      showAccount();
      break;
    case "place-order":
      button.disabled = true;
      try {
        const order = await createOrder();
        renderProducts();
        if (button.isConnected && panel.open) showOrderSuccess(order);
      } catch (error) {
        showError(error, byId("cart-message"));
      } finally {
        button.disabled = false;
      }
      break;
    case "logout":
      button.disabled = true;
      try {
        await updateStore(data => { data.memberId = null; });
        if (button.isConnected && panel.open) panel.close();
        notify("로그아웃했어요.");
      } catch (error) {
        showError(error, byId("account-message"));
      } finally {
        button.disabled = false;
      }
      break;
  }
});

window.addEventListener("storage", event => {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  try {
    store = readStore();
    renderStore();
    if (currentView === "cart") showCart();
    if (currentView === "checkout") showCheckout();
    if (currentView === "account") showAccount();
  } catch (error) {
    showError(error);
  }
});

renderStore();
setupSlideshow();
