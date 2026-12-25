import { titled } from "@/lib/metadata";

export const metadata = titled("Reading example");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
