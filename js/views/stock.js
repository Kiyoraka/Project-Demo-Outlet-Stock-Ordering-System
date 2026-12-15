// Sajian Nusantara - main stock (R1), the daily stock-out log (R2) and stock counts. Confirmed deliveries add stock,
// the daily log takes it away, and a count with a reason (spoilage, damage, count difference) keeps the balance true.

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;
  const format = ui.format;

  const adjustmentReasons = ["Spoilage", "Damage", "Count difference"];
  const movementWords = { received: "Received", used: "Used", adjustment: "Stock count" };

  function showHistory(outletId, itemId) {
    const store = App.store;
    const item = store.item(itemId);
    const rows = store.movementsFor(outletId, itemId);
    ui.openModal(item.name + " - stock history", h("div", { class: "stack" },
      h("p", null, store.outletLabel(outletId) + " · balance now ", h("strong", null, format.qty(store.balance(outletId, itemId), item.unit))),
      rows.length ? h("ul", { class: "history-list" }, rows.map(function (row) {
        return h("li", null,
          h("span", { class: "history-when" }, format.dateTime(row.at)),
          h("span", null,
            h("span", { class: "history-what " + (row.qty < 0 ? "text-red" : "text-green") }, (row.qty > 0 ? "+" : "") + row.qty + " " + item.unit),
            " ", movementWords[row.type] + " - " + row.note + " (" + row.by + ")"));
      })) : h("p", { class: "muted" }, "No movements recorded in this demo yet.")));
  }

  function openStockOutLog() {
    const store = App.store;
    const session = store.session();
    const inputs = {};
    const list = h("div", { class: "stack" }, ["dry", "wet"].map(function (category) {
      return h("div", null,
        h("h3", { style: "margin-bottom: 8px;" }, store.supplierFor(category).label),
        ui.dataTable([
          { label: "Item", render: function (item) { return h("strong", null, item.name); } },
          { label: "Balance", num: true, render: function (item) { return format.qty(store.balance(session.outletId, item.id), item.unit); } },
          { label: "Used today", num: true, render: function (item) {
            const previous = store.todaysUse(session.outletId, item.id);
            inputs[item.id] = h("input", { class: "input input-qty", type: "number", min: "0", step: "1", inputmode: "numeric", value: previous ? String(previous) : "", "aria-label": "Used today " + item.name });
            return inputs[item.id];
          } },
        ], store.itemsOf(category)));
    }));
    ui.openModal("Today's stock-out - " + format.date(Date.now()), h("div", { class: "stack" },
      h("p", { class: "muted" }, "Key in what the kitchen used today. The balance goes down by these amounts."),
      list), [
      h("button", { class: "btn btn-outline", type: "button", onClick: ui.closeModal }, "Cancel"),
      h("button", { class: "btn", type: "button", onClick: function () {
        const entries = Object.keys(inputs).map(function (itemId) {
          return { itemId: itemId, qty: Math.max(0, Math.round(Number(inputs[itemId].value) || 0)) };
        });
        store.logStockOut(entries);
        ui.closeModal();
        ui.toast("Today's stock-out is saved. HQ can see it now.", "checkCircle");
        App.router.render();
      } }, ui.icon("checkCircle"), "Save stock-out"),
    ]);
  }

  function openStockCount() {
    const store = App.store;
    const session = store.session();
    const itemSelect = h("select", { class: "select", id: "count-item" }, store.state.items.map(function (item) {
      return h("option", { value: item.id }, item.name + " (" + item.unit + ")");
    }));
    const balanceText = h("span", { class: "field-hint" });
    const countInput = h("input", { class: "input", id: "count-qty", type: "number", min: "0", step: "1", inputmode: "numeric" });
    const reasonSelect = h("select", { class: "select", id: "count-reason" }, adjustmentReasons.map(function (reason) { return h("option", { value: reason }, reason); }));
    const noteInput = h("input", { class: "input", id: "count-note", type: "text", placeholder: "For example: one bag got wet" });
    const errorText = h("p", { class: "text-red", hidden: true }, "Key in the quantity you counted.");
    function refresh() {
      const item = store.item(itemSelect.value);
      const balance = store.balance(session.outletId, item.id);
      balanceText.textContent = "The system has " + format.qty(balance, item.unit);
      countInput.value = String(balance);
    }
    itemSelect.addEventListener("change", refresh);
    refresh();
    ui.openModal("Stock count", h("div", { class: "stack" },
      h("div", { class: "field" }, h("label", { class: "field-label", for: "count-item" }, "Item"), itemSelect, balanceText),
      h("div", { class: "field" }, h("label", { class: "field-label", for: "count-qty" }, "Quantity counted"), countInput),
      h("div", { class: "field" }, h("label", { class: "field-label", for: "count-reason" }, "Reason"), reasonSelect),
      h("div", { class: "field" }, h("label", { class: "field-label", for: "count-note" }, "Note"), noteInput),
      errorText), [
      h("button", { class: "btn btn-outline", type: "button", onClick: ui.closeModal }, "Cancel"),
      h("button", { class: "btn", type: "button", onClick: function () {
        if (countInput.value === "" || Number(countInput.value) < 0) {
          errorText.hidden = false;
          return;
        }
        const note = noteInput.value.trim();
        const difference = store.adjustStock(itemSelect.value, Math.round(Number(countInput.value)), reasonSelect.value + (note ? " - " + note : ""));
        ui.closeModal();
        ui.toast(difference === 0 ? "The count matches the system." : "Balance corrected by " + (difference > 0 ? "+" : "") + difference + ".", "checkCircle");
        App.router.render();
      } }, "Save count"),
    ]);
  }

  function outletStockTable(outletId) {
    const store = App.store;
    return ui.dataTable([
      { label: "Item", render: function (item) {
        return h("span", null, h("strong", null, item.name), item.hot ? [" ", h("span", { class: "badge badge-hot" }, "HOT")] : null);
      } },
      { label: "Type", render: function (item) { return store.supplierFor(item.category).label; } },
      { label: "Balance", num: true, render: function (item) { return h("strong", null, format.qty(store.balance(outletId, item.id), item.unit)); } },
      { label: "Used today", num: true, render: function (item) {
        const used = store.todaysUse(outletId, item.id);
        return used === null ? h("span", { class: "muted" }, "Not logged") : format.qty(used, item.unit);
      } },
      { label: "Limit", render: function (item) {
        const limit = store.limitFor(item.id, outletId);
        return limit ? limit.max + " " + item.unit + " (" + (limit.mode === "block" ? "block" : "warn") + ")" : h("span", { class: "muted" }, "-");
      } },
      { label: "", render: function (item) { return h("span", { class: "btn btn-ghost btn-small" }, "History"); } },
    ], store.state.items, { onRowClick: function (item) { showHistory(outletId, item.id); } });
  }

  function outletStock(session, outletId, readOnly) {
    const store = App.store;
    const logged = store.loggedToday(outletId);
    const isKeeper = session.role === "storeKeeper" && !readOnly;
    let banner;
    if (!logged && isKeeper) {
      banner = ui.actionBanner("Today's stock-out is not logged yet. HQ sees outlets that have not logged.", "Log today's stock-out", null, { onClick: openStockOutLog });
    } else if (!logged) {
      banner = ui.actionBanner(store.outletLabel(outletId) + " has not logged today's stock-out yet.", null, null);
    } else {
      banner = ui.actionBanner("Today's stock-out is logged. Balances are up to date.", null, null, { calm: true });
    }
    return h("div", { class: "stack" },
      h("h1", { class: "page-title" }, "Stock - " + store.outletLabel(outletId)),
      banner,
      ui.card("Main stock", outletStockTable(outletId),
        readOnly ? null : h("div", { class: "button-row" },
          isKeeper && logged ? h("button", { class: "btn btn-outline btn-small", type: "button", onClick: openStockOutLog }, ui.icon("edit"), "Edit today's stock-out") : null,
          h("button", { class: "btn btn-outline btn-small", type: "button", onClick: openStockCount }, ui.icon("clipboard"), "Stock count"))));
  }

  function hqStock(session) {
    const store = App.store;
    if (session.hqOutletFilter) {
      return outletStock(session, session.hqOutletFilter, true);
    }
    const missing = store.missingLogOutlets();
    return h("div", { class: "stack" },
      h("h1", { class: "page-title" }, "Stock - all 16 outlets"),
      missing.length
        ? ui.actionBanner(format.count(missing.length, "outlet has", "outlets have") + " not logged today's stock-out: " + missing.map(function (outlet) { return outlet.name; }).join(", ") + ".", null, null)
        : ui.actionBanner("Every outlet has logged today's stock-out.", null, null, { calm: true }),
      ui.card("Daily stock-out today", h("div", { class: "chip-grid" }, store.state.outlets.map(function (outlet) {
        const ok = store.loggedToday(outlet.id);
        return h("div", { class: "chip " + (ok ? "is-ok" : "is-missing") }, ui.icon(ok ? "checkCircle" : "alert"), outlet.name + " - " + (ok ? "logged" : "missing"));
      }))),
      ui.card("Combined stock", ui.dataTable([
        { label: "Item", render: function (item) { return h("strong", null, item.name); } },
        { label: "All outlets", num: true, render: function (item) { return h("strong", null, format.qty(store.totalBalance(item.id), item.unit)); } },
        { label: "Lowest outlet", render: function (item) {
          const lowest = store.state.outlets.reduce(function (best, outlet) {
            const qty = store.balance(outlet.id, item.id);
            return !best || qty < best.qty ? { outlet: outlet, qty: qty } : best;
          }, null);
          return lowest.outlet.name + " (" + format.qty(lowest.qty, item.unit) + ")";
        } },
      ], store.state.items), h("span", { class: "muted" }, "Pick an outlet at the top to see its own stock")));
  }

  App.views.stock = function stock() {
    const store = App.store;
    const session = store.session();
    return store.isHq() ? hqStock(session) : outletStock(session, session.outletId, false);
  };
})(window.App);
