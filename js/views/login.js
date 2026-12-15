// Sajian Nusantara - the demo sign-in: four demo accounts instead of real logins (R16 shown, nothing checked).

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;

  const accounts = [
    { role: "storeKeeper", icon: "box", note: "Keys in orders, daily stock-out and deliveries" },
    { role: "outletManager", icon: "store", note: "Checks the outlet's orders before HQ" },
    { role: "hqStaff", icon: "clipboard", note: "First HQ check of every order" },
    { role: "hqApprover", icon: "checkCircle", note: "Final approval, suppliers and settings" },
  ];

  App.views.login = function login() {
    const store = App.store;
    const outletPicker = h("select", { class: "select", id: "login-outlet" }, store.state.outlets.map(function (outlet) {
      return h("option", { value: outlet.id }, outlet.name + " - " + outlet.area);
    }));

    function signIn(role) {
      store.signIn(role, outletPicker.value);
      ui.toast("Signed in as " + store.state.users[role].name + " (" + App.roles[role].title + ")", "user");
      App.router.go("#/dashboard");
    }

    return h("div", { class: "login-page" },
      h("main", { class: "login-card" },
        h("div", { class: "login-brand" },
          h("img", { src: "assets/logo-mark.svg", alt: "" }),
          h("h1", null, "Sajian Nusantara"),
          h("p", null, "Outlet Stock & Ordering System")),
        h("h2", { class: "login-title" }, "Choose a demo account"),
        h("div", { class: "account-grid" }, accounts.map(function (account) {
          const user = store.state.users[account.role];
          return h("button", { class: "account-button", type: "button", onClick: function () { signIn(account.role); } },
            h("span", { class: "account-icon" }, ui.icon(account.icon)),
            h("span", null,
              h("span", { class: "account-name" }, user.name + " - " + App.roles[account.role].title),
              h("span", { class: "account-role" }, account.note)));
        })),
        h("div", { class: "field" },
          h("label", { class: "field-label", for: "login-outlet" }, "Outlet for the Store Keeper and Outlet Manager"),
          outletPicker,
          h("span", { class: "field-hint" }, "Outlet 01 - Shah Alam has the demo's story ready.")),
        h("p", { class: "login-note" },
          "This is a clickable demo. Everything you do is kept only in this browser. ",
          h("button", { class: "btn btn-ghost btn-small", type: "button", onClick: App.resetDemo }, ui.icon("refresh"), "Reset demo data"))));
  };
})(window.App);
