// Sajian Nusantara - the kitchen's daily usage. The Chef keys in what was used today, mostly on a phone: often used
// items first, one line each, decimals allowed. HQ opens the same page for an earlier day and corrects it with a reason.

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;
  const format = ui.format;
  const OFTEN_DAYS = 5;

  function oftenUsed(outletId, dateKey) {
    const days = {};
    App.store.recentLogs(outletId, dateKey).forEach(function (log) {
      log.entries.forEach(function (entry) { days[entry.itemId] = (days[entry.itemId] || 0) + 1; });
    });
    return Object.keys(days).filter(function (itemId) { return days[itemId] >= OFTEN_DAYS; });
  }

  function changesCard(log) {
    if (!log || !log.changes.length) {
      return null;
    }
    const store = App.store;
    return ui.card("Changes to this day", h("ul", { class: "history-list" }, log.changes.slice().reverse().map(function (change) {
      return h("li", null,
        h("span", { class: "history-when" }, format.dateTime(change.at)),
        h("span", null, h("span", { class: "history-what" }, change.by + " (" + App.roles[change.role].title + ")"),
          change.reason ? h("span", { class: "history-reason" }, " \"" + change.reason + "\"") : null,
          h("br"),
          change.changes.map(function (row) {
            const item = store.item(row.itemId);
            return item.name + " " + row.from + " to " + row.to + " " + item.unit;
          }).join(", ")));
    })));
  }

  App.views.usage = function usage(params, query) {
    const store = App.store;
    const session = store.session();
    const isChef = session.role === "chef";
    const today = App.dateKey();
    const outletId = isChef ? session.outletId : (store.outlet(query.outlet) ? query.outlet : session.hqOutletFilter || "OUT01");
    const dateKey = isChef || !/^\d{4}-\d{2}-\d{2}$/.test(query.date || "") ? (isChef ? today : App.shiftDay(today, -1)) : query.date;
    const refusal = store.dayRefusal(outletId, dateKey, "chef");
    const log = store.usageLog(outletId, dateKey);
    const previous = store.lastLogBefore(outletId, dateKey);
    const people = App.finance.peopleToCook(store.peopleRecord(outletId, dateKey));
    const often = oftenUsed(outletId, dateKey);
    const logged = {};
    (log ? log.entries : []).forEach(function (entry) { logged[entry.itemId] = entry.qty; });

    const rows = store.state.items.map(function (item) {
      const input = h("input", { class: "input input-qty", type: "number", min: "0", step: "any", inputmode: "decimal", disabled: Boolean(refusal),
        value: logged[item.id] ? String(logged[item.id]) : "", "aria-label": "Used: " + item.name + " in " + item.unit, onInput: function () {
          input.classList.remove("is-invalid");
          showCount();
        } });
      const inStock = App.finance.round2(store.balance(outletId, item.id) + (logged[item.id] || 0));
      return {
        item: item,
        input: input,
        element: h("div", { class: "usage-row" },
          h("span", { class: "usage-name" }, h("strong", null, item.name), h("span", { class: "muted" }, format.qty(inStock, item.unit) + " in stock")),
          h("span", { class: "usage-input" }, input, h("span", { class: "usage-unit" }, item.unit))),
      };
    });

    const used = {};
    store.state.items.forEach(function (item) { used[item.costGroup] = true; });
    const tabs = [{ key: "often", label: "Often used" }]
      .concat(App.finance.groups.filter(function (group) { return used[group.key]; }))
      .concat([{ key: "all", label: "All items" }]);
    let active = often.length ? "often" : "all";
    const search = h("input", { class: "input", type: "search", placeholder: "Search an item, for example sugar", "aria-label": "Search an item", onInput: filter });
    const tabRow = h("div", { class: "tabs is-scroll", role: "group", "aria-label": "Show items" }, tabs.map(function (tab) {
      return h("button", { class: "tab", type: "button", "data-key": tab.key, onClick: function () {
        active = tab.key;
        search.value = "";
        filter();
      } }, tab.label);
    }));
    const nothing = h("p", { class: "empty-state", hidden: true }, "No item matches that.");
    const saveText = h("span", null, "Save");
    const errorText = h("p", { class: "text-red", role: "alert", hidden: true });
    const reasonInput = h("input", { class: "input", id: "usage-reason", type: "text", placeholder: "For example: chicken keyed in twice" });

    function filter() {
      const words = search.value.trim().toLowerCase();
      let shown = 0;
      rows.forEach(function (row) {
        const match = words ? row.item.name.toLowerCase().indexOf(words) !== -1
          : active === "all" || row.item.costGroup === active || (active === "often" && often.indexOf(row.item.id) !== -1);
        row.element.hidden = !match;
        shown += match ? 1 : 0;
      });
      nothing.hidden = shown > 0;
      Array.prototype.forEach.call(tabRow.children, function (button) {
        const on = !words && button.getAttribute("data-key") === active;
        button.classList.toggle("is-active", on);
        button.setAttribute("aria-pressed", String(on));
      });
    }

    function showCount() {
      const keyed = rows.filter(function (row) { return Number(row.input.value) > 0; }).length;
      saveText.textContent = keyed ? "Save " + format.count(keyed, "item") : (isChef ? "Save usage" : "Save correction");
    }

    function fail(message, itemId) {
      errorText.textContent = message;
      errorText.hidden = false;
      const row = rows.find(function (entry) { return entry.item.id === itemId; });
      if (row) {
        active = "all";
        search.value = "";
        filter();
        row.input.classList.add("is-invalid");
        row.input.focus();
      }
    }

    function copyPrevious() {
      rows.forEach(function (row) {
        const entry = previous.entries.find(function (line) { return line.itemId === row.item.id; });
        row.input.value = entry ? String(entry.qty) : "";
        row.input.classList.remove("is-invalid");
      });
      showCount();
      ui.toast("Copied from " + format.date(previous.date + "T12:00:00") + ". Change what was different, then save.", "clipboard");
    }

    function save() {
      errorText.hidden = true;
      const wrong = rows.find(function (row) { return !row.input.validity.valid || Number(row.input.value) < 0; });
      if (wrong) {
        fail("Check the quantity of " + wrong.item.name + ".", wrong.item.id);
        return;
      }
      const result = store.saveUsage(outletId, dateKey, rows.map(function (row) { return { itemId: row.item.id, qty: row.input.value }; }), reasonInput.value);
      if (!result.ok) {
        fail(result.error, result.itemId);
        return;
      }
      ui.toast(isChef ? "Today's usage is saved. Stock is up to date." : "The day is corrected and the P&L is up to date.", "checkCircle");
      App.router.go(isChef ? "#/dashboard" : "#/daily-pl?month=" + dateKey.slice(0, 7));
    }

    filter();
    showCount();

    function open(changes) {
      const next = Object.assign({ outlet: outletId, date: dateKey }, changes);
      App.router.go("#/usage?outlet=" + next.outlet + "&date=" + next.date);
    }
    const dayInput = h("input", { class: "input", id: "usage-date", type: "date", max: today, value: dateKey, onChange: function () { open({ date: dayInput.value || dateKey }); } });
    const outletSelect = h("select", { class: "select", id: "usage-outlet", onChange: function () { open({ outlet: outletSelect.value }); } }, store.state.outlets.map(function (outlet) {
      return h("option", { value: outlet.id, selected: outlet.id === outletId }, store.outletLabel(outlet.id));
    }));

    const cooking = people ? "Cooking for " + format.number(people) + " people." : "The Outlet Manager has not keyed in the people yet.";
    let banner;
    if (refusal) {
      banner = ui.actionBanner(refusal, null, null);
    } else if (!isChef) {
      banner = ui.actionBanner(log ? "Correct what the kitchen used. Stock and the P&L follow, and your reason is kept." : "This outlet did not log its usage that day. Key it in so the day counts in the P&L.", null, null);
    } else {
      banner = ui.actionBanner((log ? "Today's usage is saved. You can still change it today. " : "Key in what the kitchen used today. ") + cooking, null, null, { calm: Boolean(log) });
    }

    return h("div", { class: "stack" },
      h("h1", { class: "page-title" }, isChef ? "Today's usage" : "Correct a day's usage"),
      banner,
      isChef ? null : ui.card(null, h("div", { class: "filters" },
        h("div", { class: "field" }, h("label", { class: "field-label", for: "usage-outlet" }, "Outlet"), outletSelect),
        h("div", { class: "field" }, h("label", { class: "field-label", for: "usage-date" }, "Day"), dayInput))),
      h("section", { class: "card usage-card" },
        h("div", { class: "stack" },
          search, tabRow,
          h("div", { class: "usage-list" }, rows.map(function (row) { return row.element; }), nothing),
          isChef || refusal ? null : h("div", { class: "field" }, h("label", { class: "field-label", for: "usage-reason" }, "Reason for the correction"), reasonInput)),
        refusal ? null : h("div", { class: "usage-bar" },
          errorText,
          h("div", { class: "button-row" },
            previous ? h("button", { class: "btn btn-outline", type: "button", onClick: copyPrevious }, ui.icon("clipboard"), previous.date === App.shiftDay(dateKey, -1) ? "Copy yesterday" : "Copy last log") : null,
            h("button", { class: "btn", type: "button", onClick: save }, ui.icon("checkCircle"), saveText)))),
      changesCard(log));
  };
})(window.App);
