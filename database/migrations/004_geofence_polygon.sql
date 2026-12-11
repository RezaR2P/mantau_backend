-- Geofence bentuk bebas. shape = 'circle' (default, perilaku lama) atau 'polygon'.
-- Untuk poligon, latitude/longitude diisi titik berat dan radius_meters diisi
-- jari-jari pembatas, sehingga kolom lama tetap terisi dan geofence lama tidak berubah.
ALTER TABLE geofences
  ADD COLUMN shape VARCHAR(10) NOT NULL DEFAULT 'circle' AFTER name,
  ADD COLUMN polygon JSON NULL AFTER radius_meters;
