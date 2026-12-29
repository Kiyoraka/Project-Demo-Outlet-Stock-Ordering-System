// Sajian Nusantara - summary reports (R9): by outlet, by item, ordered vs received and stock usage, for any date range.
// Usage is valued at the price of its day. A daily chart drawn as SVG, the breakdown as bars and a table; Export Excel saves a real CSV file, Print / PDF uses the browser.

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;
  const format = ui.format;
  const DAY = 24 * 3600 * 1000;

  const views = [
    { key: "outlet", label: "By outlet" },
    { key: "item", label: "By item" },
    { key: "received", label: "Ordered vs received" },
    { key: "usage", label: "Stock usage" },
  ];
  const ranges = [
    { key: "week", label: "Last 7 days" },
    { key: "month", label: "This month" },
    { key: "30", label: "Last 30 days" },
    { key: "custom", label: "Custom" },
  ];
  const finalStatuses = ["approved", "sent", "received", "shortReceived"];

  function rangeDates(query) {
    const today = App.dateKey();
    if (query.range === "custom" && query.from && query.to) {
      return { from: query.from <= query.to ? query.from : query.to, to: query.from <= query.to ? query.to : query.from };
    }
    if (query.range === "month") {
      return { from: today.slice(0, 8) + "01", to: today };
    }
    const days = query.range === "30" ? 29 : 6;
    return { from: App.dateKey(Date.now() - days * DAY), to: today };
  }

  function daysBetween(from, to) {
    const list = [];
    const cursor = new Date(from + "T00:00:00");
    const end = new Date(to + "T00:00:00");
    while (cursor <= end && list.length < 120) {
      list.push(App.dateKey(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    return list;
  }

  function lineValue(line, qtyKey) {
    const item = App.store.item(line.itemId);
    return (line[qtyKey] || 0) * item.price;
  }

  function buildReport(viewKey, dates) {
    const store = App.store;
    const days = daysBetween(dates.from, dates.to);
    const inRange = function (iso) { const key = App.dateKey(iso); return key >= dates.from && key <= dates.to; };
    const orders = store.state.orders.filter(function (order) { return finalStatuses.indexOf(order.status) !== -1 && inRange(order.createdAt); });
    const money = function (value) { return format.money(value); };

    if (viewKey === "item") {
      const byItem = {};
      orders.forEach(function (order) {
        order.lines.forEach(function (line) {
          byItem[line.itemId] = byItem[line.itemId] || { qty: 0, value: 0 };
          byItem[line.itemId].qty += line.current;
          byItem[line.itemId].value += lineValue(line, "current");
        });
      });
      const rows = Object.keys(byItem).map(function (itemId) { return { item: store.item(itemId), qty: byItem[itemId].qty, value: byItem[itemId].value }; })
        .sort(function (a, b) { return b.value - a.value; });
      return {
        title: "Order value per day",
        chart: App.charts.daily(days, function (day) {
          return orders.filter(function (order) { return App.dateKey(order.createdAt) === day; }).reduce(function (sum, order) { return sum + store.orderTotal(order); }, 0);
        }, function (value) { return "RM " + Math.round(value); }),
        bars: rows.slice(0, 8).map(function (row) { return { label: row.item.name, value: row.value, valueText: money(row.value) }; }),
        columns: [
          { label: "Item", render: function (row) { return row.item.name; } },
          { label: "Quantity", num: true, render: function (row) { return format.qty(row.qty, row.item.unit); } },
          { label: "Value", num: true, render: function (row) { return money(row.value); } },
        ],
        rows: rows,
        csvHeader: ["Item", "Unit", "Quantity", "Value (RM)"],
        csvRows: rows.map(function (row) { return [row.item.name, row.item.unit, row.qty, row.value.toFixed(2)]; }),
        total: "Total " + money(rows.reduce(function (sum, row) { return sum + row.value; }, 0)),
      };
    }

    if (viewKey === "received") {
      const received = orders.filter(function (order) { return order.status === "received" || order.status === "shortReceived"; });
      const rows = store.state.outlets.map(function (outlet) {
        const mine = received.filter(function (order) { return order.outletId === outlet.id; });
        let ordered = 0;
        let got = 0;
        let shortLines = 0;
        mine.forEach(function (order) {
          order.lines.forEach(function (line) {
            ordered += lineValue(line, "current");
            got += lineValue(line, "received");
            if (line.received < line.current) {
              shortLines += 1;
            }
          });
        });
        return { outlet: outlet, ordered: ordered, received: got, shortLines: shortLines, difference: ordered - got };
      }).filter(function (row) { return row.ordered > 0; }).sort(function (a, b) { return b.difference - a.difference; });
      return {
        title: "Value short per day",
        chart: App.charts.daily(days, function (day) {
          return received.filter(function (order) { return App.dateKey(order.receiving.at) === day; }).reduce(function (sum, order) {
            return sum + order.lines.reduce(function (inner, line) { return inner + lineValue(line, "current") - lineValue(line, "received"); }, 0);
          }, 0);
        }, function (value) { return "RM " + Math.round(value); }),
        bars: rows.slice(0, 8).map(function (row) { return { label: row.outlet.name, value: row.difference, valueText: money(row.difference), tone: "red" }; }),
        columns: [
          { label: "Outlet", render: function (row) { return row.outlet.name + " - " + row.outlet.area; } },
          { label: "Ordered", num: true, render: function (row) { return money(row.ordered); } },
          { label: "Received", num: true, render: function (row) { return money(row.received); } },
          { label: "Short lines", num: true, render: function (row) { return row.shortLines; } },
          { label: "Difference", num: true, render: function (row) { return h("span", { class: row.difference > 0 ? "text-red" : null }, money(row.difference)); } },
        ],
        rows: rows,
        csvHeader: ["Outlet", "Ordered (RM)", "Received (RM)", "Short lines", "Difference (RM)"],
        csvRows: rows.map(function (row) { return [row.outlet.name + " - " + row.outlet.area, row.ordered.toFixed(2), row.received.toFixed(2), row.shortLines, row.difference.toFixed(2)]; }),
        total: "Total short " + money(rows.reduce(function (sum, row) { return sum + row.difference; }, 0)),
      };
    }

    if (viewKey === "usage") {
      const logs = store.state.dailyLogs.filter(function (log) { return log.date >= dates.from && log.date <= dates.to; });
      const byItem = {};
      logs.forEach(function (log) {
        log.entries.forEach(function (entry) {
          byItem[entry.itemId] = byItem[entry.itemId] || { qty: 0, value: 0 };
          byItem[entry.itemId].qty += entry.qty;
          byItem[entry.itemId].value += entry.qty * App.finance.priceOn(entry.itemId, log.date);
        });
      });
      const rows = Object.keys(byItem).map(function (itemId) {
        const item = store.item(itemId);
        return { item: item, qty: App.finance.round2(byItem[itemId].qty), value: byItem[itemId].value };
      }).sort(function (a, b) { return b.value - a.value; });
      return {
        title: "Daily usage logs received",
        chart: App.charts.daily(days, function (day) {
          return logs.filter(function (log) { return log.date === day; }).length;
        }, function (value) { return String(Math.round(value)); }),
        bars: rows.slice(0, 8).map(function (row) { return { label: row.item.name, value: row.value, valueText: format.qty(row.qty, row.item.unit) + " · " + money(row.value) }; }),
        columns: [
          { label: "Item", render: function (row) { return row.item.name; } },
          { label: "Used", num: true, render: function (row) { return format.qty(row.qty, row.item.unit); } },
          { label: "Value used", num: true, render: function (row) { return money(row.value); } },
        ],
        rows: rows,
        csvHeader: ["Item", "Unit", "Used", "Value (RM)"],
        csvRows: rows.map(function (row) { return [row.item.name, row.item.unit, row.qty, row.value.toFixed(2)]; }),
        total: format.count(logs.length, "daily log") + " in this range",
      };
    }

    // By outlet (the default)
    const rows = store.state.outlets.map(function (outlet) {
      const mine = orders.filter(function (order) { return order.outletId === outlet.id; });
      return { outlet: outlet, count: mine.length, value: mine.reduce(function (sum, order) { return sum + store.orderTotal(order); }, 0) };
    }).sort(function (a, b) { return b.value - a.value; });
    return {
      title: "Order value per day",
      chart: App.charts.daily(days, function (day) {
        return orders.filter(function (order) { return App.dateKey(order.createdAt) === day; }).reduce(function (sum, order) { return sum + store.orderTotal(order); }, 0);
      }, function (value) { return "RM " + Math.round(value); }),
      bars: rows.slice(0, 8).map(function (row) { return { label: row.outlet.name + " - " + row.outlet.area, value: row.value, valueText: money(row.value) }; }),
      columns: [
        { label: "Outlet", render: function (row) { return row.outlet.name + " - " + row.outlet.area; } },
        { label: "Orders", num: true, render: function (row) { return row.count; } },
        { label: "Value", num: true, render: function (row) { return money(row.value); } },
      ],
      rows: rows,
      csvHeader: ["Outlet", "Orders", "Value (RM)"],
      csvRows: rows.map(function (row) { return [row.outlet.name + " - " + row.outlet.area, row.count, row.value.toFixed(2)]; }),
      total: "Total " + money(rows.reduce(function (sum, row) { return sum + row.value; }, 0)),
    };
  }

  App.views.reports = function reports(params, query) {
    const viewKey = views.some(function (entry) { return entry.key === query.view; }) ? query.view : "outlet";
    const rangeKey = ranges.some(function (entry) { return entry.key === query.range; }) ? query.range : "week";
    const dates = rangeDates({ range: rangeKey, from: query.from, to: query.to });
    const report = buildReport(viewKey, dates);
    const viewLabel = views.find(function (entry) { return entry.key === viewKey; }).label;

    function go(changes) {
      const next = Object.assign({ view: viewKey, range: rangeKey, from: dates.from, to: dates.to }, changes);
      const parts = ["view=" + next.view, "range=" + next.range];
      if (next.range === "custom") {
        parts.push("from=" + next.from, "to=" + next.to);
      }
      App.router.go("#/reports?" + parts.join("&"));
    }

    const fromInput = h("input", { class: "input", type: "date", id: "report-from", value: dates.from, onChange: function () { go({ range: "custom", from: fromInput.value || dates.from }); } });
    const toInput = h("input", { class: "input", type: "date", id: "report-to", value: dates.to, onChange: function () { go({ range: "custom", to: toInput.value || dates.to }); } });

    return h("div", { class: "stack" },
      h("h1", { class: "page-title" }, "Reports"),
      ui.actionBanner("Summaries by outlet and by item for any dates. Export to Excel or print to PDF.", null, null, { calm: true }),
      ui.card(null, h("div", { class: "stack no-print" },
        h("div", { class: "tabs", role: "tablist", "aria-label": "Report" }, views.map(function (entry) {
          return h("button", { class: "tab" + (entry.key === viewKey ? " is-active" : ""), type: "button", role: "tab", "aria-selected": String(entry.key === viewKey), onClick: function () { go({ view: entry.key }); } }, entry.label);
        })),
        h("div", { class: "filters" },
          h("div", { class: "field" }, h("span", { class: "field-label" }, "Dates"),
            h("div", { class: "segmented" }, ranges.map(function (entry) {
              return h("button", { type: "button", class: entry.key === rangeKey ? "is-active" : "", onClick: function () { go({ range: entry.key }); } }, entry.label);
            }))),
          h("div", { class: "field" }, h("label", { class: "field-label", for: "report-from" }, "From"), fromInput),
          h("div", { class: "field" }, h("label", { class: "field-label", for: "report-to" }, "To"), toInput)))),
      ui.card(viewLabel + " · " + format.date(dates.from + "T00:00:00") + " to " + format.date(dates.to + "T00:00:00"), h("div", { class: "stack" },
        h("h3", null, report.title),
        report.chart,
        report.bars.length ? ui.barList(report.bars) : null,
        ui.dataTable(report.columns, report.rows, { empty: "Nothing in this date range." }),
        h("div", { class: "summary-line" },
          h("span", { class: "total-amount" }, report.total),
          h("div", { class: "button-row no-print" },
            h("button", { class: "btn btn-outline btn-lg", type: "button", onClick: function () {
              App.charts.downloadCsv("sajian-nusantara-" + viewKey + "-" + dates.from + "-to-" + dates.to + ".csv", report.csvHeader, report.csvRows);
              ui.toast("Excel file (CSV) downloaded.", "download");
            } }, ui.icon("download"), "Export Excel"),
            h("button", { class: "btn btn-lg", type: "button", onClick: function () { window.print(); } }, ui.icon("printer"), "Print / PDF"))))));
  };
})(window.App);
