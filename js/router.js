// Sajian Nusantara - pages by address (#/dashboard, #/orders/ON-0142, ...), who may open them, and the shell around them.

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;
  const ALL = ["storeKeeper", "outletManager", "hqStaff", "hqApprover"];
  const HQ = ["hqStaff", "hqApprover"];

  // pattern -> view; roles who may open it
  const routes = [
    { pattern: "dashboard", view: "dashboard", roles: ALL },
    { pattern: "orders/new", view: "orderForm", roles: ["storeKeeper"] },
    { pattern: "orders/:id/edit", view: "orderForm", roles: ["storeKeeper"] },
    { pattern: "orders/:id", view: "orderDetail", roles: ALL },
    { pattern: "orders", view: "orders", roles: ALL },
    { pattern: "approvals", view: "approvals", roles: ["outletManager", "hqStaff", "hqApprover"] },
    { pattern: "receiving/:id", view: "receivingForm", roles: ["storeKeeper"] },
    { pattern: "receiving", view: "receiving", roles: ["storeKeeper", "hqStaff", "hqApprover"] },
    { pattern: "stock", view: "stock", roles: ALL },
    { pattern: "supplier-orders", view: "supplierOrders", roles: ["hqApprover"] },
    { pattern: "reports", view: "reports", roles: HQ },
    { pattern: "settings", view: "settings", roles: ["hqApprover"] },
    { pattern: "notifications", view: "notifications", roles: ALL },
    { pattern: "guide", view: "guide", roles: ALL },
  ];

  const navByRole = {
    storeKeeper: [
      { href: "#/dashboard", label: "Dashboard", icon: "home" },
      { href: "#/orders/new", label: "New order", icon: "plus" },
      { href: "#/orders", label: "My orders", icon: "list" },
      { href: "#/receiving", label: "Receiving", icon: "inbox", count: "receiving" },
      { href: "#/stock", label: "Stock", icon: "box" },
      { href: "#/guide", label: "Demo guide", icon: "help" },
    ],
    outletManager: [
      { href: "#/dashboard", label: "Dashboard", icon: "home" },
      { href: "#/approvals", label: "Review orders", icon: "checkCircle", count: "queue" },
      { href: "#/orders", label: "Orders", icon: "list" },
      { href: "#/stock", label: "Stock", icon: "box" },
      { href: "#/guide", label: "Demo guide", icon: "help" },
    ],
    hqStaff: [
      { href: "#/dashboard", label: "Dashboard", icon: "home" },
      { href: "#/approvals", label: "Approvals", icon: "checkCircle", count: "queue" },
      { href: "#/orders", label: "Orders", icon: "list" },
      { href: "#/receiving", label: "Receiving", icon: "inbox" },
      { href: "#/stock", label: "Stock", icon: "box" },
      { href: "#/reports", label: "Reports", icon: "chart" },
      { href: "#/guide", label: "Demo guide", icon: "help" },
    ],
    hqApprover: [
      { href: "#/dashboard", label: "Dashboard", icon: "home" },
      { href: "#/approvals", label: "Approvals", icon: "checkCircle", count: "queue" },
      { href: "#/supplier-orders", label: "Supplier orders", icon: "cart", count: "toSend" },
      { href: "#/orders", label: "Orders", icon: "list" },
      { href: "#/receiving", label: "Receiving", icon: "inbox" },
      { href: "#/stock", label: "Stock", icon: "box" },
      { href: "#/reports", label: "Reports", icon: "chart" },
      { href: "#/settings", label: "Settings", icon: "settings" },
      { href: "#/guide", label: "Demo guide", icon: "help" },
    ],
  };

  function parseHash() {
    const raw = (window.location.hash || "").replace(/^#\/?/, "");
    const parts = raw.split("?");
    const query = {};
    (parts[1] || "").split("&").filter(Boolean).forEach(function (pair) {
      const bits = pair.split("=");
      query[decodeURIComponent(bits[0])] = decodeURIComponent(bits[1] || "");
    });
    return { path: parts[0], query: query };
  }

  function match(path) {
    const segments = path.split("/").filter(Boolean);
    for (let i = 0; i < routes.length; i += 1) {
      const patternSegments = routes[i].pattern.split("/");
      if (patternSegments.length !== segments.length) {
        continue;
      }
      const params = {};
      const ok = patternSegments.every(function (segment, index) {
        if (segment.indexOf(":") === 0) {
          params[segment.slice(1)] = decodeURIComponent(segments[index]);
          return true;
        }
        return segment === segments[index];
      });
      if (ok) {
        return { route: routes[i], params: params };
      }
    }
    return null;
  }

  function navCount(kind, session) {
    const store = App.store;
    if (kind === "queue") {
      return store.queueFor(session).length;
    }
    if (kind === "receiving") {
      return store.ordersWithStatus(["sent"], session.outletId).length;
    }
    if (kind === "toSend") {
      return store.ordersWithStatus(["approved"]).length;
    }
    return 0;
  }

  function navLinks(session, currentPath) {
    return (navByRole[session.role] || []).map(function (entry) {
      const target = entry.href.slice(2);
      const active = currentPath === target || (target !== "orders" && currentPath.indexOf(target + "/") === 0) ||
        (target === "orders" && /^orders\/(?!new)/.test(currentPath));
      const count = entry.count ? navCount(entry.count, session) : 0;
      return h("a", { class: "nav-link" + (active ? " is-active" : ""), href: entry.href, "aria-current": active ? "page" : null },
        ui.icon(entry.icon), h("span", null, entry.label), count ? h("span", { class: "nav-count" }, count) : null);
    });
  }

  function roleSelect(session) {
    const select = h("select", { class: "select", "aria-label": "Switch demo role", onChange: function () {
      App.store.switchRole(select.value);
      ui.toast("Now viewing as " + App.roles[select.value].title, "user");
      if (window.location.hash === "#/dashboard") {
        render();
      } else {
        window.location.hash = "#/dashboard";
      }
    } }, Object.keys(App.roles).map(function (role) {
      return h("option", { value: role, selected: role === session.role }, "Role: " + App.roles[role].title);
    }));
    return select;
  }

  function outletSelect(session) {
    const store = App.store;
    const isHq = store.isHq();
    const current = isHq ? (session.hqOutletFilter || "") : session.outletId;
    const select = h("select", { class: "select", "aria-label": isHq ? "Show outlet" : "Your outlet", onChange: function () {
      if (isHq) {
        session.hqOutletFilter = select.value;
        store.save();
      } else {
        store.switchOutlet(select.value);
      }
      render();
    } },
    isHq ? h("option", { value: "", selected: !current }, "All 16 outlets") : null,
    store.state.outlets.map(function (outlet) {
      return h("option", { value: outlet.id, selected: outlet.id === current }, outlet.name + " - " + outlet.area);
    }));
    return select;
  }

  function topbar(session) {
    const noticeCount = App.notices ? App.notices.unreadCount(session) : 0;
    return h("header", { class: "topbar" },
      h("div", { class: "topbar-mobile-brand" }, h("img", { src: "assets/logo-mark.svg", alt: "" }), h("span", null, "Sajian Nusantara")),
      h("div", { class: "greeting" },
        h("h1", null, ui.format.greeting() + ", " + session.name),
        h("p", null, ui.format.longDate() + " · " + App.roles[session.role].title + (App.store.isHq() ? " · Head office" : " · " + App.store.outletLabel(session.outletId)))),
      h("div", { class: "topbar-tools" },
        outletSelect(session),
        roleSelect(session),
        h("a", { class: "icon-button", href: "#/notifications", "aria-label": "Notifications (" + noticeCount + ")" },
          ui.icon("bell"), noticeCount ? h("span", { class: "count-badge" }, noticeCount) : null),
        h("button", { class: "icon-button", type: "button", "aria-label": "Sign out", title: "Sign out", onClick: function () {
          App.store.signOut();
          window.location.hash = "#/login";
        } }, ui.icon("logout"))));
  }

  function shell(session, path, content) {
    return h("div", { class: "app-shell" },
      h("aside", { class: "sidebar" },
        h("a", { class: "brand", href: "#/dashboard" }, h("img", { src: "assets/logo-mark.svg", alt: "" }), h("span", { class: "brand-name" }, "Sajian", h("br"), "Nusantara")),
        h("nav", { class: "sidebar-nav", "aria-label": "Main" }, navLinks(session, path)),
        h("div", { class: "sidebar-footer" },
          h("p", null, "Demo - data stays in this browser."),
          h("button", { class: "btn btn-saffron btn-small", type: "button", onClick: App.resetDemo }, ui.icon("refresh"), "Reset demo"))),
      h("div", { class: "main" },
        topbar(session),
        h("main", { id: "page" }, content)),
      h("nav", { class: "bottom-nav", "aria-label": "Main" }, navLinks(session, path)));
  }

  function notAllowed() {
    return ui.card("This page is for another role", h("p", null, "Switch the role at the top of the page to open it."));
  }

  function notBuilt(name) {
    return ui.card("Coming soon", h("p", { class: "muted" }, "The " + name + " page is part of a later step of this mockup."));
  }

  function render() {
    const store = App.store;
    const root = document.getElementById("app");
    const session = store.session();
    const location = parseHash();

    if (!session || location.path === "login") {
      if (session && location.path === "login") {
        store.signOut();
      }
      root.replaceChildren(App.views.login());
      document.title = "Sign in - Sajian Nusantara";
      return;
    }

    const found = match(location.path);
    if (!found) {
      window.location.replace("#/dashboard");
      return;
    }

    let content;
    if (found.route.roles.indexOf(session.role) === -1) {
      content = notAllowed();
    } else if (App.views[found.route.view]) {
      content = App.views[found.route.view](found.params, location.query);
    } else {
      content = notBuilt(found.route.view);
    }
    root.replaceChildren(shell(session, location.path, content));
    const heading = root.querySelector(".page-title");
    document.title = (heading ? heading.textContent + " - " : "") + "Sajian Nusantara";
    window.scrollTo(0, 0);
  }

  App.resetDemo = function resetDemo() {
    ui.confirmAction("Reset the demo?", "Every order, stock count and setting goes back to how the demo started. Changes you made in this browser are cleared.", "Reset demo", function () {
      App.store.reset();
      ui.toast("The demo is back to its starting data.", "refresh");
      render();
    });
  };

  App.router = {
    start: function start() {
      window.addEventListener("hashchange", render);
      if (!window.location.hash) {
        window.location.replace(App.store.session() ? "#/dashboard" : "#/login");
      }
      render();
    },
    render: render,
    go: function go(hash) {
      if (window.location.hash === hash) {
        render();
      } else {
        window.location.hash = hash;
      }
    },
  };
})(window.App);
