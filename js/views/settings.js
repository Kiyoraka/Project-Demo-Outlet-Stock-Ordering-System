// Sajian Nusantara - HQ's settings: order limits with block or warn per item (R13, R14), the people-to-quantity scale (R12),
// items and prices (a price counts from the day it is changed), the finance targets, the two suppliers' emails (R8), the
// outlets, and what the supplier may see (R7's toggle).

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;
  const format = ui.format;

  const tabs = [
    { key: "limits", label: "Order limits" },
    { key: "scale", label: "People scale" },
    { key: "items", label: "Items & prices" },
    { key: "finance", label: "Finance" },
    { key: "suppliers", label: "Suppliers" },
    { key: "outlets", label: "Outlets" },
    { key: "sharing", label: "Sending" },
  ];

  function saved(message) {
    App.store.save();
    ui.toast(message || "Saved.", "checkCircle");
  }

  function numberInput(value, label, onSave, step) {
    const input = h("input", { class: "input input-qty", type: "number", min: "0", step: step || "1", inputmode: "decimal", value: value === null || value === undefined ? "" : String(value), "aria-label": label });
    input.addEventListener("change", function () {
      if (input.value === "" || Number(input.value) < 0) {
        input.classList.add("is-invalid");
        return;
      }
      input.classList.remove("is-invalid");
      onSave(Number(input.value));
    });
    return input;
  }

  function textInput(value, label, onSave, type) {
    const input = h("input", { class: "input", type: type || "text", value: value, "aria-label": label });
    input.addEventListener("change", function () {
      if (!input.value.trim()) {
        input.classList.add("is-invalid");
        return;
      }
      input.classList.remove("is-invalid");
      onSave(input.value.trim());
    });
    return input;
  }

  function limitsTab() {
    const store = App.store;
    const state = store.state;
    const rows = state.limits.slice().sort(function (a, b) { return store.item(a.itemId).name.localeCompare(store.item(b.itemId).name); });
    const itemSelect = h("select", { class: "select", id: "new-limit-item" }, state.items.map(function (item) { return h("option", { value: item.id }, item.name + " (" + item.unit + ")"); }));
    const outletSelect = h("select", { class: "select", id: "new-limit-outlet" }, h("option", { value: "" }, "All outlets"), state.outlets.map(function (outlet) {
      return h("option", { value: outlet.id }, outlet.name + " - " + outlet.area);
    }));
    const maxInput = h("input", { class: "input", id: "new-limit-max", type: "number", min: "1", step: "1", inputmode: "numeric", placeholder: "e.g. 40" });
    const modeSelect = h("select", { class: "select", id: "new-limit-mode" }, h("option", { value: "warn" }, "Allow, mark red"), h("option", { value: "block" }, "Block the order"));
    return h("div", { class: "stack" },
      h("p", { class: "muted" }, "The limit is the most an outlet may hold after ordering: balance + new order. HQ chooses per item what happens over it."),
      ui.dataTable([
        { label: "Item", render: function (limit) { return h("strong", null, store.item(limit.itemId).name); } },
        { label: "Applies to", render: function (limit) { return limit.outletId ? store.outletLabel(limit.outletId) : "All outlets"; } },
        { label: "Maximum", num: true, render: function (limit) {
          return h("span", { class: "button-row end" }, numberInput(limit.max, "Maximum for " + store.item(limit.itemId).name, function (value) {
            limit.max = Math.round(value);
            saved("Limit saved.");
          }), store.item(limit.itemId).unit);
        } },
        { label: "When over", render: function (limit) {
          const select = h("select", { class: "select", "aria-label": "When over the limit for " + store.item(limit.itemId).name, onChange: function () {
            limit.mode = select.value;
            saved(select.value === "block" ? "Orders over this limit are now blocked." : "Orders over this limit are now allowed and marked red.");
          } }, h("option", { value: "warn", selected: limit.mode === "warn" }, "Allow, mark red"), h("option", { value: "block", selected: limit.mode === "block" }, "Block the order"));
          return select;
        } },
        { label: "", render: function (limit) {
          return h("button", { class: "btn btn-danger btn-small", type: "button", onClick: function () {
            state.limits = state.limits.filter(function (entry) { return entry !== limit; });
            saved("Limit removed.");
            App.router.render();
          } }, "Remove");
        } },
      ], rows, { empty: "No limits yet." }),
      h("h3", null, "Add a limit"),
      h("div", { class: "filters" },
        h("div", { class: "field" }, h("label", { class: "field-label", for: "new-limit-item" }, "Item"), itemSelect),
        h("div", { class: "field" }, h("label", { class: "field-label", for: "new-limit-outlet" }, "Applies to"), outletSelect),
        h("div", { class: "field" }, h("label", { class: "field-label", for: "new-limit-max" }, "Maximum"), maxInput),
        h("div", { class: "field" }, h("label", { class: "field-label", for: "new-limit-mode" }, "When over"), modeSelect),
        h("button", { class: "btn", type: "button", onClick: function () {
          const max = Math.round(Number(maxInput.value));
          if (!max || max < 1) {
            maxInput.classList.add("is-invalid");
            return;
          }
          const outletId = outletSelect.value || null;
          const existing = state.limits.find(function (entry) { return entry.itemId === itemSelect.value && entry.outletId === outletId; });
          if (existing) {
            existing.max = max;
            existing.mode = modeSelect.value;
          } else {
            state.limits.push({ id: "LIM-" + Date.now(), itemId: itemSelect.value, outletId: outletId, max: max, mode: modeSelect.value });
          }
          saved("Limit added.");
          App.router.render();
        } }, ui.icon("plus"), "Add limit")));
  }

  function scaleTab() {
    const store = App.store;
    const state = store.state;
    return h("div", { class: "stack" },
      h("p", { class: "muted" }, "How much the order form suggests for every 100 people served. Example: 50 kg rice for 100 people. Leave empty for no suggestion."),
      ui.dataTable([
        { label: "Item", render: function (item) { return h("strong", null, item.name); } },
        { label: "Per 100 people", num: true, render: function (item) {
          const rule = state.scale.find(function (entry) { return entry.itemId === item.id; });
          const input = h("input", { class: "input input-qty", type: "number", min: "0", step: "1", inputmode: "numeric", value: rule ? String(rule.perHundred) : "", "aria-label": "Per 100 people for " + item.name });
          input.addEventListener("change", function () {
            const value = Math.round(Number(input.value));
            state.scale = state.scale.filter(function (entry) { return entry.itemId !== item.id; });
            if (input.value !== "" && value > 0) {
              state.scale.push({ itemId: item.id, perHundred: value });
            }
            saved("Scale saved.");
          });
          return h("span", { class: "button-row end" }, input, item.unit);
        } },
        { label: "Example: 150 people", num: true, render: function (item) {
          const suggested = store.suggestedQty(item.id, 150);
          return suggested ? format.qty(suggested, item.unit) : h("span", { class: "muted" }, "-");
        } },
      ], state.items));
  }

  function fromText() {
    const start = App.store.priceStart();
    return start === App.dateKey() ? "from today" : "from " + format.date(start + "T12:00:00") + ", because this month is locked";
  }

  function showPrices(item) {
    const rows = App.store.state.priceHistory[item.id].slice().reverse();
    ui.openModal(item.name + " - price history", ui.dataTable([
      { label: "Counts from", render: function (row) { return h("strong", null, row.from < "2001" ? "The start" : format.date(row.from + "T12:00:00")); } },
      { label: "Price", num: true, render: function (row) { return format.money(row.price) + " / " + item.unit; } },
    ], rows));
  }

  function itemsTab() {
    const store = App.store;
    return h("div", { class: "stack" },
      h("p", { class: "muted" }, "A new price counts " + fromText() + ". Earlier days keep the price they had, so the P&L of a past day never moves."),
      ui.dataTable([
      { label: "Item", render: function (item) { return textInput(item.name, "Name of " + item.name, function (value) { item.name = value; saved(); }); } },
      { label: "Unit", render: function (item) { return item.unit; } },
      { label: "Type", render: function (item) { return store.supplierFor(item.category).label; } },
      { label: "Price (RM)", num: true, render: function (item) { return numberInput(item.price.toFixed(2), "Price of " + item.name, function (value) { store.setItemPrice(item.id, value); saved("New price saved. It counts " + fromText() + "."); }, "0.01"); } },
      { label: "Cost line", render: function (item) {
        const select = h("select", { class: "select", "aria-label": "Cost line of " + item.name, onChange: function () { item.costGroup = select.value; saved("Cost line saved."); } },
          App.finance.groups.filter(function (group) { return !group.daily; }).map(function (group) { return h("option", { value: group.key, selected: group.key === item.costGroup }, group.label); }));
        return select;
      } },
      { label: "Prices", render: function (item) { return h("button", { class: "btn btn-ghost btn-small", type: "button", onClick: function () { showPrices(item); } }, "History"); } },
      { label: "Hot item", render: function (item) {
        const box = h("input", { type: "checkbox", checked: item.hot, "aria-label": "Hot item " + item.name, style: "width: 24px; height: 24px;", onChange: function () { item.hot = box.checked; saved(); } });
        return box;
      } },
    ], store.state.items));
  }

  function financeTab() {
    const store = App.store;
    const finance = App.finance;
    const targets = store.state.settings.targets;
    const start = store.priceStart();
    const prices = finance.mealPricesOn(start);
    const sumText = h("p", { class: "muted", "aria-live": "polite" });
    function showSum() {
      const sum = finance.round2(finance.groups.reduce(function (total, group) { return total + targets.groups[group.key]; }, 0));
      const day = finance.fullDayPrice(start);
      const percent = (sum / day) * 100;
      sumText.textContent = "Together: " + format.money(sum) + " per person, " + percent.toFixed(1) + "% of a full day's " + format.money(day) + "." +
        (Math.abs(percent - targets.costPercent) < 0.05 ? " It matches the main target." : " The main target is " + targets.costPercent + "%, so the two do not agree.");
    }
    showSum();
    const main = numberInput(targets.costPercent, "Cost target in percent of sales", function (value) { targets.costPercent = value; saved("Target saved."); showSum(); }, "0.1");
    return h("div", { class: "stack" },
      h("div", { class: "field" }, h("span", { class: "field-label" }, "Main target: cost as % of sales"), h("span", { class: "button-row" }, main, "%")),
      h("h3", null, "Price per person, per meal"),
      h("p", { class: "muted" }, "A new price counts " + fromText() + ". Earlier days keep theirs."),
      ui.dataTable([
        { label: "Meal", render: function (meal) { return h("strong", null, meal.label); } },
        { label: "Price (RM)", num: true, render: function (meal) { return numberInput(prices[meal.key].toFixed(2), "Price of " + meal.label, function (value) { store.setMealPrice(meal.key, value); saved("Meal price saved. It counts " + fromText() + "."); showSum(); }, "0.01"); } },
      ], finance.meals),
      h("h3", null, "Cost lines"),
      h("p", { class: "muted" }, "Targets are RM per person a day. A daily amount is a cost the Chef does not key in: it is added to every outlet, every day, " + fromText() + "."),
      ui.dataTable([
        { label: "Line", render: function (group) { return h("strong", null, group.label); } },
        { label: "Target per person", num: true, render: function (group) { return numberInput(targets.groups[group.key].toFixed(2), "Target of " + group.label, function (value) { targets.groups[group.key] = finance.round2(value); saved("Target saved."); showSum(); }, "0.01"); } },
        { label: "Daily amount per outlet", num: true, render: function (group) {
          return group.daily ? numberInput(finance.dailyAmountOn(group.key, start).toFixed(2), "Daily amount of " + group.label, function (value) { store.setDailyAmount(group.key, value); saved("Daily amount saved. It counts " + fromText() + "."); }, "0.01") : h("span", { class: "muted" }, "From the Chef's usage");
        } },
      ], finance.groups),
      sumText);
  }

  function suppliersTab() {
    const store = App.store;
    return h("div", { class: "stack" },
      h("p", { class: "muted" }, "Set once. HQ only picks the supplier - nobody keys in an email when ordering."),
      ui.dataTable([
        { label: "Goods", render: function (supplier) { return h("strong", null, supplier.label); } },
        { label: "Supplier", render: function (supplier) { return textInput(supplier.name, "Supplier name", function (value) { supplier.name = value; saved(); }); } },
        { label: "Order email", render: function (supplier) { return textInput(supplier.email, "Order email", function (value) { supplier.email = value; saved("Email saved."); }, "email"); } },
      ], store.state.suppliers));
  }

  function outletsTab() {
    const store = App.store;
    return ui.dataTable([
      { label: "Outlet", render: function (outlet) { return textInput(outlet.name, "Outlet name", function (value) { outlet.name = value; saved(); }); } },
      { label: "Area", render: function (outlet) { return textInput(outlet.area, "Area", function (value) { outlet.area = value; saved(); }); } },
      { label: "Today's log", render: function (outlet) { return store.loggedToday(outlet.id) ? h("span", { class: "badge badge-received" }, "Logged") : h("span", { class: "badge badge-short" }, "Missing"); } },
    ], store.state.outlets);
  }

  function sharingTab() {
    const settings = App.store.state.settings;
    const reasons = h("input", { type: "checkbox", id: "share-reasons", checked: settings.showReasonsToSupplier, style: "width: 24px; height: 24px;", onChange: function () {
      settings.showReasonsToSupplier = reasons.checked;
      saved(reasons.checked ? "Suppliers will see HQ's reasons." : "Reasons are hidden from suppliers.");
    } });
    const cutOff = h("input", { class: "input", type: "time", id: "cut-off", value: settings.cutOffTime, style: "max-width: 180px;", onChange: function () {
      settings.cutOffTime = cutOff.value || settings.cutOffTime;
      saved("Cut-off time saved.");
    } });
    return h("div", { class: "stack" },
      h("label", { class: "button-row", for: "share-reasons" }, reasons, h("span", null, h("strong", null, "Show reasons to suppliers"), h("br"), h("span", { class: "muted" }, "Off: the supplier sees final quantities only (the client's choice in the meeting)."))),
      h("div", { class: "field" }, h("label", { class: "field-label", for: "cut-off" }, "Daily order cut-off"), cutOff, h("span", { class: "field-hint" }, "Approved orders are combined per supplier at this time.")));
  }

  App.views.settings = function settings(params, query) {
    const active = tabs.some(function (tab) { return tab.key === query.tab; }) ? query.tab : "limits";
    const builders = { limits: limitsTab, scale: scaleTab, items: itemsTab, finance: financeTab, suppliers: suppliersTab, outlets: outletsTab, sharing: sharingTab };
    return h("div", { class: "stack" },
      h("h1", { class: "page-title" }, "Settings"),
      ui.actionBanner("Changes save as soon as you leave a field and apply straight away.", null, null, { calm: true }),
      h("div", { class: "tabs", role: "tablist" }, tabs.map(function (tab) {
        return h("button", { class: "tab" + (tab.key === active ? " is-active" : ""), type: "button", role: "tab", "aria-selected": String(tab.key === active), onClick: function () {
          App.router.go("#/settings?tab=" + tab.key);
        } }, tab.label);
      })),
      ui.card(tabs.find(function (tab) { return tab.key === active; }).label, builders[active]()));
  };
})(window.App);
