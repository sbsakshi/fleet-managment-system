const { Database } = require('@sqlitecloud/drivers');
require('dotenv').config({ path: '.env.local' });

async function main() {
  const db = new Database(process.env.SQLITECLOUD_URL);
  console.log("seeding");

  try {
    await db.sql('PRAGMA foreign_keys = ON;');

    // ── ZKP: telemetry_proofs table ────────────────────────────────────────
    // Stores Groth16 proofs that a vehicle_data record was speed-compliant.
    // The actual speed is intentionally absent — it is never persisted.
    // A missing row for a vehicle_data.id == compliance violation (the "gap").
    await db.sql(`
      CREATE TABLE IF NOT EXISTS telemetry_proofs (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        vehicle_data_id INTEGER NOT NULL UNIQUE,
        vehicle_VIN     TEXT NOT NULL,
        speed_limit     INTEGER NOT NULL DEFAULT 90,
        telemetry_hash  TEXT NOT NULL,
        proof           TEXT NOT NULL,
        public_signals  TEXT NOT NULL,
        verified        INTEGER NOT NULL DEFAULT 0,
        created_at      DATETIME NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (vehicle_VIN) REFERENCES vehicle(VIN) ON DELETE CASCADE
      );
    `);
    console.log("telemetry_proofs table ready");

  //  await db.sql(`DROP TABLE IF EXISTS alerts;      -- Drop child first
  //   DROP TABLE IF EXISTS vehicle_data;
  // `) 
    // await db.sql('DROP TABLE IF EXISTS vehicle_data;');


//      await db.sql(`CREATE TABLE IF NOT EXISTS alerts (
//         id INTEGER PRIMARY KEY AUTOINCREMENT,
//         vehicle_VIN TEXT NOT NULL,
//         alert INTEGER,
//         msg TEXT,
//    FOREIGN KEY (vehicle_VIN) REFERENCES vehicle(VIN) ON DELETE CASCADE
//      )`)

//     await db.sql(`CREATE TABLE IF NOT EXISTS vehicle_data (
//   id INTEGER PRIMARY KEY AUTOINCREMENT,
//   vehicle_VIN TEXT NOT NULL,
//   GPS TEXT NOT NULL,
//   speed INTEGER NOT NULL,
//   fuel INTEGER NOT NULL,
//   engine TEXT,
//   odometer TEXT,
//   diagnostic TEXT,
//   TIMESTAMP DATETIME NOT NULL,
//   FOREIGN KEY (vehicle_VIN) REFERENCES vehicle(VIN) ON DELETE CASCADE
// );
// `)




    
    console.log("Seeding Vehicle Registry...");

    await db.sql(`INSERT INTO vehicle_data (vehicle_VIN, GPS, speed, fuel, engine, odometer, diagnostic, TIMESTAMP) 
VALUES 
    -- ==========================================================
    -- SCENARIO A: VIN-1001 (Genuine Overspeeding) -> EXPECT ALERT
    -- Logic: Speed 110 (>90) and prev was 100. Diff is 10 (<= 40). Valid.
    -- ==========================================================
    ('VIN-1001', '34.05,-118.24', 110, 50, 'ON', '12050', 'OK', datetime('now', '-10 seconds')),
    ('VIN-1001', '34.05,-118.24', 100, 50, 'ON', '12050', 'OK', datetime('now', '-20 seconds')),

    -- ==========================================================
    -- SCENARIO B: VIN-1002 (GPS Glitch/Spike) -> EXPECT NO ALERT
    -- Logic: Speed 150 (>90), but prev was 40. Diff is 110 (> 40).
    -- Interpretation: Impossible acceleration, likely GPS error. Ignored.
    -- ==========================================================
    ('VIN-1002', '40.71,-74.00', 150, 80, 'ON', '45000', 'OK', datetime('now', '-10 seconds')),
    ('VIN-1002', '40.71,-74.00', 40, 80, 'ON', '45000', 'OK', datetime('now', '-15 seconds')),

    -- ==========================================================
    -- SCENARIO C: VIN-1003 (Safe Driving) -> EXPECT NO ALERT
    -- Logic: Speed 85. Below threshold of 90.
    -- ==========================================================
    ('VIN-1003', '37.77,-122.41', 85, 90, 'ON', '5000', 'OK', datetime('now', '-10 seconds')),
    ('VIN-1003', '37.77,-122.41', 80, 90, 'ON', '5000', 'OK', datetime('now', '-20 seconds')),

    -- ==========================================================
    -- SCENARIO D: VIN-1004 (First Record High Speed) -> EXPECT ALERT
    -- Logic: Speed 120. Prev is NULL.
    -- Logic Gate: (prev_speed IS NULL) returns TRUE.
    -- ==========================================================
    ('VIN-1004', '51.50,-0.12', 120, 40, 'ON', '8000', 'OK', datetime('now', '-5 seconds'));
`)
//     await db.sql(`
// INSERT INTO vehicle_data (vehicle_VIN, GPS, speed, fuel, engine, odometer, diagnostic, TIMESTAMP) 
// VALUES 
//     -- ==========================================
//     -- SCENARIO 1: VIN-1001 (Toyota Tacoma) - ALERT EXPECTED
//     -- Fuel: 14, 12, 10 -> Avg: 12 (Below 15)
//     -- ==========================================
//     ('VIN-1001', '34.0522,-118.2437', 45, 14, 'ON', '12050', 'OK', datetime('now', '-1 minute')),
//     ('VIN-1001', '34.0523,-118.2438', 42, 12, 'ON', '12049', 'OK', datetime('now', '-2 minutes')),
//     ('VIN-1001', '34.0524,-118.2439', 40, 10, 'ON', '12048', 'OK', datetime('now', '-3 minutes')),
//     -- Old record (ignored)
//     ('VIN-1001', '34.0520,-118.2430', 0, 100, 'OFF', '12000', 'OK', datetime('now', '-10 minutes')),

//     -- ==========================================
//     -- SCENARIO 2: VIN-1002 (Ford F-150) - NO ALERT
//     -- Fuel: 80, 85 -> Avg: 82.5 (Healthy)
//     -- ==========================================
//     ('VIN-1002', '40.7128,-74.0060', 55, 80, 'ON', '45000', 'OK', datetime('now', '-1 minute')),
//     ('VIN-1002', '40.7129,-74.0061', 58, 85, 'ON', '44998', 'OK', datetime('now', '-2 minutes')),

//     -- ==========================================
//     -- SCENARIO 3: VIN-1003 (Tesla Cybertruck) - ALERT EXPECTED
//     -- Fuel: 5 -> Avg: 5 (Critical Low)
//     -- ==========================================
//     ('VIN-1003', '37.7749,-122.4194', 65, 5, 'ON', '5000', 'Battery Low', datetime('now', '-30 seconds')),
//     -- Old record (ignored)
//     ('VIN-1003', '37.7750,-122.4195', 60, 90, 'ON', '4990', 'OK', datetime('now', '-6 minutes')),

//     -- ==========================================
//     -- SCENARIO 4: VIN-1004 (Honda Civic) - NO ANALYSIS
//     -- All data is > 5 mins old. Function should see 0 records for this VIN.
//     -- ==========================================
//     ('VIN-1004', '51.5074,-0.1278', 0, 10, 'OFF', '80000', 'OK', datetime('now', '-10 minutes')),
//     ('VIN-1004', '51.5074,-0.1278', 0, 10, 'OFF', '80000', 'OK', datetime('now', '-15 minutes')),

//     -- ==========================================
//     -- SCENARIO 5: VIN-1005 (Volvo VNL-860) - NO ALERT
//     -- Fuel: 20 -> Avg: 20 (Safe)
//     -- ==========================================
//     ('VIN-1005', '48.8566,2.3522', 30, 20, 'ON', '150200', 'OK', datetime('now', '-1 minute')),
//     ('VIN-1005', '48.8567,2.3523', 32, 20, 'ON', '150199', 'OK', datetime('now', '-2 minutes')),
//     ('VIN-1005', '48.8568,2.3524', 28, 20, 'ON', '150198', 'OK', datetime('now', '-3 minutes'));;`)
//    console.log(" Telemetry Data");


//     await db.sql(`
//       INSERT INTO vehicle_data (vehicle_VIN, GPS, speed, fuel, engine, odometer, diagnostic, TIMESTAMP)
//       VALUES 
      
// /* VEHICLE 1 */
// ('VIN-1001','34.0522,-118.2437',0,'85%','OK','12050','Normal',datetime('now','-4 hours')),
// ('VIN-1001','34.0525,-118.2440',25,'85%','OK','12051','Normal',datetime('now','-3 hours','-55 minutes')),
// ('VIN-1001','34.0540,-118.2460',45,'84%','OK','12055','Normal',datetime('now','-3 hours','-45 minutes')),
// ('VIN-1001','34.0560,-118.2500',65,'83%','OK','12065','Normal',datetime('now','-3 hours','-30 minutes')),
// ('VIN-1001','34.0600,-118.2600',68,'82%','OK','12075','Normal',datetime('now','-3 hours','-15 minutes')),
// ('VIN-1001','34.0650,-118.2700',15,'81%','OK','12080','Normal',datetime('now','-3 hours')),
// ('VIN-1001','34.0655,-118.2710',5,'80%','OK','12081','Normal',datetime('now','-2 hours','-50 minutes')),
// ('VIN-1001','34.0700,-118.2800',45,'79%','OK','12085','Normal',datetime('now','-2 hours','-30 minutes')),
// ('VIN-1001','34.0800,-118.2900',30,'78%','OK','12090','Normal',datetime('now','-2 hours')),
// ('VIN-1001','34.0810,-118.2910',0,'78%','OK','12091','Normal',datetime('now','-1 hour','-55 minutes')),

// /* VEHICLE 2 */
// ('VIN-1002','40.7128,-74.0060',30,'25%','OK','44950','Normal',datetime('now','-5 hours')),
// ('VIN-1002','40.7150,-74.0080',45,'24%','OK','44960','Normal',datetime('now','-4 hours','-30 minutes')),
// ('VIN-1002','40.7200,-74.0100',50,'22%','OK','44975','Normal',datetime('now','-4 hours')),
// ('VIN-1002','40.7250,-74.0150',55,'20%','WARNING','44985','High Temp',datetime('now','-3 hours','-30 minutes')),
// ('VIN-1002','40.7300,-74.0200',40,'19%','WARNING','44990','High Temp Critical',datetime('now','-3 hours','-15 minutes')),
// ('VIN-1002','40.7310,-74.0210',0,'19%','CHECK_ENGINE','44991','Engine Failure',datetime('now','-3 hours')),
// ('VIN-1002','40.7310,-74.0210',0,'18%','CHECK_ENGINE','44991','Engine Failure',datetime('now','-2 hours')),
// ('VIN-1002','40.7350,-74.0250',30,'18%','CHECK_ENGINE','44991','Engine Failure',datetime('now','-1 hour')),
// ('VIN-1002','40.7500,-74.0500',30,'18%','CHECK_ENGINE','44991','Engine Failure',datetime('now','-30 minutes')),
// ('VIN-1002','40.7600,-74.0600',0,'18%','MAINTENANCE','44991','In Shop',datetime('now')),

// /* VEHICLE 3 */
// ('VIN-1003','37.7749,-122.4194',85,'30%','OK','500','Normal',datetime('now','-6 hours')),
// ('VIN-1003','37.8000,-122.4500',90,'25%','OK','550','Normal',datetime('now','-5 hours','-30 minutes')),
// ('VIN-1003','37.8500,-122.5000',95,'15%','WARNING','600','Low Battery',datetime('now','-5 hours')),
// ('VIN-1003','37.8600,-122.5100',10,'14%','OK','610','Charging Station Found',datetime('now','-4 hours','-50 minutes')),
// ('VIN-1003','37.8600,-122.5100',0,'40%','OK','610','Charging...',datetime('now','-4 hours','-30 minutes')),
// ('VIN-1003','37.8600,-122.5100',0,'75%','OK','610','Charging...',datetime('now','-4 hours')),
// ('VIN-1003','37.8600,-122.5100',0,'95%','OK','610','Charging Complete',datetime('now','-3 hours','-30 minutes')),
// ('VIN-1003','37.9000,-122.6000',88,'92%','OK','640','Normal',datetime('now','-3 hours')),
// ('VIN-1003','38.0000,-122.7000',105,'85%','OK','690','Overspeed Warning',datetime('now','-2 hours')),
// ('VIN-1003','38.1000,-122.8000',60,'80%','OK','750','Normal',datetime('now','-1 hour')),

// /* VEHICLE 4 */
// ('VIN-1004','51.5074,-0.1278',0,'60%','OK','30000','Normal',datetime('now','-10 hours')),
// ('VIN-1004','51.5074,-0.1278',0,'60%','OK','30000','Normal',datetime('now','-5 hours')),
// ('VIN-1004','51.5100,-0.1300',20,'59%','OK','30005','Normal',datetime('now','-4 hours')),
// ('VIN-1004','51.5100,-0.1300',0,'59%','OK','30005','Normal',datetime('now','-3 hours')),
// ('VIN-1004','51.5074,-0.1278',25,'58%','OK','30010','Normal',datetime('now','-2 hours')),
// ('VIN-1004','51.5074,-0.1278',0,'58%','OK','30010','Normal',datetime('now')),

// /* VEHICLE 5 */
// ('VIN-1005','32.7767,-96.7970',60,'90%','OK','250000','Normal',datetime('now','-8 hours')),
// ('VIN-1005','32.8500,-96.8500',62,'85%','OK','250060','Normal',datetime('now','-7 hours')),
// ('VIN-1005','32.9500,-96.9500',61,'80%','OK','250120','Normal',datetime('now','-6 hours')),
// ('VIN-1005','33.0500,-97.0500',63,'75%','OK','250180','Normal',datetime('now','-5 hours')),
// ('VIN-1005','33.1500,-97.1500',60,'70%','OK','250240','Normal',datetime('now','-4 hours')),
// ('VIN-1005','33.2500,-97.2500',58,'65%','OK','250300','Normal',datetime('now','-3 hours')),
// ('VIN-1005','33.3500,-97.3500',65,'60%','OK','250360','Normal',datetime('now','-2 hours')),
// ('VIN-1005','33.4500,-97.4500',62,'55%','OK','250420','Normal',datetime('now','-1 hour')),
// ('VIN-1005','33.5500,-97.5500',62,'50%','OK','250480','Normal',datetime('now','-30 minutes')),
// ('VIN-1005','33.6500,-97.6500',20,'49%','OK','250500','Normal',datetime('now'));

//     `);



    console.log("completed");
  } catch (error) {
    console.log({ error: error });
  }
}

main();