import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App.tsx";

import "./index.css";

const root = ReactDOM.createRoot(document.getElementById("root")!);

const render = (page: React.ReactNode) =>
  root.render(<React.StrictMode>{page}</React.StrictMode>);

// The slideshow imports local photos that are not cleared for publication.
// The DEV guard removes it, and those photos, from production builds.
if (import.meta.env.DEV && window.location.pathname === "/slideshow") {
  void import("./dev/Slideshow.tsx").then(({ default: Slideshow }) =>
    render(<Slideshow />)
  );
} else {
  render(<App />);
}
