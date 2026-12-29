// Sajian Nusantara - charts drawn as inline SVG, and saving a file to the visitor's computer. No library.

window.App = window.App || {};

(function (App) {
  "use strict";

  const ui = App.ui;
  const h = ui.h;

  // A column chart of one value per day, drawn as inline SVG
  function dailyChart(days, valueOfDay, valueLabel) {
    const width = 720;
    const height = 220;
    const left = 56;
    const bottom = 28;
    const values = days.map(valueOfDay);
    const top = Math.max.apply(null, values.concat([1]));
    const slot = (width - left - 8) / days.length;
    const bar = Math.max(3, Math.min(34, slot * 0.7));
    const children = [];
    [0, 0.5, 1].forEach(function (fraction) {
      const y = 12 + (height - bottom - 12) * (1 - fraction);
      children.push(ui.svg("line", { x1: left, x2: width, y1: y, y2: y, stroke: "#E4E0D6", "stroke-width": "1" }));
      children.push(ui.svg("text", { x: left - 8, y: y + 4, "text-anchor": "end", "font-size": "12", fill: "#4A5568" }, [valueLabel(top * fraction)]));
    });
    days.forEach(function (day, index) {
      const value = values[index];
      const barHeight = (height - bottom - 12) * (value / top);
      const x = left + index * slot + (slot - bar) / 2;
      const rect = ui.svg("rect", { x: x, y: height - bottom - barHeight, width: bar, height: Math.max(0, barHeight), rx: "3", fill: index === days.length - 1 ? "#E8A33D" : "#0F5E5A" },
        [ui.svg("title", {}, [day + ": " + valueLabel(value)])]);
      children.push(rect);
      const labelEvery = Math.ceil(days.length / 10);
      if (index % labelEvery === 0 || index === days.length - 1) {
        children.push(ui.svg("text", { x: x + bar / 2, y: height - 8, "text-anchor": "middle", "font-size": "12", fill: "#4A5568" }, [day.slice(8) + "/" + day.slice(5, 7)]));
      }
    });
    return ui.svg("svg", { class: "chart-svg", viewBox: "0 0 " + width + " " + height, role: "img", "aria-label": "Daily chart" }, children);
  }

  function saveFile(fileName, blob) {
    const link = h("a", { href: URL.createObjectURL(blob), download: fileName });
    document.body.appendChild(link);
    link.click();
    window.setTimeout(function () {
      URL.revokeObjectURL(link.href);
      link.remove();
    }, 500);
  }

  function downloadCsv(fileName, header, rows) {
    const escape = function (cell) {
      const text = String(cell === null || cell === undefined ? "" : cell);
      return /[",\n]/.test(text) ? "\"" + text.replace(/"/g, "\"\"") + "\"" : text;
    };
    const csv = [header].concat(rows).map(function (row) { return row.map(escape).join(","); }).join("\r\n");
    saveFile(fileName, new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  }

  // Cost % per day against the target: one line, the target dashed across it, and the days over it marked with a red
  // diamond (shape and colour, never colour alone). days: [{ date, percent, ... }]; tipOf(day) -> [[label, value], ...]
  function costPercent(days, target, tipOf, onPick) {
    const phone = window.innerWidth < 720;
    const width = phone ? 380 : 620;
    const height = phone ? 240 : 300;
    const left = 46;
    const right = phone ? 12 : 88;
    const top = phone ? 28 : 16;
    const bottom = 30;
    const shown = days.filter(function (day) { return day.percent !== null; });
    if (!shown.length) {
      return h("div", { class: "empty-state" }, "No complete day to show yet.");
    }
    const values = shown.map(function (day) { return day.percent; }).concat([target]);
    const low = Math.floor((Math.min.apply(null, values) - 1) / 5) * 5;
    const high = Math.ceil((Math.max.apply(null, values) + 1) / 5) * 5;
    const slot = (width - left - right) / days.length;
    const x = function (index) { return left + slot * (index + 0.5); };
    const y = function (value) { return top + (height - top - bottom) * (1 - (value - low) / (high - low)); };
    const parts = [];
    const step = high - low > 25 ? 10 : 5;
    for (let tick = low; tick <= high; tick += step) {
      parts.push(ui.svg("line", { x1: left, x2: width - right, y1: y(tick), y2: y(tick), stroke: "#E4E0D6", "stroke-width": "1" }));
      parts.push(ui.svg("text", { x: left - 8, y: y(tick) + 4, "text-anchor": "end", "font-size": "13", fill: "#4A5568" }, [tick + "%"]));
    }
    parts.push(ui.svg("line", { x1: left, x2: width - right, y1: y(target), y2: y(target), stroke: "#4A5568", "stroke-width": "1.5", "stroke-dasharray": "6 4" }));
    parts.push(ui.svg("text", phone ? { x: width - right, y: 14, "text-anchor": "end", "font-size": "13", "font-weight": "700", fill: "#1A2130" }
      : { x: width - right + 8, y: y(target) + 4, "font-size": "13", "font-weight": "700", fill: "#1A2130" }, [(phone ? "- - Target " : "Target ") + target + "%"]));

    // A day with nothing counted breaks the line instead of being drawn as zero
    let path = "";
    days.forEach(function (day, index) {
      if (day.percent !== null) {
        const joined = index > 0 && days[index - 1].percent !== null;
        path += (joined ? "L" : "M") + x(index).toFixed(1) + " " + y(day.percent).toFixed(1);
      }
    });
    parts.push(ui.svg("path", { d: path, fill: "none", stroke: "#0F5E5A", "stroke-width": "2", "stroke-linejoin": "round", "stroke-linecap": "round" }));
    const cross = ui.svg("line", { x1: 0, x2: 0, y1: top, y2: height - bottom, stroke: "#CFCABD", "stroke-width": "1", visibility: "hidden" });
    parts.push(cross);
    const every = Math.ceil(days.length / (phone ? 6 : 15));
    days.forEach(function (day, index) {
      if (day.percent !== null) {
        const over = day.percent > target;
        const cx = x(index);
        const cy = y(day.percent);
        parts.push(over
          ? ui.svg("path", { d: "M" + cx + " " + (cy - 6.5) + "l6.5 6.5-6.5 6.5-6.5-6.5z", fill: "#C62828", stroke: "#FFFFFF", "stroke-width": "2" })
          : ui.svg("circle", { cx: cx, cy: cy, r: "4.5", fill: "#0F5E5A", stroke: "#FFFFFF", "stroke-width": "2" }));
      }
      if (index % every === 0) {
        parts.push(ui.svg("text", { x: x(index), y: height - 9, "text-anchor": "middle", "font-size": "13", fill: "#4A5568" }, [String(Number(day.date.slice(8)))]));
      }
    });

    const tip = h("div", { class: "chart-tip", hidden: true });
    function show(index) {
      const day = days[index];
      cross.setAttribute("x1", x(index));
      cross.setAttribute("x2", x(index));
      cross.setAttribute("visibility", "visible");
      tip.replaceChildren(h("strong", null, ui.format.date(day.date + "T12:00:00")), h("dl", null, tipOf(day).map(function (row) {
        return h("div", null, h("dt", null, row[0]), h("dd", null, row[1]));
      })));
      tip.hidden = false;
      const share = x(index) / width;
      tip.style.left = share * 100 + "%";
      tip.style.transform = "translateX(" + (share < 0.25 ? "0" : (share > 0.75 ? "-100%" : "-50%")) + ")";
    }
    function hide() {
      tip.hidden = true;
      cross.setAttribute("visibility", "hidden");
    }
    days.forEach(function (day, index) {
      const hit = ui.svg("rect", { x: left + slot * index, y: top, width: slot, height: height - top - bottom, fill: "transparent", tabindex: "0", role: "button", class: "chart-hit",
        "aria-label": ui.format.date(day.date + "T12:00:00") + ": " + (day.percent === null ? "not counted" : "cost " + day.percent.toFixed(1) + "%") });
      hit.addEventListener("pointerenter", function () { show(index); });
      hit.addEventListener("focus", function () { show(index); });
      hit.addEventListener("blur", hide);
      hit.addEventListener("click", function () { onPick(day); });
      hit.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
          onPick(day);
        }
      });
      parts.push(hit);
    });
    const wrap = h("div", { class: "chart-wrap" }, ui.svg("svg", { class: "chart-svg", viewBox: "0 0 " + width + " " + height, role: "group", "aria-label": "Cost as a percentage of sales, per day" }, parts), tip);
    wrap.addEventListener("pointerleave", hide);
    return wrap;
  }

  App.charts = {
    daily: dailyChart,
    costPercent: costPercent,
    downloadCsv: downloadCsv,
    saveFile: saveFile,
  };
})(window.App);
