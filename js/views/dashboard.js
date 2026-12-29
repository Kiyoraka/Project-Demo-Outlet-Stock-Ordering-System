// Sajian Nusantara - the dashboards (R3, R4), laid out as the chosen design: the action banner first,
// four status cards in a 2 x 2 grid beside the stock balance, then the day's receiving differences or recent orders.

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;
  const format = ui.format;
  const keyItems = ["rice", "sugar", "cooking-oil", "chicken"];
  const tones = ["", "saffron", "", "saffron"];

  function stockBars(outletId) {
    const store = App.store;
    return ui.barList(keyItems.map(function (itemId, index) {
      const item = store.item(itemId);
      const value = outletId ? store.balance(outletId, itemId) : store.totalBalance(itemId);
      const limit = store.limitFor(itemId, outletId || null);
      const max = outletId && limit ? limit.max : null;
      return {
        label: item.name,
        value: value,
        max: max || undefined,
        valueText: format.qty(value, item.unit) + (max ? " of " + max : ""),
        tone: tones[index],
      };
    }));
  }

  // ---------- HQ ----------

  function hqDashboard(session) {
    const store = App.store;
    const outletId = session.hqOutletFilter || "";
    const inScope = function (order) { return !outletId || order.outletId === outletId; };
    const waiting = store.ordersWithStatus(["waitingHqStaff", "waitingApprover"]).filter(inScope);
    const queue = store.queueFor(session).filter(inScope);
    const shortToday = store.shortToday().filter(inScope);
    const missing = store.missingLogOutlets().filter(function (outlet) { return !outletId || outlet.id === outletId; });
    const overLimit = waiting.reduce(function (sum, order) { return sum + store.overLimitLines(order).length; }, 0);
    const toSend = store.ordersWithStatus(["approved"]).filter(inScope);
    const today = App.dateKey();
    const differences = store.differenceRows(store.ordersWithStatus(["received", "shortReceived"]).filter(function (order) {
      return inScope(order) && App.dateKey(order.receiving.at) === today;
    }));

    let banner;
    if (queue.length) {
      banner = ui.actionBanner(format.count(queue.length, "order") + " waiting for your approval" + (overLimit ? ", some over their limit." : "."), "Review " + format.count(queue.length, "order"), "#/approvals");
    } else if (session.role === "hqApprover" && toSend.length) {
      banner = ui.actionBanner(format.count(toSend.length, "approved order") + " ready to send to the suppliers.", "Send supplier orders", "#/supplier-orders");
    } else {
      banner = ui.actionBanner("Nothing waiting for you. Everything is moving.", "View reports", "#/reports", { calm: true });
    }

    return h("div", null,
      h("h1", { class: "page-title visually-hidden" }, "Dashboard"),
      banner,
      h("div", { class: "dash-grid" },
        h("div", { class: "stat-grid" },
          ui.statCard("Waiting approval", waiting.length, "#/approvals"),
          ui.statCard("Short deliveries today", shortToday.length, "#/receiving", { danger: shortToday.length > 0 }),
          ui.statCard("Missing daily log", missing.length, "#/stock", { danger: missing.length > 0 }),
          ui.statCard("Over limit", overLimit, "#/approvals", { danger: overLimit > 0 })),
        ui.card("Stock balance", h("div", null,
          h("p", { class: "muted", style: "margin-top: -8px;" }, outletId ? store.outletLabel(outletId) : "All 16 outlets combined"),
          stockBars(outletId)))),
      ui.card("Received differences today", ui.dataTable([
        { label: "Outlet", render: function (row) { return store.outletLabel(row.order.outletId); } },
        { label: "Item", render: function (row) { return row.item.name; } },
        { label: "Ordered", num: true, render: function (row) { return format.qty(row.line.current, row.item.unit); } },
        { label: "Received", num: true, render: function (row) { return h("span", { class: "text-red" }, format.qty(row.line.received, row.item.unit)); } },
        { label: "Reason", render: function (row) { return row.line.shortReason || "-"; } },
      ], differences, { empty: "No differences today - every delivery matched.", onRowClick: function (row) { App.router.go("#/orders/" + row.order.id); } })));
  }

  // ---------- Outlet ----------

  function outletDashboard(session) {
    const store = App.store;
    const outletId = session.outletId;
    const mine = store.state.orders.filter(function (order) { return order.outletId === outletId; });
    const inProgress = mine.filter(function (order) { return ["waitingManager", "waitingHqStaff", "waitingApprover", "approved"].indexOf(order.status) !== -1; });
    const toConfirm = mine.filter(function (order) { return order.status === "sent"; });
    const logged = store.loggedToday(outletId);
    const people = store.peopleRecord(outletId, App.dateKey());
    const low = store.runningLow(outletId);
    const returned = mine.filter(function (order) { return order.status === "draft" && order.returnReason; });
    const queue = store.queueFor(session);
    const recent = mine.filter(function (order) { return order.status !== "draft" || session.role === "storeKeeper"; })
      .sort(function (a, b) { return b.createdAt.localeCompare(a.createdAt); }).slice(0, 6);

    let banner;
    if (session.role === "outletManager") {
      banner = queue.length
        ? ui.actionBanner(format.count(queue.length, "order") + " from your Store Keeper waiting for your check.", "Review " + format.count(queue.length, "order"), "#/approvals")
        : (people
          ? ui.actionBanner("No orders waiting for your check.", "View stock", "#/stock", { calm: true })
          : ui.actionBanner("Today's people are not keyed in yet. The Chef cooks for them.", "Key in people", "#/people"));
    } else if (toConfirm.length) {
      banner = ui.actionBanner("A delivery has arrived? Confirm what you received for " + toConfirm[0].id + ".", "Confirm delivery", "#/receiving/" + toConfirm[0].id);
    } else if (returned.length) {
      banner = ui.actionBanner("Order " + returned[0].id + " was returned: \"" + returned[0].returnReason + "\"", "Fix the order", "#/orders/" + returned[0].id + "/edit");
    } else {
      banner = ui.actionBanner("All caught up. Need stock?", "New order", "#/orders/new", { calm: true });
    }

    const openLines = inProgress.reduce(function (sum, order) { return sum + store.overLimitLines(order).length; }, 0);

    return h("div", null,
      h("h1", { class: "page-title visually-hidden" }, "Dashboard"),
      banner,
      h("div", { class: "dash-grid" },
        h("div", { class: "stat-grid" },
          session.role === "outletManager"
            ? ui.statCard("Waiting my check", queue.length, "#/approvals", { danger: false })
            : ui.statCard("Orders in progress", inProgress.length, "#/orders?status=waiting"),
          ui.statCard("Deliveries to confirm", toConfirm.length, session.role === "storeKeeper" ? "#/receiving" : "#/orders?status=sent", { danger: toConfirm.length > 0 }),
          session.role === "outletManager"
            ? ui.statCard("Chef's usage today", logged ? "Done" : "Not yet", "#/stock", { danger: !logged, good: logged })
            : ui.statCard("Items running low", low.length, "#/stock", { danger: low.length > 0 }),
          ui.statCard("Over limit items", openLines, "#/orders?status=waiting", { danger: openLines > 0 })),
        ui.card("Stock balance", h("div", null,
          h("p", { class: "muted", style: "margin-top: -8px;" }, store.outletLabel(outletId) + " · bar shows the limit"),
          stockBars(outletId)))),
      ui.card("Recent orders", ui.dataTable([
        { label: "Order", render: function (order) { return h("strong", null, order.id); } },
        { label: "Supplier", render: function (order) { return store.supplier(order.supplierId).label; } },
        { label: "Date", render: function (order) { return format.date(order.createdAt); } },
        { label: "Total", num: true, render: function (order) { return format.money(App.orderVisibleTotal(order, session.role)); } },
        { label: "Status", render: function (order) { return ui.badge(order.status); } },
      ], recent, { empty: "No orders yet.", onRowClick: function (order) { App.router.go("#/orders/" + order.id); } })));
  }

  // ---------- Chef: quantities only, never money ----------

  function chefDashboard(session) {
    const store = App.store;
    const outletId = session.outletId;
    const today = App.dateKey();
    const logged = store.loggedToday(outletId);
    const people = App.finance.peopleToCook(store.peopleRecord(outletId, today));
    const week = store.recentLogs(outletId, today);
    const last = store.lastLogBefore(outletId, today);
    const low = store.runningLow(outletId);
    const log = store.usageLog(outletId, today) || last;

    return h("div", null,
      h("h1", { class: "page-title visually-hidden" }, "Dashboard"),
      logged
        ? ui.actionBanner("Today's usage is saved. Anything to change?", "Open today's usage", "#/usage", { calm: true })
        : ui.actionBanner("Today's usage is not logged yet.", "Log usage", "#/usage"),
      h("div", { class: "dash-grid" },
        h("div", { class: "stat-grid" },
          ui.statCard("Today's usage", logged ? "Done" : "Not yet", "#/usage", { danger: !logged, good: logged, buttonLabel: logged ? "Open" : "Log" }),
          ui.statCard("People to cook for", people === null ? "Not set" : people),
          ui.statCard("Days logged, last 7", week.length + " of 7", null, { danger: week.length < 7 }),
          ui.statCard("Items running low", low.length, "#/stock", { danger: low.length > 0 })),
        ui.card("Running low", low.length ? h("ul", { class: "low-list" }, low.slice(0, 6).map(function (row) {
          return h("li", null, h("strong", null, row.item.name), h("span", null, format.qty(row.balance, row.item.unit) + " left"),
            h("span", { class: "muted" }, row.daysLeft < 1 ? "Less than a day at the usual pace" : "About a day at the usual pace"));
        })) : h("p", { class: "muted" }, "Everything has at least two days left."))),
      log ? ui.card(logged ? "Used today" : "Used on " + format.date(log.date + "T12:00:00"), ui.dataTable([
        { label: "Item", render: function (entry) { return h("strong", null, store.item(entry.itemId).name); } },
        { label: "Used", num: true, render: function (entry) { return format.qty(entry.qty, store.item(entry.itemId).unit); } },
        { label: "In stock now", num: true, render: function (entry) { return format.qty(store.balance(outletId, entry.itemId), store.item(entry.itemId).unit); } },
      ], log.entries)) : null);
  }

  App.views.dashboard = function dashboard(params, query) {
    const store = App.store;
    const session = store.session();
    if (session.role === "finance") {
      return App.views.finance(params, query);
    }
    if (session.role === "chef") {
      return chefDashboard(session);
    }
    return store.isHq() ? hqDashboard(session) : outletDashboard(session);
  };
})(window.App);
