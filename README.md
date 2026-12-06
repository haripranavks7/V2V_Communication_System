# V2V hardware connection

The dashboard at `http://localhost:4173` now accepts an accident overlay **only** from an ESP32 WebSocket receiver. There is no automatic alert timer or dashboard-side dummy alert trigger.

## Arduino IDE setup

1. In Arduino IDE, install **esp32 by Espressif Systems** from Board Manager.
2. In Library Manager, install **WebSockets** by Markus Sattler.
3. Open `arduino/V2V_Hardware_Receiver.ino`.
4. Set `WIFI_SSID` and `WIFI_PASSWORD`; the ESP32 and the laptop running the dashboard must be on the same 2.4 GHz Wi-Fi network.
5. Select your board (`ESP32 Dev Module`, or the matching ESP32-CAM board) and upload.
6. Open Serial Monitor at **115200 baud**. It prints a connection such as `ws://v2v-esp32.local:81` and the ESP32 IP.
7. In the dashboard, click **ESP32 OFFLINE** at the top-right (or **Receiver feed** in V2V Mesh), enter that address, and choose **Connect**.

The supplied sketch is receiver-only. It waits for an ESP-NOW packet with the packed `V2VAlertPacket` layout declared in the sketch, validates the `V2V_MAGIC` and `ACCIDENT_ALERT` type, then forwards a JSON packet to connected dashboard browsers. The incoming hardware packet is the only path that opens the full-screen collision alert and reduces the virtual speed.

For a local address that does not resolve, use the IP printed by Serial Monitor, e.g. `ws://192.168.1.38:81`.
