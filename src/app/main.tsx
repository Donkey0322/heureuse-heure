import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App.tsx";

import "./index.css";

import { chinese } from "./lib/language.ts";

// Until they are here, the text shows in a font of the device.
if (chinese) {
  void import("virtual:interface-font.css");
  void import("@fontsource-variable/chiron-goround-tc");
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
