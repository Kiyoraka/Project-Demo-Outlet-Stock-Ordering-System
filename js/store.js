// Sajian Nusantara - the store. The whole demo lives in one object kept in the browser's localStorage.
// Reads and writes are wrapped, so a private window (no storage) still works from an in-memory copy.

window.App = window.App || {};

(function (App) {
  "use strict";

  const STORAGE_KEY = "sajianNusantara.demo.v1";

  App.roles = {
    storeKeeper: { title: "Store Keeper", scope: "outlet" },
    outletManager: { title: "Outlet Manager", scope: "outlet" },
    hqStaff: { title: "HQ Staff", scope: "hq" },
    hqApprover: { title: "HQ Approver", scope: "hq" },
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
      if (saved && saved.version === 1 && saved.users && saved.users.storeKeeper && saved.users.storeKeeper.username) {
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
      return this.ordersWithStatus(["draft"], session.outletId);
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

    todaysUse: function todaysUse(outletId, itemId) {
      const today = App.dateKey();
      const log = this.state.dailyLogs.find(function (entry) { return entry.outletId === outletId && entry.date === today; });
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

  function addMovement(state, session, outletId, itemId, qty, type, note) {
    state.stock[outletId][itemId] = Math.max(0, (state.stock[outletId][itemId] || 0) + qty);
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

  // entries: [{ itemId, qty }] - today's stock-out for the session's outlet (R2); a second log today replaces the first
  store.logStockOut = function logStockOut(entries) {
    const session = this.state.session;
    const state = this.state;
    const today = App.dateKey();
    const outletId = session.outletId;
    const previous = state.dailyLogs.find(function (log) { return log.outletId === outletId && log.date === today; });
    if (previous) {
      previous.entries.forEach(function (entry) { state.stock[outletId][entry.itemId] += entry.qty; });
      state.dailyLogs = state.dailyLogs.filter(function (log) { return log !== previous; });
    }
    const kept = entries.filter(function (entry) { return entry.qty > 0; });
    kept.forEach(function (entry) {
      addMovement(state, session, outletId, entry.itemId, -entry.qty, "used", "Daily stock-out");
    });
    state.dailyLogs.push({ id: "LOG-" + outletId + "-" + Date.now(), outletId: outletId, date: today, at: new Date().toISOString(), by: session.name, entries: kept });
    this.save();
  };

  // A stock count: the balance becomes what was counted, with the reason kept in the history
  store.adjustStock = function adjustStock(itemId, countedQty, reason) {
    const session = this.state.session;
    const difference = countedQty - this.balance(session.outletId, itemId);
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
