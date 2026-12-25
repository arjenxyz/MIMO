import { titled } from "@/lib/metadata";
import { DesignGuide } from "./DesignGuide";

export const metadata = titled("Design for the Market", "Sizes, templates, AI prompts and rules for frames, cards and banners in The Dock.");

export default function DesignPage() {
  return <DesignGuide />;
}
