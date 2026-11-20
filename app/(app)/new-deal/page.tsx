import { DealForm } from "@/components/deal-form";
import { PageTitle } from "@/components/ui/card";

export default function NewDealPage() {
  return (
    <div>
      <div className="mb-8"><PageTitle eyebrow="Log a brand deal">New <span className="text-primary">deal</span></PageTitle></div>
      <DealForm />
    </div>
  );
}
