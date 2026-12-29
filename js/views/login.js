// Sajian Nusantara - the sign-in page (R16 shown). A normal username and password form, plus one button per demo
// account that fills both fields and signs in, so anyone trying the demo can switch roles in one tap.

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;

  const accounts = [
    { role: "storeKeeper", icon: "box", note: "Orders, deliveries, stock counts" },
    { role: "outletManager", icon: "store", note: "Checks orders, people per meal" },
    { role: "chef", icon: "edit", note: "Daily usage in the kitchen" },
    { role: "hqStaff", icon: "clipboard", note: "First HQ check" },
    { role: "hqApprover", icon: "checkCircle", note: "Final approval, suppliers, settings" },
    { role: "finance", icon: "chart", note: "Sales, cost and the P&L" },
  ];

  App.views.login = function login() {
    const store = App.store;
    let busy = false;

    const usernameInput = h("input", { class: "input", id: "login-username", type: "text", autocomplete: "username", autocapitalize: "none", spellcheck: "false", placeholder: "e.g. aina" });
    const passwordInput = h("input", { class: "input", id: "login-password", type: "password", autocomplete: "current-password", placeholder: "Password" });
    const showButton = h("button", { class: "btn btn-ghost btn-small", type: "button", "aria-pressed": "false", onClick: function () {
      const show = passwordInput.type === "password";
      passwordInput.type = show ? "text" : "password";
      showButton.textContent = show ? "Hide" : "Show";
      showButton.setAttribute("aria-pressed", String(show));
    } }, "Show");
    const outletPicker = h("select", { class: "select", id: "login-outlet" }, store.state.outlets.map(function (outlet) {
      return h("option", { value: outlet.id }, outlet.name + " - " + outlet.area);
    }));
    const errorText = h("p", { class: "text-red", role: "alert", hidden: true }, "That username and password do not match a demo account.");
    const signInButton = h("button", { class: "btn btn-lg", type: "submit", style: "width: 100%;" }, ui.icon("user"), "Sign in");

    function signIn(role) {
      store.signIn(role, outletPicker.value);
      ui.toast("Signed in as " + store.state.users[role].name + " (" + App.roles[role].title + ")", "user");
      App.router.go("#/dashboard");
    }

    function submit(event) {
      event.preventDefault();
      const role = store.roleForLogin(usernameInput.value, passwordInput.value);
      if (!role) {
        errorText.hidden = false;
        passwordInput.classList.add("is-invalid");
        return;
      }
      signIn(role);
    }

    // Fill the form the way a person would, so it is clear what the account's details are, then sign in.
    function quickSignIn(role) {
      if (busy) {
        return;
      }
      busy = true;
      const user = store.state.users[role];
      errorText.hidden = true;
      passwordInput.classList.remove("is-invalid");
      usernameInput.value = "";
      passwordInput.value = "";
      let step = 0;
      const text = user.username + "\u0000" + user.password;
      const timer = window.setInterval(function () {
        const char = text[step];
        step += 1;
        if (char === "\u0000") {
          passwordInput.focus();
        } else if (step <= user.username.length) {
          usernameInput.focus();
          usernameInput.value += char;
        } else {
          passwordInput.value += char;
        }
        if (step >= text.length) {
          window.clearInterval(timer);
          signInButton.classList.add("is-pressed");
          window.setTimeout(function () { signIn(role); }, 350);
        }
      }, 45);
    }

    const form = h("form", { class: "stack", novalidate: true, onSubmit: submit },
      h("div", { class: "field" }, h("label", { class: "field-label", for: "login-username" }, "Username"), usernameInput),
      h("div", { class: "field" },
        h("label", { class: "field-label", for: "login-password" }, "Password"),
        h("div", { class: "input-with-button" }, passwordInput, showButton)),
      h("div", { class: "field" },
        h("label", { class: "field-label", for: "login-outlet" }, "Outlet (for outlet staff)"),
        outletPicker,
        h("span", { class: "field-hint" }, "Outlet 01 - Shah Alam has the demo's story ready.")),
      errorText,
      signInButton);

    return h("div", { class: "login-page" },
      h("main", { class: "login-card" },
        h("div", { class: "login-brand" },
          h("img", { src: "assets/logo-mark.svg", alt: "" }),
          h("h1", null, "Sajian Nusantara"),
          h("p", null, "Outlet Stock & Ordering System")),
        form,
        h("div", { class: "login-divider" }, h("span", null, "or try a demo account")),
        h("div", { class: "account-grid" }, accounts.map(function (account) {
          const user = store.state.users[account.role];
          return h("button", { class: "account-button", type: "button", onClick: function () { quickSignIn(account.role); } },
            h("span", { class: "account-icon" }, ui.icon(account.icon)),
            h("span", null,
              h("span", { class: "account-name" }, App.roles[account.role].title),
              h("span", { class: "account-role" }, user.name + " · " + account.note),
              h("span", { class: "account-login" }, user.username + " / " + user.password)));
        })),
        h("p", { class: "login-note" },
          "A clickable demo. Everything you do is kept only in this browser. ",
          h("button", { class: "btn btn-ghost btn-small", type: "button", onClick: App.resetDemo }, ui.icon("refresh"), "Reset demo data"))));
  };
})(window.App);
