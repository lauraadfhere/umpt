export type DashboardTab =
  | "overview"
  | "posts"
  | "books"
  | "projects"
  | "pages"
  | "comments"
  | "questions"
  | "reviews"
  | "contacts"
  | "subscribers"
  | "profile"
  | "social"
  | "backups"
  | "logo"
  | "favicon"
  | "home"
  | "heroContext"
  | "uploads"
  | "scripts";

export const DASHBOARD_TAB_PATHS: Record<DashboardTab, string> = {
  overview: "/dashboard",
  posts: "/dashboard/posts",
  books: "/dashboard/books",
  projects: "/dashboard/projects",
  pages: "/dashboard/pages",
  comments: "/dashboard/comments",
  questions: "/dashboard/questions",
  reviews: "/dashboard/reviews",
  contacts: "/dashboard/contacts",
  subscribers: "/dashboard/subscribers",
  profile: "/dashboard/profile",
  social: "/dashboard/social",
  backups: "/dashboard/backups",
  logo: "/dashboard/logo",
  favicon: "/dashboard/favicon",
  home: "/dashboard/home",
  heroContext: "/dashboard/hero-context",
  uploads: "/dashboard/uploads",
  scripts: "/dashboard/scripts",
};

/** Flat list (overview, modules, settings) — used where a full tab list is needed. */
export const DASHBOARD_TABS: { key: DashboardTab; href: string }[] = (
  Object.entries(DASHBOARD_TAB_PATHS) as [DashboardTab, string][]
).map(([key, href]) => ({ key, href }));

export const DASHBOARD_PRIMARY_TABS: DashboardTab[] = ["overview", "posts", "books", "projects", "pages"];

export const DASHBOARD_INBOX_TABS: DashboardTab[] = ["comments", "questions", "reviews", "contacts", "subscribers"];

export const DASHBOARD_SETTINGS_TABS: DashboardTab[] = ["profile", "social", "backups", "logo", "favicon", "home", "heroContext", "uploads", "scripts"];

export function isDashboardSettingsTab(tab: DashboardTab): boolean {
  return DASHBOARD_SETTINGS_TABS.includes(tab);
}
