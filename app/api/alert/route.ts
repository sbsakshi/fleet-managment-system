import { NextRequest, NextResponse } from 'next/server';
import db from '@/app/lib/db';

export async function GET() {

  try {

    const data = await db.sql(
      "SELECT * FROM alerts;"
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
