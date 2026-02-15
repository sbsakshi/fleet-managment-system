import db from "../db";

export async function metrics(){
const distData = await db.sql(`
   SELECT 
      vehicle_VIN,
      (MAX(CAST(odometer AS REAL)) - MIN(CAST(odometer AS REAL))) as distance
   FROM vehicle_data
   WHERE TIMESTAMP >= datetime('now','-24 hours')
   GROUP BY vehicle_VIN
`);


const fleetData = await db.sql('SELECT COUNT(*) as total FROM vehicle');
const totalFleetCount = fleetData[0].total;

const activeCount = distData.length;
const inactiveCount = totalFleetCount - activeCount;


const totalDist = distData.reduce((sum:number, row: { distance: number; }) => sum + row.distance, 0);

return {
    distTravelled24hrs:totalDist,
    inactiveCount:inactiveCount,
    activeCount:activeCount
}

}