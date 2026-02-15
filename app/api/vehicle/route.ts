import { NextRequest, NextResponse } from "next/server";
import db from "@/app/lib/db";
import {  metrics } from "@/app/lib/metrics/getDist";


import { validateTimeStamp } from "@/app/lib/validators/timestampcheck";

export async function POST(req: NextRequest) {

  try {
    const body = await req.json();
    const { vehicle_VIN, GPS, speed, fuel, engine, odometer, diagnostic, TIMESTAMP } = body;

    console.log(" body:", body);

    
    const stampCheck = validateTimeStamp(TIMESTAMP)

    if (stampCheck) return stampCheck;

await db.sql(
  `INSERT INTO vehicle_data 
  (vehicle_VIN, GPS, speed, fuel, engine, odometer, diagnostic, TIMESTAMP)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  vehicle_VIN,         
  GPS,                  
  speed,               
  fuel,                
  engine,              
  odometer,             
  diagnostic === null ? null : diagnostic,
 TIMESTAMP
);

    return NextResponse.json(
      { message: "vehicle added", vin: vehicle_VIN },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "vehicle could not be added" },
      { status: 500 }
    );
  }
}

export async function GET(req:Request) {
 
    try {
    const metricData = await metrics();

     return NextResponse.json({ 
      status: 'Connected', 
      metric:metricData
    });
}


catch{
   return NextResponse.json({ 
      msg: 'Connection Failed', 
    }, { status: 500 });
}
}
