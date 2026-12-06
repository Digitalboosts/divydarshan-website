import { UpcomingDates } from "../_ui/bits";

export default function Page() {
  return (
    <>
      <div className="ad-head">
        <h1>Puja dates</h1>
      </div>
      <p className="dd-muted">Upcoming dates of all pujas. To add or change a date, open the puja.</p>
      <UpcomingDates />
    </>
  );
}
