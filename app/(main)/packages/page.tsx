import { redirect } from "next/navigation";

// Keep old bookmarks working after the package menu was replaced.
export default function PackagesRedirectPage() {
  redirect("/references");
}
