# Fleet Management System

A real-time vehicle fleet monitoring and alert system built with Next.js and SQLiteCloud. The system ingests vehicle telemetry data, computes fleet-wide metrics, and generates alerts for overspeed and low fuel conditions.

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Database**: SQLiteCloud
- **Scheduling**: node-cron
- **Styling**: Tailwind CSS
- **Containerization**: Docker (multi-stage build)

## Features

- **Telemetry Ingestion** — Receives vehicle data (GPS, speed, fuel, engine status, odometer, diagnostics) via REST API with timestamp validation
- **Fleet Metrics** — Active/inactive vehicle counts, total distance traveled (24hr), and fleet-wide average fuel level
- **Overspeed Detection** — Uses SQL window functions (`LAG`) to detect speeds above 90 km/h while filtering out GPS spike false positives (impossible acceleration > 40 km/h jump)
- **Low Fuel Alerts** — Averages the last 3 fuel readings within a 5-minute window per vehicle; alerts if average drops below 15%
- **Vehicle Management** — Full CRUD operations for fleet vehicles
- **Cron Jobs** — Background scheduler continuously runs speed and fuel alert checks

## Project Structure

```
nextjs-prisma/
├── app/
│   ├── api/
│   │   ├── vehicle/route.ts          # POST telemetry, GET metrics
│   │   ├── vehicle-management/
│   │   │   ├── route.ts              # GET list, POST create
│   │   │   └── [vin]/route.ts        # DELETE by VIN
│   │   ├── alert/route.ts            # GET all alerts
│   │   └── health/route.ts           # Health check
│   ├── lib/
│   │   ├── db.ts                     # SQLiteCloud connection
│   │   ├── metrics/
│   │   │   ├── getDist.ts            # 24hr distance & active/inactive counts
│   │   │   └── getFuel.ts            # Fuel averaging & low fuel alerts
│   │   └── validators/
│   │       ├── timestampcheck.ts     # Reject stale/future timestamps
│   │       └── speedcheck.ts         # Overspeed detection with GPS spike filtering
│   ├── components/                   # React components
│   ├── alerts/page.tsx               # Alert dashboard
│   └── page.tsx                      # Home page (mock data sender)
├── cron/
│   └── scheduler.ts                  # node-cron job runner
├── scripts/
│   └── setup-db.cjs                  # DB schema creation & seed data
├── Dockerfile                        # Multi-stage production build
└── package.json
```

## Database Schema

### `vehicle`
| Column       | Type    | Notes              |
|--------------|---------|--------------------|
| VIN          | TEXT    | Primary key        |
| manufacturer | TEXT    |                    |
| model        | TEXT    |                    |
| fleet_id     | INTEGER |                    |
| owner        | TEXT    | Nullable           |
| status       | TEXT    | Default: `active`  |

### `vehicle_data`
| Column      | Type     | Notes                          |
|-------------|----------|--------------------------------|
| id          | INTEGER  | Primary key, autoincrement     |
| vehicle_VIN | TEXT     | FK → vehicle(VIN), cascade     |
| GPS         | TEXT     | `"lat,lng"` format             |
| speed       | INTEGER  | km/h                           |
| fuel        | INTEGER  | Percentage                     |
| engine      | TEXT     | `ON` / `OFF`                   |
| odometer    | TEXT     | Total distance                 |
| diagnostic  | TEXT     | `OK` or diagnostic message     |
| TIMESTAMP   | DATETIME | When data was collected         |

### `alerts`
| Column      | Type    | Notes                            |
|-------------|---------|----------------------------------|
| id          | INTEGER | Primary key, autoincrement       |
| vehicle_VIN | TEXT    | FK → vehicle(VIN), cascade       |
| alert       | INTEGER | Type: `1` = overspeed, `2` = low fuel |
| msg         | TEXT    | Human-readable message           |

## API Reference

### Telemetry

**POST** `/api/vehicle` — Submit vehicle telemetry data
```json
{
  "vehicle_VIN": "VIN-1001",
  "GPS": "34.0522,-118.2437",
  "speed": 65,
  "fuel": 80,
  "engine": "ON",
  "odometer": "12050",
  "diagnostic": "OK",
  "TIMESTAMP": "2025-01-15T12:00:00Z"
}
```

**GET** `/api/vehicle` — Returns fleet metrics
```json
{
  "status": "Connected",
  "metric": {
    "distTravelled24hrs": 1250,
    "activeCount": 4,
    "inactiveCount": 1
  }
}
```

### Vehicle Management

| Method   | Endpoint                      | Description           |
|----------|-------------------------------|-----------------------|
| `GET`    | `/api/vehicle-management`     | List all vehicles     |
| `POST`   | `/api/vehicle-management`     | Register new vehicle  |
| `DELETE` | `/api/vehicle-management/:vin`| Delete vehicle by VIN |

### Alerts

**GET** `/api/alert` — Returns all generated alerts

### Health

**GET** `/api/health` — Health check

## Getting Started

### Prerequisites

- Node.js 20+
- A SQLiteCloud database (set connection string in `.env.local`)

### Installation

```bash
cd nextjs-prisma
npm install
```

### Environment Variables

Create a `.env.local` file:

```
SQLITECLOUD_URL=sqlitecloud://<your-host>:<port>/<database>
```

### Database Setup

```bash
npm run db:setup
```

### Development

Starts both the Next.js dev server and the cron scheduler concurrently:

```bash
npm run dev
```

### Production Build

```bash
npm run build
npm run start
```

### Docker

```bash
docker build -t fleet-management .
docker run -p 3000:3000 --env-file .env.local fleet-management
```

## Alert Logic

### Overspeed (alert type `1`)

Triggers when a vehicle's speed exceeds **90 km/h**, with GPS spike protection:
- Compares current speed against the previous reading using `LAG()` window function
- Filters out false positives where the speed difference exceeds 40 km/h (physically impossible acceleration, likely a GPS glitch)
- Allows alerts when there is no previous reading or when the time gap between readings exceeds 10 seconds

### Low Fuel (alert type `2`)

Triggers when a vehicle's average fuel over its **last 3 readings** (within a 5-minute window) drops below **15%**. Also calculates the fleet-wide average fuel level.
