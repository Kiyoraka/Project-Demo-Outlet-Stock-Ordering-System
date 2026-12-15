// Sajian Nusantara - the demo's hard-coded data. Everything here is made up for the mockup.
// App.createSeed() returns a fresh copy every time: it is what the browser keeps on the first visit and after "Reset demo".
// Dates are worked out from today, so the demo never looks stale.

window.App = window.App || {};

(function (App) {
  "use strict";

  const areas = [
    "Shah Alam", "Klang", "Subang Jaya", "Petaling Jaya", "Puchong", "Cheras", "Kajang", "Bangi",
    "Ampang", "Setapak", "Gombak", "Rawang", "Sepang", "Cyberjaya", "Putrajaya", "Seri Kembangan",
  ];

  const suppliers = [
    { id: "SUP-WET", name: "Segar Basah Trading", category: "wet", label: "Wet goods", email: "orders@segarbasah.example" },
    { id: "SUP-DRY", name: "Kering Jaya Supplies", category: "dry", label: "Dry goods", email: "orders@keringjaya.example" },
  ];

  // base = a typical balance at an outlet; use = a typical daily use
  const items = [
    { id: "rice", name: "Rice", unit: "kg", category: "dry", price: 4.2, hot: true, base: 60, use: 18 },
    { id: "sugar", name: "Sugar", unit: "packet", category: "dry", price: 3.2, hot: true, base: 25, use: 6 },
    { id: "cooking-oil", name: "Cooking oil", unit: "bottle", category: "dry", price: 32, hot: true, base: 8, use: 2 },
    { id: "flour", name: "Wheat flour", unit: "packet", category: "dry", price: 2.8, hot: false, base: 20, use: 4 },
    { id: "salt", name: "Salt", unit: "packet", category: "dry", price: 1.2, hot: false, base: 10, use: 1 },
    { id: "soy-sauce", name: "Soy sauce", unit: "bottle", category: "dry", price: 6.5, hot: false, base: 8, use: 1 },
    { id: "sardines", name: "Canned sardines", unit: "can", category: "dry", price: 5.9, hot: false, base: 24, use: 4 },
    { id: "dried-chillies", name: "Dried chillies", unit: "kg", category: "dry", price: 18, hot: false, base: 4, use: 1 },
    { id: "coconut-milk", name: "Coconut milk", unit: "packet", category: "dry", price: 2.5, hot: false, base: 20, use: 5 },
    { id: "chicken", name: "Chicken", unit: "kg", category: "wet", price: 9.8, hot: true, base: 25, use: 10 },
    { id: "beef", name: "Beef", unit: "kg", category: "wet", price: 38, hot: false, base: 8, use: 2 },
    { id: "fish", name: "Fish (kembung)", unit: "kg", category: "wet", price: 16, hot: false, base: 10, use: 3 },
    { id: "eggs", name: "Eggs", unit: "tray", category: "wet", price: 13.5, hot: true, base: 6, use: 2 },
    { id: "onion", name: "Onion", unit: "kg", category: "wet", price: 3, hot: false, base: 12, use: 4 },
    { id: "garlic", name: "Garlic", unit: "kg", category: "wet", price: 9, hot: false, base: 4, use: 1 },
    { id: "tomato", name: "Tomato", unit: "kg", category: "wet", price: 4.5, hot: false, base: 6, use: 2 },
    { id: "cabbage", name: "Cabbage", unit: "kg", category: "wet", price: 3.2, hot: false, base: 8, use: 3 },
    { id: "chillies", name: "Fresh chillies", unit: "kg", category: "wet", price: 12, hot: false, base: 3, use: 1 },
  ];

  // HQ's order limits (R13 / R14): the maximum an outlet may hold after the order (balance + order),
  // and what happens over it: "block" stops the order, "warn" lets it through marked red for HQ.
  const limits = [
    { id: "LIM-1", itemId: "rice", outletId: null, max: 150, mode: "block" },
    { id: "LIM-2", itemId: "sugar", outletId: null, max: 60, mode: "warn" },
    { id: "LIM-3", itemId: "cooking-oil", outletId: null, max: 16, mode: "block" },
    { id: "LIM-4", itemId: "chicken", outletId: null, max: 60, mode: "warn" },
    { id: "LIM-5", itemId: "eggs", outletId: null, max: 14, mode: "warn" },
  ];

  // HQ's people-to-quantity scale (R12): how much is suggested for every 100 people served.
  const scale = [
    { itemId: "rice", perHundred: 50 },
    { itemId: "sugar", perHundred: 5 },
    { itemId: "cooking-oil", perHundred: 2 },
    { itemId: "chicken", perHundred: 20 },
    { itemId: "eggs", perHundred: 3 },
    { itemId: "onion", perHundred: 5 },
    { itemId: "fish", perHundred: 6 },
    { itemId: "coconut-milk", perHundred: 6 },
  ];

  // Demo accounts. The passwords are shown on the sign-in page on purpose: this is a public demo, nothing is protected.
  const users = {
    storeKeeper: { name: "Aina", title: "Store Keeper", username: "aina", password: "demo1234" },
    outletManager: { name: "Hafiz", title: "Outlet Manager", username: "hafiz", password: "demo1234" },
    hqStaff: { name: "Mei Ling", title: "HQ Staff", username: "meiling", password: "demo1234" },
    hqApprover: { name: "Farah", title: "HQ Approver", username: "farah", password: "demo1234" },
  };

  // A small repeatable random generator, so every reset builds the same demo.
  function createRandom(seed) {
    let value = seed;
    return function next() {
      value |= 0;
      value = (value + 0x6d2b79f5) | 0;
      let t = Math.imul(value ^ (value >>> 15), 1 | value);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function atDaysAgo(days, hour, minute) {
    const date = new Date();
    date.setDate(date.getDate() - days);
    date.setHours(hour, minute, 0, 0);
    return date.toISOString();
  }

  function dateKeyDaysAgo(days) {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return App.dateKey ? App.dateKey(date) : date.toISOString().slice(0, 10);
  }

  // A plain drawing that stands in for a photo of a signed Delivery Order.
  function sampleDeliveryOrderImage(orderNo, lines) {
    const rows = lines.map(function (line, index) {
      const y = 150 + index * 34;
      return '<text x="30" y="' + y + '" font-size="18">' + line + "</text>";
    }).join("");
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="300" viewBox="0 0 420 300">' +
      '<rect width="420" height="300" fill="#fdfbf5"/><rect x="10" y="10" width="400" height="280" fill="none" stroke="#999" stroke-width="2"/>' +
      '<text x="30" y="52" font-family="Arial" font-size="24" font-weight="bold">DELIVERY ORDER</text>' +
      '<text x="30" y="84" font-family="Arial" font-size="16">Segar Basah Trading - ' + orderNo + "</text>" +
      '<g font-family="Arial">' + rows + "</g>" +
      '<path d="M250 255c20-30 40 10 60-15s30 5 50-10" fill="none" stroke="#1E5AA8" stroke-width="3"/>' +
      '<text x="250" y="282" font-family="Arial" font-size="13" fill="#555">Driver signature</text></svg>';
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  App.createSeed = function createSeed() {
    const random = createRandom(20261215);
    const outlets = areas.map(function (area, index) {
      const number = String(index + 1).padStart(2, "0");
      return { id: "OUT" + number, name: "Outlet " + number, area: area };
    });

    // Stock balances per outlet and item
    const stock = {};
    outlets.forEach(function (outlet) {
      stock[outlet.id] = {};
      items.forEach(function (item) {
        stock[outlet.id][item.id] = Math.max(1, Math.round(item.base * (0.5 + random())));
      });
    });
    stock.OUT01.rice = 40;
    stock.OUT01.sugar = 20;
    stock.OUT01["cooking-oil"] = 6;
    stock.OUT01.chicken = 18;
    stock.OUT01.eggs = 5;

    const orders = [];
    let orderNumber = 1;
    function nextOrderId() {
      const id = "ON-" + String(orderNumber).padStart(4, "0");
      orderNumber += 1;
      return id;
    }
    function event(at, role, action, extra) {
      return Object.assign({ at: at, by: users[role].name, role: role, action: action }, extra || {});
    }

    // Past orders over the last three weeks, already received: they fill the reports.
    outlets.forEach(function (outlet, outletIndex) {
      // every outlet orders every third day, each on its own rhythm, so the daily charts read like a real month
      for (let day = 20 - (outletIndex % 3); day >= 2; day -= 3) {
        const supplier = suppliers[(day + outletIndex) % 2];
        const choices = items.filter(function (item) { return item.category === supplier.category; });
        const lineCount = 3 + Math.floor(random() * 3);
        const picked = choices.slice().sort(function () { return random() - 0.5; }).slice(0, lineCount);
        const lines = picked.map(function (item) {
          const qty = Math.max(1, Math.round(item.use * (2 + random() * 3)));
          const short = random() < 0.08 ? Math.max(1, Math.round(qty * 0.2)) : 0;
          return { itemId: item.id, requested: qty, outletQty: qty, current: qty, received: qty - short, shortReason: short ? "Supplier sent less" : "" };
        });
        const isShort = lines.some(function (line) { return line.received < line.current; });
        const createdAt = atDaysAgo(day + 1, 9, 10 + outletIndex);
        orders.push({
          id: nextOrderId(),
          outletId: outlet.id,
          supplierId: supplier.id,
          status: isShort ? "shortReceived" : "received",
          createdAt: createdAt,
          peopleServed: 100 + Math.round(random() * 80),
          lines: lines,
          history: [
            event(createdAt, "storeKeeper", "submitted"),
            event(atDaysAgo(day + 1, 10, 30), "outletManager", "sent to HQ"),
            event(atDaysAgo(day + 1, 12, 5), "hqStaff", "approved"),
            event(atDaysAgo(day + 1, 14, 40), "hqApprover", "final approved"),
          ],
          returnReason: "",
          sentAt: atDaysAgo(day + 1, 15, 0),
          receiving: {
            at: atDaysAgo(day, 9, 30),
            by: users.storeKeeper.name,
            doFile: null,
          },
        });
      }
    });

    // The orders the demo is told through. Each one sits at a different step.
    function line(itemId, requested, outletQty, current, received, shortReason) {
      return {
        itemId: itemId,
        requested: requested,
        outletQty: outletQty === undefined ? requested : outletQty,
        current: current === undefined ? (outletQty === undefined ? requested : outletQty) : current,
        received: received === undefined ? null : received,
        shortReason: shortReason || "",
      };
    }
    function storyOrder(fields) {
      return Object.assign({
        id: nextOrderId(),
        peopleServed: 120,
        history: [],
        returnReason: "",
        sentAt: null,
        receiving: null,
      }, fields);
    }

    // Received yesterday-ish at Outlet 03 and Outlet 07, short (the HQ dashboard's differences)
    const doLines = ["Chicken ........ 26 kg", "Onion .......... 20 kg", "Tomato ......... 8 kg"];
    orders.push(storyOrder({
      outletId: "OUT03", supplierId: "SUP-WET", status: "shortReceived", createdAt: atDaysAgo(1, 9, 5),
      lines: [line("chicken", 30, 30, 30, 26, "Supplier short - only 26 kg on the lorry"), line("onion", 20, 20, 20, 20), line("tomato", 8, 8, 8, 8)],
      history: [
        event(atDaysAgo(1, 9, 5), "storeKeeper", "submitted"),
        event(atDaysAgo(1, 10, 0), "outletManager", "sent to HQ"),
        event(atDaysAgo(1, 11, 20), "hqStaff", "approved"),
        event(atDaysAgo(1, 13, 45), "hqApprover", "final approved"),
      ],
      sentAt: atDaysAgo(1, 15, 0),
      receiving: { at: atDaysAgo(0, 8, 40), by: "Hana", doFile: { name: "do-segar-basah-outlet03.svg", dataUrl: sampleDeliveryOrderImage("DO-55821", doLines) } },
    }));
    orders.push(storyOrder({
      outletId: "OUT07", supplierId: "SUP-WET", status: "shortReceived", createdAt: atDaysAgo(1, 9, 20),
      lines: [line("eggs", 20, 20, 20, 18, "Two trays cracked, returned to driver"), line("fish", 12, 12, 12, 12)],
      history: [
        event(atDaysAgo(1, 9, 20), "storeKeeper", "submitted"),
        event(atDaysAgo(1, 10, 15), "outletManager", "sent to HQ"),
        event(atDaysAgo(1, 11, 30), "hqStaff", "approved"),
        event(atDaysAgo(1, 13, 50), "hqApprover", "final approved"),
      ],
      sentAt: atDaysAgo(1, 15, 0),
      receiving: { at: atDaysAgo(0, 9, 15), by: "Siti", doFile: null },
    }));

    // Outlet 01: approved and sent yesterday, the delivery is waiting to be confirmed today
    orders.push(storyOrder({
      outletId: "OUT01", supplierId: "SUP-WET", status: "sent", createdAt: atDaysAgo(1, 8, 50),
      lines: [line("chicken", 30, 30, 25), line("eggs", 4, 4, 4), line("onion", 15, 15, 15), line("cabbage", 10, 10, 10)],
      history: [
        event(atDaysAgo(1, 8, 50), "storeKeeper", "submitted"),
        event(atDaysAgo(1, 9, 40), "outletManager", "sent to HQ"),
        event(atDaysAgo(1, 11, 0), "hqStaff", "changed quantity", { itemId: "chicken", from: 30, to: 25, reason: "Chicken stock still enough for two days" }),
        event(atDaysAgo(1, 11, 1), "hqStaff", "approved"),
        event(atDaysAgo(1, 13, 30), "hqApprover", "final approved"),
      ],
      sentAt: atDaysAgo(1, 15, 0),
    }));

    // Approved today, not yet sent: the combined supplier orders
    orders.push(storyOrder({
      outletId: "OUT05", supplierId: "SUP-DRY", status: "approved", createdAt: atDaysAgo(0, 8, 30),
      lines: [line("rice", 80), line("sugar", 20), line("flour", 15), line("coconut-milk", 24)],
      history: [
        event(atDaysAgo(0, 8, 30), "storeKeeper", "submitted"),
        event(atDaysAgo(0, 9, 5), "outletManager", "sent to HQ"),
        event(atDaysAgo(0, 10, 10), "hqStaff", "approved"),
        event(atDaysAgo(0, 11, 40), "hqApprover", "final approved"),
      ],
    }));
    orders.push(storyOrder({
      outletId: "OUT06", supplierId: "SUP-WET", status: "approved", createdAt: atDaysAgo(0, 8, 15),
      lines: [line("chicken", 35, 35, 30), line("fish", 10), line("eggs", 5), line("chillies", 3)],
      history: [
        event(atDaysAgo(0, 8, 15), "storeKeeper", "submitted"),
        event(atDaysAgo(0, 8, 55), "outletManager", "sent to HQ"),
        event(atDaysAgo(0, 10, 0), "hqStaff", "changed quantity", { itemId: "chicken", from: 35, to: 30, reason: "Weekday crowd is smaller" }),
        event(atDaysAgo(0, 10, 1), "hqStaff", "approved"),
        event(atDaysAgo(0, 11, 45), "hqApprover", "final approved"),
      ],
    }));
    orders.push(storyOrder({
      outletId: "OUT08", supplierId: "SUP-DRY", status: "approved", createdAt: atDaysAgo(0, 8, 40),
      lines: [line("rice", 60), line("cooking-oil", 6), line("salt", 5), line("sardines", 24)],
      history: [
        event(atDaysAgo(0, 8, 40), "storeKeeper", "submitted"),
        event(atDaysAgo(0, 9, 20), "outletManager", "sent to HQ"),
        event(atDaysAgo(0, 10, 25), "hqStaff", "approved"),
        event(atDaysAgo(0, 11, 50), "hqApprover", "final approved"),
      ],
    }));
    orders.push(storyOrder({
      outletId: "OUT11", supplierId: "SUP-WET", status: "approved", createdAt: atDaysAgo(0, 8, 5),
      lines: [line("chicken", 28), line("beef", 6), line("onion", 12), line("garlic", 3)],
      history: [
        event(atDaysAgo(0, 8, 5), "storeKeeper", "submitted"),
        event(atDaysAgo(0, 8, 50), "outletManager", "sent to HQ"),
        event(atDaysAgo(0, 9, 55), "hqStaff", "approved"),
        event(atDaysAgo(0, 11, 35), "hqApprover", "final approved"),
      ],
    }));

    // Waiting for HQ Staff
    orders.push(storyOrder({
      outletId: "OUT02", supplierId: "SUP-DRY", status: "waitingHqStaff", createdAt: atDaysAgo(0, 9, 10),
      lines: [line("rice", 90), line("sugar", 30), line("cooking-oil", 5), line("dried-chillies", 2)],
      history: [
        event(atDaysAgo(0, 9, 10), "storeKeeper", "submitted"),
        event(atDaysAgo(0, 9, 45), "outletManager", "sent to HQ"),
      ],
    }));
    orders.push(storyOrder({
      outletId: "OUT04", supplierId: "SUP-WET", status: "waitingHqStaff", createdAt: atDaysAgo(0, 9, 25),
      lines: [line("chicken", 50, 45), line("eggs", 8), line("fish", 10), line("tomato", 6)],
      history: [
        event(atDaysAgo(0, 9, 25), "storeKeeper", "submitted"),
        event(atDaysAgo(0, 10, 5), "outletManager", "changed quantity", { itemId: "chicken", from: 50, to: 45, reason: "Event on Saturday cancelled" }),
        event(atDaysAgo(0, 10, 6), "outletManager", "sent to HQ"),
      ],
    }));
    orders.push(storyOrder({
      outletId: "OUT10", supplierId: "SUP-DRY", status: "waitingHqStaff", createdAt: atDaysAgo(0, 9, 40),
      lines: [line("rice", 70), line("flour", 20), line("soy-sauce", 6)],
      history: [
        event(atDaysAgo(0, 9, 40), "storeKeeper", "submitted"),
        event(atDaysAgo(0, 10, 20), "outletManager", "sent to HQ"),
      ],
    }));

    // Outlet 01 - the minutes' rice story: 100 asked, the manager made it 80, HQ Staff approved,
    // now with the HQ Approver (who will make it 70 in the demo). Sugar is over its limit and shows red.
    orders.push(storyOrder({
      outletId: "OUT01", supplierId: "SUP-DRY", status: "waitingApprover", createdAt: atDaysAgo(0, 9, 2),
      peopleServed: 160,
      lines: [line("rice", 100, 80), line("sugar", 45), line("cooking-oil", 6)],
      history: [
        event(atDaysAgo(0, 9, 2), "storeKeeper", "submitted"),
        event(atDaysAgo(0, 10, 15), "outletManager", "changed quantity", { itemId: "rice", from: 100, to: 80, reason: "Too much for this week" }),
        event(atDaysAgo(0, 10, 16), "outletManager", "sent to HQ"),
        event(atDaysAgo(0, 11, 30), "hqStaff", "approved"),
      ],
    }));

    // Outlet 01 - waiting for the Outlet Manager
    orders.push(storyOrder({
      outletId: "OUT01", supplierId: "SUP-WET", status: "waitingManager", createdAt: atDaysAgo(0, 10, 40),
      lines: [line("chicken", 40), line("eggs", 6), line("fish", 8), line("onion", 10)],
      history: [event(atDaysAgo(0, 10, 40), "storeKeeper", "submitted")],
    }));

    // Outlet 01 - a draft the Store Keeper has not submitted yet
    orders.push(storyOrder({
      outletId: "OUT01", supplierId: "SUP-DRY", status: "draft", createdAt: atDaysAgo(0, 11, 15),
      lines: [line("flour", 10), line("salt", 4)],
      history: [],
    }));

    // Daily stock-out logs: every outlet, every day for two weeks - except three outlets today.
    const dailyLogs = [];
    const missingToday = ["OUT01", "OUT09", "OUT12"];
    for (let day = 14; day >= 0; day -= 1) {
      outlets.forEach(function (outlet, outletIndex) {
        if (day === 0 && missingToday.indexOf(outlet.id) !== -1) {
          return;
        }
        const entries = items.map(function (item) {
          return { itemId: item.id, qty: Math.max(0, Math.round(item.use * (0.6 + random() * 0.8))) };
        }).filter(function (entry) { return entry.qty > 0; });
        dailyLogs.push({
          id: "LOG-" + outlet.id + "-" + day,
          outletId: outlet.id,
          date: dateKeyDaysAgo(day),
          at: atDaysAgo(day, day === 0 ? 8 : 21, 5 + outletIndex),
          by: outlet.id === "OUT01" ? users.storeKeeper.name : "Store Keeper",
          entries: entries,
        });
      });
    }

    // Stock movements for Outlet 01 (its item history)
    const stockMovements = [
      { id: "MOV-1", outletId: "OUT01", itemId: "rice", qty: 70, type: "received", note: "Order ON-0098", at: atDaysAgo(5, 9, 30), by: users.storeKeeper.name },
      { id: "MOV-2", outletId: "OUT01", itemId: "rice", qty: -18, type: "used", note: "Daily stock-out", at: atDaysAgo(2, 21, 5), by: users.storeKeeper.name },
      { id: "MOV-3", outletId: "OUT01", itemId: "rice", qty: -20, type: "used", note: "Daily stock-out", at: atDaysAgo(1, 21, 5), by: users.storeKeeper.name },
      { id: "MOV-4", outletId: "OUT01", itemId: "rice", qty: -2, type: "adjustment", note: "Spoilage - bag got wet", at: atDaysAgo(1, 21, 20), by: users.storeKeeper.name },
      { id: "MOV-5", outletId: "OUT01", itemId: "sugar", qty: 30, type: "received", note: "Order ON-0098", at: atDaysAgo(5, 9, 30), by: users.storeKeeper.name },
      { id: "MOV-6", outletId: "OUT01", itemId: "sugar", qty: -6, type: "used", note: "Daily stock-out", at: atDaysAgo(1, 21, 5), by: users.storeKeeper.name },
      { id: "MOV-7", outletId: "OUT01", itemId: "chicken", qty: 25, type: "received", note: "Order ON-0101", at: atDaysAgo(3, 9, 15), by: users.storeKeeper.name },
      { id: "MOV-8", outletId: "OUT01", itemId: "chicken", qty: -10, type: "used", note: "Daily stock-out", at: atDaysAgo(1, 21, 5), by: users.storeKeeper.name },
    ];

    const sendLog = [
      { id: "SEND-1", supplierId: "SUP-WET", at: atDaysAgo(1, 15, 2), status: "sent", orderIds: [], lines: 18, note: "Combined order for 7 outlets" },
      { id: "SEND-2", supplierId: "SUP-DRY", at: atDaysAgo(1, 15, 2), status: "failed", orderIds: [], lines: 14, note: "Mail server did not answer" },
    ];

    return {
      version: 1,
      createdAt: new Date().toISOString(),
      session: null,
      nextOrderNumber: orderNumber,
      outlets: outlets,
      suppliers: suppliers,
      items: items.map(function (item) {
        return { id: item.id, name: item.name, unit: item.unit, category: item.category, price: item.price, hot: item.hot };
      }),
      users: users,
      limits: limits,
      scale: scale,
      settings: { cutOffTime: "15:00", showReasonsToSupplier: false },
      stock: stock,
      orders: orders,
      dailyLogs: dailyLogs,
      stockMovements: stockMovements,
      sendLog: sendLog,
      readNotices: [],
    };
  };
})(window.App);
