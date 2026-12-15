// Sajian Nusantara - small helpers that build the page. Text always goes in through text nodes, never as HTML.

window.App = window.App || {};

(function (App) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  // h("div", { class: "card", onClick: fn }, "text", child, [more children])
  function h(tag, props) {
    const element = document.createElement(tag);
    const attributes = props || {};
    Object.keys(attributes).forEach(function (key) {
      const value = attributes[key];
      if (value === null || value === undefined || value === false) {
        return;
      }
      if (key.indexOf("on") === 0 && typeof value === "function") {
        element.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (key === "class") {
        element.className = value;
      } else if (key === "value" || key === "checked" || key === "disabled" || key === "selected" || key === "hidden") {
        element[key] = value;
      } else {
        element.setAttribute(key, value === true ? "" : value);
      }
    });
    appendChildren(element, Array.prototype.slice.call(arguments, 2));
    return element;
  }

  function appendChildren(element, children) {
    children.forEach(function (child) {
      if (Array.isArray(child)) {
        appendChildren(element, child);
      } else if (child === null || child === undefined || child === false) {
        return;
      } else if (child instanceof Node) {
        element.appendChild(child);
      } else {
        element.appendChild(document.createTextNode(String(child)));
      }
    });
  }

  // Icons: each is a list of shapes. "c:cx,cy,r" is a circle, "r:x,y,w,h,rx" a rectangle, anything else a path.
  const icons = {
    home: ["M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z", "M9 22V12h6v10"],
    checkCircle: ["c:12,12,10", "M8 12l3 3 5-6"],
    cart: ["c:9,21,1", "c:20,21,1", "M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"],
    box: ["M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z", "M3.27 6.96L12 12.01l8.73-5.05", "M12 22.08V12"],
    chart: ["M18 20V10", "M12 20V4", "M6 20v-6"],
    settings: ["c:12,12,3", "M12 1v3M12 20v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M1 12h3M20 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"],
    bell: ["M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9", "M13.73 21a2 2 0 0 1-3.46 0"],
    clipboard: ["M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2", "r:8,2,8,4,1"],
    truck: ["M1 3h15v13H1z", "M16 8h4l3 3v5h-7V8z", "c:5.5,18.5,2.5", "c:18.5,18.5,2.5"],
    book: ["M4 19.5A2.5 2.5 0 0 1 6.5 17H20", "M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"],
    alert: ["M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z", "M12 9v4", "M12 17h.01"],
    plus: ["M12 5v14", "M5 12h14"],
    list: ["M8 6h13", "M8 12h13", "M8 18h13", "M3 6h.01", "M3 12h.01", "M3 18h.01"],
    help: ["c:12,12,10", "M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3", "M12 17h.01"],
    logout: ["M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4", "M16 17l5-5-5-5", "M21 12H9"],
    refresh: ["M23 4v6h-6", "M1 20v-6h6", "M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"],
    close: ["M18 6L6 18", "M6 6l12 12"],
    arrowRight: ["M5 12h14", "M12 5l7 7-7 7"],
    arrowLeft: ["M19 12H5", "M12 19l-7-7 7-7"],
    inbox: ["M22 12h-6l-2 3h-4l-2-3H2", "M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"],
    send: ["M22 2L11 13", "M22 2l-7 20-4-9-9-4 20-7z"],
    download: ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "M7 10l5 5 5-5", "M12 15V3"],
    printer: ["M6 9V2h12v7", "M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2", "r:6,14,12,8,0"],
    file: ["M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z", "M14 2v6h6"],
    clock: ["c:12,12,10", "M12 6v6l4 2"],
    edit: ["M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7", "M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"],
    undo: ["M9 14L4 9l5-5", "M4 9h10.5a5.5 5.5 0 0 1 0 11H11"],
    lock: ["r:3,11,18,11,2", "M7 11V7a5 5 0 0 1 10 0v4"],
    mail: ["M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z", "M22 6l-10 7L2 6"],
    user: ["M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2", "c:12,7,4"],
    store: ["M3 9l1.5-5h15L21 9", "M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z", "M5 13v8h14v-8", "M10 21v-5h4v5"],
    check: ["M20 6L9 17l-5-5"],
    eye: ["M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z", "c:12,12,3"],
  };

  function icon(name) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    (icons[name] || icons.help).forEach(function (shape) {
      let node;
      if (shape.indexOf("c:") === 0) {
        const c = shape.slice(2).split(",");
        node = document.createElementNS(SVG_NS, "circle");
        node.setAttribute("cx", c[0]);
        node.setAttribute("cy", c[1]);
        node.setAttribute("r", c[2]);
      } else if (shape.indexOf("r:") === 0) {
        const r = shape.slice(2).split(",");
        node = document.createElementNS(SVG_NS, "rect");
        node.setAttribute("x", r[0]);
        node.setAttribute("y", r[1]);
        node.setAttribute("width", r[2]);
        node.setAttribute("height", r[3]);
        node.setAttribute("rx", r[4]);
      } else {
        node = document.createElementNS(SVG_NS, "path");
        node.setAttribute("d", shape);
      }
      svg.appendChild(node);
    });
    return svg;
  }

  function svgElement(tag, attributes, children) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.keys(attributes || {}).forEach(function (key) {
      node.setAttribute(key, attributes[key]);
    });
    (children || []).forEach(function (child) {
      if (typeof child === "string") {
        node.appendChild(document.createTextNode(child));
      } else if (child) {
        node.appendChild(child);
      }
    });
    return node;
  }

  // ---------- Formatting ----------

  const format = {
    money: function money(value) {
      return "RM " + Number(value || 0).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },
    number: function number(value) {
      return Number(value || 0).toLocaleString("en-MY");
    },
    date: function date(value) {
      return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    },
    longDate: function longDate(value) {
      return new Date(value || Date.now()).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    },
    time: function time(value) {
      return new Date(value).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    },
    dateTime: function dateTime(value) {
      return format.date(value) + ", " + format.time(value);
    },
    // count(1, "order") -> "1 order", count(3, "order") -> "3 orders"
    count: function count(value, singular, plural) {
      return format.number(value) + " " + (value === 1 ? singular : (plural || singular + "s"));
    },
    qty: function qty(value, unit) {
      return format.number(value) + " " + unit;
    },
    greeting: function greeting() {
      const hour = new Date().getHours();
      if (hour < 12) {
        return "Good morning";
      }
      if (hour < 18) {
        return "Good afternoon";
      }
      return "Good evening";
    },
  };

  // ---------- Toast ----------

  function toast(message, iconName) {
    let area = document.getElementById("toast-area");
    if (!area) {
      area = h("div", { id: "toast-area", class: "toast-area", role: "status", "aria-live": "polite" });
      document.body.appendChild(area);
    }
    const note = h("div", { class: "toast" }, icon(iconName || "checkCircle"), h("span", null, message));
    area.appendChild(note);
    window.setTimeout(function () {
      note.remove();
    }, 3600);
  }

  // ---------- Modal ----------

  function openModal(title, body, footer) {
    closeModal();
    const backdrop = h("div", { class: "modal-backdrop", id: "modal-backdrop", onClick: function (event) {
      if (event.target === backdrop) {
        closeModal();
      }
    } });
    const closeButton = h("button", { class: "icon-button", type: "button", "aria-label": "Close", onClick: closeModal }, icon("close"));
    const dialog = h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": title },
      h("div", { class: "modal-head" }, h("h2", null, title), closeButton),
      h("div", { class: "modal-body" }, body, footer ? h("div", { class: "button-row end" }, footer) : null));
    backdrop.appendChild(dialog);
    document.body.appendChild(backdrop);
    document.addEventListener("keydown", closeOnEscape);
    const focusTarget = dialog.querySelector("input, select, textarea, button:not(.icon-button)") || closeButton;
    focusTarget.focus();
  }

  function closeOnEscape(event) {
    if (event.key === "Escape") {
      closeModal();
    }
  }

  function closeModal() {
    const existing = document.getElementById("modal-backdrop");
    if (existing) {
      existing.remove();
    }
    document.removeEventListener("keydown", closeOnEscape);
  }

  // A confirmation drawn in the page (never the browser's own dialog)
  function confirmAction(title, message, confirmLabel, onConfirm) {
    openModal(title, h("p", { class: "page-lead" }, message), [
      h("button", { class: "btn btn-outline", type: "button", onClick: closeModal }, "Cancel"),
      h("button", { class: "btn", type: "button", onClick: function () {
        closeModal();
        onConfirm();
      } }, confirmLabel),
    ]);
  }

  // ---------- Building blocks ----------

  function badge(status) {
    const meta = App.statuses[status] || { label: status, badge: "draft" };
    return h("span", { class: "badge badge-" + meta.badge }, meta.label);
  }

  function bannerArt() {
    return svgElement("svg", { class: "action-banner-art", viewBox: "0 0 190 120", "aria-hidden": "true" }, [
      svgElement("rect", { x: "18", y: "14", width: "74", height: "96", rx: "8", fill: "#FFFFFF", stroke: "#0F5E5A", "stroke-width": "3" }),
      svgElement("rect", { x: "38", y: "6", width: "34", height: "16", rx: "5", fill: "#FFFFFF", stroke: "#0F5E5A", "stroke-width": "3" }),
      svgElement("path", { d: "M32 42l6 6 10-12M32 66l6 6 10-12M32 90l6 6 10-12", fill: "none", stroke: "#E8A33D", "stroke-width": "4", "stroke-linecap": "round", "stroke-linejoin": "round" }),
      svgElement("path", { d: "M58 44h24M58 68h24M58 92h24", stroke: "#0F5E5A", "stroke-width": "4", "stroke-linecap": "round" }),
      svgElement("rect", { x: "104", y: "58", width: "40", height: "34", rx: "3", fill: "#F6C77D", stroke: "#B9791F", "stroke-width": "3" }),
      svgElement("rect", { x: "144", y: "58", width: "40", height: "34", rx: "3", fill: "#F6C77D", stroke: "#B9791F", "stroke-width": "3" }),
      svgElement("rect", { x: "124", y: "24", width: "40", height: "34", rx: "3", fill: "#F6C77D", stroke: "#B9791F", "stroke-width": "3" }),
      svgElement("path", { d: "M118 66h12M158 66h12M138 32h12", stroke: "#B9791F", "stroke-width": "4", "stroke-linecap": "round" }),
    ]);
  }

  // The saffron banner every page opens with: one sentence and its main button.
  function actionBanner(message, buttonLabel, href, options) {
    const settings = options || {};
    return h("section", { class: "action-banner" + (settings.calm ? " is-calm" : ""), "aria-label": "Next action" },
      h("div", { class: "action-banner-text" },
        h("p", null, message),
        buttonLabel && settings.onClick ? h("button", { class: "btn btn-lg", type: "button", onClick: settings.onClick }, buttonLabel, icon("arrowRight")) : null,
        buttonLabel && !settings.onClick ? h("a", { class: "btn btn-lg", href: href }, buttonLabel, icon("arrowRight")) : null),
      bannerArt());
  }

  function statCard(title, value, href, options) {
    const settings = options || {};
    return h("article", { class: "stat-card" + (settings.danger ? " is-danger" : "") + (settings.good ? " is-good" : "") },
      h("div", { class: "stat-title" }, title),
      h("div", { class: "stat-bottom" },
        h("div", { class: "stat-number" + (typeof value === "number" ? "" : " is-text") }, value),
        href ? h("a", { class: "btn btn-small " + (settings.danger ? "btn-danger" : "btn-outline"), href: href }, settings.buttonLabel || "View") : null));
  }

  // rows: [{ label, value, max, valueText, tone }]
  function barList(rows) {
    const top = Math.max.apply(null, rows.map(function (row) { return row.max || row.value; }).concat([1]));
    return h("div", { class: "bar-list" }, rows.map(function (row) {
      const width = Math.max(2, Math.round((row.value / top) * 100));
      return h("div", { class: "bar-row" },
        h("div", { class: "bar-label" }, h("span", null, row.label), h("span", { class: "bar-value" }, row.valueText || format.number(row.value))),
        h("div", { class: "bar-track" }, h("div", { class: "bar-fill" + (row.tone ? " is-" + row.tone : ""), style: "width: " + width + "%" })));
    }));
  }

  // columns: [{ label, num, render(row) }] - the label also heads the row's card on a phone
  function dataTable(columns, rows, options) {
    const settings = options || {};
    if (!rows.length) {
      return h("div", { class: "empty-state" }, settings.empty || "Nothing to show yet.");
    }
    const head = h("thead", null, h("tr", null, columns.map(function (column) {
      return h("th", { class: column.num ? "num" : null, scope: "col" }, column.label);
    })));
    const body = h("tbody", null, rows.map(function (row) {
      const tr = h("tr", {
        class: [settings.rowClass ? settings.rowClass(row) : "", settings.onRowClick ? "is-clickable" : ""].join(" ").trim() || null,
        tabindex: settings.onRowClick ? "0" : null,
        onClick: settings.onRowClick ? function () { settings.onRowClick(row); } : null,
        onKeydown: settings.onRowClick ? function (event) {
          if (event.key === "Enter") {
            settings.onRowClick(row);
          }
        } : null,
      }, columns.map(function (column) {
        return h("td", { class: column.num ? "num" : null, "data-label": column.label }, column.render(row));
      }));
      return tr;
    }));
    return h("div", { class: "table-wrap" }, h("table", { class: "data-table is-responsive" }, head, body));
  }

  function card(title, children, headExtra) {
    return h("section", { class: "card" },
      title ? h("div", { class: "card-head" }, h("h2", { class: "card-title" }, title), headExtra || null) : null,
      children);
  }

  App.ui = {
    h: h,
    icon: icon,
    svg: svgElement,
    format: format,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    confirmAction: confirmAction,
    badge: badge,
    actionBanner: actionBanner,
    statCard: statCard,
    barList: barList,
    dataTable: dataTable,
    card: card,
  };
})(window.App);
