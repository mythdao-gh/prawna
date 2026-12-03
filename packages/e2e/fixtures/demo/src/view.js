export function render(items, total) {
  const frag = document.createDocumentFragment();
  const h1 = document.createElement("h1");
  h1.textContent = "Demo";
  frag.appendChild(h1);
  const ul = document.createElement("ul");
  for (const item of items) {
    const li = document.createElement("li");
    li.textContent = item;
    ul.appendChild(li);
  }
  frag.appendChild(ul);
  const p = document.createElement("p");
  p.textContent = `total: ${total}`;
  frag.appendChild(p);
  return frag;
}
