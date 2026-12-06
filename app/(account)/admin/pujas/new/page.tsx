import { PujaDetailsForm } from "../../_ui/PujaEditor";

export default function Page() {
  return (
    <>
      <a className="ad-crumb" href="/admin/pujas">
        ← Pujas
      </a>
      <div className="ad-head">
        <h1>New puja</h1>
      </div>
      <p className="dd-muted">
        Save the puja first; then add its packages (prices) and dates. It is bookable when it is Live and has an active
        package and an open date.
      </p>
      <PujaDetailsForm />
    </>
  );
}
