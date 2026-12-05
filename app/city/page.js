import "../twin.css";
import AuthNav from "@/components/AuthNav";
import TopBar from "@/components/twin/TopBar";
import AmbulanceTwin from "@/components/twin/AmbulanceTwin";

export const metadata = { title: "Syrnama · Карта Кызылорды" };

export default function CityPage() {
  return (
    <div className="tw">
      <AmbulanceTwin />
      <TopBar active="/city" right={<AuthNav cls="tw-pill" dark="tw-pill" accent={{ background: "#FF4D1F", borderColor: "#FF4D1F", color: "#111" }} />} />
    </div>
  );
}
