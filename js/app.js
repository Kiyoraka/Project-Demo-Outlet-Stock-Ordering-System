// Project Demo Outlet Stock Ordering System - a mockup. Everything the page shows is hard-coded here as plain objects:
// change the data below and reload the page. No server, no build step, no framework.

const pageContent = {
  title: "Project Demo Outlet Stock Ordering System",
  tagline: "A mockup to look at together before anything is built.",
  footerNote: "Mockup - the data on this page is hard-coded in js/app.js.",
};

const items = [
  { id: 1, name: "First item", description: "Replace this with the first thing the page should show.", status: "Ready" },
  { id: 2, name: "Second item", description: "Each item is one object in the list above the page code.", status: "Draft" },
  { id: 3, name: "Third item", description: "Add, remove or reorder items here and reload.", status: "Draft" },
];

function createItemCard(item) {
  const card = document.createElement("article");
  card.className = "card";

  const name = document.createElement("h2");
  name.textContent = item.name;

  const description = document.createElement("p");
  description.textContent = item.description;

  const status = document.createElement("span");
  status.className = "badge";
  status.textContent = item.status;

  card.append(name, description, status);
  return card;
}

function renderPage() {
  document.getElementById("page-title").textContent = pageContent.title;
  document.getElementById("page-tagline").textContent = pageContent.tagline;
  document.getElementById("footer-note").textContent = pageContent.footerNote;

  const itemList = document.getElementById("item-list");
  itemList.replaceChildren(...items.map(createItemCard));
  document.getElementById("empty-note").hidden = items.length > 0;
}

renderPage();
