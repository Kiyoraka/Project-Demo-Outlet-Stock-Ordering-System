// Sajian Nusantara - the daily P&L. On screen it opens on the last seven days with cost % first and the cost lines folded
// into groups; the Excel file and the one-page print keep the full layout Finance knows. HQ locks a finished month.

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;
  const format = ui.format;

  function whole(value) {
    return format.number(Math.round(value));
  }

  function targetPercent() {
    return App.store.state.settings.targets.costPercent;
  }

  function scopeLabel(report) {
    return report.outletId ? App.store.outletLabel(report.outletId) : "All 16 outlets";
  }

  // ---------- Excel ----------

  function excelFile(report) {
    const finance = App.finance;
    const lastDay = finance.daysInMonth(report.month);
    const totalColumn = lastDay + 2;
    const column = App.xlsx.columnName;
    const lastDayColumn = column(lastDay + 1);
    const byDay = {};
    report.days.forEach(function (day) { byDay[Number(day.date.slice(8))] = day; });
    const rows = [];

    function text(value, style) {
      rows.push([{ value: value, style: style || "plain" }]);
    }
    // valueOf(day) for each counted day, a sum at the end; formulaOf(column letter) makes the row calculate in Excel
    function line(label, style, valueOf, totalValue, formulaOf, labelStyle) {
      const row = [{ value: label, style: labelStyle || "plain" }];
      const number = rows.length + 1;
      for (let day = 1; day <= lastDay; day += 1) {
        const data = byDay[day];
        const counted = Boolean(data && data.counted);
        row.push({ value: counted ? valueOf(data) : null, style: style, formula: counted && formulaOf ? formulaOf(column(day + 1)) : null });
      }
      row.push({ value: totalValue, style: style, formula: formulaOf ? formulaOf(column(totalColumn)) : "SUM(B" + number + ":" + lastDayColumn + number + ")" });
      rows.push(row);
      return number;
    }

    text("SAJIAN NUSANTARA", "title");
    text("Trading and Profit & Loss Account", "bold");
    text(finance.monthLabel(report.month) + " - " + scopeLabel(report) + (report.lock ? " - locked by " + report.lock.by : ""));
    text("Days without both usage and people are left blank and are not counted.", "note");
    rows.push([]);
    const head = [{ value: "RM", style: "head" }];
    for (let day = 1; day <= lastDay; day += 1) {
      head.push({ value: day, style: "head" });
    }
    head.push({ value: "TOTAL", style: "head" });
    rows.push(head);
    const total = report.total;
    line("People", "whole", function (day) { return day.people; }, total.people);
    const meals = line("Meals served", "money", function (day) { return finance.round2(day.sales - day.lines); }, finance.round2(total.sales - total.lines));
    const lines = line("Sales lines (+/-)", "money", function (day) { return day.lines; }, total.lines);
    const sales = line("Sales", "moneyBold", function (day) { return day.sales; }, total.sales, function (letter) { return letter + meals + "+" + letter + lines; }, "bold");
    rows.push([]);
    text("Less: Cost of Goods Sold", "bold");
    const first = rows.length + 1;
    finance.groups.forEach(function (group) {
      line(group.label, "money", function (day) { return day.costs[group.key]; }, total.costs[group.key]);
    });
    const last = rows.length;
    const cost = line("Total cost", "moneyBold", function (day) { return day.cost; }, total.cost, function (letter) { return "SUM(" + letter + first + ":" + letter + last + ")"; }, "bold");
    rows.push([]);
    line("GROSS PROFIT / (LOSS)", "moneyBold", function (day) { return day.profit; }, total.profit, function (letter) { return letter + sales + "-" + letter + cost; }, "bold");
    rows.push([]);
    const share = function (value) { return value === null ? 0 : value / 100; };
    const percentRow = line("% Cost of Goods Sold", "percentBold", function (day) { return share(day.percent); }, share(total.percent), function (letter) { return "IF(" + letter + sales + "=0,0," + letter + cost + "/" + letter + sales + ")"; }, "bold");
    const targetRow = line("% Target", "percent", function () { return share(targetPercent()); }, share(targetPercent()), function () { return String(share(targetPercent())); });
    line("Under / (over) target", "percent", function (day) { return share(targetPercent() - day.percent); }, total.percent === null ? 0 : share(targetPercent() - total.percent), function (letter) { return letter + targetRow + "-" + letter + percentRow; });
    line("% Gross Profit", "percentBold", function (day) { return share(100 - day.percent); }, total.percent === null ? 0 : share(100 - total.percent), function (letter) { return "1-" + letter + percentRow; }, "bold");

    const widths = [27];
    for (let day = 1; day <= lastDay; day += 1) {
      widths.push(11.5);
    }
    widths.push(14);
    return App.xlsx.build({ name: "P&L " + report.month, rows: rows, widths: widths, freeze: { column: 1, row: 6 }, landscape: true });
  }

  function fileName(report) {
    return "sajian-nusantara-pl-" + report.month + "-" + (report.outletId ? report.outletId.toLowerCase() : "all-outlets") + ".xlsx";
  }

  // ---------- On paper: the whole month, every line ----------

  function printTable(report) {
    const target = targetPercent();
    const days = report.days;
    const outletCount = report.outletId ? 1 : App.store.state.outlets.length;

    function row(label, valueOf, options) {
      const settings = options || {};
      return h("tr", { class: settings.rowClass || null },
        h("th", { scope: "row" }, label),
        days.map(function (day) {
          return h("td", { class: settings.tone && day.counted ? settings.tone(day) : null }, day.counted ? valueOf(day) : "-");
        }),
        h("td", { class: "is-total" + (settings.tone && report.total.counted ? " " + (settings.tone(report.total) || "") : "") }, report.total.counted ? valueOf(report.total) : "-"));
    }
    const overTone = function (day) { return day.percent > target ? "text-red" : ""; };
    return h("div", { class: "print-only" }, h("table", { class: "pl-table" },
      h("thead", null, h("tr", null,
        h("th", { scope: "col" }, "RM"),
        days.map(function (day) {
          return h("th", { scope: "col", class: day.counted < outletCount ? "is-partly" : null }, String(Number(day.date.slice(8))) + (day.counted < outletCount ? "*" : ""));
        }),
        h("th", { scope: "col", class: "is-total" }, "Total"))),
      h("tbody", null,
        row("People", function (day) { return whole(day.people); }),
        row("Meals served", function (day) { return whole(day.sales - day.lines); }),
        row("Sales lines (+/-)", function (day) { return day.lines ? whole(day.lines) : "0"; }),
        row("Sales", function (day) { return whole(day.sales); }, { rowClass: "is-strong" }),
        App.finance.groups.map(function (group) { return row(group.label, function (day) { return whole(day.costs[group.key]); }, { rowClass: "is-cost" }); }),
        row("Total cost", function (day) { return whole(day.cost); }, { rowClass: "is-strong" }),
        row("Gross profit", function (day) { return whole(day.profit); }, { rowClass: "is-strong" }),
        row("Cost %", function (day) { return day.percent.toFixed(1); }, { rowClass: "is-strong", tone: overTone }),
        row("Target %", function () { return target.toFixed(1); }),
        row("Gross profit %", function (day) { return (100 - day.percent).toFixed(1); }))));
  }

  // ---------- On screen ----------

  // Which groups are open, kept while the visitor moves between months and outlets
  const openGroups = { sales: false, food: true, daily: false };

  function costPill(percent, target) {
    if (percent === null) {
      return h("span", { class: "pl-none" }, "-");
    }
    const over = percent > target;
    return h("span", { class: "pl-pill " + (over ? "is-over" : "is-under") }, h("span", { "aria-hidden": "true" }, over ? "\u25B2" : "\u25BC"), percent.toFixed(1), h("span", { class: "visually-hidden" }, over ? " over the target" : " within the target"));
  }

  function screenTable(report, view) {
    const target = targetPercent();
    const days = view === "month" ? report.days : report.days.slice(-7);
    const outletCount = report.outletId ? 1 : App.store.state.outlets.length;
    const today = App.dateKey();
    const dayClass = days.map(function (day) {
      const weekday = new Date(day.date + "T12:00:00").getDay();
      return (weekday === 0 || weekday === 6 ? "is-weekend" : "") + (day.date === today ? " is-today" : "");
    });

    function number(value) {
      const rounded = Math.round(value);
      return rounded === 0 ? h("span", { class: "pl-none" }, "-") : format.number(rounded);
    }
    function row(label, valueOf, rowClass) {
      return h("tr", { class: rowClass || null }, h("th", { scope: "row" }, label),
        days.map(function (day, index) { return h("td", { class: dayClass[index].trim() || null }, day.counted ? valueOf(day) : h("span", { class: "pl-none" }, "-")); }),
        h("td", { class: "is-total" }, report.total.counted ? valueOf(report.total) : "-"));
    }
    // A row that opens and closes the lines under it
    function group(key, label, valueOf, lines, rowClass) {
      const button = h("button", { class: "pl-fold", type: "button", onClick: function () {
        openGroups[key] = !openGroups[key];
        show();
      } }, h("span", { class: "pl-caret", "aria-hidden": "true" }), label);
      function show() {
        button.setAttribute("aria-expanded", String(openGroups[key]));
        lines.forEach(function (line) { line.hidden = !openGroups[key]; });
      }
      show();
      return [row(button, valueOf, rowClass)].concat(lines);
    }
    function sumOf(groups) {
      return function (day) { return number(groups.reduce(function (sum, entry) { return sum + day.costs[entry.key]; }, 0)); };
    }
    const food = App.finance.groups.filter(function (entry) { return !entry.daily; })
      .sort(function (a, b) { return report.total.costs[b.key] - report.total.costs[a.key]; });
    const daily = App.finance.groups.filter(function (entry) { return entry.daily; });
    const lineOf = function (entry) { return row(entry.label, function (day) { return number(day.costs[entry.key]); }, "is-line"); };

    const scroller = h("div", { class: "pl-scroll", tabindex: "0", role: "region", "aria-label": "Daily P&L, scroll sideways for more days" }, h("table", { class: "pl-view" + (view === "month" ? " is-month" : "") },
      h("thead", null, h("tr", null,
        h("th", { scope: "col" }, "RM"),
        days.map(function (day, index) {
          const partly = day.counted < outletCount;
          const date = new Date(day.date + "T12:00:00");
          return h("th", { scope: "col", class: (dayClass[index] + (partly ? " is-partly" : "")).trim() || null }, h("button", {
            type: "button", title: partly ? day.counted + " of " + outletCount + (outletCount === 1 ? " outlet" : " outlets") + " counted" : "Open this day",
            "aria-label": App.financeUi.dayText(day.date) + (partly ? ", not complete" : ""),
            onClick: function () { App.financeUi.openDay(day.date, report.outletId); },
          }, h("span", { class: "pl-weekday" }, day.date === today ? "Today" : date.toLocaleDateString("en-GB", { weekday: "short" })), h("span", { class: "pl-date" }, String(date.getDate()) + (partly ? "*" : ""))));
        }),
        h("th", { scope: "col", class: "is-total" }, h("span", { class: "pl-weekday" }, "Month"), h("span", { class: "pl-date" }, "Total")))),
      h("tbody", null,
        row(h("span", null, "Cost %", h("span", { class: "pl-sub" }, "Target " + target + "%")), function (day) { return costPill(day.percent, target); }, "is-percent"),
        group("sales", "Sales", function (day) { return number(day.sales); }, [
          row("People", function (day) { return number(day.people); }, "is-line"),
          row("Meals served", function (day) { return number(day.sales - day.lines); }, "is-line"),
          row("Sales lines (+/-)", function (day) { return number(day.lines); }, "is-line"),
        ], "is-block is-sales"),
        row("Cost", function (day) { return number(day.cost); }, "is-block is-cost-total"),
        group("food", "Food", sumOf(food), food.map(lineOf), "is-group"),
        group("daily", "Daily amounts", sumOf(daily), daily.map(lineOf), "is-group"),
        row(h("span", null, "Gross profit"), function (day) { return number(day.profit); }, "is-block is-profit"),
        row("Gross profit %", function (day) { return day.percent === null ? "-" : (100 - day.percent).toFixed(1) + "%"; }, "is-line"))));
    // The newest days sit next to the total, so start there
    window.requestAnimationFrame(function () { scroller.scrollLeft = scroller.scrollWidth; });
    return scroller;
  }

  App.views.profitLoss = function profitLoss(params, query) {
    const store = App.store;
    const session = store.session();
    const month = App.financeUi.chosenMonth(query);
    const report = App.finance.month(month, session.hqOutletFilter || "");
    const total = report.total;
    const running = month === App.dateKey().slice(0, 7);
    const view = query.view === "month" ? "month" : "week";

    function open(changes) {
      const next = Object.assign({ month: month, view: view }, changes);
      App.router.go("#/daily-pl?month=" + next.month + "&view=" + next.view);
    }

    function lock() {
      ui.confirmAction("Lock " + report.label + "?", (running ? "This month is not over yet: after locking, nobody can log usage, people or sales lines for it, not even today's. " : "") +
        (store.state.outlets.length && App.finance.month(month, "").total.missing.length ? "Some days are still incomplete and will stay out of the figures. " : "") + "Locking cannot be undone in the real system.", "Lock the month", function () {
        store.lockMonth(month);
        ui.toast(report.label + " is locked. Its figures can no longer change.", "lock");
        App.router.render();
      });
    }

    const note = report.lock
      ? { icon: "lock", text: report.label + " was locked by " + report.lock.by + " on " + format.date(report.lock.at) + ". Its figures can no longer change." }
      : (total.missing.length
        ? { icon: "alert", warn: true, text: format.count(total.missing.length, "outlet day is", "outlet days are") + " incomplete (*) and left out until the usage and the people are in." }
        : { icon: "checkCircle", text: "Every day so far is complete." });

    return h("div", { class: "stack pl-page" },
      h("div", { class: "page-head" },
        h("h1", { class: "page-title" }, "Daily P&L"),
        h("div", { class: "button-row" },
          h("div", { class: "segmented", role: "group", "aria-label": "Days to show" }, [["week", "Last 7 days"], ["month", "Whole month"]].map(function (choice) {
            return h("button", { type: "button", class: choice[0] === view ? "is-active" : null, "aria-pressed": String(choice[0] === view), onClick: function () { open({ view: choice[0] }); } }, choice[1]);
          })),
          App.financeUi.monthSelect(month, function (key) { open({ month: key }); }))),
      h("p", { class: "slim-note no-print" + (note.warn ? " is-warn" : "") }, ui.icon(note.icon), h("span", null, note.text)),
      ui.card(null, h("div", null,
        h("div", { class: "pl-title" }, h("strong", null, h("span", { class: "print-only" }, "Sajian Nusantara - "), "Trading and Profit & Loss Account"), h("span", null, report.label + " · " + scopeLabel(report) + (report.lock ? " · Locked" : ""))),
        h("div", { class: "no-print" }, screenTable(report, view)),
        printTable(report),
        h("p", { class: "muted card-note pl-foot" }, "Whole RM; the Excel file has the sen. * marks a day that is not complete. ", h("span", { class: "no-print" }, "Pick a day to open it.")),
        h("div", { class: "button-row no-print" },
          h("button", { class: "btn", type: "button", onClick: function () {
            App.charts.saveFile(fileName(report), excelFile(report));
            ui.toast("Excel file downloaded.", "download");
          } }, ui.icon("download"), "Export Excel"),
          h("button", { class: "btn btn-outline", type: "button", onClick: function () { window.print(); } }, ui.icon("printer"), "Print / PDF"),
          session.role === "hqApprover" && !report.lock ? h("button", { class: "btn btn-outline", type: "button", onClick: lock }, ui.icon("lock"), "Lock month") : null))));
  };

  App.excelProfitLoss = excelFile;
})(window.App);
