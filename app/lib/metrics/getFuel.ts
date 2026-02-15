import db from "../db";

export async function avgfuel() {
  await db.sql('PRAGMA foreign_keys = OFF;');await db.sql('PRAGMA foreign_keys = OFF;');
  try {
    const avgFuelPerVehicle = await db.sql(`
      
      WITH recent AS (
          SELECT 
              vehicle_VIN,
              fuel AS fuel,
              TIMESTAMP,
              ROW_NUMBER() OVER (
                  PARTITION BY vehicle_VIN 
                  ORDER BY TIMESTAMP DESC
              ) AS rn
          FROM vehicle_data
          WHERE TIMESTAMP >= datetime('now', '-5 minutes')
      )
      SELECT 
          vehicle_VIN,
          AVG(fuel) AS avg_fuel_last_3
      FROM recent
      WHERE rn <= 3
      GROUP BY vehicle_VIN;
    `);

    const lowFuelVehicles = avgFuelPerVehicle.filter(
      (v: { avg_fuel_last_3: number; }) => v.avg_fuel_last_3 < 15
    );


    for (const v of lowFuelVehicles) {
      await db.sql(
        `
        INSERT INTO alerts (vehicle_VIN, alert, msg)
        VALUES (?, 2, "Low fuel detected")
      `,
        [v.vehicle_VIN]
      );
    }

    const totalFuel = avgFuelPerVehicle.reduce(
      (sum: number, v: { avg_fuel_last_3: number; }) => sum + v.avg_fuel_last_3,
      0
    );

    const fleetAverageFuel =
      avgFuelPerVehicle.length > 0
        ? totalFuel / avgFuelPerVehicle.length
        : 0;

    return {
    averageFuel:fleetAverageFuel,
      vehiclesAnalyzed: avgFuelPerVehicle.length,
      lowFuelVehicles: lowFuelVehicles.map((v: { vehicle_VIN: string; }) => v.vehicle_VIN),
    };
  } catch (error) {
    console.error("Avg fuel cron error:", error);
    return { error: "Avg fuel job failed" };
  }
}
