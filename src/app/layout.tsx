import type { Metadata } from "next";
import LanguageProvider from "@/i18n/LanguageProvider";
import "./globals.css";
import "./floor-workspace.css";
import "./workspace-theme.css";
import "./report-dashboard.css";
import "./tenant-directory.css";
import "./lease-workflows.css";
import "./admin-master.css";
import "./executive-dashboard.css";
import "./data-import.css";
import "./report-workbench.css";
import "./admin-refresh.css";
import "./system-controls.css";
import "./language.css";
export const metadata: Metadata = { title: "DMK Commercial Space Management", description: "Demo airport floor plans and commercial leasing" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body><LanguageProvider>{children}</LanguageProvider></body></html>; }
