/* ECONOMYSMP — conectare, înregistrare și contul jucătorului */
(() => {
  const { h, api, date, place, field, form } = window.UI;
  const Identity = window.Identity;
  const view = document.getElementById("view");
  const show = (...nodes) => { view.replaceChildren(...nodes.filter(Boolean)); view.querySelector("input")?.focus(); };
  const link = (text, onclick) => h("button", { type: "button", className: "link", onclick }, text);
  const password = (label, autocomplete) => field({ name: "password", label, type: "password", autocomplete, hint: autocomplete === "new-password" ? "Cel puțin 8 caractere." : undefined });
  const checkPassword = value => { if (value.length < 8) throw new Error("Parola are cel puțin 8 caractere."); };
  const identityError = error => new Error(
    error.status === 429 ? "Prea multe încercări. Așteaptă câteva minute."
    : error.status === 401 || error.status === 404 ? "Linkul a expirat sau a fost deja folosit. Cere unul nou."
    : "Serviciul de conturi nu a putut face asta. Încearcă din nou.");

  // Sesiunea adevărată este în cookie-uri, pe care le reînnoiește serverul.
  localStorage.removeItem("gotrue.user");
  let google = false;

  const googleButton = () => google && h("div", { className: "google" },
    h("button", { type: "button", className: "btn", onclick: () => { try { Identity.oauthLogin("google"); } catch { /* pagina pleacă spre Google */ } } }, "Continuă cu Google"),
    h("p", { className: "or" }, "sau"));

  const tabs = active => h("div", { className: "switch", role: "group", "aria-label": "Conectare sau cont nou" },
    h("button", { type: "button", className: `filter ${active === "in" ? "active" : ""}`, "aria-pressed": String(active === "in"), onclick: () => signIn() }, "Conectare"),
    h("button", { type: "button", className: `filter ${active === "up" ? "active" : ""}`, "aria-pressed": String(active === "up"), onclick: signUp }, "Cont nou"));

  function signIn(note) {
    show(tabs("in"), h("h1", {}, "Conectează-te"), note && h("p", { className: "note" }, note), googleButton(), form({
      fields: [field({ name: "name", label: "Nickname sau email", autocomplete: "username" }), password("Parola", "current-password")],
      submit: "Conectează-te",
      extra: link("Am uitat parola", forgot),
      onsubmit: async values => { await api("/api/auth/login", "POST", values); await account(); }
    }));
  }

  function signUp() {
    show(tabs("up"), h("h1", {}, "Fă-ți cont"), googleButton(), form({
      fields: [
        field({ name: "nickname", label: "Nickname din Minecraft", autocomplete: "username", maxlength: 17 }),
        field({ name: "email", label: "Email", type: "email", autocomplete: "email" }),
        password("Parolă nouă", "new-password"),
        h("p", { className: "small" }, "Alege altă parolă decât cea din joc. La conectare salvăm adresa IP, orașul aproximativ și browserul, pentru securitatea serverului. Echipa le poate vedea; le păstrăm 90 de zile.")
      ],
      submit: "Creează contul",
      onsubmit: async values => {
        const { confirm } = await api("/api/auth/signup", "POST", values);
        if (!confirm) return account();
        show(h("h1", {}, "Verifică-ți emailul"), h("p", {}, `Am trimis un link de confirmare la ${values.email}. Apasă pe el și contul este gata. Dacă nu îl vezi, caută și în Spam.`),
          h("div", { className: "row" }, h("button", { className: "btn", onclick: () => signIn() }, "Înapoi la conectare")));
      }
    }));
  }

  function forgot() {
    show(h("h1", {}, "Resetează parola"), form({
      fields: [field({ name: "email", label: "Emailul contului", type: "email", autocomplete: "email" })],
      submit: "Trimite linkul",
      extra: link("Înapoi", () => signIn()),
      onsubmit: async ({ email }) => {
        if (!email.includes("@")) throw new Error("Scrie adresa de email a contului.");
        try { await Identity.requestPasswordRecovery(email.trim()); }
        catch (error) { if (error.status !== 404) throw identityError(error); }
        signIn("Dacă există un cont cu acest email, primești un link de resetare în câteva minute.");
      }
    }));
  }

  const newPassword = (title, save) => show(h("h1", {}, title), form({
    fields: [password("Parolă nouă", "new-password")],
    submit: "Salvează parola",
    onsubmit: async values => {
      checkPassword(values.password);
      try { await save(values.password); } catch (error) { throw identityError(error); }
      await account("Parola a fost salvată.");
    }
  }));

  const signOut = async () => { try { await Identity.logout(); } finally { location.replace("/cont/"); } };
  const signOutButton = () => h("button", { className: "btn", onclick: signOut }, "Deconectează-te");

  async function account(note) {
    const me = await api("/api/me");
    if (!me.signedIn) return signIn(note);
    if (me.denied) return show(h("h1", {}, "Acces blocat"), h("p", {}, me.denied), h("p", {}, "Dacă e o greșeală, scrie-ne pe Discord."), h("div", { className: "row" }, signOutButton()));
    if (!me.nickname) {
      return show(h("h1", {}, "Alege nickname-ul"), h("p", {}, "Scrie numele exact cu care intri pe server. Doar echipa îl mai poate schimba după aceea."), form({
        fields: [field({ name: "nickname", label: "Nickname din Minecraft", maxlength: 17, autocomplete: "off" })],
        submit: "Salvează", extra: signOutButton(),
        onsubmit: async values => { await api("/api/me", "POST", values); await account(); }
      }));
    }
    const team = me.role !== "player";
    const claiming = me.role !== "owner" && (!me.hasOwner || new URLSearchParams(location.search).has("proprietar"));
    show(
      h("h1", {}, me.nickname), note && h("p", { className: "note" }, note),
      h("dl", { className: "facts" },
        h("dt", {}, "Email"), h("dd", {}, me.email),
        h("dt", {}, "Rol"), h("dd", {}, { owner: "Proprietar", staff: "Echipă", player: "Jucător" }[me.role]),
        h("dt", {}, "Membru din"), h("dd", {}, date(me.createdAt))),
      claiming && claimBox(me),
      h("h2", {}, "Ultimele conectări"),
      h("ul", { className: "list" }, me.visits.map(v => h("li", {}, h("strong", {}, v.ip), h("span", {}, place(v)), h("span", {}, date(v.createdAt))))),
      h("div", { className: "row" },
        team && h("a", { className: "btn btn-green", href: "/admin/" }, "Deschide panoul"),
        me.provider === "email" && h("button", { className: "btn", onclick: () => newPassword("Schimbă parola", value => Identity.updateUser({ password: value })) }, "Schimbă parola"),
        signOutButton()));
  }

  function claimBox(me) {
    const message = h("p", { className: "form-message", role: "alert" });
    return h("section", { className: "claim" },
      h("h2", {}, "Ești proprietarul serverului?"),
      h("p", {}, me.netlifyMember
        ? `Contul Netlify este verificat. „${me.nickname}” va avea acces la tot panoul.`
        : "Confirmă cu contul Netlify în care se află site-ul. Doar tu îl ai, deci nimeni altcineva nu poate deveni proprietar."),
      message,
      me.netlifyMember
        ? h("button", { className: "btn btn-green", onclick: async e => {
            e.target.disabled = true;
            try { await api("/api/owner", "POST", {}); location.replace("/admin/"); }
            catch (error) { message.textContent = error.message; e.target.disabled = false; }
          } }, "Activează contul de proprietar")
        : h("a", { className: "btn btn-green", href: "/api/owner" }, "Verifică prin Netlify"));
  }

  const start = async () => {
    const settings = Identity.getSettings().then(s => { google = s.providers.google; }, () => {});
    const failed = new URLSearchParams(location.hash.slice(1)).get("error");
    if (failed) {
      history.replaceState(null, "", location.pathname);
      await settings;
      return signIn("Conectarea cu Google nu a reușit. Încearcă din nou.");
    }
    let result = null;
    try { result = await Identity.handleAuthCallback(); }
    catch (error) {
      history.replaceState(null, "", location.pathname);
      await settings;
      return signIn(identityError(error).message);
    }
    if (result?.type === "recovery") return newPassword("Alege o parolă nouă", value => Identity.updateUser({ password: value }));
    if (result?.type === "invite") return newPassword("Alege parola contului", value => Identity.acceptInvite(result.token, value));
    await settings;
    await account(result?.type === "confirmation" ? "Emailul este confirmat. Bine ai venit!" : undefined);
  };
  start().catch(error => show(h("h1", {}, "Contul nu s-a încărcat"), h("p", {}, error.message), h("div", { className: "row" }, h("button", { className: "btn", onclick: () => location.reload() }, "Încearcă din nou"))));
})();
