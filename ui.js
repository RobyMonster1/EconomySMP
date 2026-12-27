/* ECONOMYSMP — unelte comune pentru cont și panou */
window.UI = (() => {
  /** Creează un element. Textul intră mereu ca text, niciodată ca HTML. */
  const h = (tag, props = {}, ...children) => {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null || value === false) continue;
      if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
      else if (key === "value" || key === "checked") el[key] = value;
      else el.setAttribute(key === "className" ? "class" : key, value === true ? "" : value);
    }
    el.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
    return el;
  };

  const api = async (path, method = "GET", body) => {
    let res;
    try {
      res = await fetch(path, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body && JSON.stringify(body) });
    } catch { throw new Error("Nu există conexiune la internet sau site-ul nu răspunde."); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || (res.status === 429 ? "Prea multe încercări. Așteaptă un minut." : "A apărut o eroare. Încearcă din nou."));
    return data;
  };

  const date = value => value ? new Date(value).toLocaleString("ro-RO", { dateStyle: "medium", timeStyle: "short" }) : "niciodată";
  const place = v => [v.city, v.country].filter(Boolean).join(", ") || "Loc necunoscut";

  /** Câmp de formular; `type` poate fi text, password, number, select, textarea, code, checkbox. */
  const field = ({ name, label, type = "text", value = "", options, hint, ...rest }) => {
    const id = `f-${name}`;
    const common = { id, name, "aria-describedby": hint && `${id}-hint`, ...rest };
    if (type === "checkbox") return h("label", { className: "check" }, h("input", { ...common, type, checked: Boolean(value) }), h("span", {}, label));
    const input = type === "select" ? h("select", common, options.map(([v, text]) => h("option", { value: v, selected: v === value }, text)))
      : type === "textarea" ? h("textarea", { rows: 4, ...common, value })
      : type === "code" ? h("textarea", { rows: 14, className: "code", spellcheck: "false", wrap: "off", ...common, value })
      : h("input", { ...common, type, value });
    return h("div", { className: "field" }, h("label", { for: id }, label), input, hint && h("small", { id: `${id}-hint` }, hint));
  };

  /** Formular care arată erorile și blochează butonul cât lucrează. */
  const form = ({ fields, submit, onsubmit, extra }) => {
    const message = h("p", { className: "form-message", role: "alert" });
    const button = h("button", { className: "btn btn-green" }, submit);
    return h("form", {
      novalidate: true,
      onsubmit: async e => {
        e.preventDefault();
        const values = {};
        for (const input of e.target.querySelectorAll("[name]")) values[input.name] = input.type === "checkbox" ? input.checked : input.value;
        message.textContent = "";
        button.disabled = true;
        try { await onsubmit(values); }
        catch (error) { message.textContent = error.message; }
        finally { button.disabled = false; }
      }
    }, fields, message, h("div", { className: "row" }, button, extra));
  };

  return { h, api, date, place, field, form };
})();
