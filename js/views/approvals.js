// Sajian Nusantara - the approval chain (R6): Store Keeper -> Outlet Manager -> HQ Staff -> HQ Approver.
// Every change needs a reason and is kept in the history (R7); the history and reasons are shown to HQ only.

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;
  const format = ui.format;

  const passOn = {
    outletManager: { label: "Send to HQ", done: "sent to HQ. The outlet can no longer change it.", icon: "send" },
    hqStaff: { label: "Approve", done: "approved and passed to the HQ Approver.", icon: "checkCircle" },
    hqApprover: { label: "Final approve & lock", done: "approved and locked. It is ready for the supplier.", icon: "lock" },
  };

  // ---------- The review panel on an order's page ----------

  App.reviewPanel = function reviewPanel(order, session) {
    const store = App.store;
    if (!store.canReview(order, session)) {
      return null;
    }
    const isHq = store.isHq();
    const edits = {};
    const errorText = h("p", { class: "text-red", hidden: true });

    const rows = order.lines.map(function (line) {
      const item = store.item(line.itemId);
      const qtyInput = h("input", { class: "input input-qty", type: "number", min: "0", step: "1", inputmode: "numeric", value: String(line.current), "aria-label": "New quantity of " + item.name });
      const reasonInput = h("input", { class: "input", type: "text", placeholder: "Reason (needed if changed)", "aria-label": "Reason for " + item.name });
      const check = store.checkLimit(order.outletId, line.itemId, line.current);
      edits[line.itemId] = { line: line, qtyInput: qtyInput, reasonInput: reasonInput };
      function markChanged() {
        const changed = Number(qtyInput.value) !== line.current;
        reasonInput.required = changed;
        reasonInput.classList.toggle("is-invalid", changed && !reasonInput.value.trim());
      }
      qtyInput.addEventListener("input", markChanged);
      reasonInput.addEventListener("input", markChanged);
      return h("tr", { class: isHq && check.over ? "is-over" : null },
        h("td", { "data-label": "Item" }, h("strong", null, item.name), " ", h("span", { class: "muted" }, item.unit),
          isHq && check.over ? [" ", h("span", { class: "badge badge-red" }, "Over limit " + check.limit.max)] : null),
        h("td", { "data-label": "Asked", class: "num" }, format.number(line.requested)),
        h("td", { "data-label": "Now", class: "num" }, h("strong", null, format.number(line.current))),
        h("td", { "data-label": "New qty", class: "num" }, qtyInput),
        h("td", { "data-label": "Reason" }, reasonInput));
    });

    function collect() {
      const changes = [];
      let missing = false;
      let invalid = false;
      Object.keys(edits).forEach(function (itemId) {
        const entry = edits[itemId];
        const qty = Math.round(Number(entry.qtyInput.value));
        if (!Number.isFinite(qty) || qty < 0) {
          invalid = true;
          return;
        }
        if (qty !== entry.line.current) {
          const reason = entry.reasonInput.value.trim();
          if (!reason) {
            missing = true;
            entry.reasonInput.classList.add("is-invalid");
          }
          changes.push({ itemId: itemId, qty: qty, reason: reason });
        }
      });
      if (invalid) {
        return { error: "Quantities must be zero or more." };
      }
      if (missing) {
        return { error: "Give a reason for every quantity you changed." };
      }
      return { changes: changes };
    }

    function approve() {
      const result = collect();
      if (result.error) {
        errorText.textContent = result.error;
        errorText.hidden = false;
        return;
      }
      store.changeQuantities(order.id, result.changes);
      store.advanceOrder(order.id);
      ui.toast("Order " + order.id + " " + passOn[session.role].done, passOn[session.role].icon);
      App.router.go(session.role === "hqApprover" ? "#/orders/" + order.id : "#/approvals");
    }

    function openReturn() {
      const reasonBox = h("textarea", { class: "textarea", id: "return-reason", placeholder: "Why is it going back?" });
      const note = h("p", { class: "text-red", hidden: true }, "Please give a reason.");
      ui.openModal("Return order " + order.id, h("div", { class: "stack" },
        h("p", { class: "muted" }, isHq ? "The order goes back to the Outlet Manager." : "The order goes back to the Store Keeper as a draft."),
        h("div", { class: "field" }, h("label", { class: "field-label", for: "return-reason" }, "Reason"), reasonBox),
        note), [
        h("button", { class: "btn btn-outline", type: "button", onClick: ui.closeModal }, "Cancel"),
        h("button", { class: "btn btn-danger", type: "button", onClick: function () {
          const reason = reasonBox.value.trim();
          if (!reason) {
            note.hidden = false;
            return;
          }
          ui.closeModal();
          store.returnOrder(order.id, reason);
          ui.toast("Order " + order.id + " returned.", "undo");
          App.router.go("#/approvals");
        } }, ui.icon("undo"), "Return order"),
      ]);
    }

    const table = h("div", { class: "table-wrap" }, h("table", { class: "data-table is-responsive" },
      h("thead", null, h("tr", null,
        h("th", { scope: "col" }, "Item"), h("th", { scope: "col", class: "num" }, "Asked"), h("th", { scope: "col", class: "num" }, "Now"),
        h("th", { scope: "col", class: "num" }, "New qty"), h("th", { scope: "col" }, "Reason (required when changed)"))),
      h("tbody", null, rows)));

    return h("section", { class: "card", id: "review", style: "border: 2px solid #E8A33D;" },
      h("div", { class: "card-head" }, h("h2", { class: "card-title" }, "Your review"), h("span", { class: "badge badge-waiting" }, App.roles[session.role].title)),
      h("p", { class: "muted" }, session.role === "hqApprover"
        ? "After the final approval nothing can be changed. The supplier sees only the final quantities."
        : "Change a quantity only with a reason. Reasons are seen by HQ, never by the supplier."),
      table,
      errorText,
      h("div", { class: "summary-line" },
        h("button", { class: "btn btn-danger btn-lg", type: "button", onClick: openReturn }, ui.icon("undo"), "Return"),
        h("button", { class: "btn btn-lg", type: "button", onClick: approve }, ui.icon(passOn[session.role].icon), passOn[session.role].label)));
  };

  // ---------- The history (HQ only) ----------

  function describe(event) {
    const store = App.store;
    if (event.action === "changed quantity") {
      const item = store.item(event.itemId);
      return "Changed " + item.name + " from " + event.from + " to " + event.to + " " + item.unit;
    }
    const words = {
      submitted: "Submitted the order",
      "sent to HQ": "Checked and sent to HQ",
      approved: "Approved",
      "final approved": "Final approval - locked",
      "returned to store keeper": "Returned to the Store Keeper",
      "returned to outlet manager": "Returned to the Outlet Manager",
      "sent to supplier": "Emailed to the supplier",
      received: "Confirmed the delivery",
    };
    return words[event.action] || event.action;
  }

  App.historyCard = function historyCard(order) {
    if (!App.store.isHq()) {
      return null;
    }
    const events = order.history.slice().reverse();
    return ui.card("History", h("div", null,
      h("p", { class: "muted" }, "Who changed what, and why. Seen by HQ only."),
      events.length ? h("ul", { class: "history-list" }, events.map(function (event) {
        return h("li", null,
          h("span", { class: "history-when" }, format.dateTime(event.at)),
          h("span", null,
            h("span", { class: "history-what" }, event.by + " (" + App.roles[event.role].title + "): " + describe(event)),
            event.reason ? h("span", { class: "history-reason" }, " - \"" + event.reason + "\"") : null));
      })) : h("p", { class: "muted" }, "No history yet.")),
      h("span", { class: "badge badge-approved" }, ui.icon("lock"), "HQ only"));
  };

  // ---------- The approvals page ----------

  App.views.approvals = function approvals() {
    const store = App.store;
    const session = store.session();
    const queue = store.queueFor(session).slice().sort(function (a, b) { return a.createdAt.localeCompare(b.createdAt); });

    function columnsFor(clickable) {
      return [
        { label: "Order", render: function (order) { return h("strong", null, order.id); } },
        { label: "Outlet", render: function (order) { return store.outletLabel(order.outletId); } },
        { label: "Supplier", render: function (order) { return store.supplier(order.supplierId).label; } },
        { label: "Sent", render: function (order) { return format.dateTime(order.createdAt); } },
        { label: "Total", num: true, render: function (order) { return format.money(App.orderVisibleTotal(order, session.role)); } },
        { label: "Flags", render: function (order) {
          const over = store.isHq() ? store.overLimitLines(order).length : 0;
          const changed = order.lines.some(function (line) { return line.current !== line.requested; });
          const flags = [];
          if (over) {
            flags.push(h("span", { class: "badge badge-red" }, over + " over limit"));
          }
          if (changed) {
            flags.push(h("span", { class: "badge badge-waiting" }, "Changed"));
          }
          return flags.length ? h("span", { class: "button-row" }, flags) : h("span", { class: "muted" }, "-");
        } },
        clickable ? { label: "", render: function (order) { return h("a", { class: "btn btn-small", href: "#/orders/" + order.id }, "Review"); } } : null,
      ].filter(Boolean);
    }

    const waitingElsewhere = session.role === "hqApprover" ? store.ordersWithStatus(["waitingHqStaff"]) : [];
    const first = queue[0];

    return h("div", { class: "stack" },
      h("h1", { class: "page-title" }, session.role === "outletManager" ? "Review orders" : "Approvals"),
      first
        ? ui.actionBanner(format.count(queue.length, "order") + " waiting for you. Start with the oldest.", "Review " + first.id, "#/orders/" + first.id)
        : ui.actionBanner("Nothing waiting for you right now.", null, null, { calm: true }),
      ui.card("Waiting for you", ui.dataTable(columnsFor(true), queue, {
        empty: "All done - no orders waiting.",
        onRowClick: function (order) { App.router.go("#/orders/" + order.id); },
      })),
      waitingElsewhere.length ? ui.card("With HQ Staff", ui.dataTable(columnsFor(false), waitingElsewhere, {
        onRowClick: function (order) { App.router.go("#/orders/" + order.id); },
      })) : null);
  };
})(window.App);
