import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, NavLink, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Moon,
  Grid2X2,
  Users,
  GraduationCap,
  Target,
  Swords,
} from "lucide-react";
import { Studio } from "./Studio";
import { Practice, School } from "./Learning";
import "./style.css";
const pages = [
  ["/", "Study board", Grid2X2, <Studio key="study" study />],
  ["/play", "Local play", Swords, <Studio key="local" study={false} />],
  ["/practice", "Tsumego", Target, <Practice />],
  ["/lessons", "Lessons", GraduationCap, <School />],
  ["/live", "Classroom", Users, <School live />],
] as const;
function App() {
  const [dark, set] = useState(false);
  return (
    <div className={dark ? "dark" : ""}>
      <header>
        <strong>
          <span>◐</span> GoSensei
        </strong>
        <nav>
          {pages.map(([to, title, Icon]) => (
            <NavLink to={to} key={to}>
              <Icon />
              {title}
            </NavLink>
          ))}
        </nav>
        <button aria-label="Toggle theme" onClick={() => set(!dark)}>
          <Moon />
        </button>
      </header>
      <main>
        <Routes>
          {pages.map(([path, , , element]) => (
            <Route key={path} path={path} element={element} />
          ))}
        </Routes>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <HashRouter>
      <App />
    </HashRouter>
  </QueryClientProvider>,
);
