'use client';
import React from 'react'
import { useEffect } from 'react';

const page = () => {
  
  useEffect(() => {
  const interval = setInterval(async () => {
    const mockData = {
      vehicle_VIN:"VIN-1001",
      GPS:"1234534",
      speed: Math.floor(Math.random() * 100),
      fuel: Math.floor(Math.random() * 100),
      engine:"on",
      diagnostic:null,
      odometer: Math.floor(Math.random() * 100),
      TIMESTAMP: Date.now(),
    };

    try {
      const res = await fetch("/api/vehicle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mockData),
      });

      const result = await res.json();
      console.log("db response", result);
    } catch (error) {
      console.error("POST failed:", error);
    }
  }, 5000);

}, []);

  return (
    <div>
      fleet managment system
    </div>
  )
}

export default page
