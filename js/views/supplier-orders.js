// Sajian Nusantara - HQ combines the approved orders of all outlets into one order per supplier and emails it (R8).
// No email really leaves the demo: the page shows the email that would be sent, with final quantities only.

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;
  const format = ui.format;

  function emailPreview(supplier, combined) {
    const store = App.store;
    const settings = store.state.settings;
    const itemIds = Object.keys(combined.byItem);
    const totals = itemIds.map(function (itemId) {
      const item = store.item(itemId);
      const qty = Object.keys(combined.byItem[itemId]).reduce(function (sum, outletId) { return sum + combined.byItem[itemId][outletId]; }, 0);
      return { item: item, qty: qty };
    });
    const reasons = [];
    if (settings.showReasonsToSupplier) {
      combined.orders.forEach(function (order) {
        order.history.forEach(function (event) {
          if (event.reason) {
            reasons.push(order.id + ": " + event.reason);
          }
        });
      });
    }
    return h("div", { class: "email-preview" },
      h("div", { class: "email-meta" },
        h("div", null, h("strong", null, "To: "), supplier.email),
        h("div", null, h("strong", null, "From: "), "orders@sajiannusantara.example"),
        h("div", null, h("strong", null, "Subject: "), "Sajian Nusantara order - " + format.date(Date.now()) + " - " + supplier.label),
        h("div", null, h("strong", null, "Attachment: "), "order-" + App.dateKey() + "-" + supplier.category + ".pdf")),
      h("div", { class: "email-body" },
        h("p", null, "Dear " + supplier.name + ","),
        h("p", null, "Please deliver the following to our outlets tomorrow morning:"),
        ui.dataTable([
          { label: "Item", render: function (row) { return row.item.name; } },
          { label: "Total", num: true, render: function (row) { return h("strong", null, format.qty(row.qty, row.item.unit)); } },
        ], totals),
        h("p", { style: "margin-top: 14px;" }, "Breakdown per outlet:"),
        h("ul", null, combined.outletIds.map(function (outletId) {
          const parts = itemIds.filter(function (itemId) { return combined.byItem[itemId][outletId]; }).map(function (itemId) {
            return store.item(itemId).name + " " + combined.byItem[itemId][outletId];
          });
          return h("li", null, store.outletLabel(outletId) + ": " + parts.join(", "));
        })),
        reasons.length ? h("div", null, h("p", null, "Notes from HQ:"), h("ul", null, reasons.map(function (reason) { return h("li", null, reason); }))) : null,
        h("p", null, "Thank you,"),
        h("p", null, "HQ Purchasing, Sajian Nusantara")),
      h("p", { class: "muted", style: "padding: 0 16px 14px; margin: 0;" },
        settings.showReasonsToSupplier ? "Reasons are shown to suppliers (HQ setting)." : "Reasons and order history are hidden from the supplier (HQ setting)."));
  }

  App.views.supplierOrders = function supplierOrders(params, query) {
    const store = App.store;
    const category = query.supplier === "dry" ? "dry" : "wet";
    const supplier = store.supplierFor(category);
    const combined = store.combinedOrder(supplier.id);
    const itemIds = Object.keys(combined.byItem);
    const cutOff = store.state.settings.cutOffTime;
    const waiting = { wet: store.combinedOrder(store.supplierFor("wet").id).orders.length, dry: store.combinedOrder(store.supplierFor("dry").id).orders.length };

    const tabs = h("div", { class: "tabs", role: "tablist" }, ["wet", "dry"].map(function (key) {
      const entry = store.supplierFor(key);
      return h("button", { class: "tab" + (key === category ? " is-active" : ""), type: "button", role: "tab", "aria-selected": String(key === category), onClick: function () {
        App.router.go("#/supplier-orders?supplier=" + key);
      } }, entry.label + " (" + waiting[key] + ")");
    }));

    function send() {
      ui.confirmAction("Send to " + supplier.name + "?", "The combined order for " + format.count(combined.outletIds.length, "outlet") + " is emailed to " + supplier.email + ". The orders are marked as sent.", "Send email", function () {
        const count = store.sendToSupplier(supplier.id);
        ui.toast(format.count(count, "order") + " emailed to " + supplier.name + ".", "send");
        App.router.render();
      });
    }

    const matrix = itemIds.length ? h("div", { class: "table-scroll" }, h("table", { class: "data-table matrix-table" },
      h("thead", null, h("tr", null,
        h("th", { scope: "col" }, "Item"),
        combined.outletIds.map(function (outletId) { return h("th", { scope: "col", class: "num" }, store.outlet(outletId).name); }),
        h("th", { scope: "col", class: "num" }, "Total"))),
      h("tbody", null, itemIds.map(function (itemId) {
        const item = store.item(itemId);
        const total = combined.outletIds.reduce(function (sum, outletId) { return sum + (combined.byItem[itemId][outletId] || 0); }, 0);
        return h("tr", null,
          h("td", null, h("strong", null, item.name), " ", h("span", { class: "muted" }, item.unit)),
          combined.outletIds.map(function (outletId) { return h("td", { class: "num" }, combined.byItem[itemId][outletId] || "-"); }),
          h("td", { class: "num" }, h("strong", null, format.number(total))));
      })))) : h("div", { class: "empty-state" }, "No approved " + supplier.label.toLowerCase() + " orders waiting. Approve orders first, then they appear here.");

    const log = store.state.sendLog.slice(0, 8);

    return h("div", { class: "stack" },
      h("h1", { class: "page-title" }, "Supplier orders"),
      combined.orders.length
        ? ui.actionBanner(format.count(combined.orders.length, "approved order") + " ready for " + supplier.name + ". Cut-off today at " + cutOff + ".", null, null)
        : ui.actionBanner("Nothing waiting for " + supplier.name + ".", null, null, { calm: true }),
      tabs,
      ui.card("Combined order - " + supplier.label, h("div", null,
        h("p", { class: "muted" }, supplier.name + " · " + supplier.email + " · " + format.count(combined.outletIds.length, "outlet")),
        matrix,
        h("div", { class: "summary-line" },
          h("span", { class: "muted" }, "Only final quantities are sent. Reasons stay with HQ."),
          h("div", { class: "button-row" },
            h("button", { class: "btn btn-outline btn-lg", type: "button", disabled: !itemIds.length, onClick: function () {
              ui.openModal("Email preview", emailPreview(supplier, combined), [
                h("button", { class: "btn btn-outline", type: "button", onClick: ui.closeModal }, "Close"),
                h("button", { class: "btn", type: "button", onClick: function () { ui.closeModal(); send(); } }, ui.icon("send"), "Send to supplier"),
              ]);
            } }, ui.icon("mail"), "Preview email"),
            h("button", { class: "btn btn-lg", type: "button", disabled: !itemIds.length, onClick: send }, ui.icon("send"), "Send to supplier"))))),
      ui.card("Send log", ui.dataTable([
        { label: "When", render: function (row) { return format.dateTime(row.at); } },
        { label: "Supplier", render: function (row) { return store.supplier(row.supplierId).name; } },
        { label: "What", render: function (row) { return row.note; } },
        { label: "Status", render: function (row) {
          return row.status === "sent" ? h("span", { class: "badge badge-received" }, "Sent") : h("span", { class: "badge badge-short" }, "Failed");
        } },
        { label: "", render: function (row) {
          return row.status === "failed" ? h("button", { class: "btn btn-small", type: "button", onClick: function () {
            store.resend(row.id);
            ui.toast("Email resent to " + store.supplier(row.supplierId).name + ".", "send");
            App.router.render();
          } }, ui.icon("refresh"), "Resend") : h("span", { class: "muted" }, "-");
        } },
      ], log, { empty: "Nothing sent yet." })));
  };
})(window.App);
