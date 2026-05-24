/*
  Firmware de Pasarela (Gateway) para Antenas fijas (Anchors) ESP32-UWB (DW1000)
  
  Este firmware configura el ESP32 como Anchor UWB, mide la distancia a cualquier Tag móvil
  cercano, y envía el reporte de forma inmediata al servidor de la API mediante WiFi (HTTP POST).
*/

#include <SPI.h>
#include <DW1000Ranging.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

#define SPI_SCK 18
#define SPI_MISO 19
#define SPI_MOSI 23
#define DW_CS 4
#define PIN_RST 27
#define PIN_IRQ 34

// Configuración de Red WiFi
const char* ssid = "UWB-WIFI";
const char* password = "12345678";

// Dirección MAC física del Anchor (Configurar individualmente para cada ancla)
const char* ANCHOR_MAC = "34:6A:86:00:12:FF:5B:A3"; // MAC del Anchor

// URL de la API de AtopCAR
const char* server_url = "http://192.168.1.100:8000/api/distancias/reportar"; // Ajustar IP del servidor FastAPI

// Función para calibrar la distancia (compensar retardo de la antena física en metros)
float calibrarDistancia(float rawRange) {
    float gain = 1.0;
    float offset = -0.80; // Ajustar este valor en metros tras vuestras pruebas reales
    
    // Opcional: Calibración específica según la MAC de esta antena si fuese necesario
    // if (strcmp(ANCHOR_MAC, "34:6A:86:00:12:FF:5B:A3") == 0) {
    //     offset = -0.80;
    // }
    
    return rawRange * gain + offset;
}

void setup()
{
    Serial.begin(115200);
    delay(500);
    Serial.println("\n=== ANCHOR GATEWAY ESP32-UWB ===");

    // 1. Conectar a la red WiFi (permanente)
    WiFi.begin(ssid, password);
    Serial.print("Conectando a WiFi");
    while (WiFi.status() != WL_CONNECTED) {
        delay(500);
        Serial.print(".");
    }
    Serial.println("\nWiFi Conectado!");
    Serial.print("Dirección IP: ");
    Serial.println(WiFi.localIP());

    // 2. Inicializar transceptor UWB DW1000
    SPI.begin(SPI_SCK, SPI_MISO, SPI_MOSI);
    
    // Reiniciar hardware DW1000
    pinMode(PIN_RST, OUTPUT);
    digitalWrite(PIN_RST, LOW);
    delay(2);
    digitalWrite(PIN_RST, HIGH);
    delay(5);

    DW1000Ranging.initCommunication(PIN_RST, DW_CS, PIN_IRQ);
    DW1000Ranging.attachNewRange(newRange);
    
    // Iniciar como Anchor
    DW1000.setChannel(5);
    DW1000Ranging.startAsAnchor(ANCHOR_MAC, DW1000.MODE_LONGDATA_RANGE_LOWPOWER, false);
    
    Serial.println("Escuchando tags UWB y reportando distancias al servidor...");
}

void loop()
{
    // Mantener el loop de UWB activo
    DW1000Ranging.loop();
    
    // Si la conexión WiFi se cae, reconectar en segundo plano
    if (WiFi.status() != WL_CONNECTED) {
        Serial.println("Reconectando a WiFi...");
        WiFi.disconnect();
        WiFi.begin(ssid, password);
        delay(1000);
    }
}

void newRange()
{
    // Se ejecuta cada vez que el anchor completa un rango con un tag
    uint16_t tagShortAddress = DW1000Ranging.getDistantDevice()->getShortAddress();
    float rangeMetersRaw = DW1000Ranging.getDistantDevice()->getRange();
    float rangeMeters = calibrarDistancia(rangeMetersRaw);
    float rxPower = DW1000Ranging.getDistantDevice()->getRXPower();

    // Obtener la dirección MAC completa de 8 bytes del Tag (EUI-64, Decawave la almacena en little-endian)
    byte* tagMacBytes = DW1000Ranging.getDistantDevice()->getByteAddress();
    char tagMacStr[25];
    sprintf(tagMacStr, "%02X:%02X:%02X:%02X:%02X:%02X:%02X:%02X",
            tagMacBytes[7], tagMacBytes[6], tagMacBytes[5], tagMacBytes[4],
            tagMacBytes[3], tagMacBytes[2], tagMacBytes[1], tagMacBytes[0]);

    Serial.printf("Tag detectado -> MAC: %s | Corto: %X | Raw: %.2f m | Calibrada: %.2f m | Potencia: %.2f dBm\n", tagMacStr, tagShortAddress, rangeMetersRaw, rangeMeters, rxPower);

    // Evitar enviar mediciones con errores o rangos erráticos
    if (rangeMeters < 0.1 || rangeMeters > 50.0) {
        return; 
    }

    // Reportar distancia al servidor FastAPI
    if (WiFi.status() == WL_CONNECTED) {
        HTTPClient http;
        WiFiClientSecure client;
        
        if (String(server_url).startsWith("https")) {
            client.setInsecure(); // Ignora verificación SSL (útil para desarrollo e internet)
            http.begin(client, server_url);
        } else {
            http.begin(server_url);
        }
        
        http.addHeader("Content-Type", "application/json");

        // Construir JSON de reporte
        char jsonPayload[200];
        // Enviar la dirección MAC del tag en formato string completo
        sprintf(jsonPayload, "{\"anchor_mac\": \"%s\", \"tag_mac\": \"%s\", \"distancia_m\": %.2f}", ANCHOR_MAC, tagMacStr, rangeMeters);

        Serial.print("Enviando reporte: ");
        Serial.println(jsonPayload);

        int httpResponseCode = http.POST(jsonPayload);
        
        if (httpResponseCode > 0) {
            String response = http.getString();
            Serial.printf("Código HTTP: %d | Respuesta: %s\n", httpResponseCode, response.c_str());
        } else {
            Serial.printf("Error en POST: %s\n", http.errorToString(httpResponseCode).c_str());
        }
        
        http.end();
    } else {
        Serial.println("No se puede reportar: WiFi desconectado.");
    }
}
