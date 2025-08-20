import { useState } from "react";

const API_BASE = "http://localhost:5050";

export default function App() {
  const [destination, setDestination] = useState("Bali, Indonesia");
  const [days, setDays] = useState(5);
  const [budget, setBudget] = useState("₹60,000 – ₹80,000");
  const [interests, setInterests] = useState(["beaches", "food", "nature"]);
  const [dates, setDates] = useState("");
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState(null);
  const [heroUrl, setHeroUrl] = useState("");

  async function generatePlan(e) {
    e.preventDefault();
    setLoading(true);
    setPlan(null);
    setHeroUrl("");

    try {
      const [planRes, imgRes] = await Promise.all([
        fetch(`${API_BASE}/api/itinerary`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            destination,
            days: Number(days),
            budget,
            interests,
            travelDates: dates
          })
        }),
        fetch(`${API_BASE}/api/hero-image`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ destination })
        })
      ]);

      const planJson = await planRes.json();
      const imgJson = await imgRes.json();

      setPlan(planJson);
      setHeroUrl(imgJson.imageUrl || "");
    } catch (err) {
      alert("Failed to generate. Check server logs.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ maxWidth: 860, margin: "32px auto", padding: 16 }}>
      <h1>AI Travel Itinerary Planner</h1>
      <form onSubmit={generatePlan} style={{ display: "grid", gap: 12 }}>
        <label>
          Destination
          <input
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="e.g., Tokyo, Japan"
            required
          />
        </label>

        <label>
          Days
          <input
            type="number"
            min={1}
            value={days}
            onChange={(e) => setDays(e.target.value)}
            required
          />
        </label>

        <label>
          Budget (free text)
          <input
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            placeholder="₹ / $ estimate"
          />
        </label>

        <label>
          Interests (comma separated)
          <input
            value={interests.join(", ")}
            onChange={(e) =>
              setInterests(
                e.target.value
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)
              )
            }
            placeholder="food, museums, hiking"
          />
        </label>

        <label>
          Dates (optional)
          <input
            value={dates}
            onChange={(e) => setDates(e.target.value)}
            placeholder="e.g., 20–25 Oct 2025"
          />
        </label>

        <button disabled={loading}>
          {loading ? "Planning..." : "Generate Itinerary"}
        </button>
      </form>

      {heroUrl && (
        <div style={{ marginTop: 20 }}>
          <img
            src={heroUrl}
            alt="Destination hero"
            style={{ width: "100%", borderRadius: 8 }}
          />
        </div>
      )}

      {plan && (
        <div style={{ marginTop: 24 }}>
          <h2>{plan.destination}</h2>
          <p>{plan.summary}</p>

          {Array.isArray(plan.best_time_tips) && plan.best_time_tips.length > 0 && (
            <>
              <h3>Best-time tips</h3>
              <ul>
                {plan.best_time_tips.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            </>
          )}

          <h3>Day-by-Day</h3>
          <ol style={{ paddingLeft: 20 }}>
            {plan.day_by_day?.map((d) => (
              <li key={d.day} style={{ marginBottom: 16 }}>
                <strong>Day {d.day}</strong>
                <div><b>Morning:</b> {d.morning}</div>
                <div><b>Afternoon:</b> {d.afternoon}</div>
                <div><b>Evening:</b> {d.evening}</div>
                <div><b></b>Food: {d.food}</div>
                <div><i>{d.notes}</i></div>
              </li>
            ))}
          </ol>

          {Array.isArray(plan.local_tips) && plan.local_tips.length > 0 && (
            <>
              <h3>Local Tips</h3>
              <ul>
                {plan.local_tips.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            </>
          )}

          {plan.estimated_cost_breakdown && (
            <>
              <h3>Estimated Cost</h3>
              <pre style={{ background: "#f6f6f6", padding: 12, borderRadius: 6 }}>
                {JSON.stringify(plan.estimated_cost_breakdown, null, 2)}
              </pre>
            </>
          )}

          {Array.isArray(plan.packing_list) && plan.packing_list.length > 0 && (
            <>
              <h3>Packing List</h3>
              <ul>
                {plan.packing_list.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
