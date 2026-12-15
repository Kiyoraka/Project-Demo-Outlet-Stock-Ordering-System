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
      if (saved && saved.version === 1) {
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

  App.store = store;
})(window.App);
