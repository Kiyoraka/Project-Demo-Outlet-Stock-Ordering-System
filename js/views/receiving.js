// Sajian Nusantara - receiving (R10, R11): the Store Keeper keys in what actually arrived and when; a shortfall needs
// a reason and the signed Delivery Order can be attached, so HQ has two confirmations. HQ watches the differences.

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;
  const format = ui.format;
  const MAX_KEPT_FILE = 300 * 1024;

  function outletReceiving(session) {
    const store = App.store;
    const waiting = store.ordersWithStatus(["sent"], session.outletId);
    const recent = store.ordersWithStatus(["received", "shortReceived"], session.outletId)
      .sort(function (a, b) { return b.receiving.at.localeCompare(a.receiving.at); }).slice(0, 6);
    return h("div", { class: "stack" },
      h("h1", { class: "page-title" }, "Receiving"),
      waiting.length
        ? ui.actionBanner(format.count(waiting.length, "delivery", "deliveries") + " waiting for you to confirm. Key in what actually arrived.", "Confirm " + waiting[0].id, "#/receiving/" + waiting[0].id)
        : ui.actionBanner("No deliveries waiting. Approved orders appear here once they are sent to the supplier.", null, null, { calm: true }),
      ui.card("Waiting to be confirmed", ui.dataTable([
        { label: "Order", render: function (order) { return h("strong", null, order.id); } },
        { label: "Supplier", render: function (order) { return store.supplier(order.supplierId).name; } },
        { label: "Sent", render: function (order) { return format.dateTime(order.sentAt); } },
        { label: "Items", num: true, render: function (order) { return order.lines.length; } },
        { label: "", render: function (order) { return h("a", { class: "btn btn-small", href: "#/receiving/" + order.id }, "Confirm"); } },
      ], waiting, { empty: "Nothing to confirm right now.", onRowClick: function (order) { App.router.go("#/receiving/" + order.id); } })),
      ui.card("Recently received", ui.dataTable([
        { label: "Order", render: function (order) { return h("strong", null, order.id); } },
        { label: "Supplier", render: function (order) { return store.supplier(order.supplierId).label; } },
        { label: "Received", render: function (order) { return format.dateTime(order.receiving.at); } },
        { label: "Status", render: function (order) { return ui.badge(order.status); } },
      ], recent, { empty: "No deliveries yet.", onRowClick: function (order) { App.router.go("#/orders/" + order.id); } })));
  }

  function differenceTable(rows, emptyText) {
    const store = App.store;
    return ui.dataTable([
      { label: "Outlet", render: function (row) { return store.outletLabel(row.order.outletId); } },
      { label: "Order", render: function (row) { return row.order.id; } },
      { label: "Item", render: function (row) { return row.item.name; } },
      { label: "Ordered", num: true, render: function (row) { return format.qty(row.line.current, row.item.unit); } },
      { label: "Received", num: true, render: function (row) { return h("span", { class: "text-red" }, format.qty(row.line.received, row.item.unit)); } },
      { label: "Reason", render: function (row) { return row.line.shortReason || "-"; } },
      { label: "DO", render: function (row) {
        return row.order.receiving.doFile
          ? h("button", { class: "btn btn-outline btn-small", type: "button", onClick: function (event) {
            event.stopPropagation();
            App.showDeliveryOrder(row.order);
          } }, ui.icon("file"), "View")
          : h("span", { class: "badge badge-waiting" }, "No DO");
      } },
    ], rows, { empty: emptyText, onRowClick: function (row) { App.router.go("#/orders/" + row.order.id); } });
  }

  function hqReceiving() {
    const store = App.store;
    const today = App.dateKey();
    const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
    const received = store.ordersWithStatus(["received", "shortReceived"]);
    const todayRows = store.differenceRows(received.filter(function (order) { return App.dateKey(order.receiving.at) === today; }));
    const weekRows = store.differenceRows(received.filter(function (order) {
      const at = new Date(order.receiving.at).getTime();
      return at >= weekAgo && App.dateKey(order.receiving.at) !== today;
    }));
    const unconfirmed = store.ordersWithStatus(["sent"]);
    return h("div", { class: "stack" },
      h("h1", { class: "page-title" }, "Receiving"),
      todayRows.length
        ? ui.actionBanner(format.count(todayRows.length, "item") + " delivered short today. Check the reasons and the Delivery Orders.", null, null)
        : ui.actionBanner("Every delivery today arrived as ordered.", null, null, { calm: true }),
      ui.card("Ordered vs received - today", differenceTable(todayRows, "No differences today.")),
      ui.card("Waiting for the outlet to confirm", ui.dataTable([
        { label: "Outlet", render: function (order) { return store.outletLabel(order.outletId); } },
        { label: "Order", render: function (order) { return order.id; } },
        { label: "Supplier", render: function (order) { return store.supplier(order.supplierId).name; } },
        { label: "Sent", render: function (order) { return format.dateTime(order.sentAt); } },
        { label: "Status", render: function (order) {
          return App.dateKey(order.sentAt) < today ? h("span", { class: "badge badge-short" }, "Not confirmed yet") : h("span", { class: "badge badge-sent" }, "On the way");
        } },
      ], unconfirmed, { empty: "Every delivery is confirmed.", onRowClick: function (order) { App.router.go("#/orders/" + order.id); } })),
      ui.card("Differences in the last 7 days", differenceTable(weekRows, "No differences this week.")));
  }

  App.views.receiving = function receiving() {
    const session = App.store.session();
    return session.role === "storeKeeper" ? outletReceiving(session) : hqReceiving();
  };

  // ---------- Confirming one delivery ----------

  function timeNow() {
    const now = new Date();
    return String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
  }

  App.views.receivingForm = function receivingForm(params) {
    const store = App.store;
    const session = store.session();
    const order = store.order(params.id);
    if (!order || order.outletId !== session.outletId || order.status !== "sent") {
      return ui.card("Nothing to confirm", h("p", null, "This delivery is already confirmed or is not for your outlet. ", h("a", { href: "#/receiving" }, "Back to receiving")));
    }
    const supplier = store.supplier(order.supplierId);
    const rows = {};
    let doFile = null;
    const errorText = h("p", { class: "text-red", hidden: true });
    const filePreview = h("div");

    const tbody = h("tbody", null, order.lines.map(function (line) {
      const item = store.item(line.itemId);
      const received = h("input", { class: "input input-qty", type: "number", min: "0", step: "1", inputmode: "numeric", value: String(line.current), "aria-label": "Received " + item.name });
      const reason = h("input", { class: "input", type: "text", placeholder: "Why less?", "aria-label": "Reason for less " + item.name, hidden: true });
      received.addEventListener("input", function () {
        const short = Number(received.value) < line.current;
        reason.hidden = !short;
        received.classList.toggle("is-invalid", short);
      });
      rows[line.itemId] = { line: line, received: received, reason: reason };
      return h("tr", null,
        h("td", { "data-label": "Item" }, h("strong", null, item.name)),
        h("td", { "data-label": "Approved", class: "num" }, format.qty(line.current, item.unit)),
        h("td", { "data-label": "Received", class: "num" }, received),
        h("td", { "data-label": "Shortfall reason" }, reason));
    }));

    const timeInput = h("input", { class: "input", type: "time", id: "received-time", value: timeNow(), style: "max-width: 180px;" });
    const fileInput = h("input", { class: "input", type: "file", id: "do-file", accept: "image/*,application/pdf", onChange: function () {
      const file = fileInput.files[0];
      filePreview.replaceChildren();
      doFile = null;
      if (!file) {
        return;
      }
      if (file.size > MAX_KEPT_FILE || file.type === "application/pdf") {
        doFile = { name: file.name, dataUrl: null };
        filePreview.appendChild(h("p", { class: "muted" }, file.name + " attached (only the name is kept in this demo)."));
        return;
      }
      const reader = new FileReader();
      reader.onload = function () {
        doFile = { name: file.name, dataUrl: reader.result };
        filePreview.replaceChildren(h("img", { class: "upload-preview", src: reader.result, alt: "Delivery Order preview" }), h("p", { class: "muted" }, file.name));
      };
      reader.readAsDataURL(file);
    } });

    function confirm() {
      const entries = [];
      let problem = "";
      Object.keys(rows).forEach(function (itemId) {
        const row = rows[itemId];
        const qty = Math.round(Number(row.received.value));
        if (!Number.isFinite(qty) || qty < 0 || row.received.value === "") {
          problem = "Key in the quantity received for every item (0 if nothing came).";
          return;
        }
        const reason = row.reason.value.trim();
        if (qty < row.line.current && !reason) {
          row.reason.classList.add("is-invalid");
          problem = "Give a reason for every item that came short.";
        }
        entries.push({ itemId: itemId, received: qty, reason: reason });
      });
      if (problem) {
        errorText.textContent = problem;
        errorText.hidden = false;
        return;
      }
      const parts = timeInput.value.split(":");
      const at = new Date();
      at.setHours(Number(parts[0]) || 0, Number(parts[1]) || 0, 0, 0);
      const result = store.confirmReceiving(order.id, entries, at.toISOString(), doFile);
      ui.toast(result.status === "shortReceived" ? "Delivery confirmed as short. HQ can see it now." : "Delivery confirmed - stock updated.", "checkCircle");
      App.router.go("#/orders/" + order.id);
    }

    return h("div", { class: "stack" },
      h("a", { class: "btn btn-ghost btn-small", href: "#/receiving", style: "justify-self: start;" }, ui.icon("arrowLeft"), "Back to receiving"),
      h("h1", { class: "page-title" }, "Confirm delivery " + order.id),
      ui.actionBanner("From " + supplier.name + ". Count what arrived. If anything is short, say why and attach the signed Delivery Order.", null, null, { calm: true }),
      ui.card("What arrived", h("div", null,
        h("div", { class: "table-wrap" }, h("table", { class: "data-table is-responsive" },
          h("thead", null, h("tr", null, h("th", { scope: "col" }, "Item"), h("th", { scope: "col", class: "num" }, "Approved"), h("th", { scope: "col", class: "num" }, "Received"), h("th", { scope: "col" }, "Shortfall reason"))),
          tbody)))),
      ui.card("Time and Delivery Order", h("div", { class: "filters" },
        h("div", { class: "field" }, h("label", { class: "field-label", for: "received-time" }, "Time received"), timeInput),
        h("div", { class: "field" }, h("label", { class: "field-label", for: "do-file" }, "Signed Delivery Order (photo or PDF)"), fileInput, h("span", { class: "field-hint" }, "Optional - useful when the delivery is short")),
        filePreview)),
      errorText,
      h("div", { class: "button-row end" },
        h("a", { class: "btn btn-outline btn-lg", href: "#/receiving" }, "Cancel"),
        h("button", { class: "btn btn-lg", type: "button", onClick: confirm }, ui.icon("checkCircle"), "Confirm receiving")));
  };
})(window.App);
