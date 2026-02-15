import cron from "node-cron";
import { avgfuel } from "../app/lib/metrics/getFuel";
import { speedAlert } from "../app/lib/validators/speedcheck";

console.log(" cron");

cron.schedule("*/1000 * * * * *", async () => {
  const result = await avgfuel();
  console.log("Avg fuel job result:", result);

});


cron.schedule("*/1000 * * * * *", async () => {
  console.log("Running speed alert job...");
  console.log(await speedAlert());
});

