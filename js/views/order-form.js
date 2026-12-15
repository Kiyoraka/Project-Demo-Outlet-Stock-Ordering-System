// Sajian Nusantara - the order form that replaces the Excel sheet (R5), with the balance beside each item,
// a suggested quantity from the number of people served (R12) and HQ's order limits checked as you type (R13, R14).

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;
  const format = ui.format;

  App.views.orderForm = function orderForm(params) {
    const store = App.store;
    const session = store.session();
    const existing = params.id ? store.order(params.id) : null;

    if (existing && (existing.status !== "draft" || existing.outletId !== session.outletId)) {
      return ui.card("This order can no longer be edited", h("p", null, "Only drafts of your own outlet can be changed. ", h("a", { href: "#/orders/" + existing.id }, "Open the order")));
    }

    const form = {
      category: existing ? store.supplier(existing.supplierId).category : "wet",
      peopleServed: existing ? existing.peopleServed : 120,
      qty: {},
    };
    if (existing) {
      existing.lines.forEach(function (line) { form.qty[line.itemId] = line.current; });
    }

    const tableHolder = h("div");
    const totalText = h("span", { class: "total-amount" });
    const blockedNote = h("p", { class: "text-red", hidden: true }, "An item is over its limit and is blocked. Lower its quantity to submit.");
    const submitButton = h("button", { class: "btn btn-lg", type: "button", onClick: function () { save(true); } }, ui.icon("send"), "Submit to manager");
    const draftButton = h("button", { class: "btn btn-outline btn-lg", type: "button", onClick: function () { save(false); } }, "Save draft");
    const rowsByItem = {};

    function lineTotal(itemId) {
      const item = store.item(itemId);
      return (form.qty[itemId] || 0) * item.price;
    }

    function refreshRow(itemId) {
      const parts = rowsByItem[itemId];
      const qty = form.qty[itemId] || 0;
      const check = store.checkLimit(session.outletId, itemId, qty);
      parts.total.textContent = qty ? format.money(lineTotal(itemId)) : "-";
      parts.row.className = check.blocked ? "is-blocked" : (check.over ? "is-over" : "");
      parts.input.classList.toggle("is-invalid", check.blocked);
      parts.note.replaceChildren();
      parts.noteRow.hidden = !check.over;
      if (check.over) {
        const message = check.blocked
          ? "Over the limit - blocked. Balance " + check.balance + " + order " + qty + " = " + check.after + ", the most allowed is " + check.limit.max + ". You can order up to " + check.maxOrder + "."
          : "Over the limit - allowed, but HQ will see it in red. Balance " + check.balance + " + order " + qty + " = " + check.after + " (limit " + check.limit.max + ").";
        parts.note.appendChild(h("div", { class: "limit-note " + (check.blocked ? "is-block" : "is-warn") }, ui.icon(check.blocked ? "lock" : "alert"), h("span", null, message)));
      }
    }

    function refreshSummary() {
      const itemIds = store.itemsOf(form.category).map(function (item) { return item.id; });
      const total = itemIds.reduce(function (sum, itemId) { return sum + lineTotal(itemId); }, 0);
      const anyBlocked = itemIds.some(function (itemId) { return store.checkLimit(session.outletId, itemId, form.qty[itemId] || 0).blocked; });
      const anyQty = itemIds.some(function (itemId) { return (form.qty[itemId] || 0) > 0; });
      totalText.textContent = "Order total: " + format.money(total);
      blockedNote.hidden = !anyBlocked;
      submitButton.disabled = anyBlocked || !anyQty;
      draftButton.disabled = !anyQty;
    }

    function buildTable() {
      const items = store.itemsOf(form.category);
      const tbody = h("tbody");
      items.forEach(function (item) {
        const suggested = store.suggestedQty(item.id, form.peopleServed);
        const input = h("input", {
          class: "input input-qty", type: "number", min: "0", step: "1", inputmode: "numeric",
          value: form.qty[item.id] ? String(form.qty[item.id]) : "", "aria-label": "Quantity of " + item.name,
          onInput: function () {
            form.qty[item.id] = Math.max(0, Math.round(Number(input.value) || 0));
            refreshRow(item.id);
            refreshSummary();
          },
        });
        const useButton = suggested ? h("button", { class: "btn btn-ghost btn-small", type: "button", onClick: function () {
          input.value = String(suggested);
          form.qty[item.id] = suggested;
          refreshRow(item.id);
          refreshSummary();
        } }, "Use " + suggested) : h("span", { class: "muted" }, "-");
        const total = h("span");
        const note = h("div");
        const row = h("tr", null,
          h("td", { "data-label": "Item" }, h("strong", null, item.name), item.hot ? [" ", h("span", { class: "badge badge-hot" }, "HOT")] : null),
          h("td", { "data-label": "Balance", class: "num" }, format.qty(store.balance(session.outletId, item.id), item.unit)),
          h("td", { "data-label": "Suggested", class: "num" }, useButton),
          h("td", { "data-label": "Quantity", class: "num" }, h("span", { class: "button-row end" }, input, h("span", { class: "muted" }, item.unit))),
          h("td", { "data-label": "Price", class: "num hide-phone" }, format.money(item.price) + " / " + item.unit),
          h("td", { "data-label": "Total", class: "num" }, total));
        const noteRow = h("tr", { class: "row-note", hidden: true }, h("td", { colspan: "6", "data-label": "" }, note));
        rowsByItem[item.id] = { row: row, input: input, total: total, note: note, noteRow: noteRow };
        tbody.appendChild(row);
        tbody.appendChild(noteRow);
      });
      const table = h("table", { class: "data-table is-responsive" },
        h("thead", null, h("tr", null,
          h("th", { scope: "col" }, "Item"),
          h("th", { scope: "col", class: "num" }, "Balance"),
          h("th", { scope: "col", class: "num" }, "Suggested"),
          h("th", { scope: "col", class: "num" }, "Quantity"),
          h("th", { scope: "col", class: "num" }, "Price"),
          h("th", { scope: "col", class: "num" }, "Total"))),
        tbody);
      tableHolder.replaceChildren(h("div", { class: "table-wrap" }, table));
      items.forEach(function (item) { refreshRow(item.id); });
      refreshSummary();
    }

    function save(submit) {
      const supplier = store.supplierFor(form.category);
      const lines = store.itemsOf(form.category).map(function (item) {
        return { itemId: item.id, qty: form.qty[item.id] || 0 };
      });
      const order = store.saveOrder({ id: existing ? existing.id : null, supplierId: supplier.id, peopleServed: form.peopleServed, lines: lines }, submit);
      ui.toast(submit ? "Order " + order.id + " sent to your Outlet Manager." : "Draft " + order.id + " saved.", submit ? "send" : "checkCircle");
      App.router.go("#/orders/" + order.id);
    }

    const categoryButtons = ["wet", "dry"].map(function (category) {
      const supplier = store.supplierFor(category);
      return h("button", { type: "button", class: form.category === category ? "is-active" : "", "aria-pressed": String(form.category === category), onClick: function () {
        if (form.category === category) {
          return;
        }
        form.category = category;
        form.qty = {};
        categoryButtons.forEach(function (button, index) {
          const active = ["wet", "dry"][index] === category;
          button.className = active ? "is-active" : "";
          button.setAttribute("aria-pressed", String(active));
        });
        buildTable();
      } }, supplier.label);
    });

    const peopleInput = h("input", { class: "input", id: "people-served", type: "number", min: "0", step: "10", inputmode: "numeric", value: String(form.peopleServed), onInput: function () {
      form.peopleServed = Math.max(0, Math.round(Number(peopleInput.value) || 0));
      buildTable();
      peopleInput.focus();
    } });

    buildTable();

    return h("div", { class: "stack" },
      h("h1", { class: "page-title" }, existing ? "Edit draft " + existing.id : "New order"),
      ui.actionBanner(
        existing && existing.returnReason
          ? "Returned to you: \"" + existing.returnReason + "\". Change the quantities and submit again."
          : "Key in today's order. The system suggests quantities from the people you serve and checks HQ's limits as you type.",
        null, null, { calm: !(existing && existing.returnReason) }),
      ui.card("Order details", h("div", { class: "filters" },
        h("div", { class: "field" }, h("span", { class: "field-label" }, "Supplier"), h("div", { class: "segmented", role: "group", "aria-label": "Supplier" }, categoryButtons)),
        h("div", { class: "field" }, h("label", { class: "field-label", for: "people-served" }, "People served"), peopleInput, h("span", { class: "field-hint" }, "Used for the suggested quantities")))),
      ui.card("Items", h("div", null, tableHolder,
        h("div", { class: "summary-line" },
          h("div", null, totalText, blockedNote),
          h("div", { class: "button-row" }, draftButton, submitButton)))));
  };
})(window.App);
