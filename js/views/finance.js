// Sajian Nusantara - the finance dashboard: the month's sales, cost and gross profit, the cost % of every day against
// the target, where the cost goes against HQ's targets per person, and the outlets side by side.

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;
  const format = ui.format;

  function percentText(value) {
    return value === null || value === undefined ? "-" : value.toFixed(1) + "%";
  }

  function wholeMoney(value) {
    return (value < 0 ? "-RM " : "RM ") + format.number(Math.round(Math.abs(value)));
  }

  function dayText(dateKey) {
    return format.date(dateKey + "T12:00:00");
  }

  // The finance pages share one month in the address, and the outlet picker at the top of the page
  function chosenMonth(query) {
    return App.finance.months().indexOf(query.month) !== -1 ? query.month : App.finance.openingMonth();
  }

  function monthSelect(month, onPick) {
    const select = h("select", { class: "select", "aria-label": "Month", onChange: function () { onPick(select.value); } }, App.finance.months().map(function (key) {
      return h("option", { value: key, selected: key === month }, App.finance.monthLabel(key) + (App.store.lockOf(key) ? " (locked)" : ""));
    }));
    return select;
  }

  // ---------- One day, opened from the chart or the daily P&L ----------

  function correctButtons(outletId, dateKey) {
    if (App.store.dayRefusal(outletId, dateKey, "none")) {
      return null;
    }
    const link = "?outlet=" + outletId + "&date=" + dateKey;
    return [
      h("a", { class: "btn btn-outline", href: "#/people" + link, onClick: ui.closeModal }, "Correct people"),
      h("a", { class: "btn", href: "#/usage" + link, onClick: ui.closeModal }, "Correct usage"),
    ];
  }

  function missingText(row) {
    return row.missingUsage && row.missingPeople ? "usage and people missing" : (row.missingUsage ? "usage missing" : "people missing");
  }

  function openOutletDay(outletId, dateKey) {
    const store = App.store;
    const finance = App.finance;
    const row = finance.outletDay(outletId, dateKey);
    const log = store.usageLog(outletId, dateKey);
    const lines = store.state.salesLines.filter(function (line) { return line.outletId === outletId && line.date === dateKey; });
    const entries = (log ? log.entries : []).map(function (entry) {
      const price = finance.priceOn(entry.itemId, dateKey);
      return { item: store.item(entry.itemId), qty: entry.qty, price: price, value: finance.round2(entry.qty * price) };
    }).sort(function (a, b) { return b.value - a.value; });
    const changed = (log ? log.changes.length : 0) + ((store.peopleRecord(outletId, dateKey) || { changes: [] }).changes.length);
    ui.openModal(store.outletLabel(outletId) + " · " + dayText(dateKey), h("div", { class: "stack" },
      row.complete ? h("dl", { class: "info-grid" },
        h("dt", null, "Sales"), h("dd", null, format.money(row.sales) + (row.lines ? " (lines " + (row.lines < 0 ? "- " : "+ ") + format.money(Math.abs(row.lines)) + ")" : "")),
        h("dt", null, "Cost"), h("dd", null, format.money(row.cost)),
        h("dt", null, "Gross profit"), h("dd", null, format.money(row.profit)),
        h("dt", null, "Cost %"), h("dd", null, percentText(row.percent)),
        h("dt", null, "People"), h("dd", null, format.number(row.people)))
        : h("p", { class: "text-red" }, "This day is not counted yet: " + missingText(row) + "."),
      lines.length ? h("ul", null, lines.map(function (line) { return h("li", null, line.label + " " + (line.amount < 0 ? "- " : "+ ") + format.money(Math.abs(line.amount)) + " - " + line.reason); })) : null,
      entries.length ? ui.dataTable([
        { label: "Item", render: function (entry) { return h("strong", null, entry.item.name); } },
        { label: "Used", num: true, render: function (entry) { return format.qty(entry.qty, entry.item.unit); } },
        { label: "Price that day", num: true, render: function (entry) { return format.money(entry.price); } },
        { label: "Cost", num: true, render: function (entry) { return format.money(entry.value); } },
      ], entries) : null,
      entries.length ? h("p", { class: "muted" }, "Plus the daily amounts for gas, trays, cleaning and other: " + format.money(finance.groups.filter(function (group) { return group.daily; }).reduce(function (sum, group) { return sum + finance.dailyAmountOn(group.key, dateKey); }, 0)) + ".") : null,
      changed ? h("p", { class: "muted" }, "This day was changed " + format.count(changed, "time") + " after it was first saved. The reasons are kept with it.") : null), correctButtons(outletId, dateKey));
  }

  function openDay(dateKey, outletId) {
    if (outletId) {
      openOutletDay(outletId, dateKey);
      return;
    }
    const rows = App.store.state.outlets.map(function (outlet) { return App.finance.outletDay(outlet.id, dateKey); })
      .sort(function (a, b) { return (b.percent === null ? 1000 : b.percent) - (a.percent === null ? 1000 : a.percent); });
    const target = App.store.state.settings.targets.costPercent;
    ui.openModal("All outlets · " + dayText(dateKey), h("div", { class: "stack" },
      h("p", { class: "muted" }, "Highest cost first. Pick an outlet to see what it used."),
      ui.dataTable([
        { label: "Outlet", render: function (row) { return h("strong", null, App.store.outletLabel(row.outletId)); } },
        { label: "Sales", num: true, render: function (row) { return row.complete ? format.money(row.sales) : "-"; } },
        { label: "Cost", num: true, render: function (row) { return row.complete ? format.money(row.cost) : "-"; } },
        { label: "Cost %", num: true, render: function (row) {
          return row.complete ? h("strong", { class: row.percent > target ? "text-red" : null }, percentText(row.percent)) : h("span", { class: "badge badge-short" }, missingText(row));
        } },
      ], rows, { onRowClick: function (row) { openOutletDay(row.outletId, dateKey); } })));
  }

  // ---------- The dashboard ----------

  function groupRows(report) {
    const targets = App.store.state.settings.targets.groups;
    const people = report.total.fullDays;
    const rows = App.finance.groups.map(function (group) {
      const actual = people ? report.total.costs[group.key] / people : 0;
      // compared as the reader sees them, to the sen
      return { group: group, actual: actual, target: targets[group.key], over: App.finance.round2(actual) > targets[group.key] };
    }).sort(function (a, b) { return b.actual - a.actual; });
    const top = Math.max.apply(null, rows.map(function (row) { return Math.max(row.actual, row.target); }).concat([0.01]));
    return h("div", { class: "bar-list" }, rows.map(function (row) {
      return h("div", { class: "bar-row" },
        h("div", { class: "bar-label" },
          h("span", null, row.group.label, row.over ? [" ", h("span", { class: "badge badge-short" }, "Over")] : null),
          h("span", { class: "bar-value" }, h("strong", null, row.actual.toFixed(2)), " / " + row.target.toFixed(2))),
        h("div", { class: "bar-track has-target" },
          h("div", { class: "bar-fill" + (row.over ? " is-red" : ""), style: "width: " + Math.max(1, (row.actual / top) * 100) + "%" }),
          h("span", { class: "bar-target", style: "left: " + (row.target / top) * 100 + "%" })));
    }));
  }

  App.views.finance = function financeDashboard(params, query) {
    const store = App.store;
    const session = store.session();
    const outletId = session.hqOutletFilter || "";
    const month = chosenMonth(query);
    const report = App.finance.month(month, outletId);
    const total = report.total;
    const target = store.state.settings.targets.costPercent;
    const streak = App.finance.overStreak(report.days, target);
    const overDays = report.days.filter(function (day) { return day.percent !== null && day.percent > target; }).length;
    const home = session.role === "finance" ? "#/dashboard" : "#/finance";
    const plLink = "#/daily-pl?month=" + month;

    let banner;
    if (!total.counted) {
      banner = ui.actionBanner("No complete day in " + report.label + " yet. A day counts once its usage and its people are in.", null, null);
    } else if (streak >= 2) {
      banner = ui.actionBanner("Cost has been over the " + target + "% target for " + streak + " days in a row" + (total.percent <= target ? ", even though the month is still under it." : "."), "See the days", plLink);
    } else if (total.percent > target) {
      banner = ui.actionBanner(report.label + " is over the " + target + "% cost target.", "See the days", plLink);
    } else {
      banner = ui.actionBanner(report.label + " is within the " + target + "% cost target.", "See the days", plLink, { calm: true });
    }

    return h("div", { class: "stack" },
      h("div", { class: "page-head" },
        h("h1", { class: "page-title" }, "Finance"),
        monthSelect(month, function (key) { App.router.go(home + "?month=" + key); })),
      banner,
      h("div", { class: "stat-grid is-money" },
        ui.statCard("Sales", wholeMoney(total.sales)),
        ui.statCard("Cost", wholeMoney(total.cost)),
        ui.statCard("Gross profit" + (total.percent === null ? "" : " (" + percentText(100 - total.percent) + ")"), wholeMoney(total.profit)),
        ui.statCard("Cost % (target " + target + "%)", percentText(total.percent), null, { danger: total.percent !== null && total.percent > target, good: total.percent !== null && total.percent <= target })),
      h("div", { class: "dash-grid" }, h("div", { class: "stack is-top" }, ui.card("Cost % by day", h("div", null,
        h("p", { class: "muted card-note" }, (outletId ? store.outletLabel(outletId) : "All 16 outlets") + ". ",
          h("span", { class: "key-dot" }), " within target ", h("span", { class: "key-diamond" }), " over target (" + format.count(overDays, "day") + "). Pick a day to open it."),
        App.charts.costPercent(report.days, target, function (day) {
          return day.percent === null ? [["Not counted", missingText(day.missing[0] || day)]] : [
            ["Cost %", percentText(day.percent)], ["Target", target + "%"], ["Sales", wholeMoney(day.sales)], ["Cost", wholeMoney(day.cost)],
          ];
        }, function (day) { openDay(day.date, outletId); }))),
      total.missing.length ? ui.card("Not counted yet", h("div", { class: "stack" },
        h("p", { class: "muted" }, "These days are left out of the figures until they are complete."),
        ui.dataTable([
          { label: "Day", render: function (row) { return h("strong", null, dayText(row.date)); } },
          { label: "Outlet", render: function (row) { return store.outletLabel(row.outletId); } },
          { label: "Missing", render: function (row) { return h("span", { class: "badge badge-short" }, missingText(row)); } },
        ], total.missing.slice().reverse().slice(0, 5), { onRowClick: function (row) { openOutletDay(row.outletId, row.date); } }),
        total.missing.length > 5 ? h("p", { class: "muted" }, "And " + (total.missing.length - 5) + " more. The daily P&L marks them all.") : null)) : null),
        ui.card("Where the cost goes", h("div", null,
          h("p", { class: "muted card-note" }, "RM per person a day / HQ's target (the mark)"),
          groupRows(report)))),
      outletId ? null : ui.card("Outlets", ui.dataTable([
        { label: "Outlet", render: function (row) { return h("strong", null, store.outletLabel(row.outlet.id)); } },
        { label: "Sales", num: true, render: function (row) { return format.money(row.sales); } },
        { label: "Cost", num: true, render: function (row) { return format.money(row.cost); } },
        { label: "Gross profit", num: true, render: function (row) { return format.money(row.profit); } },
        { label: "Cost %", num: true, render: function (row) { return h("strong", { class: row.percent > target ? "text-red" : "text-green" }, percentText(row.percent)); } },
      ], report.outlets.slice().sort(function (a, b) { return (b.percent || 0) - (a.percent || 0); }), { onRowClick: function (row) {
        session.hqOutletFilter = row.outlet.id;
        store.save();
        App.router.go(home + "?month=" + month);
      } }), h("span", { class: "muted" }, "Highest cost % first. Pick one to see it alone")));
  };

  App.financeUi = { percentText: percentText, dayText: dayText, chosenMonth: chosenMonth, monthSelect: monthSelect, openDay: openDay };
})(window.App);
