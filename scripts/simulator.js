const url = `http://localhost:${process.env.PORT || 3000}/v1/ingest/location`;
let latitude = -6.2088;
let longitude = 106.8456;

setInterval(async () => {
  latitude += 0.0002;
  longitude += 0.0001;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Device-Serial': process.env.SIM_DEVICE_SERIAL,
        'X-Device-Key': process.env.SIM_DEVICE_KEY,
      },
      body: JSON.stringify({ latitude, longitude, speed_kmh: 30, heading: 27,
        recorded_at: new Date().toISOString() }),
    });
    console.log(res.status);
  } catch (err) {
    console.error(err.message);
  }
}, 5000);
