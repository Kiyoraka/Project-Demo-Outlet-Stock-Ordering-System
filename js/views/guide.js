// Sajian Nusantara - the demo guide: the meeting's own example (100 kg rice -> 80 -> 70) followed from the outlet to the
// supplier and back, then one kitchen day followed from the people served to the P&L.
// Each step's button switches to the right role and opens the right page.

window.App = window.App || {};
App.views = App.views || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;

  function riceOrder() {
    const store = App.store;
    return store.state.orders.find(function (order) {
      return order.outletId === "OUT01" && order.status === "waitingApprover";
    });
  }

  function goAs(role, hash) {
    App.store.signIn(role, "OUT01");
    ui.toast("Now viewing as " + App.store.state.users[role].name + " (" + App.roles[role].title + ")", "user");
    App.router.go(hash);
  }

  const steps = [
    {
      title: "The Store Keeper keys in an order",
      text: "Pick Dry goods and type 120 kg of rice: the order is blocked because the outlet would hold more than HQ's limit. Type 45 sugar: it is allowed but marked red for HQ. Use the suggested quantities from the number of people served.",
      role: "storeKeeper",
      hash: function () { return "#/orders/new"; },
      button: "Open the order form",
    },
    {
      title: "The Outlet Manager checks it",
      text: "The manager can change a quantity, but only with a reason. Once sent to HQ, the outlet can no longer change the order.",
      role: "outletManager",
      hash: function () { return "#/approvals"; },
      button: "Open the manager's reviews",
    },
    {
      title: "HQ Staff do the first HQ check",
      text: "Orders over a limit are flagged red. HQ Staff approve, change with a reason, or return the order to the outlet.",
      role: "hqStaff",
      hash: function () { return "#/approvals"; },
      button: "Open HQ approvals",
    },
    {
      title: "The HQ Approver gives the final approval",
      text: "This is the meeting's example: 100 kg rice asked, the manager made it 80. Change it to 70 with a reason and press Final approve & lock. The history shows every step - to HQ only.",
      role: "hqApprover",
      hash: function () { const order = riceOrder(); return order ? "#/orders/" + order.id : "#/approvals"; },
      button: "Open the rice order",
    },
    {
      title: "Orders go to the two suppliers",
      text: "Approved orders of all outlets are combined per supplier. Preview the email: the supplier sees only final quantities, never the reasons.",
      role: "hqApprover",
      hash: function () { return "#/supplier-orders"; },
      button: "Open supplier orders",
    },
    {
      title: "The Store Keeper confirms the delivery",
      text: "Key in what actually arrived and the time. If something is short, give the reason and attach a photo of the signed Delivery Order. Stock goes up by what was received.",
      role: "storeKeeper",
      hash: function () { return "#/receiving"; },
      button: "Open receiving",
    },
    {
      title: "The Outlet Manager keys in the people per meal",
      text: "Breakfast, teas, lunch and dinner. The Chef sees how many to cook for, and Finance's sales are worked out from the same numbers.",
      role: "outletManager",
      hash: function () { return "#/people"; },
      button: "Open people served",
    },
    {
      title: "The Chef logs what the kitchen used",
      text: "Often used items come first, and halves are fine: 9.5 kg of chicken. Copy yesterday fills the page, then change what was different. Stock goes down once, by what was used. The Chef sees quantities only, never prices.",
      role: "chef",
      hash: function () { return "#/usage"; },
      button: "Open today's usage",
    },
    {
      title: "Finance sees sales, cost and gross profit",
      text: "The month's total can look fine while the last days run over the target: the banner and the chart show it first. Pick a day to see which outlet, and which items.",
      role: "finance",
      hash: function () { return "#/dashboard"; },
      button: "Open the finance dashboard",
    },
    {
      title: "Finance exports the daily P&L",
      text: "One column a day, like the Excel file kept today. Export Excel gives a real workbook with working formulas; Print / PDF fits one page. Extra or cancelled meals go in as plus or minus sales lines.",
      role: "finance",
      hash: function () { return "#/daily-pl"; },
      button: "Open the daily P&L",
    },
    {
      title: "HQ corrects a day, then locks the month",
      text: "Outlet 09 forgot to log a day, so it is left out of the P&L. HQ keys it in with a reason. Once HQ locks a month, nobody can change it: last month is already locked.",
      role: "hqApprover",
      hash: function () { return "#/usage?outlet=OUT09&date=" + App.shiftDay(App.dateKey(), -2); },
      button: "Open the missing day",
    },
    {
      title: "HQ sees everything on one dashboard",
      text: "Waiting approvals, short deliveries, outlets that have not logged today's usage and orders over the limit - for all 16 outlets or one. Reports export to Excel and PDF.",
      role: "hqApprover",
      hash: function () { return "#/dashboard"; },
      button: "Open the HQ dashboard",
    },
  ];

  App.views.guide = function guide() {
    return h("div", { class: "stack" },
      h("h1", { class: "page-title" }, "Demo guide"),
      ui.actionBanner("Follow one order, then one kitchen day, through all six roles in about ten minutes. Each button switches the role for you.", "Start fresh", null, { onClick: App.resetDemo }),
      h("ol", { class: "guide-steps" }, steps.map(function (step) {
        return h("li", { class: "guide-step" },
          h("div", null,
            h("h3", null, step.title),
            h("p", null, step.text),
            h("button", { class: "btn btn-small", type: "button", onClick: function () { goAs(step.role, step.hash()); } },
              App.store.state.users[step.role].name + " (" + App.roles[step.role].title + "): " + step.button, ui.icon("arrowRight"))));
      })),
      ui.card("Good to know", h("ul", null,
        h("li", null, "Everything you do is kept in this browser only. Use Reset demo to start again."),
        h("li", null, "Switch role any time with the role menu at the top."),
        h("li", null, "Outlet 01 - Shah Alam has the story ready; the other 15 outlets have their own orders and stock."),
        h("li", null, "In the real system each role signs in with its own account, and emails really go to the suppliers."))));
  };
})(window.App);
