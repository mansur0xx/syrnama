import "../twin.css";
import AuthNav from "@/components/AuthNav";
import TopBar from "@/components/twin/TopBar";
import OpsPlanner from "@/components/twin/OpsPlanner";

export const metadata = { title: "Syrnama · Админ-панель", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function OpsPage() {
  return (
    <div className="tw">
      <OpsPlanner />
      <TopBar active="/ops" items={[["/ops", "Админ-панель"], ["/city", "Карта"], ["/voice", "Голос"], ["/verdict", "Вердикт"]]} right={<AuthNav cls="tw-pill" dark="tw-pill" />} />
    </div>
  );
}
