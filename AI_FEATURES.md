# Floxy AI - Voice-Activated Robot Assistant

## 🚀 New Features

### 1. **Google Gemini AI Integration**
- Powered by Google AI Studio (Gemini Pro)
- Intelligent conversation with context memory
- Natural language understanding
- Smart search capabilities

### 2. **Background Voice Listening**
- Continues listening even when app is closed
- Wake word detection: "Hey Floxy", "Hello Floxy", "Ok Floxy"
- Persistent foreground service notification
- Low battery consumption

### 3. **Advanced Face Recognition**
- Apple Face ID-like accuracy
- Multi-feature facial analysis
- Owner/Stranger detection
- Security alerts for unknown faces

## 🎤 Voice Commands

### Basic Commands
- **"Hello Floxy"** - Get AI's attention
- **"Hey Floxy, [your question]"** - Ask anything
- **"Search [topic]"** - Search for information
- **"What is [something]"** - Get definitions/explanations

### Examples
- "Hey Floxy, what's the weather like?"
- "Hello Floxy, tell me a joke"
- "Search artificial intelligence"
- "What is quantum computing?"

## 📱 How to Use

### First Time Setup
1. Launch the app
2. Grant camera and microphone permissions
3. Tap "REGISTER MY FACE" button
4. Look at the camera until face is registered
5. Enable "Background Listening" for continuous voice commands

### Background Listening
- Toggle the "🎤 Background Listening" button in the AI interface
- When enabled, Floxy listens even when:
  - App is minimized
  - Screen is off
  - You're using other apps
- A persistent notification shows listening status

### Voice Interaction
1. Say wake word: "Hey Floxy" or "Hello Floxy"
2. Wait for acknowledgment (Floxy will respond)
3. Speak your command or question
4. Floxy will process with Gemini AI and respond

## 🔧 Technical Details

### API Configuration
- **Google AI API Key**: Stored in `.env` file
- **Model**: Gemini Pro
- **Voice Recognition**: Google Speech-to-Text (via React Native Voice)
- **Text-to-Speech**: React Native TTS

### Services
- **GeminiAIService**: Handles AI conversations and search
- **VoiceBackgroundService**: Manages continuous listening
- **Face Detection**: ML Kit Face Detection

### Permissions Required
- ✅ Camera (for face recognition)
- ✅ Microphone (for voice commands)
- ✅ Internet (for AI processing)
- ✅ Foreground Service (for background listening)
- ✅ Wake Lock (to keep service alive)
- ✅ Notifications (for status updates)

## 🔐 Security & Privacy

### Face Data
- Face signatures stored locally (AsyncStorage)
- Never sent to cloud
- Can be reset anytime via "Reset Face ID" button

### API Key
- Stored in `.env` file (not committed to git)
- Never exposed in code
- Secure environment variable access

### Voice Data
- Processed by Google Cloud Speech API
- Not stored permanently
- Conversation history kept in memory only (last 10 exchanges)

## 🎨 UI Modes

### 1. Setup Mode (First Time)
- Dark HUD with camera feed
- Green tracking box around face
- Telemetry data (YAW, PITCH, ROLL)
- "REGISTER MY FACE" button

### 2. AI Assistant Mode (After Registration)
- Clean, light interface
- Animated AI orb (Floxy avatar)
- Connection status indicator
- Voice command hints
- Background service toggle
- Quick stats panel

### 3. Stranger Alert Mode
- Triggered when unknown face detected
- Security notification sent
- Voice alert: "Unknown person detected"
- Red alert indicators

## 🛠️ Development

### Environment Setup
```bash
# Install dependencies
npm install

# Create .env file
echo "GOOGLE_AI_API_KEY=your_api_key_here" > .env

# Run on Android
npm run android

# Run on iOS
npm run ios
```

### Key Files
- `App.tsx` - Main application with face tracking
- `services/GeminiAIService.ts` - AI conversation handler
- `services/VoiceBackgroundService.ts` - Background listening
- `.env` - API keys (create this file)

## 📊 Status Indicators

### HUD Status
- **AI_INIT** - Initializing systems
- **AI_LOSS** - No face detected
- **AI_DETECT** - Face locked and tracking
- **AI_LISTENING** - Actively listening for voice
- **AI_THINKING** - Processing command with AI
- **AI_SEARCHING** - Searching for information

### Connection Status
- ✅ **Connected** - Owner face detected, voice active
- ⚠️ **Connection Lost** - Face not in view
- 🎤 **Listening** - Waiting for voice input
- 🧠 **Processing** - AI is thinking

## 🔄 Background Service Behavior

### When Active
- Persistent notification: "🤖 Floxy AI Active"
- Continuous voice recognition
- Automatic wake word detection
- Responds even when screen is off

### Battery Optimization
- Uses efficient voice detection
- Sleeps between recognition cycles
- Low-priority notification channel
- Minimal CPU usage

## 🐛 Troubleshooting

### Voice Not Working
1. Check internet connection (required for Google Speech API)
2. Grant microphone permission
3. Restart background service
4. Check notification is showing

### Face Not Recognized
1. Ensure good lighting
2. Look directly at camera
3. Remove glasses/masks if possible
4. Reset and re-register face

### Background Service Stops
1. Disable battery optimization for app
2. Check notification is not dismissed
3. Ensure WAKE_LOCK permission granted
4. Restart the service

### AI Not Responding
1. Verify API key in `.env` file
2. Check internet connection
3. View console logs for errors
4. Try simpler commands first

## 📝 Future Enhancements

- [ ] Offline voice recognition (Vosk integration)
- [ ] Custom wake word training
- [ ] Multi-user face recognition
- [ ] Voice command history
- [ ] Customizable AI personality
- [ ] Smart home integration
- [ ] Calendar and reminder features
- [ ] Location-based responses

## 📄 License

This project uses:
- Google Gemini AI (requires API key)
- React Native Voice (Apache 2.0)
- ML Kit Face Detection (Apache 2.0)

---

**Made with ❤️ by the Floxy AI Team**
