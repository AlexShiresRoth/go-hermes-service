"use client";

import { useState } from "react";
import AtlassianView from "./components/AtlassianView";
import CronsView from "./components/CronsView";

type Tab = "atlassian" | "crons";

export default function Dashboard() {
  const [tab, setTab] = useState<Tab>("atlassian");

  const navItems: { id: Tab; label: string; icon: string }[] = [
    { id: "atlassian", label: "Atlassian", icon: "🎯" },
    { id: "crons", label: "Cron Jobs", icon: "⏱️" },
  ];

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-mono flex">
      {/* Sidebar */}
      <aside className="w-52 bg-gray-900 border-r border-gray-800 flex flex-col p-4 shrink-0">
        <div className="flex items-center gap-2 mb-8 mt-2">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-sm font-semibold text-white">Hermes</span>
        </div>
        <nav className="flex flex-col gap-1">
          {navItems.map(({ id, label, icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-left transition-colors ${
                tab === id
                  ? "bg-gray-800 text-white"
                  : "text-gray-500 hover:text-gray-300 hover:bg-gray-800/50"
              }`}
            >
              <span>{icon}</span>
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto p-8">
        {tab === "atlassian" && <AtlassianView />}
        {tab === "crons" && <CronsView />}
      </main>
    </div>
  );
}
