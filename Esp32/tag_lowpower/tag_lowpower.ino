/*
  Firmware de bajo consumo para etiquetas móviles (Tags) ESP32-UWB (DW1000)
  
  Este firmware está optimizado para funcionar únicamente mediante UWB (sin WiFi).
  Secuencia operativa:
  1. Despierta de Deep Sleep.
  2. Inicializa el chip DW1000 y se registra como Tag.
  3. Transmite señales de ranging (blinks/polls) durante 4 segundos.
  4. Los anchors cercanos (que tienen WiFi y alimentación continua) miden el rango y lo reportan al servidor.
  5. Entra en Deep Sleep durante el intervalo configurado para ahorrar el 99.9% de batería.
*/

#include <SPI.h>
#include <DW1000Ranging.h>

#define SPI_SCK 18
#define SPI_MISO 19
#define SPI_MOSI 23
#define DW_CS 4
#define PIN_RST 27
#define PIN_IRQ 34

// ID único corto para el tag (se puede mapear en la base de datos)
const char* TAG_ADDR = "C7:3C:2A:FF:FE:11:03:4A"; // MAC UWB del Tag

// Tiempo activo realizando ranging antes de volver a dormir (en milisegundos)
const unsigned long TIEMPO_RANGING_MS = 4000; 

// Intervalo de sueño por defecto en segundos (15 minutos = 900 segundos)
// Se almacena en la memoria RTC persistente para que no se pierda al reiniciar
RTC_DATA_ATTR uint32_t sleepIntervalSeconds = 900; 

unsigned long tiempoInicio = 0;

void setup()
{
    Serial.begin(115200);
    delay(500);
    Serial.println("\n=== TAG ESP32-UWB (BAJO CONSUMO) ===");
    Serial.printf("Intervalo de sleep actual: %d segundos\n", sleepIntervalSeconds);

    // Configurar pines SPI e inicializar UWB
    SPI.begin(SPI_SCK, SPI_MISO, SPI_MOSI);
    
    // Reiniciar hardware DW1000 para asegurar un inicio limpio
    pinMode(PIN_RST, OUTPUT);
    digitalWrite(PIN_RST, LOW);
    delay(2);
    digitalWrite(PIN_RST, HIGH);
    delay(5);

    DW1000Ranging.initCommunication(PIN_RST, DW_CS, PIN_IRQ);
    DW1000Ranging.attachNewRange(newRange);
    
    // Iniciar rango como tag
    DW1000Ranging.startAsTag(TAG_ADDR, DW1000.MODE_LONGDATA_RANGE_LOWPOWER);
    
    tiempoInicio = millis();
    Serial.println("Ranging UWB activo... Esperando a que las antenas lean la distancia.");
}

void loop()
{
    // Ejecutar loop de UWB para procesar las tramas de radio
    DW1000Ranging.loop();

    // Transcurridos los 4 segundos de ranging activo, nos vamos a dormir
    if (millis() - tiempoInicio >= TIEMPO_RANGING_MS) {
        irADeepSleep();
    }
}

void newRange()
{
    // El tag no necesita calcular nada ni enviar nada por WiFi.
    // Solo imprime para depuración local si está conectado por puerto serie.
    uint16_t anchorAddr = DW1000Ranging.getDistantDevice()->getShortAddress();
    float range = DW1000Ranging.getDistantDevice()->getRange();
    
    Serial.printf("Ranging con Anchor %X: %.2f m\n", anchorAddr, range);
}

void irADeepSleep() {
    Serial.println("Finalizando ranging. Entrando en modo DEEP SLEEP...");
    
    // Apagar el transceptor DW1000 para reducir consumo adicional
    DW1000.deepSleep();
    
    // Configurar temporizador de despertar (se multiplica por 1,000,000 para microsegundos)
    uint64_t microsegundos = (uint64_t)sleepIntervalSeconds * 1000000ULL;
    esp_sleep_enable_timer_wakeup(microsegundos);
    
    // Entrar en deep sleep
    esp_deep_sleep_start();
}
