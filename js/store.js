// Sajian Nusantara - the store. The whole demo lives in one object kept in the browser's localStorage.
// Reads and writes are wrapped, so a private window (no storage) still works from an in-memory copy.

window.App = window.App || {};

(function (App) {
  "use strict";

  const STORAGE_KEY = "sajianNusantara.demo.v2";

  App.roles = {
    storeKeeper: { title: "Store Keeper", scope: "outlet" },
    outletManager: { title: "Outlet Manager", scope: "outlet" },
    chef: { title: "Chef", scope: "outlet" },
    hqStaff: { title: "HQ Staff", scope: "hq" },
    hqApprover: { title: "HQ Approver", scope: "hq" },
    finance: { title: "Finance", scope: "hq" },
  };

  App.statuses = {
    draft: { label: "Draft", badge: "draft", step: 0 },
    waitingManager: { label: "Waiting manager", badge: "waiting", step: 1 },
    waitingHqStaff: { label: "Waiting HQ Staff", badge: "waiting", step: 2 },
    waitingApprover: { label: "Waiting HQ Approver", badge: "waiting", step: 3 },
    approved: { label: "Approved - locked", badge: "approved", step: 4 },
    sent: { label: "Sent to supplier", badge: "sent", step: 5 },
    received: { label: "Received", badge: "received", step: 6 },
    shortReceived: { label: "Short received", badge: "short", step: 6 },
  };

  // Local calendar day as YYYY-MM-DD
  App.dateKey = function dateKey(date) {
    const value = date ? new Date(date) : new Date();
    return value.getFullYear() + "-" + String(value.getMonth() + 1).padStart(2, "0") + "-" + String(value.getDate()).padStart(2, "0");
  };

  // A month younger than this has too few days to talk about: Finance opens on the month before
  App.EARLY_DAYS = 7;

  App.shiftDay = function shiftDay(dateKey, days) {
    const date = new Date(dateKey + "T12:00:00");
    date.setDate(date.getDate() + days);
    return App.dateKey(date);
  };

  function readStorage() {
    try {
      const text = window.localStorage.getItem(STORAGE_KEY);
      return text ? JSON.parse(text) : null;
    } catch (error) {
      return null;
    }
  }

  function writeStorage(state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      return false;
    }
  }

  const store = {
    state: null,
    storageWorks: true,

    load: function load() {
      const saved = readStorage();
      if (saved && saved.version === 2 && saved.users && saved.users.storeKeeper && saved.users.storeKeeper.username) {
        this.state = saved;
      } else {
        this.state = App.createSeed();
        this.save();
      }
      return this.state;
    },

    save: function save() {
      this.storageWorks = writeStorage(this.state);
    },

    reset: function reset() {
      const session = this.state ? this.state.session : null;
      this.state = App.createSeed();
      this.state.session = session;
      this.save();
    },

    // ---------- Session ----------

    signIn: function signIn(role, outletId) {
      const user = this.state.users[role];
      this.state.session = { role: role, outletId: outletId || "OUT01", name: user.name };
      this.save();
    },

    // The demo's sign-in: the role whose username and password match, or null
    roleForLogin: function roleForLogin(username, password) {
      const users = this.state.users;
      const wanted = String(username || "").trim().toLowerCase();
      return Object.keys(users).find(function (role) {
        return users[role].username === wanted && users[role].password === password;
      }) || null;
    },

    switchRole: function switchRole(role) {
      const outletId = this.state.session ? this.state.session.outletId : "OUT01";
      this.signIn(role, outletId);
    },

    switchOutlet: function switchOutlet(outletId) {
      if (this.state.session) {
        this.state.session.outletId = outletId;
        this.save();
      }
    },

    signOut: function signOut() {
      this.state.session = null;
      this.save();
    },

    session: function session() {
      return this.state.session;
    },

    isHq: function isHq() {
      const session = this.state.session;
      return Boolean(session && App.roles[session.role].scope === "hq");
    },

    // ---------- Lookups ----------

    outlet: function outlet(id) {
      return this.state.outlets.find(function (entry) { return entry.id === id; });
    },

    outletLabel: function outletLabel(id) {
      const entry = this.outlet(id);
      return entry ? entry.name + " - " + entry.area : id;
    },

    item: function item(id) {
      return this.state.items.find(function (entry) { return entry.id === id; });
    },

    supplier: function supplier(id) {
      return this.state.suppliers.find(function (entry) { return entry.id === id; });
    },

    supplierFor: function supplierFor(category) {
      return this.state.suppliers.find(function (entry) { return entry.category === category; });
    },

    order: function order(id) {
      return this.state.orders.find(function (entry) { return entry.id === id; });
    },

    itemsOf: function itemsOf(category) {
      return this.state.items.filter(function (entry) { return entry.category === category; });
    },

    // ---------- Stock, limits, suggestions ----------

    balance: function balance(outletId, itemId) {
      const outletStock = this.state.stock[outletId] || {};
      return outletStock[itemId] || 0;
    },

    totalBalance: function totalBalance(itemId) {
      const stock = this.state.stock;
      return Object.keys(stock).reduce(function (sum, outletId) {
        return sum + (stock[outletId][itemId] || 0);
      }, 0);
    },

    limitFor: function limitFor(itemId, outletId) {
      const own = this.state.limits.find(function (entry) { return entry.itemId === itemId && entry.outletId === outletId; });
      return own || this.state.limits.find(function (entry) { return entry.itemId === itemId && !entry.outletId; }) || null;
    },

    // balance + order must stay within the limit (R13). Returns what the order form and HQ need to know.
    checkLimit: function checkLimit(outletId, itemId, qty) {
      const limit = this.limitFor(itemId, outletId);
      const balance = this.balance(outletId, itemId);
      const after = balance + (Number(qty) || 0);
      if (!limit) {
        return { limit: null, balance: balance, after: after, over: false, blocked: false, maxOrder: null };
      }
      const over = after > limit.max;
      return {
        limit: limit,
        balance: balance,
        after: after,
        over: over,
        blocked: over && limit.mode === "block",
        maxOrder: Math.max(0, limit.max - balance),
      };
    },

    suggestedQty: function suggestedQty(itemId, peopleServed) {
      const rule = this.state.scale.find(function (entry) { return entry.itemId === itemId; });
      if (!rule || !peopleServed) {
        return null;
      }
      return Math.max(1, Math.round((rule.perHundred * peopleServed) / 100));
    },

    // ---------- Orders ----------

    orderTotal: function orderTotal(order, field) {
      const self = this;
      const key = field || "current";
      return order.lines.reduce(function (sum, line) {
        const item = self.item(line.itemId);
        const qty = line[key] === null || line[key] === undefined ? 0 : line[key];
        return sum + qty * (item ? item.price : 0);
      }, 0);
    },

    overLimitLines: function overLimitLines(order) {
      const self = this;
      return order.lines.filter(function (line) {
        return self.checkLimit(order.outletId, line.itemId, line.current).over;
      });
    },

    visibleOrders: function visibleOrders() {
      const session = this.state.session;
      if (!session) {
        return [];
      }
      const orders = this.state.orders.slice().sort(function (a, b) { return b.createdAt.localeCompare(a.createdAt); });
      if (App.roles[session.role].scope === "hq") {
        return orders.filter(function (order) { return order.status !== "draft"; });
      }
      return orders.filter(function (order) { return order.outletId === session.outletId; });
    },

    ordersWithStatus: function ordersWithStatus(statuses, outletId) {
      return this.state.orders.filter(function (order) {
        return statuses.indexOf(order.status) !== -1 && (!outletId || order.outletId === outletId);
      });
    },

    // The queue each role works on
    queueFor: function queueFor(session) {
      if (!session) {
        return [];
      }
      if (session.role === "outletManager") {
        return this.ordersWithStatus(["waitingManager"], session.outletId);
      }
      if (session.role === "hqStaff") {
        return this.ordersWithStatus(["waitingHqStaff"]);
      }
      if (session.role === "hqApprover") {
        return this.ordersWithStatus(["waitingApprover"]);
      }
      return session.role === "storeKeeper" ? this.ordersWithStatus(["draft"], session.outletId) : [];
    },

    // ---------- Daily log ----------

    loggedToday: function loggedToday(outletId) {
      const today = App.dateKey();
      return this.state.dailyLogs.some(function (log) { return log.outletId === outletId && log.date === today; });
    },

    missingLogOutlets: function missingLogOutlets() {
      const self = this;
      return this.state.outlets.filter(function (outlet) { return !self.loggedToday(outlet.id); });
    },

    usageLog: function usageLog(outletId, dateKey) {
      return this.state.dailyLogs.find(function (entry) { return entry.outletId === outletId && entry.date === dateKey; }) || null;
    },

    // The outlet's latest log before a day: "copy yesterday", or the last day the kitchen did log
    lastLogBefore: function lastLogBefore(outletId, dateKey) {
      return this.state.dailyLogs.reduce(function (best, log) {
        return log.outletId === outletId && log.date < dateKey && (!best || log.date > best.date) ? log : best;
      }, null);
    },

    // The outlet's logs of the seven days before a day
    recentLogs: function recentLogs(outletId, dateKey) {
      const from = App.shiftDay(dateKey, -7);
      return this.state.dailyLogs.filter(function (log) { return log.outletId === outletId && log.date >= from && log.date < dateKey; });
    },

    // Items with less than two days left at the last week's pace, the shortest first
    runningLow: function runningLow(outletId) {
      const self = this;
      const logs = this.recentLogs(outletId, App.dateKey());
      return this.state.items.map(function (item) {
        const used = logs.reduce(function (sum, log) {
          const entry = log.entries.find(function (row) { return row.itemId === item.id; });
          return sum + (entry ? entry.qty : 0);
        }, 0);
        const perDay = logs.length ? used / logs.length : 0;
        const balance = self.balance(outletId, item.id);
        return { item: item, balance: balance, perDay: perDay, daysLeft: perDay > 0 ? balance / perDay : Infinity };
      }).filter(function (row) { return row.daysLeft < 2; }).sort(function (a, b) { return a.daysLeft - b.daysLeft; });
    },

    todaysUse: function todaysUse(outletId, itemId) {
      const log = this.usageLog(outletId, App.dateKey());
      if (!log) {
        return null;
      }
      const entry = log.entries.find(function (row) { return row.itemId === itemId; });
      return entry ? entry.qty : 0;
    },

    // ---------- Receiving ----------

    shortToday: function shortToday() {
      const today = App.dateKey();
      return this.state.orders.filter(function (order) {
        return order.status === "shortReceived" && order.receiving && App.dateKey(order.receiving.at) === today;
      });
    },

    differenceRows: function differenceRows(orders) {
      const self = this;
      const rows = [];
      orders.forEach(function (order) {
        order.lines.forEach(function (line) {
          if (line.received !== null && line.received < line.current) {
            rows.push({ order: order, line: line, item: self.item(line.itemId) });
          }
        });
      });
      return rows;
    },
  };

  // ---------- Order actions ----------

  function historyEvent(session, action, extra) {
    return Object.assign({ at: new Date().toISOString(), by: session.name, role: session.role, action: action }, extra || {});
  }

  // The quantity each role is shown: the outlet never sees HQ's working numbers, only what it sent and,
  // once final, what was approved (the minutes: the outlet sees 70, not 100).
  store.visibleQty = function visibleQty(order, line, role) {
    if (App.roles[role].scope === "hq") {
      return line.current;
    }
    if (order.status === "waitingHqStaff" || order.status === "waitingApprover") {
      return line.outletQty;
    }
    return line.current;
  };

  store.saveOrder = function saveOrder(draft, submit) {
    const session = this.state.session;
    let order = draft.id ? this.order(draft.id) : null;
    const lines = draft.lines.filter(function (entry) { return entry.qty > 0; }).map(function (entry) {
      return { itemId: entry.itemId, requested: entry.qty, outletQty: entry.qty, current: entry.qty, received: null, shortReason: "" };
    });
    if (!order) {
      order = {
        id: "ON-" + String(this.state.nextOrderNumber).padStart(4, "0"),
        outletId: session.outletId,
        createdAt: new Date().toISOString(),
        history: [],
        returnReason: "",
        sentAt: null,
        receiving: null,
      };
      this.state.nextOrderNumber += 1;
      this.state.orders.push(order);
    }
    order.supplierId = draft.supplierId;
    order.peopleServed = draft.peopleServed;
    order.lines = lines;
    order.status = submit ? "waitingManager" : "draft";
    if (submit) {
      order.returnReason = "";
      order.history.push(historyEvent(session, "submitted"));
    }
    this.save();
    return order;
  };

  store.deleteDraft = function deleteDraft(orderId) {
    this.state.orders = this.state.orders.filter(function (order) { return !(order.id === orderId && order.status === "draft"); });
    this.save();
  };

  // changes: [{ itemId, qty, reason }] - every changed quantity is written to the history with its reason (R7)
  store.changeQuantities = function changeQuantities(orderId, changes) {
    const session = this.state.session;
    const order = this.order(orderId);
    changes.forEach(function (change) {
      const line = order.lines.find(function (entry) { return entry.itemId === change.itemId; });
      if (!line || line.current === change.qty) {
        return;
      }
      order.history.push(historyEvent(session, "changed quantity", { itemId: line.itemId, from: line.current, to: change.qty, reason: change.reason }));
      line.current = change.qty;
      if (session.role === "outletManager") {
        line.outletQty = change.qty;
      }
    });
    this.save();
  };

  const nextStep = {
    outletManager: { from: "waitingManager", to: "waitingHqStaff", action: "sent to HQ" },
    hqStaff: { from: "waitingHqStaff", to: "waitingApprover", action: "approved" },
    hqApprover: { from: "waitingApprover", to: "approved", action: "final approved" },
  };

  store.canReview = function canReview(order, session) {
    const step = nextStep[session.role];
    if (!step || order.status !== step.from) {
      return false;
    }
    return session.role !== "outletManager" || order.outletId === session.outletId;
  };

  store.advanceOrder = function advanceOrder(orderId) {
    const session = this.state.session;
    const order = this.order(orderId);
    const step = nextStep[session.role];
    if (!step || order.status !== step.from) {
      return null;
    }
    if (session.role === "outletManager") {
      order.lines.forEach(function (line) { line.outletQty = line.current; });
    }
    order.status = step.to;
    order.history.push(historyEvent(session, step.action));
    this.save();
    return order;
  };

  // The manager returns to the Store Keeper (a draft again); HQ returns to the Outlet Manager.
  store.returnOrder = function returnOrder(orderId, reason) {
    const session = this.state.session;
    const order = this.order(orderId);
    const toManager = App.roles[session.role].scope === "hq";
    order.status = toManager ? "waitingManager" : "draft";
    order.returnReason = reason;
    order.history.push(historyEvent(session, toManager ? "returned to outlet manager" : "returned to store keeper", { reason: reason }));
    this.save();
    return order;
  };

  // ---------- Supplier orders ----------

  // Approved orders of one supplier, combined: { itemId: { outletId: qty } } plus the outlets taking part
  store.combinedOrder = function combinedOrder(supplierId) {
    const orders = this.ordersWithStatus(["approved"]).filter(function (order) { return order.supplierId === supplierId; });
    const byItem = {};
    const outletIds = [];
    orders.forEach(function (order) {
      if (outletIds.indexOf(order.outletId) === -1) {
        outletIds.push(order.outletId);
      }
      order.lines.forEach(function (line) {
        byItem[line.itemId] = byItem[line.itemId] || {};
        byItem[line.itemId][order.outletId] = (byItem[line.itemId][order.outletId] || 0) + line.current;
      });
    });
    outletIds.sort();
    return { orders: orders, byItem: byItem, outletIds: outletIds };
  };

  store.sendToSupplier = function sendToSupplier(supplierId) {
    const session = this.state.session;
    const combined = this.combinedOrder(supplierId);
    const now = new Date().toISOString();
    combined.orders.forEach(function (order) {
      order.status = "sent";
      order.sentAt = now;
      order.history.push(historyEvent(session, "sent to supplier"));
    });
    this.state.sendLog.unshift({
      id: "SEND-" + Date.now(),
      supplierId: supplierId,
      at: now,
      status: "sent",
      orderIds: combined.orders.map(function (order) { return order.id; }),
      lines: Object.keys(combined.byItem).length,
      note: "Combined order for " + combined.outletIds.length + " outlet" + (combined.outletIds.length === 1 ? "" : "s"),
    });
    this.save();
    return combined.orders.length;
  };

  store.resend = function resend(logId) {
    const entry = this.state.sendLog.find(function (row) { return row.id === logId; });
    if (entry) {
      entry.status = "sent";
      entry.at = new Date().toISOString();
      entry.note = entry.note.replace(/ - .*$/, "") + " - resent";
      this.save();
    }
  };

  // ---------- Receiving and stock ----------

  // Quantities keep two decimals (3.5 kg), without the tails that adding decimals leaves behind
  function tidy(value) {
    return Math.round(value * 100) / 100;
  }

  function addMovement(state, session, outletId, itemId, qty, type, note) {
    state.stock[outletId][itemId] = Math.max(0, tidy((state.stock[outletId][itemId] || 0) + qty));
    state.stockMovements.unshift({
      id: "MOV-" + Date.now() + "-" + itemId,
      outletId: outletId,
      itemId: itemId,
      qty: qty,
      type: type,
      note: note,
      at: new Date().toISOString(),
      by: session.name,
    });
  }

  // entries: [{ itemId, received, reason }]; doFile: { name, dataUrl } or null (R10, R11)
  store.confirmReceiving = function confirmReceiving(orderId, entries, receivedAt, doFile) {
    const session = this.state.session;
    const state = this.state;
    const order = this.order(orderId);
    entries.forEach(function (entry) {
      const line = order.lines.find(function (row) { return row.itemId === entry.itemId; });
      line.received = entry.received;
      line.shortReason = entry.received < line.current ? entry.reason : "";
      if (entry.received > 0) {
        addMovement(state, session, order.outletId, line.itemId, entry.received, "received", "Order " + order.id);
      }
    });
    const short = order.lines.some(function (line) { return line.received < line.current; });
    order.status = short ? "shortReceived" : "received";
    order.receiving = { at: receivedAt, by: session.name, doFile: doFile || null };
    order.history.push(historyEvent(session, "received"));
    this.save();
    return order;
  };

  // ---------- Usage, people and sales: the days behind the P&L ----------

  store.lockOf = function lockOf(monthKey) {
    return this.state.lockedMonths.find(function (row) { return row.month === monthKey; }) || null;
  };

  // Why this session may not change that day, or null when it may. The people on the ground key in today; HQ corrects
  // any earlier day of an open month, always with a reason. Nobody changes a locked month.
  store.dayRefusal = function dayRefusal(outletId, dateKey, ownRole) {
    const session = this.state.session;
    const today = App.dateKey();
    if (!session) {
      return "Sign in first.";
    }
    if (dateKey > today) {
      return "That day has not happened yet.";
    }
    if (this.lockOf(dateKey.slice(0, 7))) {
      return "This month is locked. Its figures can no longer change.";
    }
    if (session.role === "hqStaff" || session.role === "hqApprover") {
      return null;
    }
    if (session.role !== ownRole || session.outletId !== outletId) {
      return "This is for another role.";
    }
    return dateKey === today ? null : "Only HQ can correct an earlier day.";
  };

  function changeOf(session, reason, changes) {
    return { at: new Date().toISOString(), by: session.name, role: session.role, reason: reason || "", changes: changes };
  }

  // entries: [{ itemId, qty }] - all the kitchen used that day. Saving again replaces the day, and stock moves only by
  // the difference, so nothing is ever taken twice. Returns { ok, error, itemId }.
  store.saveUsage = function saveUsage(outletId, dateKey, entries, reason) {
    const session = this.state.session;
    const state = this.state;
    const refusal = this.dayRefusal(outletId, dateKey, "chef");
    if (refusal) {
      return { ok: false, error: refusal };
    }
    const byHq = session.role !== "chef";
    if (byHq && !String(reason || "").trim()) {
      return { ok: false, error: "Give the reason for the correction." };
    }
    const previous = this.usageLog(outletId, dateKey);
    const before = {};
    (previous ? previous.entries : []).forEach(function (entry) { before[entry.itemId] = entry.qty; });
    const after = {};
    entries.forEach(function (entry) {
      const qty = tidy(Number(entry.qty) || 0);
      if (qty > 0) {
        after[entry.itemId] = qty;
      }
    });
    if (!Object.keys(after).length) {
      return { ok: false, error: "Key in at least one item." };
    }
    const changes = [];
    state.items.forEach(function (item) {
      const from = before[item.id] || 0;
      const to = after[item.id] || 0;
      if (from !== to) {
        changes.push({ itemId: item.id, from: from, to: to });
      }
    });
    const tooMuch = changes.find(function (change) { return change.to - change.from > (state.stock[outletId][change.itemId] || 0); });
    if (tooMuch) {
      const item = this.item(tooMuch.itemId);
      return { ok: false, itemId: item.id, error: "Only " + tidy((state.stock[outletId][item.id] || 0) + tooMuch.from) + " " + item.unit + " of " + item.name + " left in stock." };
    }
    const note = byHq ? "Usage of " + dateKey + " corrected: " + reason.trim() : (previous ? "Daily usage, updated" : "Daily usage");
    changes.forEach(function (change) {
      addMovement(state, session, outletId, change.itemId, tidy(change.from - change.to), "used", note);
    });
    const kept = Object.keys(after).map(function (itemId) { return { itemId: itemId, qty: after[itemId] }; });
    if (previous) {
      previous.entries = kept;
      if (changes.length) {
        previous.changes.push(changeOf(session, reason, changes));
      }
    } else {
      state.dailyLogs.push({
        id: "LOG-" + outletId + "-" + Date.now(), outletId: outletId, date: dateKey, at: new Date().toISOString(), by: session.name, entries: kept,
        changes: byHq ? [changeOf(session, reason, changes)] : [],
      });
    }
    this.save();
    return { ok: true, changed: changes.length };
  };

  store.peopleRecord = function peopleRecord(outletId, dateKey) {
    return this.state.dayRecords.find(function (row) { return row.outletId === outletId && row.date === dateKey; }) || null;
  };

  // people: { breakfast, morningTea, lunch, afternoonTea, dinner }
  store.savePeople = function savePeople(outletId, dateKey, people, reason) {
    const session = this.state.session;
    const refusal = this.dayRefusal(outletId, dateKey, "outletManager");
    if (refusal) {
      return { ok: false, error: refusal };
    }
    const byHq = session.role !== "outletManager";
    if (byHq && !String(reason || "").trim()) {
      return { ok: false, error: "Give the reason for the correction." };
    }
    const keys = Object.keys(people);
    if (!keys.some(function (key) { return people[key] > 0; })) {
      return { ok: false, error: "Key in the people for at least one meal." };
    }
    const record = this.peopleRecord(outletId, dateKey);
    if (record) {
      const changes = keys.filter(function (key) { return record.people[key] !== people[key]; }).map(function (key) {
        return { meal: key, from: record.people[key] || 0, to: people[key] };
      });
      record.people = people;
      record.by = session.name;
      if (changes.length) {
        record.changes.push(changeOf(session, reason, changes));
      }
    } else {
      this.state.dayRecords.push({ outletId: outletId, date: dateKey, people: people, by: session.name, changes: byHq ? [changeOf(session, reason, [])] : [] });
    }
    this.save();
    return { ok: true };
  };

  // Finance's own plus and minus lines on a day's sales
  store.salesLineRefusal = function salesLineRefusal(dateKey) {
    const session = this.state.session;
    if (!session || session.role !== "finance") {
      return "Only Finance keys in sales lines.";
    }
    if (dateKey > App.dateKey()) {
      return "That day has not happened yet.";
    }
    return this.lockOf(dateKey.slice(0, 7)) ? "This month is locked. Its figures can no longer change." : null;
  };

  store.addSalesLine = function addSalesLine(line) {
    const refusal = line.date ? this.salesLineRefusal(line.date) : "Pick the day.";
    if (refusal) {
      return { ok: false, error: refusal };
    }
    if (!line.label.trim() || !line.reason.trim() || !(Math.abs(line.amount) >= 0.01)) {
      return { ok: false, error: "Fill in the name, the amount and the reason." };
    }
    this.state.salesLines.push({
      id: "LINE-" + Date.now(), outletId: line.outletId, date: line.date, label: line.label.trim(), amount: tidy(line.amount),
      reason: line.reason.trim(), by: this.state.session.name, at: new Date().toISOString(),
    });
    this.save();
    return { ok: true };
  };

  store.removeSalesLine = function removeSalesLine(id) {
    const line = this.state.salesLines.find(function (row) { return row.id === id; });
    const refusal = line ? this.salesLineRefusal(line.date) : "That line is already gone.";
    if (refusal) {
      return { ok: false, error: refusal };
    }
    this.state.salesLines = this.state.salesLines.filter(function (row) { return row !== line; });
    this.save();
    return { ok: true };
  };

  store.lockMonth = function lockMonth(monthKey) {
    const session = this.state.session;
    if (!session || session.role !== "hqApprover" || this.lockOf(monthKey)) {
      return false;
    }
    this.state.lockedMonths.push({ month: monthKey, by: session.name, at: new Date().toISOString() });
    this.save();
    return true;
  };

  // ---------- Prices with a date ----------

  // A new price counts from today; when this month is already locked, from the first day of the next one.
  store.priceStart = function priceStart() {
    const today = App.dateKey();
    if (!this.lockOf(today.slice(0, 7))) {
      return today;
    }
    const parts = today.split("-").map(Number);
    return App.dateKey(new Date(parts[0], parts[1], 1, 12));
  };

  function setFrom(rows, from, values) {
    const same = rows.find(function (row) { return row.from === from; });
    if (same) {
      Object.assign(same, values);
    } else {
      rows.push(Object.assign({ from: from }, values));
      rows.sort(function (a, b) { return a.from.localeCompare(b.from); });
    }
  }

  store.setItemPrice = function setItemPrice(itemId, price) {
    const item = this.item(itemId);
    item.price = tidy(price);
    setFrom(this.state.priceHistory[itemId], this.priceStart(), { price: item.price });
    this.save();
  };

  store.setMealPrice = function setMealPrice(mealKey, price) {
    const rows = this.state.mealPrices;
    const prices = Object.assign({}, rows[rows.length - 1].prices);
    prices[mealKey] = tidy(price);
    setFrom(rows, this.priceStart(), { prices: prices });
    this.save();
  };

  store.setDailyAmount = function setDailyAmount(groupKey, amount) {
    setFrom(this.state.dailyAmounts[groupKey], this.priceStart(), { amount: tidy(amount) });
    this.save();
  };

  // A stock count: the balance becomes what was counted, with the reason kept in the history
  store.adjustStock = function adjustStock(itemId, countedQty, reason) {
    const session = this.state.session;
    const difference = tidy(countedQty - this.balance(session.outletId, itemId));
    if (difference !== 0) {
      addMovement(this.state, session, session.outletId, itemId, difference, "adjustment", reason);
      this.save();
    }
    return difference;
  };

  store.movementsFor = function movementsFor(outletId, itemId) {
    return this.state.stockMovements.filter(function (row) { return row.outletId === outletId && row.itemId === itemId; });
  };

  App.store = store;
})(window.App);
