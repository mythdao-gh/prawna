import { render } from "./view.js";
import { computeTotal } from "./math.js";

const items = ["alpha", "beta", "gamma"];
const app = document.getElementById("app");
app.textContent = "";
const frag = render(items, computeTotal(items));
app.appendChild(frag);
