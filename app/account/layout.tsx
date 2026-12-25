import { titled } from "@/lib/metadata";

export const metadata = titled("Your account");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
