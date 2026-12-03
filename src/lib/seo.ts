export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.publicfinance.ngf.org.ng"
).replace(/\/$/, "");

export const SITE_NAME = "NGF Public Finance Database";

export const SITE_DESCRIPTION =
  "Explore verified Nigerian state budgets, actual expenditure, IGR, revenue performance, and subnational public financial management (PFM) datasets from the Nigeria Governors' Forum (NGF).";

export const DEFAULT_OG_IMAGE = "/ngf-logo.png";

export const STATE_SLUGS = [
  "abia",
  "adamawa",
  "akwa-ibom",
  "anambra",
  "bauchi",
  "bayelsa",
  "benue",
  "borno",
  "cross-river",
  "delta",
  "ebonyi",
  "edo",
  "ekiti",
  "enugu",
  "fct",
  "gombe",
  "imo",
  "jigawa",
  "kaduna",
  "kano",
  "katsina",
  "kebbi",
  "kogi",
  "kwara",
  "lagos",
  "nasarawa",
  "niger",
  "ogun",
  "ondo",
  "osun",
  "oyo",
  "plateau",
  "rivers",
  "sokoto",
  "taraba",
  "yobe",
  "zamfara",
] as const;

export function formatStateSlugTitle(slug: string): string {
  const cleaned = (slug || "").trim().toLowerCase();
  if (!cleaned || cleaned === "default") return "Nigerian State";
  if (cleaned === "fct") return "FCT Abuja";
  const titled = cleaned
    .split("-")
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : ""))
    .join(" ");
  return titled.endsWith("State") ? titled : `${titled} State`;
}
