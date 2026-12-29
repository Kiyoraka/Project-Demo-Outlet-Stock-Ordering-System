// Sajian Nusantara - the two things sales are made of: the people served per meal (the Outlet Manager keys them in,
// HQ corrects an earlier day with a reason) and Finance's own plus and minus lines.

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;
  const format = ui.format;

  function dayText(dateKey) {
    return format.date(dateKey + "T12:00:00");
  }

  App.views.people = function people(params, query) {
    const store = App.store;
    const session = store.session();
    const meals = App.finance.meals;
    const isManager = session.role === "outletManager";
    const today = App.dateKey();
    const outletId = isManager ? session.outletId : (store.outlet(query.outlet) ? query.outlet : session.hqOutletFilter || "OUT01");
    const dateKey = isManager ? today : (/^\d{4}-\d{2}-\d{2}$/.test(query.date || "") ? query.date : App.shiftDay(today, -1));
    const refusal = store.dayRefusal(outletId, dateKey, "outletManager");
    const record = store.peopleRecord(outletId, dateKey);
    const errorText = h("p", { class: "text-red", role: "alert", hidden: true });
    const reasonInput = h("input", { class: "input", id: "people-reason", type: "text", placeholder: "For example: dinner count came in late" });
    const inputs = {};
    meals.forEach(function (meal) {
      inputs[meal.key] = h("input", { class: "input input-qty", id: "people-" + meal.key, type: "number", min: "0", step: "1", inputmode: "numeric", disabled: Boolean(refusal), value: record ? String(record.people[meal.key] || 0) : "" });
    });

    function save() {
      const counts = {};
      const wrong = meals.find(function (meal) {
        counts[meal.key] = Number(inputs[meal.key].value);
        return !inputs[meal.key].validity.valid || counts[meal.key] < 0;
      });
      const result = wrong ? { ok: false, error: "Check the number for " + wrong.label.toLowerCase() + ". Whole numbers only." } : store.savePeople(outletId, dateKey, counts, reasonInput.value);
      if (!result.ok) {
        errorText.textContent = result.error;
        errorText.hidden = false;
        return;
      }
      ui.toast(isManager ? "Today's people are saved. The Chef can see them now." : "The day is corrected and the P&L is up to date.", "checkCircle");
      App.router.go(isManager ? "#/people" : "#/daily-pl?month=" + dateKey.slice(0, 7));
    }

    function open(changes) {
      const next = Object.assign({ outlet: outletId, date: dateKey }, changes);
      App.router.go("#/people?outlet=" + next.outlet + "&date=" + next.date);
    }
    const dayInput = h("input", { class: "input", id: "people-date", type: "date", max: today, value: dateKey, onChange: function () { open({ date: dayInput.value || dateKey }); } });
    const outletSelect = h("select", { class: "select", id: "people-outlet", onChange: function () { open({ outlet: outletSelect.value }); } }, store.state.outlets.map(function (outlet) {
      return h("option", { value: outlet.id, selected: outlet.id === outletId }, store.outletLabel(outlet.id));
    }));
    const recent = store.state.dayRecords.filter(function (row) { return row.outletId === outletId && row.date < dateKey; })
      .sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 7);

    return h("div", { class: "stack" },
      h("h1", { class: "page-title" }, isManager ? "People served today" : "Correct a day's people"),
      ui.actionBanner(refusal || (isManager
        ? (record ? "Today's people are in. Change a meal if the count moves." : "Key in the people for each meal. The Chef cooks for them, and sales are worked out from them.")
        : "Correct the people per meal. Sales follow, and your reason is kept."), null, null, { calm: Boolean(isManager && record) }),
      isManager ? null : ui.card(null, h("div", { class: "filters" },
        h("div", { class: "field" }, h("label", { class: "field-label", for: "people-outlet" }, "Outlet"), outletSelect),
        h("div", { class: "field" }, h("label", { class: "field-label", for: "people-date" }, "Day"), dayInput))),
      ui.card(store.outletLabel(outletId) + " · " + dayText(dateKey), h("div", { class: "stack" },
        h("div", { class: "meal-grid" }, meals.map(function (meal) {
          return h("div", { class: "field" }, h("label", { class: "field-label", for: "people-" + meal.key }, meal.label), inputs[meal.key]);
        })),
        isManager || refusal ? null : h("div", { class: "field" }, h("label", { class: "field-label", for: "people-reason" }, "Reason for the correction"), reasonInput),
        errorText,
        refusal ? null : h("div", { class: "button-row" }, h("button", { class: "btn", type: "button", onClick: save }, ui.icon("checkCircle"), isManager ? "Save people" : "Save correction")))),
      ui.card("The seven days before", ui.dataTable([
        { label: "Day", render: function (row) { return h("strong", null, dayText(row.date)); } },
      ].concat(meals.map(function (meal) {
        return { label: meal.label, num: true, render: function (row) { return format.number(row.people[meal.key]); } };
      })), recent, { empty: "No earlier days yet." })));
  };

  App.views.salesLines = function salesLines(params, query) {
    const store = App.store;
    const session = store.session();
    const isFinance = session.role === "finance";
    const today = App.dateKey();
    const outletFilter = session.hqOutletFilter || "";
    const lines = store.state.salesLines.filter(function (line) { return !outletFilter || line.outletId === outletFilter; })
      .sort(function (a, b) { return b.date.localeCompare(a.date); });
    const outletSelect = h("select", { class: "select", id: "line-outlet" }, store.state.outlets.map(function (outlet) {
      return h("option", { value: outlet.id, selected: outlet.id === (query.outlet || outletFilter || "OUT01") }, store.outletLabel(outlet.id));
    }));
    const dayInput = h("input", { class: "input", id: "line-date", type: "date", max: today, value: query.date || today });
    const labelInput = h("input", { class: "input", id: "line-label", type: "text", placeholder: "For example: Extra meals" });
    const signSelect = h("select", { class: "select", id: "line-sign" }, h("option", { value: "1" }, "Plus (+)"), h("option", { value: "-1" }, "Minus (-)"));
    const amountInput = h("input", { class: "input", id: "line-amount", type: "number", min: "0", step: "0.01", inputmode: "decimal", placeholder: "0.00" });
    const reasonInput = h("input", { class: "input", id: "line-reason", type: "text", placeholder: "Why this line is needed" });
    const errorText = h("p", { class: "text-red", role: "alert", hidden: true });

    function finish(result, message) {
      if (!result.ok) {
        errorText.textContent = result.error;
        errorText.hidden = false;
        return;
      }
      ui.toast(message, "checkCircle");
      App.router.render();
    }

    function add() {
      const amount = Math.abs(Number(amountInput.value) || 0) * Number(signSelect.value);
      finish(store.addSalesLine({ outletId: outletSelect.value, date: dayInput.value, label: labelInput.value, amount: amount, reason: reasonInput.value }), "The line is added and sales are up to date.");
    }

    function field(id, label, control) {
      return h("div", { class: "field" }, h("label", { class: "field-label", for: id }, label), control);
    }

    return h("div", { class: "stack" },
      h("h1", { class: "page-title" }, "Sales lines"),
      ui.actionBanner("Sales come from the people served. A line adds to a day's sales, or takes away from it, and always says why.", null, null, { calm: true }),
      isFinance ? ui.card("Add a line", h("div", { class: "stack" },
        h("div", { class: "line-grid" },
          field("line-outlet", "Outlet", outletSelect), field("line-date", "Day", dayInput), field("line-label", "Name", labelInput),
          field("line-sign", "Plus or minus", signSelect), field("line-amount", "Amount (RM)", amountInput), field("line-reason", "Reason", reasonInput)),
        errorText,
        h("div", { class: "button-row" }, h("button", { class: "btn", type: "button", onClick: add }, ui.icon("plus"), "Add line")))) : null,
      ui.card("Lines", ui.dataTable([
        { label: "Day", render: function (line) { return h("strong", null, dayText(line.date)); } },
        { label: "Outlet", render: function (line) { return store.outletLabel(line.outletId); } },
        { label: "Name", render: function (line) { return line.label; } },
        { label: "Amount", num: true, render: function (line) { return h("strong", { class: line.amount < 0 ? "text-red" : "text-green" }, (line.amount < 0 ? "- " : "+ ") + format.money(Math.abs(line.amount))); } },
        { label: "Reason", render: function (line) { return line.reason + " (" + line.by + ")"; } },
        { label: "", render: function (line) {
          if (store.lockOf(line.date.slice(0, 7))) {
            return h("span", { class: "badge badge-draft" }, "Locked");
          }
          return isFinance ? h("button", { class: "btn btn-danger btn-small", type: "button", onClick: function () { finish(store.removeSalesLine(line.id), "The line is removed."); } }, "Remove") : "";
        } },
      ], lines, { empty: "No lines yet." })));
  };
})(window.App);
