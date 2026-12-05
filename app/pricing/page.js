"use client";
import "../site.css";
import "../landing.css";
import SiteTop from "@/components/SiteTop";
import { Pricing, SiteFooter } from "@/components/landing/Pricing";

export default function PricingPage() {
  return (
    <div className="st">
      <SiteTop active="/pricing" />
      <div className="lp pr-page"><Pricing /><SiteFooter /></div>
    </div>
  );
}
