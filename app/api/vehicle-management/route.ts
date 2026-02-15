import { NextRequest, NextResponse } from 'next/server';
import db from '@/app/lib/db';

export async function GET() {

  try {

    const data = await db.sql(
      "SELECT * FROM vehicle;"
    );
     return NextResponse.json({ 
      status: 'Connected', 
      table: data 
    });
}
catch(error:any){
   return NextResponse.json({ 
      status: 'Connection Failed', 
      error: error.message 
    }, { status: 500 });
}
}



export async function POST(req: NextRequest){

      let body;
    try{
        body = await req.json();
        const { VIN, manufacturer, model, fleet_id, owner, status } = body;
        if (!VIN || !manufacturer || !model || !fleet_id) {
      return NextResponse.json(
        { error: 'Missing required fields (VIN, manufacturer, model, fleet_id)' }, 
        { status: 400 }
      );
    }
      await db.sql(`
        INSERT INTO vehicle(VIN,manufacturer,model,fleet_id,owner,status) VALUES (?,?,?,?,?,?),
        [VIN, manufacturer, model, fleet_id, owner || null, status || 'active']`)
    
    return NextResponse.json({ 
      message: 'vehicle added', 
      vin: VIN 
    }, { status: 201 });
    }
    catch(error:any){
         return NextResponse.json({ 
      status: 'request Failed', 
      error: error.message 
    }, { status: 500 });
    }
}
