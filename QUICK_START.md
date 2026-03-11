# 🎤 Quick Start Guide - Floxy AI Voice Assistant

## ✅ What's New?

Your Floxy AI now has:
1. **Google Gemini AI Brain** - Understands and answers your questions intelligently
2. **Background Listening** - Works even when app is closed
3. **Smart Search** - Can search and provide information on any topic

## 🚀 Getting Started (3 Steps)

### Step 1: Register Your Face
1. Open the app
2. Tap "📸 REGISTER MY FACE"
3. Look at the camera until you see "Face registered successfully"

### Step 2: Enable Background Listening
1. After face registration, you'll see the AI interface
2. Tap "🔇 Background Listening OFF" button
3. It will turn blue and say "🎤 Background Listening ON"
4. Floxy says: "Background listening activated. I'll listen even when the app is closed."

### Step 3: Start Talking!
Just say: **"Hey Floxy"** or **"Hello Floxy"** followed by your command

## 💬 Example Commands

### General Questions
```
"Hey Floxy, what's the weather like today?"
"Hello Floxy, tell me a joke"
"Hey Floxy, what time is it?"
"Hello Floxy, who are you?"
```

### Search & Information
```
"Search artificial intelligence"
"What is quantum computing?"
"Tell me about the solar system"
"Find information about React Native"
```

### Conversation
```
"Hey Floxy, how are you?"
"Hello Floxy, can you help me?"
"Hey Floxy, what can you do?"
```

## 🔔 What You'll See

### Notification
When background listening is ON, you'll see:
- **Title**: 🤖 Floxy AI Active
- **Status**: 
  - 🎤 Listening... (waiting for your voice)
  - 🧠 Processing... (thinking about your command)
  - ⏸️ Standby (between cycles)

### In-App Interface
- **Blue orb** = Floxy's avatar (pulses when active)
- **✅ Connected** = Your face is detected
- **⚠️ Connection Lost** = Look at camera
- **Tracking: LOCKED** = Face tracking active

## 🎯 Pro Tips

1. **Wake Word First**: Always start with "Hey Floxy" or "Hello Floxy"
2. **Clear Speech**: Speak clearly and at normal pace
3. **Internet Required**: Voice recognition needs internet
4. **Battery Saver**: Disable battery optimization for the app
5. **Notifications**: Don't dismiss the Floxy notification (it stops the service)

## 🔧 Controls

### Background Service Button
- **OFF (Gray)**: Floxy only listens when app is open
- **ON (Blue)**: Floxy listens all the time, even when:
  - App is minimized
  - Screen is locked
  - You're using other apps

### Reset Face ID
- Tap "⚙️ Reset Face ID" to clear your face data
- Useful if face recognition isn't working well
- You'll need to register again

## 🛡️ Security Features

### Stranger Detection
If someone else's face is detected:
- 🔴 Voice alert: "Unknown person detected. Security alert."
- 📱 Notification sent to your phone
- Status shows: "STRANGER"

### Privacy
- Your face data stays on your phone
- Voice commands processed securely via Google
- Conversation history kept in memory only

## 🔋 Battery Usage

### Normal Mode (Background OFF)
- Minimal battery usage
- Only active when app is open

### Background Mode (Background ON)
- Moderate battery usage
- Optimized for efficiency
- Uses wake word detection to save power

## ❓ Troubleshooting

### "Voice commands require an internet connection"
- ✅ Connect to WiFi or mobile data
- Voice recognition uses Google Cloud

### Floxy doesn't respond
- ✅ Say wake word clearly: "Hey Floxy"
- ✅ Check notification is showing
- ✅ Ensure background service is ON (blue button)

### Face not recognized
- ✅ Ensure good lighting
- ✅ Look directly at camera
- ✅ Try "Reset Face ID" and register again

### Background service stops
- ✅ Don't dismiss the notification
- ✅ Disable battery optimization:
  - Settings → Apps → RobotTracker → Battery → Unrestricted

## 🎨 Interface Modes

### Setup Mode (Before Face Registration)
- Dark theme with camera feed
- Green box tracks your face
- Shows telemetry data

### AI Mode (After Face Registration)
- Clean, light interface
- Animated Floxy orb
- Connection status
- Voice command hints

## 📱 Notification Actions

The persistent notification shows:
- Current status (Listening/Processing/Standby)
- Tap to open app
- "STOP" button to disable background service

## 🌟 Best Practices

1. **First Use**: Test with simple commands like "Hey Floxy, hello"
2. **Wake Word**: Always use wake word for best results
3. **Natural Speech**: Speak naturally, don't shout
4. **Wait for Response**: Let Floxy finish speaking before next command
5. **Good Lighting**: Face recognition works best in good light

## 🎤 Voice Flow

1. **You**: "Hey Floxy"
2. **Floxy**: "Yes? I'm listening. How can I help?"
3. **You**: "What's the weather?"
4. **Floxy**: [Provides weather information]
5. **System**: Automatically resumes listening after 2 seconds

## 🔄 Continuous Conversation

Floxy remembers your last 10 exchanges, so you can have natural conversations:

```
You: "Hey Floxy, tell me about Mars"
Floxy: "Mars is the fourth planet from the Sun..."

You: "Hey Floxy, how far is it from Earth?"
Floxy: "Mars is approximately 140 million miles from Earth..."
(Floxy remembers you were talking about Mars)
```

## 🚨 Important Notes

- **Internet Required**: Voice and AI features need internet
- **Permissions**: Grant all requested permissions
- **Battery**: Background mode uses more battery
- **Privacy**: Your API key is secure in .env file
- **Updates**: Keep the app updated for best performance

---

**Enjoy your AI-powered voice assistant! 🤖**

Say "Hey Floxy" to get started!
