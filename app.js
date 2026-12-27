(() => {
  // Produsele, linkurile, anunțurile și scripturile vin din panoul de administrare.
  let cfg = {}, products = [];
  const grid = document.getElementById("products");
  const empty = document.getElementById("empty");
  const search = document.getElementById("search");
  const icon = p => (window.PIXEL_ICONS && window.PIXEL_ICONS.fromEmoji(p.icon)) || escapeHtml(p.icon || "");
  let category = "all";
  // notificare în stilul realizărilor din joc: iconiță, titlu galben, text alb
  const toast = (title, msg, pixel) => {
    const el = document.getElementById("toast");
    document.getElementById("toastIcon").innerHTML = window.PIXEL_ICONS ? window.PIXEL_ICONS.draw(pixel) : "";
    document.getElementById("toastTitle").textContent = title;
    document.getElementById("toastText").textContent = msg;
    el.classList.add("show");
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => el.classList.remove("show"), 4200);
  };
  // „5x Crate Keys” arată 5 în colțul slotului, ca un stack de obiecte
  const count = p => { const m = /^(\d+)x /.exec(p.name); return m && m[1] > 1 ? `<span class="stack">${m[1]}</span>` : ""; };
  const render = () => {
    if (!cfg.products) return;
    const q = search.value.trim().toLowerCase();
    const shown = products.filter(p => (category === "all" || p.category === category) &&
      (p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)));
    grid.innerHTML = shown.map(p => `<article class="product" data-cat="${escapeHtml(p.category)}">
      <div class="product-top"><div class="product-icon">${icon(p)}${count(p)}</div><span class="product-tag">${escapeHtml(p.tag)}</span></div>
      <div class="product-text"><h3>${escapeHtml(p.name)}</h3><p>${escapeHtml(p.description)}</p>
      ${p.features && p.features.length ? `<ul class="product-features">${p.features.slice(0,3).map(x => `<li>${escapeHtml(x)}</li>`).join("")}</ul>` : ""}</div>
      <div class="product-bottom"><div class="price">${escapeHtml(p.price)} <small>${escapeHtml(p.currency || "EUR")}</small></div>
      <button class="buy" data-id="${escapeHtml(p.id)}">Adaugă<span class="sr"> ${escapeHtml(p.name)} în coș</span></button></div></article>`).join("");
    empty.hidden = shown.length > 0;
  };
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  const hotbar = document.getElementById("hotbar");
  const slots = [...hotbar.querySelectorAll(".slot[data-category]")];
  const hudName = document.getElementById("hudName");
  const select = value => {
    category = value;
    document.querySelectorAll("[data-category]").forEach(x => {
      const on = x.dataset.category === value;
      x.classList.toggle("active", on);
      x.setAttribute("aria-pressed", on);
    });
    render();
  };
  // din hotbar: numele categoriei apare deasupra, iar pagina merge la produse
  const selectSlot = slot => {
    select(slot.dataset.category);
    hudName.textContent = slot.getAttribute("aria-label");
    hudName.classList.add("show");
    clearTimeout(window.__hudTimer);
    window.__hudTimer = setTimeout(() => hudName.classList.remove("show"), 1800);
    // pe telefon filtrele ocupă mult loc, așa că sărim direct la produse
    (innerWidth <= 640 ? grid : document.querySelector(".toolbar")).scrollIntoView({ block: "start" });
  };
  document.getElementById("filters").addEventListener("click", e => {
    const b = e.target.closest("[data-category]"); if (!b) return;
    hudName.classList.remove("show");
    select(b.dataset.category);
  });
  hotbar.addEventListener("click", e => {
    const b = e.target.closest(".slot[data-category]"); if (b) selectSlot(b);
  });
  document.addEventListener("keydown", e => {
    if (cartBox.open || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest("input,textarea,select,[contenteditable]")) return;
    if (e.key === "9") return openCart();
    const slot = slots[Number(e.key) - 1];
    if (slot) selectSlot(slot);
  });
  // bara XP arată cât ai parcurs din pagină, de la nivelul 0 la 30
  const xpFill = document.getElementById("xpFill"), xpLevel = document.getElementById("xpLevel");
  const updateXp = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const k = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    xpFill.style.transform = `scaleX(${k})`;
    xpLevel.textContent = Math.round(k * 30);
  };
  addEventListener("scroll", updateXp, { passive: true });
  addEventListener("resize", updateXp);
  search.addEventListener("input", render);
  grid.addEventListener("click", e => {
    const b = e.target.closest("[data-id]"); if (!b) return;
    const p = byId(b.dataset.id), had = cart.get(p.id) || 0;
    setQty(p.id, had + 1);
    if (had < MAX_QTY) toast("Adăugat în coș", `${p.name} × ${had + 1}`, "cart");
    else toast("Cantitate maximă", `Ai deja ${MAX_QTY} × ${p.name} în coș.`, "cart");
  });

  // ---------- COȘ ----------
  // Coșul (id produs → cantitate) se păstrează în browserul vizitatorului.
  const CART_KEY = "economysmp-cart", MAX_QTY = 99;
  const cartBox = document.getElementById("cart");
  const cartList = document.getElementById("cartList");
  const cartNote = document.getElementById("cartNote");
  const NOTE = "Plata se face pe Tebex, unde alegi din nou produsele și cantitățile.";
  const byId = id => products.find(p => p.id === id);
  const clampQty = n => Math.min(MAX_QTY, Math.max(0, Math.floor(Number(n)) || 0));
  const loadCart = () => {
    // produsele scoase între timp din magazin dispar și din coș
    try { return new Map(JSON.parse(localStorage.getItem(CART_KEY) || "[]").map(([id, n]) => [id, clampQty(n)]).filter(([id, n]) => n && byId(id))); }
    catch { return new Map(); }
  };
  let cart = new Map(); // se încarcă după ce sosesc produsele
  // calculăm în cenți, ca să nu apară erori de rotunjire
  const cents = p => Math.round(parseFloat(String(p.price).replace(",", ".")) * 100) || 0;
  const money = (c, currency) => `${(c / 100).toFixed(2)} ${currency}`;
  const countLabel = n => n === 1 ? "1 produs" : `${n} ${n % 100 > 0 && n % 100 < 20 ? "" : "de "}produse`;

  const rowHtml = p => `<li class="cart-row" data-id="${escapeHtml(p.id)}">
    <div class="product-icon">${icon(p)}${count(p)}</div>
    <div class="cart-info"><h3>${p.url ? `<a href="${escapeHtml(p.url)}" target="_blank" rel="noopener">${escapeHtml(p.name)}</a>` : escapeHtml(p.name)}</h3>
      <p>${money(cents(p), escapeHtml(p.currency || "EUR"))} / buc.</p></div>
    <strong class="cart-sum"></strong>
    <div class="qty" role="group" aria-label="Cantitate ${escapeHtml(p.name)}">
      <button class="btn" data-step="-1" aria-label="Mai puțin">−</button>
      <input type="text" inputmode="numeric" maxlength="2" autocomplete="off" aria-label="Cantitate">
      <button class="btn" data-step="1" aria-label="Mai mult">+</button></div>
    <button class="btn cart-remove" data-remove>Scoate<span class="sr"> ${escapeHtml(p.name)} din coș</span></button></li>`;

  // Rândurile existente se actualizează pe loc, ca să nu se piardă focusul sau un click.
  const updateCart = () => {
    [...cartList.children].forEach(row => { if (!cart.has(row.dataset.id)) row.remove(); });
    const totals = {};
    let items = 0;
    cart.forEach((n, id) => {
      const p = byId(id), currency = p.currency || "EUR";
      let row = [...cartList.children].find(x => x.dataset.id === id);
      if (!row) { cartList.insertAdjacentHTML("beforeend", rowHtml(p)); row = cartList.lastElementChild; }
      row.querySelector("input").value = n;
      row.querySelector(".cart-sum").textContent = money(cents(p) * n, currency);
      row.querySelector('[data-step="-1"]').setAttribute("aria-disabled", n <= 1);
      row.querySelector('[data-step="1"]').setAttribute("aria-disabled", n >= MAX_QTY);
      totals[currency] = (totals[currency] || 0) + cents(p) * n;
      items += n;
    });
    document.getElementById("cartTotal").textContent = Object.entries(totals).map(([c, sum]) => money(sum, c)).join(" + ");
    document.getElementById("cartEmpty").hidden = items > 0;
    document.getElementById("cartFoot").hidden = cartList.hidden = !items;
    cartNote.textContent = NOTE;
    document.querySelectorAll("[data-cart-count]").forEach(x => { x.textContent = items > 99 ? "99+" : items; x.hidden = !items; });
    document.querySelectorAll("[data-cart-open]").forEach(x => x.setAttribute("aria-label", items ? `Coș, ${countLabel(items)}` : "Coș"));
  };
  const setQty = (id, n) => {
    n = clampQty(n);
    if (n) cart.set(id, n); else cart.delete(id);
    try { localStorage.setItem(CART_KEY, JSON.stringify([...cart])); } catch { /* fără stocare, coșul ține doar cât e deschisă pagina */ }
    updateCart();
  };
  function openCart() {
    if (cartBox.open) return;
    updateCart();
    // locul barei de derulare rămâne rezervat, ca pagina să nu sară
    document.documentElement.style.setProperty("--scrollbar", `${innerWidth - document.documentElement.clientWidth}px`);
    cartBox.showModal();
    document.getElementById("cartTitle").focus();
  }
  document.querySelectorAll("[data-cart-open]").forEach(b => b.addEventListener("click", openCart));
  document.getElementById("cartClose").addEventListener("click", () => cartBox.close());
  document.getElementById("cartBrowse").addEventListener("click", () => {
    cartBox.close();
    document.querySelector(".toolbar").scrollIntoView({ block: "start" });
  });
  // click pe fundal (în afara ferestrei) închide coșul
  cartBox.addEventListener("pointerdown", e => {
    if (e.target !== cartBox) return;
    const r = cartBox.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) cartBox.close();
  });
  cartList.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const row = b.closest(".cart-row"), id = row.dataset.id;
    if ("remove" in b.dataset) {
      const near = row.nextElementSibling || row.previousElementSibling;
      setQty(id, 0);
      (near ? near.querySelector("[data-remove]") : document.getElementById("cartBrowse")).focus();
    } else if (b.getAttribute("aria-disabled") !== "true") setQty(id, cart.get(id) + Number(b.dataset.step));
  });
  // un câmp gol sau invalid revine la cantitatea dinainte; 0 scoate produsul
  cartList.addEventListener("change", e => {
    const id = e.target.closest(".cart-row").dataset.id, v = e.target.value.trim();
    setQty(id, /^\d+$/.test(v) ? v : cart.get(id));
    if (!cart.has(id) && document.activeElement === document.body) document.getElementById("cartTitle").focus();
  });
  cartList.addEventListener("focusin", e => { if (e.target.matches("input")) e.target.select(); });
  document.getElementById("cartCheckout").addEventListener("click", () => {
    const picked = [...cart.keys()].map(byId);
    const url = (picked.length === 1 && picked[0].url) || cfg.storeUrl;
    if (url) window.open(url, "_blank", "noopener");
    else if (picked.some(p => p.url)) cartNote.textContent = "Apasă pe numele fiecărui produs din listă ca să îl deschizi pe Tebex.";
    else cartNote.textContent = "Magazinul Tebex nu este conectat încă. Revino puțin mai târziu.";
  });
  // coșul rămâne la fel în toate tab-urile deschise
  addEventListener("storage", e => { if (products.length && (e.key === CART_KEY || e.key === null)) { cart = loadCart(); updateCart(); } });
  const copy = async () => {
    try { await navigator.clipboard.writeText(document.getElementById("serverIp").textContent); toast("IP copiat!", "Te așteptăm pe server.", "gem"); }
    catch { toast("IP server", document.getElementById("serverIp").textContent, "copy"); }
  };
  document.getElementById("copyIp").addEventListener("click", copy);
  document.getElementById("copyIp2").addEventListener("click", copy);
  const discord = document.getElementById("discordLink");
  discord.addEventListener("click", e => {
    if (cfg.discordUrl) return;
    e.preventDefault();
    toast("Discord indisponibil", "Invitația nu a fost adăugată încă.", "pet");
  });
  document.getElementById("year").textContent = new Date().getFullYear();

  const showNews = list => {
    const box = document.getElementById("news");
    box.hidden = !list.length;
    box.innerHTML = list.map(n => `<article class="wrap"><h2>${escapeHtml(n.title)}</h2>${n.body ? `<p>${escapeHtml(n.body)}</p>` : ""}</article>`).join("");
  };
  const start = data => {
    cfg = data;
    products = data.products;
    if (data.serverIp) document.getElementById("serverIp").textContent = data.serverIp;
    if (data.discordUrl) discord.href = data.discordUrl;
    showNews(data.announcements);
    document.getElementById("menu").insertAdjacentHTML("beforeend", data.pages.map(p => `<a href="/p/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a>`).join(""));
    if (data.me) {
      const link = document.getElementById("accountLink");
      if (data.me.nickname) link.textContent = data.me.nickname;
      if (data.me.team) link.insertAdjacentHTML("beforebegin", `<a class="btn btn-green" href="/admin/">Panou</a>`);
    }
    cart = loadCart();
    render();
    updateCart();
    updateXp();
    window.runSiteScripts(data.scripts);
  };
  updateCart();
  updateXp();
  window.siteData.then(start, () => {
    grid.innerHTML = `<p class="grid-note">Produsele nu s-au încărcat. <button class="btn" onclick="location.reload()">Încearcă din nou</button></p>`;
  });
})();
