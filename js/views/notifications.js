// Sajian Nusantara - notices (in-app, and by email in the real system): orders waiting for approval, orders over the
// limit, short or unconfirmed deliveries and missing daily logs. They are worked out from the demo's state each time.

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;
  const format = ui.format;

  function notice(id, title, detail, href, iconName, red) {
    return { id: id, title: title, detail: detail, href: href, icon: iconName, red: Boolean(red) };
  }

  function listFor(session) {
    const store = App.store;
    const today = App.dateKey();
    const list = [];
    if (!session) {
      return list;
    }
    if (session.role === "storeKeeper") {
      store.ordersWithStatus(["sent"], session.outletId).forEach(function (order) {
        list.push(notice("deliver-" + order.id, "Delivery to confirm: " + order.id, "From " + store.supplier(order.supplierId).name + ". Key in what arrived.", "#/receiving/" + order.id, "inbox"));
      });
      store.ordersWithStatus(["draft"], session.outletId).filter(function (order) { return order.returnReason; }).forEach(function (order) {
        list.push(notice("returned-" + order.id + "-" + order.history.length, "Order " + order.id + " was returned", "\"" + order.returnReason + "\"", "#/orders/" + order.id, "undo", true));
      });
      store.ordersWithStatus(["approved", "sent"], session.outletId).filter(function (order) { return App.dateKey(order.history.length ? order.history[order.history.length - 1].at : order.createdAt) === today; }).forEach(function (order) {
        list.push(notice("approved-" + order.id, "Order " + order.id + " approved", "See the approved quantities.", "#/orders/" + order.id, "checkCircle"));
      });
    }
    if (session.role === "outletManager") {
      store.queueFor(session).forEach(function (order) {
        list.push(notice("review-" + order.id + "-" + order.history.length, "Order " + order.id + " waiting for your check", "From your Store Keeper · " + format.money(store.orderTotal(order)), "#/orders/" + order.id, "clipboard"));
      });
      if (!store.loggedToday(session.outletId)) {
        list.push(notice("log-" + today + "-" + session.outletId, "Today's usage is not logged", "Remind your Chef.", "#/stock", "book", true));
      }
      if (!store.peopleRecord(session.outletId, today)) {
        list.push(notice("people-" + today + "-" + session.outletId, "Today's people are not keyed in", "The Chef cooks for them, and sales are worked out from them.", "#/people", "user", true));
      }
    }
    if (session.role === "chef") {
      if (!store.loggedToday(session.outletId)) {
        list.push(notice("log-" + today + "-" + session.outletId, "Today's usage is not logged", "HQ can see outlets that have not logged yet.", "#/usage", "book", true));
      }
      store.runningLow(session.outletId).forEach(function (row) {
        list.push(notice("low-" + today + "-" + row.item.id, row.item.name + " is running low", format.qty(row.balance, row.item.unit) + " left. Tell your Store Keeper.", "#/stock", "alert"));
      });
    }
    if (session.role === "finance") {
      const target = store.state.settings.targets.costPercent;
      const report = App.finance.month(App.finance.openingMonth(), "");
      const streak = App.finance.overStreak(report.days, target);
      if (streak >= 2) {
        list.push(notice("over-" + today, "Cost over " + target + "% for " + streak + " days in a row", "All outlets together. Open the daily P&L to see which days.", "#/daily-pl", "alert", true));
      }
      report.total.missing.filter(function (row) { return row.date < today; }).forEach(function (row) {
        list.push(notice("hole-" + row.outletId + row.date, store.outletLabel(row.outletId) + " is missing a day", format.date(row.date + "T12:00:00") + " is left out of the P&L until HQ completes it.", "#/daily-pl", "book", true));
      });
      return list;
    }
    if (store.isHq()) {
      store.queueFor(session).forEach(function (order) {
        const over = store.overLimitLines(order).length;
        list.push(notice("queue-" + order.id + "-" + order.status, "Order " + order.id + " waiting for your approval", store.outletLabel(order.outletId) + (over ? " · " + format.count(over, "item") + " over the limit" : ""), "#/orders/" + order.id, over ? "alert" : "checkCircle", over > 0));
      });
      store.shortToday().forEach(function (order) {
        list.push(notice("short-" + order.id, "Short delivery at " + store.outlet(order.outletId).name, order.id + " · " + store.supplier(order.supplierId).name, "#/receiving", "truck", true));
      });
      const missing = store.missingLogOutlets();
      if (missing.length) {
        list.push(notice("missing-" + today + "-" + missing.length, format.count(missing.length, "outlet") + " without today's usage", missing.map(function (outlet) { return outlet.name; }).join(", "), "#/stock", "book", true));
      }
      if (session.role === "hqApprover") {
        const toSend = store.ordersWithStatus(["approved"]);
        if (toSend.length) {
          list.push(notice("send-" + today + "-" + toSend.length, format.count(toSend.length, "approved order") + " ready for the suppliers", "Cut-off at " + store.state.settings.cutOffTime, "#/supplier-orders", "send"));
        }
        store.state.sendLog.filter(function (row) { return row.status === "failed"; }).forEach(function (row) {
          list.push(notice("failed-" + row.id, "Email to " + store.supplier(row.supplierId).name + " failed", "Resend it from Supplier orders.", "#/supplier-orders", "mail", true));
        });
      }
    }
    return list;
  }

  App.notices = {
    list: listFor,
    unreadCount: function unreadCount(session) {
      const read = App.store.state.readNotices || [];
      return listFor(session).filter(function (entry) { return read.indexOf(entry.id) === -1; }).length;
    },
  };

  function markRead(ids) {
    const state = App.store.state;
    state.readNotices = (state.readNotices || []).concat(ids.filter(function (id) { return state.readNotices.indexOf(id) === -1; }));
    App.store.save();
  }

  App.views.notifications = function notifications() {
    const store = App.store;
    const session = store.session();
    const list = listFor(session);
    const read = store.state.readNotices || [];
    const unread = list.filter(function (entry) { return read.indexOf(entry.id) === -1; });

    return h("div", { class: "stack" },
      h("h1", { class: "page-title" }, "Notifications"),
      unread.length
        ? ui.actionBanner(format.count(unread.length, "new notice") + " for you. In the real system each one is also sent by email.", "Mark all as read", null, { onClick: function () {
          markRead(list.map(function (entry) { return entry.id; }));
          ui.toast("All notices marked as read.");
          App.router.render();
        } })
        : ui.actionBanner("You are up to date.", null, null, { calm: true }),
      list.length ? h("ul", { class: "notice-list" }, list.map(function (entry) {
        const isNew = read.indexOf(entry.id) === -1;
        return h("li", { class: "notice" + (entry.red ? " is-red" : "") },
          h("span", { class: "notice-icon" }, ui.icon(entry.icon)),
          h("span", { class: "notice-text" },
            h("strong", null, entry.title, isNew ? [" ", h("span", { class: "badge badge-waiting" }, "New")] : null),
            h("span", null, entry.detail),
            h("span", { class: "notice-email" }, ui.icon("mail"), "Also sent by email")),
          h("a", { class: "btn btn-small " + (entry.red ? "btn-danger" : "btn-outline"), href: entry.href, onClick: function () { markRead([entry.id]); } }, "Open"));
      })) : h("div", { class: "empty-state" }, "No notices right now."));
  };
})(window.App);
