ExpiryPing

A smarter fridge, a little less food waste.

ExpiryPing is an AI-powered food management and IoT system designed to help households reduce food waste by keeping track of groceries, reminding users about expiry dates, and suggesting ways to use food before it goes to waste.

The Problem

We often buy groceries, leave them in the fridge, and eventually forget about them. By the time we remember, some of the food has already expired.

Manually keeping track of every expiry date can be inconvenient, and mobile notifications are easy to overlook. ExpiryPing aims to make this process simpler by combining AI, a web application, and a physical notification device.

How It Works

1. Scan your groceries

Take or upload a picture of a grocery receipt, food item, or printed expiry label. AI identifies the groceries and reads their expiry dates or estimates their shelf life based on their food categories.

2. Review and track

Users can review and correct the information before adding items to their digital fridge inventory. Groceries are automatically sorted according to their expiry dates.

3. Receive physical reminders

An ESP32-powered device connects to the online inventory through Wi-Fi and provides visual and audible reminders without requiring users to constantly check the website.

Red light: Food has expired or is expiring today or tomorrow.

Yellow light: Food is expiring within 2–3 days.

Light off: No immediate expiry alerts.

Buzzer: Five short beeps every two minutes when expired food is detected.

4. Rescue food with AI

The application generates recipe suggestions using groceries that are nearing expiry, helping users find practical ways to use ingredients they already have. Expired ingredients are excluded from recipe suggestions.

5. Track your impact

Users can mark groceries as consumed or discard expired items. The dashboard estimates the money saved and carbon emissions avoided by rescuing food that was approaching expiry.

What Makes ExpiryPing Different?

ExpiryPing goes beyond simply displaying expiry dates on a screen. By combining AI with a physical IoT device, it helps users notice forgotten groceries even when they are not actively using the application.

The goal is not just to track food waste, but to help prevent it.

How the System Is Connected

Grocery Image → AI Recognition → Cloud Database → Web Application & ESP32 → Physical Alerts

The ESP32 retrieves the latest inventory through an API approximately every 30 seconds, allowing the physical notification device to stay synchronized with the web application.

Technologies Used

Lovable — Web application development

React and TypeScript — User interface and application logic

Supabase — Cloud database

AI — Grocery recognition, expiry extraction and recipe generation

ESP32-S3 — IoT microcontroller

Arduino IDE and C++ — Microcontroller programming

RGB LED and active buzzer — Physical notifications

REST API and Wi-Fi — Communication between software and hardware

Future Possibilities

ExpiryPing is currently a working hackathon prototype. Future improvements could include personalised food storage recommendations, more accurate shelf-life estimates, household-specific inventories, and integration with existing smart home systems.

Try It Out

Live application: https://expiry-ping.lovable.app/

Developed for What The Hack 2026 at Singapore University of Technology and Design (SUTD).

Waste less. Save more. Make every grocery count.
