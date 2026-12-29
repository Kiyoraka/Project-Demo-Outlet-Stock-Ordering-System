// Sajian Nusantara - pages by address (#/dashboard, #/orders/ON-0142, ...), who may open them, and the shell around them.

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;
  const ALL = ["storeKeeper", "outletManager", "chef", "hqStaff", "hqApprover", "finance"];
  const ORDERING = ["storeKeeper", "outletManager", "hqStaff", "hqApprover"];
  const HQ = ["hqStaff", "hqApprover"];
  const MONEY = ["hqStaff", "hqApprover", "finance"];

  // pattern -> view; roles who may open it
  const routes = [
    { pattern: "dashboard", view: "dashboard", roles: ALL },
    { pattern: "orders/new", view: "orderForm", roles: ["storeKeeper"] },
    { pattern: "orders/:id/edit", view: "orderForm", roles: ["storeKeeper"] },
    { pattern: "orders/:id", view: "orderDetail", roles: ORDERING },
    { pattern: "orders", view: "orders", roles: ORDERING },
    { pattern: "approvals", view: "approvals", roles: ["outletManager", "hqStaff", "hqApprover"] },
    { pattern: "receiving/:id", view: "receivingForm", roles: ["storeKeeper"] },
    { pattern: "receiving", view: "receiving", roles: ["storeKeeper", "hqStaff", "hqApprover"] },
    { pattern: "stock", view: "stock", roles: ORDERING.concat(["chef"]) },
    { pattern: "usage", view: "usage", roles: ["chef"].concat(HQ) },
    { pattern: "people", view: "people", roles: ["outletManager"].concat(HQ) },
    { pattern: "finance", view: "finance", roles: MONEY },
    { pattern: "daily-pl", view: "profitLoss", roles: MONEY },
    { pattern: "sales-lines", view: "salesLines", roles: MONEY },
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
      { href: "#/people", label: "People served", icon: "user" },
      { href: "#/orders", label: "Orders", icon: "list" },
      { href: "#/stock", label: "Stock", icon: "box" },
      { href: "#/guide", label: "Demo guide", icon: "help" },
    ],
    chef: [
      { href: "#/dashboard", label: "Dashboard", icon: "home" },
      { href: "#/usage", label: "Today's usage", icon: "clipboard" },
      { href: "#/stock", label: "Stock", icon: "box" },
      { href: "#/guide", label: "Demo guide", icon: "help" },
    ],
    finance: [
      { href: "#/dashboard", label: "Dashboard", icon: "home" },
      { href: "#/daily-pl", label: "Daily P&L", icon: "book" },
      { href: "#/sales-lines", label: "Sales lines", icon: "edit" },
      { href: "#/guide", label: "Demo guide", icon: "help" },
    ],
    hqStaff: [
      { href: "#/dashboard", label: "Dashboard", icon: "home" },
      { href: "#/approvals", label: "Approvals", icon: "checkCircle", count: "queue" },
      { href: "#/orders", label: "Orders", icon: "list" },
      { href: "#/receiving", label: "Receiving", icon: "inbox" },
      { href: "#/stock", label: "Stock", icon: "box" },
      { href: "#/finance", label: "Finance", icon: "book" },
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
      { href: "#/finance", label: "Finance", icon: "book" },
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

  // One-word labels for the phone's bottom bar
  const shortLabels = { "Dashboard": "Home", "New order": "New", "My orders": "Orders", "Review orders": "Review", "Supplier orders": "Suppliers", "People served": "People", "Today's usage": "Usage", "Daily P&L": "P&L", "Sales lines": "Lines", "Demo guide": "Guide" };
  const BOTTOM_TABS = 4;

  function isActive(entry, currentPath) {
    const target = entry.href.slice(2);
    return currentPath === target || (target !== "orders" && currentPath.indexOf(target + "/") === 0) ||
      (target === "orders" && /^orders\/(?!new)/.test(currentPath));
  }

  function navLink(entry, session, currentPath, short) {
    const active = isActive(entry, currentPath);
    const count = entry.count ? navCount(entry.count, session) : 0;
    return h("a", { class: "nav-link" + (active ? " is-active" : ""), href: entry.href, "aria-current": active ? "page" : null },
      ui.icon(entry.icon), h("span", { class: "nav-label" }, short ? (shortLabels[entry.label] || entry.label) : entry.label),
      count ? h("span", { class: "nav-count" }, count) : null);
  }

  function navLinks(session, currentPath) {
    return (navByRole[session.role] || []).map(function (entry) { return navLink(entry, session, currentPath, false); });
  }

  // The phone's bar: up to five equal tabs; with more pages, the first four and a More sheet for the rest.
  function bottomNav(session, currentPath) {
    const entries = navByRole[session.role] || [];
    if (entries.length <= BOTTOM_TABS + 1) {
      return entries.map(function (entry) { return navLink(entry, session, currentPath, true); });
    }
    const main = entries.slice(0, BOTTOM_TABS);
    const rest = entries.slice(BOTTOM_TABS);
    const restActive = rest.some(function (entry) { return isActive(entry, currentPath); });
    const restCount = rest.reduce(function (sum, entry) { return sum + (entry.count ? navCount(entry.count, session) : 0); }, 0);
    const moreButton = h("button", { class: "nav-link" + (restActive ? " is-active" : ""), type: "button", "aria-haspopup": "dialog", onClick: function () {
      openMoreSheet(session, currentPath, rest);
    } }, ui.icon("list"), h("span", { class: "nav-label" }, "More"), restCount ? h("span", { class: "nav-count" }, restCount) : null);
    return main.map(function (entry) { return navLink(entry, session, currentPath, true); }).concat([moreButton]);
  }

  function openMoreSheet(session, currentPath, entries) {
    const links = entries.map(function (entry) {
      const link = navLink(entry, session, currentPath, false);
      link.className = "sheet-link" + (isActive(entry, currentPath) ? " is-active" : "");
      link.addEventListener("click", ui.closeModal);
      return link;
    });
    ui.openModal("More", h("nav", { class: "sheet-links", "aria-label": "More pages" },
      links,
      h("button", { class: "sheet-link", type: "button", onClick: function () {
        ui.closeModal();
        App.resetDemo();
      } }, ui.icon("refresh"), h("span", { class: "nav-label" }, "Reset demo")),
      h("button", { class: "sheet-link", type: "button", onClick: signOut }, ui.icon("logout"), h("span", { class: "nav-label" }, "Sign out"))));
  }

  function signOut() {
    ui.closeModal();
    App.store.signOut();
    window.location.hash = "#/login";
  }

  function iconButtons(session, className) {
    const noticeCount = App.notices ? App.notices.unreadCount(session) : 0;
    return h("div", { class: className },
      h("a", { class: "icon-button", href: "#/notifications", "aria-label": "Notifications (" + noticeCount + ")" },
        ui.icon("bell"), noticeCount ? h("span", { class: "count-badge" }, noticeCount) : null),
      h("button", { class: "icon-button", type: "button", "aria-label": "Sign out", title: "Sign out", onClick: signOut }, ui.icon("logout")));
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
    return h("header", { class: "topbar" },
      h("div", { class: "topbar-mobile-brand" },
        h("img", { src: "assets/logo-mark.svg", alt: "" }), h("span", null, "Sajian Nusantara"),
        iconButtons(session, "topbar-icons")),
      h("div", { class: "greeting" },
        h("h1", null, ui.format.greeting() + ", " + session.name),
        h("p", null, ui.format.longDate() + " · " + App.roles[session.role].title + (App.store.isHq() ? " · Head office" : " · " + App.store.outletLabel(session.outletId)))),
      h("div", { class: "topbar-tools" },
        outletSelect(session),
        roleSelect(session),
        iconButtons(session, "topbar-icons desktop-only")));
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
      h("nav", { class: "bottom-nav", "aria-label": "Main" }, bottomNav(session, path)));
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
