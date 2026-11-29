# ExpiryPing

> A smarter fridge, a little less food waste.

**ExpiryPing** is an AI-powered food management and IoT system designed to help households reduce food waste by tracking groceries, reminding users about expiry dates, and suggesting ways to use food before it goes to waste.

[![Live Demo](https://img.shields.io/badge/Live-Demo-008080)](https://expiry-ping.lovable.app/)
![ESP32](https://img.shields.io/badge/Hardware-ESP32--S3-red)
![Status](https://img.shields.io/badge/Status-Hackathon%20Prototype-blue)

Developed for **What The Hack 2026** at Singapore University of Technology and Design (SUTD).

---

## The Problem

We often buy groceries, leave them in the fridge, and eventually forget about them. By the time we remember, some of the food has already expired.

Manually keeping track of every expiry date can be inconvenient, and mobile notifications are easy to overlook.

ExpiryPing aims to simplify this process by combining artificial intelligence, a web application, and a physical notification device.

## How It Works

### 1. Scan Your Groceries

Take or upload a picture of a grocery receipt, food item, or printed expiry label.

AI identifies the groceries and either reads their printed expiry dates or estimates their shelf life based on their food categories.

### 2. Review and Track

Users can review and correct the extracted information before adding groceries to their digital fridge inventory.

Food items are automatically sorted according to their expiry dates, prioritising items that require immediate attention.

### 3. Receive Physical Reminders

An ESP32-powered device connects to the online inventory through Wi-Fi and provides visual and audible reminders without requiring users to constantly check the website.

| Food Status | LED Indicator | Buzzer |
| :--- | :---: | :--- |
| Already expired | 🔴 Red | 5 beeps every 2 minutes |
| Expires today or tomorrow | 🔴 Red | Silent |
| Expires in 2–3 days | 🟡 Yellow | Silent |
| Expires in 4 or more days | ⚫ Off | Silent |
| Empty inventory | ⚫ Off | Silent |

The ESP32 checks the latest inventory approximately every 30 seconds.

### 4. Rescue Food with AI

ExpiryPing generates AI-powered recipe suggestions using groceries that are nearing expiry.

This helps users find practical ways to use ingredients they already have instead of buying additional groceries or throwing food away.

Expired ingredients are excluded from recipe suggestions. Users should always check that food is safe before cooking or consuming it.

### 5. Track Your Impact

Users can mark groceries as consumed or discard expired items from their inventory.

The dashboard displays:

- Total groceries being tracked
- Expired and approaching-expiry items
- Estimated money saved (SGD)
- Estimated carbon emissions avoided (CO₂)

These estimates help users understand the potential financial and environmental benefits of reducing food waste.

---

## What Makes ExpiryPing Different?

ExpiryPing goes beyond simply displaying expiry dates on a screen.

By combining AI with a physical IoT device, it helps users notice forgotten groceries even when they are not actively using the application.

The system focuses on three main principles:

- **Convenience:** Reduce manual entry through AI-powered grocery scanning.
- **Awareness:** Provide physical reminders through LEDs and a buzzer.
- **Prevention:** Suggest recipes before groceries expire.

The goal is not just to track food waste, but to help prevent it.

## System Architecture

```mermaid
flowchart TD
    A[Grocery Receipt, Food Photo or Expiry Label]
    B[AI Recognition and Expiry Estimation]
    C[User Verification]
    D[(Supabase Cloud Database)]
    E[ExpiryPing Web Application]
    F[REST API]
    G[ESP32-S3]
    H[RGB LED]
    I[Active Buzzer]
    J[AI Rescue Recipes]

    A --> B
    B --> C
    C --> D
    D <--> E
    D --> F
    F --> G
    G --> H
    G --> I
    E --> J
```

The web application manages the grocery inventory, while the ESP32 retrieves the latest expiry information through a REST API and updates its physical indicators accordingly.

## Technologies Used

| Technology | Purpose |
| :--- | :--- |
| Lovable | Web application development |
| React | Frontend user interface |
| TypeScript | Application logic |
| Supabase | Cloud database and inventory storage |
| Artificial Intelligence | Grocery recognition, expiry extraction and recipe generation |
| ESP32-S3 | IoT microcontroller |
| Arduino IDE | Microcontroller development |
| C++ | Hardware programming |
| REST API | Communication between software and hardware |
| Wi-Fi | Wireless connectivity |

## Hardware Components

The physical notification prototype consists of:

- ESP32-S3-DevKitC-1
- HW-478 RGB LED module
- HW-512 active buzzer
- Resistors
- Breadboard
- Jumper wires
- USB power supply

### GPIO Configuration

| Component | ESP32 GPIO |
| :--- | :---: |
| RGB LED — Red | GPIO 5 |
| RGB LED — Green | GPIO 4 |
| Buzzer control | GPIO 7 |

## Future Possibilities

ExpiryPing is currently a working hackathon prototype, with opportunities for further development:

- [ ] Personalised food storage recommendations
- [ ] More accurate shelf-life estimation
- [ ] Individual household accounts and inventories
- [ ] Smart home integration
- [ ] Improved hardware enclosure
- [ ] Mobile notifications
- [ ] More detailed food waste analytics
- [ ] Production-ready API authentication and security

## Try It Out

**Live application:** [ExpiryPing](https://expiry-ping.lovable.app/)

The current version demonstrates the integration of AI-powered grocery management, cloud computing, and physical IoT notifications.

## Acknowledgements

Developed for **What The Hack 2026** at Singapore University of Technology and Design (SUTD).

Built using Lovable, Supabase, AI technologies, and the ESP32 platform.

---

<div align="center">

**Waste less. Save more. Make every grocery count.**

*ExpiryPing — A smarter approach to everyday food waste.*

</div>
