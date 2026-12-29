// Sajian Nusantara - the P&L maths. Sales = people per meal x that day's meal prices, plus Finance's own lines.
// Cost = the chef's usage x the item's price on that day, plus the daily amounts HQ sets. Every screen and the Excel
// file read their figures from here, so they can never disagree.

window.App = window.App || {};

(function (App) {
  "use strict";

  const groups = [
    { key: "dry", label: "Dry goods" },
    { key: "fresh", label: "Ice" },
    { key: "vegetables", label: "Vegetables" },
    { key: "fruit", label: "Fruit" },
    { key: "kuih", label: "Kuih & bread" },
    { key: "fish", label: "Fish" },
    { key: "chicken", label: "Chicken" },
    { key: "meat", label: "Meat" },
    { key: "gas", label: "Gas", daily: true },
    { key: "trays", label: "Trays & packaging", daily: true },
    { key: "cleaning", label: "Cleaning", daily: true },
    { key: "other", label: "Other", daily: true },
  ];

  const meals = [
    { key: "breakfast", label: "Breakfast" },
    { key: "morningTea", label: "Morning tea" },
    { key: "lunch", label: "Lunch" },
    { key: "afternoonTea", label: "Afternoon tea" },
    { key: "dinner", label: "Dinner" },
  ];

  function round2(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  function monthOf(dateKey) {
    return dateKey.slice(0, 7);
  }

  function monthLabel(month) {
    return new Date(month + "-01T12:00:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  }

  function daysInMonth(month) {
    const parts = month.split("-").map(Number);
    return new Date(parts[0], parts[1], 0).getDate();
  }

  // The months the demo holds, newest first
  function months() {
    const seen = {};
    App.store.state.dayRecords.forEach(function (row) { seen[monthOf(row.date)] = true; });
    seen[monthOf(App.dateKey())] = true;
    return Object.keys(seen).sort().reverse();
  }

  // The month Finance looks at first: this one, or last month while this one has only just begun
  function openingMonth() {
    const list = months();
    return Number(App.dateKey().slice(8)) <= App.EARLY_DAYS && list.length > 1 ? list[1] : list[0];
  }

  // The row of a dated list that was in force on that day. Lists are kept oldest first.
  function inForce(rows, dateKey) {
    let found = rows[0];
    rows.forEach(function (row) {
      if (row.from <= dateKey) {
        found = row;
      }
    });
    return found;
  }

  function priceOn(itemId, dateKey) {
    const rows = App.store.state.priceHistory[itemId];
    return rows && rows.length ? inForce(rows, dateKey).price : App.store.item(itemId).price;
  }

  function mealPricesOn(dateKey) {
    return inForce(App.store.state.mealPrices, dateKey).prices;
  }

  function dailyAmountOn(groupKey, dateKey) {
    return inForce(App.store.state.dailyAmounts[groupKey], dateKey).amount;
  }

  // What one person's full day of meals sells for
  function fullDayPrice(dateKey) {
    const prices = mealPricesOn(dateKey);
    return round2(meals.reduce(function (sum, meal) { return sum + prices[meal.key]; }, 0));
  }

  function peopleToCook(record) {
    return record ? Math.max.apply(null, meals.map(function (meal) { return record.people[meal.key] || 0; })) : null;
  }

  function mealSales(record) {
    const prices = mealPricesOn(record.date);
    return round2(meals.reduce(function (sum, meal) { return sum + (record.people[meal.key] || 0) * prices[meal.key]; }, 0));
  }

  function emptyCosts() {
    const costs = {};
    groups.forEach(function (group) { costs[group.key] = 0; });
    return costs;
  }

  // Look-ups by outlet and day, built once per calculation
  function buildIndex() {
    const state = App.store.state;
    const index = { logs: {}, people: {}, lines: {}, groupOf: {} };
    state.dailyLogs.forEach(function (log) { index.logs[log.outletId + log.date] = log; });
    state.dayRecords.forEach(function (row) { index.people[row.outletId + row.date] = row; });
    state.salesLines.forEach(function (line) {
      const key = line.outletId + line.date;
      index.lines[key] = (index.lines[key] || 0) + line.amount;
    });
    state.items.forEach(function (item) { index.groupOf[item.id] = item.costGroup; });
    return index;
  }

  // One outlet, one day. A day counts only when both the usage and the people are in: with one of them missing,
  // the day would look like pure profit or pure loss.
  function outletDay(outletId, dateKey, index) {
    const look = index || buildIndex();
    const log = look.logs[outletId + dateKey];
    const record = look.people[outletId + dateKey];
    const row = {
      outletId: outletId, date: dateKey, people: peopleToCook(record), costs: emptyCosts(),
      sales: 0, lines: 0, cost: 0, profit: 0, percent: null, fullDays: 0,
      complete: Boolean(log && record), missingUsage: !log, missingPeople: !record,
    };
    if (!row.complete) {
      return row;
    }
    row.lines = round2(look.lines[outletId + dateKey] || 0);
    row.sales = round2(mealSales(record) + row.lines);
    log.entries.forEach(function (entry) {
      row.costs[look.groupOf[entry.itemId]] += entry.qty * priceOn(entry.itemId, dateKey);
    });
    groups.forEach(function (group) {
      row.costs[group.key] = round2(group.daily ? dailyAmountOn(group.key, dateKey) : row.costs[group.key]);
      row.cost += row.costs[group.key];
    });
    row.fullDays = row.sales / fullDayPrice(dateKey);
    return finish(row);
  }

  function finish(row) {
    row.sales = round2(row.sales);
    row.cost = round2(row.cost);
    row.profit = round2(row.sales - row.cost);
    row.percent = row.sales > 0 ? (row.cost / row.sales) * 100 : null;
    row.costPerPerson = row.fullDays > 0 ? row.cost / row.fullDays : null;
    return row;
  }

  function addUp(rows, start) {
    const total = Object.assign({ people: 0, costs: emptyCosts(), sales: 0, lines: 0, cost: 0, fullDays: 0, counted: 0, missing: [] }, start);
    rows.forEach(function (row) {
      if (row.missing) {
        total.missing = total.missing.concat(row.missing);
      } else if (!row.complete) {
        total.missing.push(row);
        return;
      }
      total.people += row.people || 0;
      total.sales += row.sales;
      total.lines += row.lines;
      total.cost += row.cost;
      total.fullDays += row.fullDays;
      total.counted += row.counted === undefined ? 1 : row.counted;
      groups.forEach(function (group) { total.costs[group.key] += row.costs[group.key]; });
    });
    groups.forEach(function (group) { total.costs[group.key] = round2(total.costs[group.key]); });
    total.lines = round2(total.lines);
    return finish(total);
  }

  // A whole month for one outlet, or for all of them (outletId empty)
  function month(monthKey, outletId) {
    const index = buildIndex();
    const today = App.dateKey();
    const outlets = App.store.state.outlets.filter(function (outlet) { return !outletId || outlet.id === outletId; });
    const byOutlet = {};
    outlets.forEach(function (outlet) { byOutlet[outlet.id] = []; });
    const days = [];
    for (let day = 1; day <= daysInMonth(monthKey); day += 1) {
      const dateKey = monthKey + "-" + String(day).padStart(2, "0");
      if (dateKey > today) {
        break;
      }
      const rows = outlets.map(function (outlet) {
        const row = outletDay(outlet.id, dateKey, index);
        byOutlet[outlet.id].push(row);
        return row;
      });
      days.push(addUp(rows, { date: dateKey }));
    }
    return {
      month: monthKey,
      label: monthLabel(monthKey),
      outletId: outletId || "",
      days: days,
      total: addUp(days, {}),
      outlets: outlets.map(function (outlet) { return addUp(byOutlet[outlet.id], { outlet: outlet }); }),
      lock: App.store.lockOf(monthKey),
    };
  }

  // How many days in a row, up to the latest finished one, were over the target. Today is still running, so it waits.
  function overStreak(days, target) {
    const today = App.dateKey();
    const counted = days.filter(function (day) { return day.percent !== null && day.date !== today; });
    let streak = 0;
    for (let i = counted.length - 1; i >= 0 && counted[i].percent > target; i -= 1) {
      streak += 1;
    }
    return streak;
  }

  App.finance = {
    groups: groups,
    meals: meals,
    round2: round2,
    monthOf: monthOf,
    monthLabel: monthLabel,
    daysInMonth: daysInMonth,
    months: months,
    openingMonth: openingMonth,
    priceOn: priceOn,
    mealPricesOn: mealPricesOn,
    dailyAmountOn: dailyAmountOn,
    fullDayPrice: fullDayPrice,
    peopleToCook: peopleToCook,
    outletDay: outletDay,
    month: month,
    overStreak: overStreak,
  };
})(window.App);
