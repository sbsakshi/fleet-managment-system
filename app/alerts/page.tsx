"use client";
import { useEffect, useState } from "react";

interface AlertItem {
  id: number;
  vehicle_VIN: string;
  alert: number;
  msg: string;
}

interface AlertAPIResponse {
  status: string;
  table: AlertItem[];
}

interface VehicleMetric {
  distTravelled24hrs: number;
  inactiveCount: number;
  activeCount: number;
}

interface VehicleAPIResponse {
  status: string;
  metric: VehicleMetric;
}

const Page = () => {
  const [data, setData] = useState<AlertAPIResponse | null>(null);
  const [activity, setActivity] = useState<VehicleAPIResponse | null>(null);

  
  useEffect(() => {
    async function fetchActivity() {
      try {
        const res = await fetch("/api/vehicle");
        const json = await res.json();
        setActivity(json);
      } catch (err) {
        console.error("Error fetching activity data:", err);
      }
    }

    fetchActivity();
    const interval = setInterval(fetchActivity, 5000);
    return () => clearInterval(interval);
  }, []);

  const cleanVIN = (dirtyVin: string) => {
    const match = dirtyVin.match(/VIN-\d+/);
    return match ? match[0] : dirtyVin;
  };

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch("/api/alert");
        const json = await res.json();
        setData(json);
      } catch (err) {
        console.error("Error fetching alert data:", err);
      }
    }

    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  if (!data || !activity) return <p>Loading...</p>;

  return (
    <div>
      <h1>Alert Dashboard</h1>
      <br />
    <div>
      <table
        border={1}
        cellPadding={10}
        style={{ borderCollapse: "collapse", width: "100%" }}
      >
        <thead>
          <tr style={{ textAlign: "left" }}>
            <th>ID</th>
            <th>Vehicle VIN</th>
            <th>Alert Type</th>
            <th>Message</th>
          </tr>
        </thead>

        <tbody>
          {data.table?.length ? (
            data.table.map((row) => (
              <tr key={row.id}>
                <td>{row.id}</td>
                <td>{cleanVIN(row.vehicle_VIN)}</td>
                <td>{row.alert}</td>
                <td>{row.msg}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={4}>No alerts found.</td>
            </tr>
          )}
        </tbody>
      </table>
      </div>

      <h2>Vehicle Metrics</h2>

<p>
  <strong>Distance Travelled (24hrs):</strong>{" "}
  {activity?.metric?.distTravelled24hrs} km
</p>

<p>
  <strong>Inactive Vehicles:</strong> {activity?.metric?.inactiveCount}
</p>

<p>
  <strong>Active Vehicles:</strong> {activity?.metric?.activeCount}
</p>
    </div>
  );
};

export default Page;
