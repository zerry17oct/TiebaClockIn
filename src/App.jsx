import { useEffect, useState } from "react";
import HomePage from "./page/HomePage";
import TiebaPage from "./page/TiebaPage";
import LoginPage from "./page/LoginPage";
import QwenAgent from "./page/QwenAgent";

const ROUTE_COMPONENT_MAP = {
  "/login": LoginPage,
  "/tieba": TiebaPage,
  "/qwen_agent": QwenAgent,
};

export default function App() {
  const [path, setPath] = useState(window.location.pathname);

  useEffect(() => {
    const handlePopState = () => setPath(window.location.pathname);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const CurrentPage = ROUTE_COMPONENT_MAP[path] ?? HomePage;
  return <CurrentPage />;
}
