# Sajian Nusantara - Outlet Stock & Ordering (clickable demo)

A clickable demo of a web system for a food business with 16 outlets and two suppliers: the outlets order stock,
every order passes a four-step approval, the final order is emailed to the supplier, the outlet confirms what
arrived, and head office sees stock, orders and differences on one dashboard. The chef logs what the kitchen used each
day, and finance sees it as sales, cost and gross profit.

**Try it:** https://kiyoraka.github.io/Project-Demo-Outlet-Stock-Ordering-System/

Everything in the demo is made up, and everything you click is kept only in your own browser (localStorage).
Use **Reset demo** at any time to start again.

## Sign in

Type a username and password, or tap a demo account and it fills itself in.

| Role | Username | Password | What they do |
|------|----------|----------|--------------|
| Store Keeper | `aina` | `demo1234` | Orders, confirming deliveries, stock counts |
| Outlet Manager | `hafiz` | `demo1234` | Checks the outlet's orders before HQ, keys in the people per meal |
| Chef | `zul` | `demo1234` | Logs what the kitchen used today - quantities only, no prices |
| HQ Staff | `meiling` | `demo1234` | First HQ check |
| HQ Approver | `farah` | `demo1234` | Final approval, supplier orders, settings, locking a month |
| Finance | `priya` | `demo1234` | Finance dashboard, daily P&L, sales lines, export |

The role can also be switched from the menu at the top of every page.

## The ten-minute walkthrough

The **Demo guide** page (in the menu) runs this with one button per step:

1. **Store Keeper** keys in an order. 120 kg of rice is blocked (over HQ's limit); 45 sugar is allowed but marked red.
2. **Outlet Manager** checks it and may change a quantity - only with a reason. After it goes to HQ the outlet cannot change it.
3. **HQ Staff** do the first check; orders over a limit are flagged.
4. **HQ Approver** opens the rice order (100 kg asked, 80 after the manager), makes it 70 with a reason and locks it. The history, with every reason, is shown to HQ only.
5. **HQ Approver** sends the combined order to each supplier. The email preview shows final quantities only.
6. **Store Keeper** confirms the delivery: what arrived, when, a reason for anything short and a photo of the signed Delivery Order.
7. **Outlet Manager** keys in the people per meal: the Chef cooks for them and sales are worked out from them.
8. **Chef** logs today's usage on a phone, halves included. Stock goes down once, by what was used.
9. **Finance** sees the month within its cost target but the last days over it, and opens a day to see why.
10. **Finance** exports the daily P&L to a real Excel file with working formulas, or prints it on one page.
11. **HQ** completes the day Outlet 09 forgot, with a reason, and locks a month so nobody can change it.
12. **HQ** sees waiting approvals, short deliveries, missing daily logs and over-limit items on the dashboard; reports export to Excel (CSV) and PDF (print).

## What is in the demo

- Order form with the outlet's balance, a suggested quantity from the number of people served, and HQ's limits checked as you type (block or warn, set per item)
- Approval chain Store Keeper -> Outlet Manager -> HQ Staff -> HQ Approver, with return, lock and a full history of changes and reasons
- Combined supplier orders for wet and dry goods, email preview, send log with resend
- Receiving with shortfall reasons and Delivery Order upload; main stock, the chef's daily usage, stock counts with reasons
- Finance: sales from people per meal, cost from the usage at that day's price plus daily amounts set by HQ, cost % against a target, targets per cost line, corrections with reasons, month lock
- Daily P&L with Excel export (our own small writer, no library) and a one-page print
- HQ, outlet, chef and finance dashboards, reports by outlet / item / ordered vs received / stock usage, notifications per role
- Settings: order limits, people scale, prices, supplier emails, outlets, cut-off time, whether suppliers see reasons
- Works on a phone and on a desktop

## How to open it locally

Nothing to install and nothing to build. Double-click `index.html`, or open the folder in VS Code and start Live Server.

## Where things are

| Path | What it holds |
|------|---------------|
| `index.html` | the page and the scripts, loaded in order |
| `css/style.css` | the look: brand colours, layout, phone and desktop |
| `assets/` | the logo (`logo.svg`) and the mark used for the favicon (`logo-mark.svg`) |
| `js/seed-data.js` | the demo's made-up data: outlets, suppliers, items, limits and the orders that tell the story |
| `js/store.js` | the data kept in the browser and every action (order, approve, send, receive, log stock) |
| `js/finance.js` | the P&L maths - every finance screen and the Excel file read from here |
| `js/charts.js`, `js/xlsx.js` | the SVG charts, and the Excel file writer |
| `js/ui.js` | small building blocks: icons, banner, cards, tables, toast, window |
| `js/router.js` | the pages by address, who may open them, and the menu |
| `js/views/` | one file per page |

## Hosting

A static site: GitHub Pages serves the `main` branch as it is. Every push to `main` updates the live demo.
