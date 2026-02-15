
 import { NextResponse } from "next/server";

 
 export function validateTimeStamp(current: number | undefined){

    if (current === undefined) {
        return NextResponse.json(
{ status: false, reason: "missing timestamp" }
    )}
    
    const now=Date.now();

      if (current > now + 5000)  return NextResponse.json({ status: false, reason: "future timestamp" });
    
    if (current < now - 10 * 60 * 1000) {
     return NextResponse.json( { status: false, reason: "too old" });
  }

    return null;

}