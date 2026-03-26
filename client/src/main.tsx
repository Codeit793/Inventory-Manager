import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { initializeDB } from "./lib/localDB";

initializeDB();

createRoot(document.getElementById("root")!).render(<App />);
