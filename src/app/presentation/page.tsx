import type { Metadata } from "next";
import { PresentationDeck } from "@/components/presentation/PresentationDeck";

export const metadata: Metadata = {
  title: "CHATKARA RESTAURANT — Powered by VELTRX | Client Presentation",
  description:
    "Interactive 13-slide restaurant management and QR ordering product pitch for restaurant owners and managers.",
};

export default function PresentationPage() {
  return <PresentationDeck />;
}
