// Sajian Nusantara - the order list and one order's page. What each role sees follows the minutes:
// the outlet sees what it sent and, once final, the approved quantity; reasons and history are for HQ only (R7).

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;
  const format = ui.format;

  const statusFilters = [
    { value: "", label: "All orders" },
    { value: "draft", label: "Drafts", statuses: ["draft"] },
    { value: "waiting", label: "Waiting approval", statuses: ["waitingManager", "waitingHqStaff", "waitingApprover"] },
    { value: "approved", label: "Approved, not sent", statuses: ["approved"] },
    { value: "sent", label: "Sent to supplier", statuses: ["sent"] },
    { value: "received", label: "Received", statuses: ["received", "shortReceived"] },
  ];

  function visibleTotal(order, role) {
    const store = App.store;
    return order.lines.reduce(function (sum, line) {
      const item = store.item(line.itemId);
      return sum + store.visibleQty(order, line, role) * item.price;
    }, 0);
  }

  App.orderVisibleTotal = visibleTotal;

  App.views.orders = function orders(params, query) {
    const store = App.store;
    const session = store.session();
    const isHq = store.isHq();
    const filterValue = query.status || "";
    const filter = statusFilters.find(function (entry) { return entry.value === filterValue; }) || statusFilters[0];
    let list = store.visibleOrders();
    if (filter.statuses) {
      list = list.filter(function (order) { return filter.statuses.indexOf(order.status) !== -1; });
    }
    if (isHq && session.hqOutletFilter) {
      list = list.filter(function (order) { return order.outletId === session.hqOutletFilter; });
    }

    const statusSelect = h("select", { class: "select", id: "status-filter", onChange: function () {
      App.router.go("#/orders" + (statusSelect.value ? "?status=" + statusSelect.value : ""));
    } }, statusFilters.map(function (entry) {
      return h("option", { value: entry.value, selected: entry.value === filter.value }, entry.label);
    }));

    const columns = [
      { label: "Order", render: function (order) { return h("strong", null, order.id); } },
      isHq ? { label: "Outlet", render: function (order) { return store.outletLabel(order.outletId); } } : null,
      { label: "Supplier", render: function (order) { return store.supplier(order.supplierId).label; } },
      { label: "Date", render: function (order) { return format.date(order.createdAt); } },
      { label: "Items", num: true, render: function (order) { return order.lines.length; } },
      { label: "Total", num: true, render: function (order) { return format.money(visibleTotal(order, session.role)); } },
      { label: "Status", render: function (order) {
        const over = isHq && ["waitingHqStaff", "waitingApprover"].indexOf(order.status) !== -1 && store.overLimitLines(order).length;
        return h("span", { class: "button-row" }, ui.badge(order.status), over ? h("span", { class: "badge badge-red" }, "Over limit") : null);
      } },
    ].filter(Boolean);

    const banner = session.role === "storeKeeper"
      ? ui.actionBanner("Need stock? Start a new order - it goes to your Outlet Manager first.", "New order", "#/orders/new")
      : ui.actionBanner(format.count(store.queueFor(session).length, "order") + " waiting for your review.", "Review orders", "#/approvals", { calm: !store.queueFor(session).length });

    return h("div", null,
      h("h1", { class: "page-title" }, session.role === "storeKeeper" ? "My orders" : "Orders"),
      banner,
      ui.card(null, h("div", null,
        h("div", { class: "filters" },
          h("div", { class: "field" }, h("label", { class: "field-label", for: "status-filter" }, "Show"), statusSelect),
          h("p", { class: "muted" }, format.count(list.length, "order") +(isHq && session.hqOutletFilter ? " at " + store.outletLabel(session.hqOutletFilter) : ""))),
        ui.dataTable(columns, list.slice(0, 60), {
          empty: "No orders here yet.",
          onRowClick: function (order) { App.router.go("#/orders/" + order.id); },
        }),
        list.length > 60 ? h("p", { class: "muted" }, "Showing the 60 most recent orders.") : null)));
  };

  // ---------- One order ----------

  const stepNames = ["Store Keeper", "Outlet Manager", "HQ Staff", "HQ Approver", "Supplier", "Received"];

  function steps(order) {
    const current = App.statuses[order.status].step;
    return h("ol", { class: "steps", "aria-label": "Order progress" }, stepNames.map(function (name, index) {
      const stepNumber = index + 1;
      let state = "";
      if (order.status === "draft") {
        state = index === 0 ? "is-current" : "";
      } else if (stepNumber <= current) {
        state = "is-done";
      } else if (stepNumber === current + 1) {
        state = "is-current";
      }
      if (order.status === "received" || order.status === "shortReceived") {
        state = "is-done";
      }
      return h("li", { class: state }, state === "is-done" ? ui.icon("check") : null, name);
    }));
  }

  function linesCard(order, session) {
    const store = App.store;
    const isHq = store.isHq();
    const final = ["approved", "sent", "received", "shortReceived"].indexOf(order.status) !== -1;
    const received = order.status === "received" || order.status === "shortReceived";
    const columns = [
      { label: "Item", render: function (line) {
        const item = store.item(line.itemId);
        return h("span", null, h("strong", null, item.name), item.hot ? [" ", h("span", { class: "badge badge-hot" }, "HOT")] : null);
      } },
    ];
    if (isHq) {
      columns.push({ label: "Asked", num: true, render: function (line) { return format.number(line.requested); } });
      columns.push({ label: final ? "Approved" : "Now", num: true, render: function (line) {
        return h("strong", { class: line.current !== line.requested ? "text-red" : null }, format.number(line.current));
      } });
    } else {
      columns.push({ label: final ? "Approved" : "Quantity", num: true, render: function (line) { return h("strong", null, format.number(store.visibleQty(order, line, session.role))); } });
    }
    columns.push({ label: "Unit", render: function (line) { return store.item(line.itemId).unit; } });
    if (received) {
      columns.push({ label: "Received", num: true, render: function (line) {
        return h("strong", { class: line.received < line.current ? "text-red" : "text-green" }, format.number(line.received));
      } });
    }
    columns.push({ label: "Line total", num: true, render: function (line) {
      return format.money(store.visibleQty(order, line, session.role) * store.item(line.itemId).price);
    } });

    const overIds = isHq && !final ? store.overLimitLines(order).map(function (line) { return line.itemId; }) : [];
    return ui.card("Items", h("div", null,
      ui.dataTable(columns, order.lines, { rowClass: function (line) { return overIds.indexOf(line.itemId) !== -1 ? "is-over" : ""; } }),
      overIds.length ? h("p", { class: "text-red" }, "Red rows are over HQ's limit (allowed with a warning).") : null,
      h("div", { class: "summary-line" }, h("span", { class: "total-amount" }, "Total " + format.money(visibleTotal(order, session.role))))));
  }

  function receivingCard(order) {
    if (!order.receiving) {
      return null;
    }
    const shortLines = order.lines.filter(function (line) { return line.received < line.current; });
    const doFile = order.receiving.doFile;
    return ui.card("Delivery received", h("div", { class: "stack" },
      h("dl", { class: "info-grid" },
        h("div", null, h("dt", null, "Received at"), h("dd", null, format.dateTime(order.receiving.at))),
        h("div", null, h("dt", null, "Confirmed by"), h("dd", null, order.receiving.by))),
      shortLines.length ? h("ul", null, shortLines.map(function (line) {
        const item = App.store.item(line.itemId);
        return h("li", null, item.name + ": " + line.received + " of " + line.current + " " + item.unit + " - " + (line.shortReason || "no reason given"));
      })) : h("p", { class: "text-green" }, "Everything arrived as approved."),
      doFile ? h("div", { class: "button-row" }, ui.icon("file"), h("span", null, "Delivery Order: " + doFile.name),
        h("button", { class: "btn btn-outline btn-small", type: "button", onClick: function () { App.showDeliveryOrder(order); } }, ui.icon("eye"), "View DO")) : null));
  }

  App.showDeliveryOrder = function showDeliveryOrder(order) {
    const doFile = order.receiving && order.receiving.doFile;
    if (!doFile) {
      return;
    }
    ui.openModal("Delivery Order - " + order.id, doFile.dataUrl
      ? h("img", { src: doFile.dataUrl, alt: "Delivery Order " + doFile.name, style: "width: 100%; border-radius: 10px; border: 1px solid #E4E0D6;" })
      : h("p", null, "The file " + doFile.name + " was too large to keep in this demo, so only its name is shown."));
  };

  function outletActions(order, session) {
    const store = App.store;
    if (session.role !== "storeKeeper" || order.outletId !== session.outletId) {
      return null;
    }
    if (order.status === "draft") {
      return h("div", { class: "button-row" },
        h("a", { class: "btn btn-outline btn-lg", href: "#/orders/" + order.id + "/edit" }, ui.icon("edit"), "Edit draft"),
        h("button", { class: "btn btn-danger btn-lg", type: "button", onClick: function () {
          ui.confirmAction("Delete this draft?", "Draft " + order.id + " will be removed.", "Delete draft", function () {
            store.deleteDraft(order.id);
            ui.toast("Draft deleted.");
            App.router.go("#/orders");
          });
        } }, "Delete"),
        h("button", { class: "btn btn-lg", type: "button", onClick: function () {
          const blocked = order.lines.some(function (line) { return store.checkLimit(order.outletId, line.itemId, line.current).blocked; });
          if (blocked) {
            ui.toast("An item is over its limit and blocked - edit the draft first.", "lock");
            return;
          }
          store.saveOrder({ id: order.id, supplierId: order.supplierId, peopleServed: order.peopleServed, lines: order.lines.map(function (line) { return { itemId: line.itemId, qty: line.current }; }) }, true);
          ui.toast("Order " + order.id + " sent to your Outlet Manager.", "send");
          App.router.render();
        } }, ui.icon("send"), "Submit to manager"));
    }
    if (order.status === "sent") {
      return h("a", { class: "btn btn-lg", href: "#/receiving/" + order.id }, ui.icon("inbox"), "Confirm delivery");
    }
    return null;
  }

  function bannerFor(order, session) {
    const store = App.store;
    if (order.returnReason && (order.status === "draft" || order.status === "waitingManager")) {
      return ui.actionBanner("Returned: \"" + order.returnReason + "\"", null, null);
    }
    if (store.canReview && store.canReview(order, session)) {
      return ui.actionBanner("This order is waiting for you. Check the quantities below, change any with a reason, then pass it on.", null, null);
    }
    const messages = {
      draft: "This is a draft. Submit it when it is ready.",
      waitingManager: "Waiting for the Outlet Manager to check it.",
      waitingHqStaff: "Sent to HQ. The outlet can no longer change it.",
      waitingApprover: "Checked by HQ Staff - waiting for the final approval.",
      approved: "Approved and locked. It goes to the supplier with the next combined order.",
      sent: "Sent to " + store.supplier(order.supplierId).name + ". Confirm the delivery when it arrives.",
      received: "Delivered in full.",
      shortReceived: "Delivered short - see the delivery below.",
    };
    return ui.actionBanner(messages[order.status], null, null, { calm: true });
  }

  App.views.orderDetail = function orderDetail(params) {
    const store = App.store;
    const session = store.session();
    const order = store.order(params.id);
    if (!order || (!store.isHq() && order.outletId !== session.outletId) || (store.isHq() && order.status === "draft")) {
      return ui.card("Order not found", h("p", null, h("a", { href: "#/orders" }, "Back to orders")));
    }
    const supplier = store.supplier(order.supplierId);
    return h("div", { class: "stack" },
      h("a", { class: "btn btn-ghost btn-small", href: "#/orders", style: "justify-self: start;" }, ui.icon("arrowLeft"), "Back to orders"),
      h("div", { class: "card-head" }, h("h1", { class: "page-title" }, "Order " + order.id), ui.badge(order.status)),
      bannerFor(order, session),
      steps(order),
      ui.card("Details", h("dl", { class: "info-grid" },
        h("div", null, h("dt", null, "Outlet"), h("dd", null, store.outletLabel(order.outletId))),
        h("div", null, h("dt", null, "Supplier"), h("dd", null, supplier.label + " - " + supplier.name)),
        h("div", null, h("dt", null, "Created"), h("dd", null, format.dateTime(order.createdAt))),
        h("div", null, h("dt", null, "People served"), h("dd", null, format.number(order.peopleServed))))),
      App.reviewPanel ? App.reviewPanel(order, session) : null,
      linesCard(order, session),
      outletActions(order, session),
      receivingCard(order),
      App.historyCard ? App.historyCard(order, session) : null);
  };
})(window.App);
