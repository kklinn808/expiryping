#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

// =====================================
// HARDWARE CONFIGURATION
// =====================================

#define RED_PIN 5
#define GREEN_PIN 4
#define BUZZER_PIN 7

// Active buzzer configuration
const int BEEP_COUNT = 5;
const int BEEP_DURATION = 200;
const int BEEP_PAUSE = 200;

// =====================================
// NETWORK CONFIGURATION
// =====================================

// Wi-Fi credentials
const char* ssid = "Kkl-Nothing";
const char* password = "kkl19231";

// ExpiryPing API endpoint
const char* apiURL =
  "https://expiryping.lovable.app/api/public/fridge-alerts";

// Check inventory every 30 seconds
const unsigned long CHECK_INTERVAL = 30000;

// Repeat buzzer alert every 1 minute
const unsigned long BUZZER_INTERVAL = 60000;

// Track the previous buzzer alert
unsigned long lastBeepTime = 0;
bool buzzerHasAlerted = false;

// =====================================
// URGENCY LEVELS
// =====================================

// 0 = Safe
// 1 = Warning (2-3 days)
// 2 = Critical (0-1 days)
// 3 = Already expired

// =====================================
// RGB LED CONTROL
// =====================================

void setAlert(int urgency) {

  // Expired or critically close to expiry
  if (urgency >= 2) {

    digitalWrite(RED_PIN, HIGH);
    digitalWrite(GREEN_PIN, LOW);

    Serial.println("RGB: RED");

    if (urgency == 3) {
      Serial.println("STATUS: EXPIRED FOOD");
    } else {
      Serial.println("STATUS: CRITICAL EXPIRY");
    }

  // Approaching expiry
  } else if (urgency == 1) {

    // Red + green produces yellow
    digitalWrite(RED_PIN, HIGH);
    digitalWrite(GREEN_PIN, HIGH);

    Serial.println("RGB: YELLOW");
    Serial.println("STATUS: APPROACHING EXPIRY");

  // Safe food or empty inventory
  } else {

    digitalWrite(RED_PIN, LOW);
    digitalWrite(GREEN_PIN, LOW);

    Serial.println("RGB: OFF");
    Serial.println("STATUS: NO ALERTS");
  }
}

// =====================================
// BUZZER CONTROL
// =====================================

void beepAlert() {

  Serial.println("BUZZER: EXPIRED FOOD ALERT");

  // Produce five short beeps
  for (int i = 0; i < BEEP_COUNT; i++) {

    digitalWrite(BUZZER_PIN, HIGH);
    delay(BEEP_DURATION);

    digitalWrite(BUZZER_PIN, LOW);

    // Pause between each beep
    if (i < BEEP_COUNT - 1) {
      delay(BEEP_PAUSE);
    }
  }

  // Ensure the buzzer is silent afterwards
  digitalWrite(BUZZER_PIN, LOW);

  Serial.println("Buzzer alert completed.");
}

// =====================================
// WIFI CONNECTION
// =====================================

bool connectWiFi() {

  // Already connected
  if (WiFi.status() == WL_CONNECTED) {
    return true;
  }

  Serial.println("\nConnecting to WiFi...");

  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);
  WiFi.setAutoReconnect(true);
  WiFi.begin(ssid, password);

  unsigned long startTime = millis();

  while (WiFi.status() != WL_CONNECTED) {

    delay(500);
    Serial.print(".");

    // Stop attempting after 60 seconds
    if (millis() - startTime >= 60000) {

      Serial.println("\nWiFi connection failed.");

      Serial.print("WiFi status: ");
      Serial.println(WiFi.status());

      return false;
    }
  }

  Serial.println("\nWiFi connected!");

  Serial.print("IP address: ");
  Serial.println(WiFi.localIP());

  Serial.print("Signal strength: ");
  Serial.println(WiFi.RSSI());

  return true;
}

// =====================================
// API AND FOOD EXPIRY PROCESSING
// =====================================

void checkFridge() {

  // Ensure the ESP32 is connected to Wi-Fi
  if (!connectWiFi()) {

    Serial.println("Skipping API request.");
    Serial.println("Previous LED status retained.");

    return;
  }

  WiFiClientSecure client;

  // Temporary hackathon configuration.
  // Enable certificate verification in production.
  client.setInsecure();

  HTTPClient http;

  http.setConnectTimeout(15000);
  http.setTimeout(15000);

  http.setFollowRedirects(
    HTTPC_STRICT_FOLLOW_REDIRECTS
  );

  Serial.println("\nFetching fridge data...");

  // Initialise API request
  if (!http.begin(client, apiURL)) {

    Serial.println("Unable to start API request.");
    return;
  }

  // Send GET request
  int httpCode = http.GET();

  Serial.print("HTTP status: ");
  Serial.println(httpCode);

  // Handle failed API requests
  if (httpCode != 200) {

    Serial.println("API request failed.");

    if (httpCode < 0) {

      Serial.println(
        HTTPClient::errorToString(httpCode)
      );

    } else {

      Serial.println(http.getString());
    }

    http.end();

    // Retain existing LED status on errors
    return;
  }

  // Retrieve API response
  String payload = http.getString();

  http.end();

  // Parse API response using ArduinoJson 7
  JsonDocument doc;

  DeserializationError error =
    deserializeJson(doc, payload);

  if (error) {

    Serial.print("JSON parsing failed: ");
    Serial.println(error.c_str());

    return;
  }

  // Extract the food items array
  JsonArray items = doc["items"].as<JsonArray>();

  if (items.isNull()) {

    Serial.println("Invalid API response.");
    return;
  }

  // Reset inventory counters
  int highestUrgency = 0;

  int expiredCount = 0;
  int criticalCount = 0;
  int warningCount = 0;
  int safeCount = 0;

  Serial.print("Food items found: ");
  Serial.println(items.size());

  Serial.println("--------------------");

  // =====================================
  // CHECK EVERY FOOD ITEM
  // =====================================

  for (JsonVariant entry : items) {

    // Validate the food item
    if (!entry.is<JsonObject>()) {

      Serial.println("Invalid food item.");
      Serial.println("LED status unchanged.");

      return;
    }

    JsonObject item = entry.as<JsonObject>();

    const char* name = item["name"] | "Unknown";

    // Ensure expiry data is valid
    if (!item["days_left"].is<int>()) {

      Serial.println("Invalid expiry data.");
      Serial.println("LED status unchanged.");

      return;
    }

    int daysLeft = item["days_left"].as<int>();

    int itemUrgency = 0;

    Serial.print(name);
    Serial.print(" | Days left: ");
    Serial.print(daysLeft);

    // Already expired: RED + BUZZER
    if (daysLeft < 0) {

      itemUrgency = 3;
      expiredCount++;

      Serial.println(" | EXPIRED");

    // Expires today or tomorrow: RED
    } else if (daysLeft <= 1) {

      itemUrgency = 2;
      criticalCount++;

      Serial.println(" | CRITICAL");

    // Expires in 2-3 days: YELLOW
    } else if (daysLeft <= 3) {

      itemUrgency = 1;
      warningCount++;

      Serial.println(" | WARNING");

    // Four or more days remaining: OFF
    } else {

      itemUrgency = 0;
      safeCount++;

      Serial.println(" | SAFE");
    }

    // Prioritise the most urgent food item
    if (itemUrgency > highestUrgency) {

      highestUrgency = itemUrgency;
    }
  }

  // =====================================
  // INVENTORY SUMMARY
  // =====================================

  Serial.println("--------------------");

  Serial.print("Expired items: ");
  Serial.println(expiredCount);

  Serial.print("Critical items: ");
  Serial.println(criticalCount);

  Serial.print("Warning items: ");
  Serial.println(warningCount);

  Serial.print("Safe items: ");
  Serial.println(safeCount);

  Serial.print("Total alerts: ");

  Serial.println(
    expiredCount + criticalCount + warningCount
  );

  Serial.println("--------------------");

  // =====================================
  // UPDATE PHYSICAL HARDWARE
  // =====================================

  // Update the RGB LED before playing the buzzer
  setAlert(highestUrgency);

  // Activate buzzer only when expired food exists
  if (expiredCount > 0) {

    // Beep immediately on first detection,
    // then repeat approximately every 2 minutes
    if (!buzzerHasAlerted ||
        millis() - lastBeepTime >= BUZZER_INTERVAL) {

      lastBeepTime = millis();
      buzzerHasAlerted = true;

      beepAlert();
    }

  } else {

    // Reset buzzer when no expired food remains.
    // The next expired item triggers an immediate alert.
    buzzerHasAlerted = false;

    digitalWrite(BUZZER_PIN, LOW);
  }

  Serial.println("--------------------");
  Serial.println("Inventory check completed.");
}

// =====================================
// STARTUP HARDWARE TEST
// =====================================

void setup() {

  Serial.begin(115200);

  // Initialise hardware pins
  pinMode(RED_PIN, OUTPUT);
  pinMode(GREEN_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);

  // Initially turn everything off
  digitalWrite(RED_PIN, LOW);
  digitalWrite(GREEN_PIN, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  delay(2000);

  Serial.println("====================");
  Serial.println("ExpiryPing Starting");
  Serial.println("====================");

  // Test red channel independently
  Serial.println("Testing RED...");

  digitalWrite(RED_PIN, HIGH);
  digitalWrite(GREEN_PIN, LOW);

  delay(1500);

  // Test green channel independently
  Serial.println("Testing GREEN...");

  digitalWrite(RED_PIN, LOW);
  digitalWrite(GREEN_PIN, HIGH);

  delay(1500);

  // Test both channels together
  Serial.println("Testing YELLOW...");

  digitalWrite(RED_PIN, HIGH);
  digitalWrite(GREEN_PIN, HIGH);

  delay(1500);

  // Turn RGB LED off
  Serial.println("Testing OFF...");

  digitalWrite(RED_PIN, LOW);
  digitalWrite(GREEN_PIN, LOW);

  delay(1000);

  // Short startup buzzer test
  Serial.println("Testing BUZZER...");

  digitalWrite(BUZZER_PIN, HIGH);
  delay(200);
  digitalWrite(BUZZER_PIN, LOW);

  Serial.println("Hardware test completed.");

  // Establish Wi-Fi connection
  connectWiFi();
}

// =====================================
// MAIN LOOP
// =====================================

void loop() {

  unsigned long checkStarted = millis();

  // Retrieve the latest fridge inventory
  checkFridge();

  // Account for API and buzzer processing time
  unsigned long elapsed = millis() - checkStarted;

  // Maintain approximately 30-second intervals
  if (elapsed < CHECK_INTERVAL) {

    delay(CHECK_INTERVAL - elapsed);

  } else {

    // Brief pause following a slow request
    delay(1000);
  }
}

