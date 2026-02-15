import db from "../db";

export async function speedAlert() {
  try {
    const overSpeedRows = await db.sql(`
      WITH recent AS (
        SELECT
          vehicle_VIN,
          speed,
          TIMESTAMP,
          LAG(speed) OVER (
            PARTITION BY vehicle_VIN 
            ORDER BY TIMESTAMP DESC
          ) AS prev_speed,
          LAG(TIMESTAMP) OVER (
            PARTITION BY vehicle_VIN 
            ORDER BY TIMESTAMP DESC
          ) AS prev_timestamp
        FROM vehicle_data
        WHERE TIMESTAMP >= datetime('now', '-5 minutes')
      )

      SELECT 
        vehicle_VIN,
        speed,
        TIMESTAMP
      FROM recent
      WHERE 
        speed > 90   -- overspeed threshold

        AND (
          prev_speed IS NULL
          OR ABS(speed - prev_speed) <= 40
          OR (strftime('%s', TIMESTAMP) - strftime('%s', prev_timestamp)) > 10
        );
    `);

    for (const row of overSpeedRows) {
      await db.sql(
        `INSERT INTO alerts (vehicle_VIN, alert, msg)
         VALUES (?, 1, "overspeed detected")`,
        [row.vehicle_VIN]
      );
    }

    return {
      overspeedCount: overSpeedRows.length,
      overspeedVehicles: overSpeedRows.map((r: { vehicle_VIN:string; }) => r.vehicle_VIN),
    };
  } catch (error) {
    console.error("Speed alert job error:", error);
    return { error: "Speed alert failed" };
  }
}
