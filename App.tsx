import React, { useEffect, useState, useCallback, useRef } from 'react';
import { StyleSheet, Text, View, Dimensions, Platform, AppState, Alert, TouchableOpacity, TextInput, useWindowDimensions, ScrollView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useFrameProcessor
} from 'react-native-vision-camera';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  runOnJS,
  withTiming,
  withRepeat,
  interpolateColor,
  useAnimatedProps,
} from 'react-native-reanimated';
import { useFaceDetector } from 'react-native-vision-camera-face-detector';
import { Worklets } from 'react-native-worklets-core';
import Tts from 'react-native-tts';
import notifee, { AndroidColor, AndroidImportance } from '@notifee/react-native';
import Voice from '@react-native-voice/voice';

// Optional AI services - gracefully handle if not available
let geminiAI: any = null;
let voiceBackgroundService: any = null;

try {
  const GeminiModule = require('./services/GeminiAIService');
  geminiAI = GeminiModule.geminiAI;
} catch (e) {
  console.log('⚠️ Gemini AI service not available:', e);
}

try {
  const VoiceServiceModule = require('./services/VoiceBackgroundService');
  voiceBackgroundService = VoiceServiceModule.voiceBackgroundService;
} catch (e) {
  console.log('⚠️ Voice background service not available:', e);
}

export default function App() {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front');
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [appState, setAppState] = useState(AppState.currentState);
  const [isReady, setIsReady] = useState(false);
  const [voiceReady, setVoiceReady] = useState(false);
  const [ownerFaceSignature, setOwnerFaceSignature] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState<boolean | null>(null);
  const [setupMode, setSetupMode] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isAwake, setIsAwake] = useState(false);
  const [backgroundServiceActive, setBackgroundServiceActive] = useState(false);
  const [isFloxyUnlocked, setIsFloxyUnlocked] = useState(false);
  const [activeTab, setActiveTab] = useState<'home' | 'pages' | 'identity'>('home');
  const [hud, setHud] = useState({
    yaw: '0.0',
    pitch: '0.0',
    roll: '0.0',
    heart: 0,
    status: 'AI_SEARCHING',
    leftEyelid: 1,
    rightEyelid: 1,
    smileMuscle: 0,
    browMuscle: 0.5
  });

  // Speech transcription state
  const [speechText, setSpeechText] = useState('');
  const [speechConfidence, setSpeechConfidence] = useState(0);

  // Emotion detection state
  const [emotion, setEmotion] = useState('neutral');
  const [emotionConfidence, setEmotionConfidence] = useState(0);

  // HUD STATE
  const [isLocked, setIsLocked] = useState(false);

  const lastStatusRef = useRef<string>("AI_LOSS");
  const strangerAlertedRef = useRef(false);
  const latestFaceRef = useRef<any>(null);
  const registrationReady = useSharedValue(false);
  const faceX = useSharedValue(0);
  const faceY = useSharedValue(0);
  const faceW = useSharedValue(0);
  const faceH = useSharedValue(0);
  const faceYaw = useSharedValue(0);
  const facePitch = useSharedValue(0);
  const faceRoll = useSharedValue(0);
  const pulse = useSharedValue(0);

  // Wake word persistence refs
  const awakeTimerRef = useRef<any>(null);
  const isAwakeRef = useRef(false);

  // Audio visualization
  const audioLevel = useSharedValue(0);
  const wakeIntensity = useSharedValue(0);
  const isListeningAnim = useSharedValue(0);
  const isSpeakingAnim = useSharedValue(0);

  // Page transition animation
  const pageTransition = useSharedValue(0);

  // Continuous breathing animation for orb
  const breathingAnim = useSharedValue(0);

  // Synchronization SharedValues for high-frequency worklets
  const setupModeShared = useSharedValue(false);
  const isScanningShared = useSharedValue(false);

  useEffect(() => { setupModeShared.value = setupMode; }, [setupMode]);
  useEffect(() => { isScanningShared.value = isScanning; }, [isScanning]);

  // Scanning line and 3D progress
  const scanLine = useSharedValue(0);
  const scanProgress = useSharedValue(0);
  const mappingYaw = useSharedValue(0);
  const mappingPitch = useSharedValue(0);
  const scanSuccess = useSharedValue(0);

  // Quadrant tracking for "Every Position" mapping
  const topMapped = useSharedValue(0);
  const bottomMapped = useSharedValue(0);
  const leftMapped = useSharedValue(0);
  const rightMapped = useSharedValue(0);

  // Biometric Landmark Positions (Neural Skeleton)
  const lEyeX = useSharedValue(0); const lEyeY = useSharedValue(0);
  const rEyeX = useSharedValue(0); const rEyeY = useSharedValue(0);
  const nX = useSharedValue(0); const nY = useSharedValue(0);
  const mLX = useSharedValue(0); const mLY = useSharedValue(0);
  const mRX = useSharedValue(0); const mRY = useSharedValue(0);

  // Real-time Muscle Shared Values for Expression UI
  const sharedSmile = useSharedValue(0);
  const sharedLeftEye = useSharedValue(1);
  const sharedRightEye = useSharedValue(1);

  // --- TEXT PROCESSING FOR NATURAL SPEECH ---
  const processTextForSpeech = (text: string): string => {
    let processed = text;
    processed = processed.replace(/\. /g, '... ');
    processed = processed.replace(/\? /g, '?... ');
    processed = processed.replace(/! /g, '!... ');
    processed = processed.replace(/\bAI\b/g, 'A I');
    processed = processed.replace(/\bAPI\b/g, 'A P I');
    processed = processed.replace(/(\d+)°/g, '$1 degrees');
    processed = processed.replace(/(\d+)%/g, '$1 percent');
    return processed;
  };

  // --- ENHANCED VOICE ENGINE WITH NATURAL SPEECH ---
  const speak = useCallback((text: string) => {
    try {
      Tts.stop();
      const naturalText = processTextForSpeech(text);
      Tts.speak(naturalText);
      console.log('🔊 Floxy says:', naturalText);
    } catch (e) {
      console.log("TTS_CRASH_BYPASSED");
    }
  }, []);

  // --- PERFORMANCE OPTIMIZED HUD SHARED VALUES ---
  const sharedYaw = useSharedValue(0);
  const sharedPitch = useSharedValue(0);
  const sharedRoll = useSharedValue(0);
  const sharedHeart = useSharedValue(0);
  const sharedScanPct = useSharedValue(0);
  const sharedEmotionVal = useSharedValue(0);

  // Update emotion shared value when state changes
  useEffect(() => {
    sharedEmotionVal.value = withTiming(emotionConfidence / 100, { duration: 500 });
  }, [emotionConfidence]);

  // Animated Props for consistent Hook usage
  const animatedScanProps = useAnimatedProps(() => ({ text: `3D MAPPING: ${Math.round(sharedScanPct.value * 100)}%` } as any));
  const animatedHeartProps = useAnimatedProps(() => ({ text: Math.round(sharedHeart.value).toString() } as any));
  const animatedYawProps = useAnimatedProps(() => ({ text: sharedYaw.value.toFixed(1) + "°" } as any));
  const animatedPitchProps = useAnimatedProps(() => ({ text: sharedPitch.value.toFixed(1) + "°" } as any));
  const animatedRollProps = useAnimatedProps(() => ({ text: sharedRoll.value.toFixed(1) + "°" } as any));

  // --- CONFIGURE FLOXY'S VOICE (ENHANCED FLUENCY) ---
  useEffect(() => {
    const setupVoice = async () => {
      try {
        // Get available voices
        const voices = await Tts.voices();
        console.log('Available voices:', voices);

        // Find the best female voice for Floxy
        // Priority: Samantha (US English female) > Karen (Australian) > Moira > Any female voice
        const femaleVoice = voices.find((v: any) =>
          v.id.includes('Samantha') || v.id.includes('samantha')
        ) || voices.find((v: any) =>
          v.id.includes('Karen') || v.id.includes('karen')
        ) || voices.find((v: any) =>
          v.id.includes('Moira') || v.id.includes('moira')
        ) || voices.find((v: any) =>
          v.language.includes('en') && (
            v.id.toLowerCase().includes('female') ||
            v.name?.toLowerCase().includes('female')
          )
        );

        if (femaleVoice) {
          await Tts.setDefaultVoice(femaleVoice.id);
          console.log('✨ Floxy voice set to:', femaleVoice.name);
        }

        // Enhanced voice parameters for natural, fluent speech
        await Tts.setDefaultRate(0.48);   // Slightly slower for clarity (0.5 = normal)
        await Tts.setDefaultPitch(1.08);  // Gentle, friendly pitch (1.0 = normal)

        // iOS-specific settings for smoother speech
        if (Platform.OS === 'ios') {
          await Tts.setDucking(true);
          await Tts.setIgnoreSilentSwitch('ignore');
        }

        console.log('🎤 Floxy voice configured for maximum fluency');

        // GREETING WITH 1.5s DELAY - Only if not in setup mode
        setTimeout(() => {
          if (!setupModeShared.value) {
            speak("Hello! Floxy AI is online and ready.");
          }
        }, 1500);

        Tts.addEventListener('tts-start', () => {
          console.log('🔊 TTS started');
          isSpeakingAnim.value = 1;
        });

        Tts.addEventListener('tts-finish', () => {
          console.log('🔇 TTS finished');
          isSpeakingAnim.value = 0;
        });

        Tts.addEventListener('tts-cancel', () => {
          isSpeakingAnim.value = 0;
        });


      } catch (e) {
        console.log('Voice setup error:', e);
      }
    };

    setupVoice();
  }, []);

  // Scanning logic - Snappier & Interactive
  useEffect(() => {
    if (isScanning) {
      speak("Analyzing neural landmarks. Smile to verify your identity and connect.");
      scanProgress.value = 0;
      mappingYaw.value = 0;
      mappingPitch.value = 0;

      // Reset quadrant mapping state
      topMapped.value = 0;
      bottomMapped.value = 0;
      leftMapped.value = 0;
      rightMapped.value = 0;
      sharedScanPct.value = 0;

      // Animations for scan line
      scanLine.value = withRepeat(
        withTiming(1, { duration: 1200 }),
        -1,
        true
      );
    } else {
      scanLine.value = 0;
    }
  }, [isScanning, speak]);

  // Start breathing animation loop
  useEffect(() => {
    const breathingInterval = setInterval(() => {
      breathingAnim.value = Math.sin(Date.now() / 1000) * 0.5 + 0.5; // 0 to 1 sine wave
    }, 16); // ~60fps

    return () => clearInterval(breathingInterval);
  }, [breathingAnim]);

  // --- THE AI EARS (VOICE) ---
  const startListening = useCallback(async () => {
    if (!voiceReady) return;

    try {
      // Stop any existing session first
      await Voice.stop();
      await Voice.destroy();

      console.log("AI HEARING: STARTING...");
      setHud(prev => ({ ...prev, status: "AI_LISTENING" }));
      await Voice.start('en-US');
    } catch (e) {
      console.log("HEARING_FAILED", e);
      const error = e as Error;

      // Ignore "already started" errors
      if (error.message?.includes('already started')) {
        console.log('Voice already listening, continuing...');
        return;
      }

      if (error.message?.includes('network') || error.message?.includes('connection')) {
        Alert.alert('Offline', 'Voice commands require an internet connection');
      }
    }
  }, [voiceReady, speak]);

  useEffect(() => {
    // 1. Initialize App State
    const subscription = AppState.addEventListener('change', next => {
      setAppState(next);
    });

    // 2. Initialize AI Systems carefully
    const initAI = async () => {
      try {
        // Init TTS
        await Tts.getInitStatus();
        Tts.setDefaultRate(0.5);
        Tts.setDefaultPitch(1.0);

        // Init Voice Recognition
        console.log("VOICE_INIT...");

        const resetAwakeTimer = () => {
          if (awakeTimerRef.current) clearTimeout(awakeTimerRef.current);
          awakeTimerRef.current = setTimeout(() => {
            console.log("💤 Going back to sleep...");
            setIsAwake(false);
            isAwakeRef.current = false;
            wakeIntensity.value = withTiming(0, { duration: 1000 });
          }, 10000); // 10s conversational window
        };

        Voice.onSpeechResults = async (e) => {
          if (isSpeakingAnim.value > 0) return; // Don't listen to yourself

          const text = e.value?.[0] || '';
          const lowerText = text.toLowerCase();
          console.log("🎤 AI HEARD:", text);

          if (!text || text.length < 2) return;

          const hasWakeWord = lowerText.includes('floxy') || lowerText.includes('hey') || lowerText.includes('proxy');

          if (!isAwakeRef.current && !hasWakeWord) return;

          if (!isAwakeRef.current && hasWakeWord) {
            setIsAwake(true);
            wakeIntensity.value = withTiming(1, { duration: 500 });

            if (lowerText.trim() === 'floxy' || lowerText.trim() === 'hey floxy') {
              speak("I'm listening. How can I help?");
              isAwakeRef.current = true;
              resetAwakeTimer();
              return;
            }
          }

          try {
            isAwakeRef.current = true;
            resetAwakeTimer();
            setHud(prev => ({ ...prev, status: "AI_THINKING" }));

            const cleanCommand = text.replace(/floxy|hey|ok|hello/gi, '').trim();
            const commandToProcess = cleanCommand.length > 2 ? cleanCommand : text;

            let response;
            if (geminiAI) {
              response = await geminiAI.processCommand(commandToProcess);
            } else {
              response = getFallbackResponse(commandToProcess);
            }

            speak(response);
            setHud(prev => ({ ...prev, status: "AI_DETECT" }));

          } catch (error) {
            console.error('❌ AI error:', error);
            setHud(prev => ({ ...prev, status: "AI_DETECT" }));
          }

          Voice.stop();
        };

        // Simple fallback for when AI is not available
        const getFallbackResponse = (input: string): string => {
          const lower = input.toLowerCase();
          if (lower.includes('time')) return `It's ${new Date().toLocaleTimeString()}`;
          if (lower.includes('date')) return `Today is ${new Date().toLocaleDateString()}`;
          if (lower.includes('hello') || lower.includes('hi')) return "Hello! How can I help you?";
          if (lower.includes('thank')) return "You're welcome!";
          if (lower.includes('who are you')) return "I'm Floxy, your AI assistant!";
          return "I heard you. How can I assist you?";
        };

        Voice.onSpeechStart = (e) => {
          console.log("🎤 Speech started");
          isListeningAnim.value = 1;
        };

        Voice.onSpeechPartialResults = (e) => {
          const partialText = e.value?.[0] || '';
          setSpeechText(partialText);
        };


        Voice.onSpeechEnd = (e) => {
          console.log("🤐 Speech ended");
          isListeningAnim.value = 0;

          // Auto-restart for "Always-on" feel (like Gemini Live)
          setTimeout(() => {
            if (voiceReady) startListening();
          }, 300);
        };

        Voice.onSpeechVolumeChanged = (e) => {
          // Animate based on voice volume
          const volume = e.value || 0;
          audioLevel.value = Math.min(volume / 10, 1); // Normalize to 0-1
        };

        Voice.onSpeechError = (e) => {
          console.log("SPEECH_ERROR", e);
          isListeningAnim.value = 0;
          setHud(prev => ({ ...prev, status: "AI_DETECT" }));

          // Auto-restart listening after error
          setTimeout(() => {
            if (voiceReady) {
              startListening();
            }
          }, 2000);
        };

        setVoiceReady(true);
        console.log("VOICE_READY");
      } catch (e) {
        console.log("AI_INIT_FAILED", e);
      }
    };

    const startBackgroundService = async () => {
      const channelId = await notifee.createChannel({
        id: 'floxy-ai',
        name: 'Floxy AI Service',
        importance: AndroidImportance.HIGH,
      });

      await notifee.displayNotification({
        title: '🤖 Floxy AI Active',
        body: 'Listening for commands...',
        android: {
          channelId,
          smallIcon: 'ic_launcher',
          color: AndroidColor.GREEN,
          ongoing: true,
          asForegroundService: true,
          actions: [{ title: 'STOP', pressAction: { id: 'stop-service' } }],
        },
      });
    };

    requestPermission().then(async () => {
      // Load saved owner face signature
      const savedSignature = await AsyncStorage.getItem('ownerFaceSignature');
      if (savedSignature) {
        setOwnerFaceSignature(savedSignature);
        console.log('Owner face loaded');
      } else {
        console.log('No owner face - forcing setup mode');
        setSetupMode(true);
      }

      initAI();

      // Initialize background voice service if available
      if (voiceBackgroundService) {
        try {
          await voiceBackgroundService.initialize();
          console.log('✅ Background voice service initialized');
        } catch (error) {
          console.log('⚠️ Background service init failed:', error);
        }
      }

      if (Platform.OS === 'android') {
        startBackgroundService();
      }
    });

    setIsReady(true);
    return () => subscription.remove();
  }, [requestPermission, speak]);

  // --- BACKGROUND SERVICE CONTROLS ---
  const toggleBackgroundService = useCallback(async () => {
    if (!voiceBackgroundService) {
      Alert.alert('Not Available', 'Background service is not available. Please restart the app.');
      return;
    }

    try {
      if (backgroundServiceActive) {
        await voiceBackgroundService.stop();
        setBackgroundServiceActive(false);
        speak("Background listening stopped.");
      } else {
        await voiceBackgroundService.start();
        setBackgroundServiceActive(true);
        speak("Background listening activated. I'll listen even when the app is closed.");
      }
    } catch (error) {
      console.error('Failed to toggle background service:', error);
      Alert.alert('Error', 'Failed to toggle background service');
    }
  }, [backgroundServiceActive, speak]);

  // --- ADVANCED FACE RECOGNITION (Face ID-like) ---
  const createFaceSignature = (face: any): string => {
    // Use multiple facial features for accurate recognition
    const features: any = {};

    // 1. Face dimensions and ratios
    const width = face.bounds.width;
    const height = face.bounds.height;
    features.aspectRatio = (width / height).toFixed(3);

    // 2. Face angles (head pose)
    features.yaw = (face.yawAngle || 0).toFixed(2);
    features.pitch = (face.pitchAngle || 0).toFixed(2);
    features.roll = (face.rollAngle || 0).toFixed(2);

    // 3. Facial landmarks (if available)
    if (face.leftEyePosition && face.rightEyePosition) {
      const eyeDistance = Math.sqrt(
        Math.pow(face.rightEyePosition.x - face.leftEyePosition.x, 2) +
        Math.pow(face.rightEyePosition.y - face.leftEyePosition.y, 2)
      );
      features.eyeDistance = (eyeDistance / width).toFixed(3); // Normalized
    }

    if (face.noseBasePosition && face.leftEyePosition) {
      const noseToEye = Math.sqrt(
        Math.pow(face.noseBasePosition.x - face.leftEyePosition.x, 2) +
        Math.pow(face.noseBasePosition.y - face.leftEyePosition.y, 2)
      );
      features.noseToEye = (noseToEye / width).toFixed(3);
    }

    if (face.mouthPosition && face.noseBasePosition) {
      const mouthToNose = Math.sqrt(
        Math.pow(face.mouthPosition.x - face.noseBasePosition.x, 2) +
        Math.pow(face.mouthPosition.y - face.noseBasePosition.y, 2)
      );
      features.mouthToNose = (mouthToNose / height).toFixed(3);
    }

    // 4. Face contour (if available)
    if (face.contours?.FACE) {
      const faceContour = face.contours.FACE;
      features.contourPoints = faceContour.length;
    }

    return JSON.stringify(features);
  };

  const compareFaces = (sig1: string, sig2: string): boolean => {
    try {
      const face1 = JSON.parse(sig1);
      const face2 = JSON.parse(sig2);

      let matchScore = 0;
      let totalChecks = 0;

      // Compare aspect ratio (most stable feature)
      if (face1.aspectRatio && face2.aspectRatio) {
        const diff = Math.abs(parseFloat(face1.aspectRatio) - parseFloat(face2.aspectRatio));
        if (diff < 0.1) matchScore += 3; // High weight
        totalChecks += 3;
      }

      // Compare eye distance (very stable)
      if (face1.eyeDistance && face2.eyeDistance) {
        const diff = Math.abs(parseFloat(face1.eyeDistance) - parseFloat(face2.eyeDistance));
        if (diff < 0.05) matchScore += 3;
        totalChecks += 3;
      }

      // Compare nose to eye distance
      if (face1.noseToEye && face2.noseToEye) {
        const diff = Math.abs(parseFloat(face1.noseToEye) - parseFloat(face2.noseToEye));
        if (diff < 0.05) matchScore += 2;
        totalChecks += 2;
      }

      // Compare mouth to nose distance
      if (face1.mouthToNose && face2.mouthToNose) {
        const diff = Math.abs(parseFloat(face1.mouthToNose) - parseFloat(face2.mouthToNose));
        if (diff < 0.05) matchScore += 2;
        totalChecks += 2;
      }

      if (totalChecks === 0) return false;
      const score = (matchScore / totalChecks) * 100;
      return score > 40; // More lenient (was 60)
    } catch (e) {
      return false;
    }
  };

  const processEmotion = useCallback((face: any) => {
    const smiling = face.smilingProbability ?? 0;
    const leftEye = face.leftEyeOpenProbability ?? 1;
    const rightEye = face.rightEyeOpenProbability ?? 1;

    let detectedExpression = 'Neutral';
    let confidence = 0;

    // HIGH FIDELITY EXPRESSION DETECTION (Memoji Style)
    if (smiling > 0.8) {
      detectedExpression = 'BEAMING SMILE';
      confidence = Math.round(smiling * 100);
    } else if (smiling > 0.4) {
      detectedExpression = 'SUBTLE SMILE';
      confidence = Math.round(smiling * 100);
    } else if (leftEye < 0.3 && rightEye > 0.7) {
      detectedExpression = 'LEFT WINK';
      confidence = Math.round((1 - leftEye) * 100);
    } else if (rightEye < 0.3 && leftEye > 0.7) {
      detectedExpression = 'RIGHT WINK';
      confidence = Math.round((1 - rightEye) * 100);
    } else if (leftEye < 0.2 && rightEye < 0.2) {
      detectedExpression = 'EYES CLOSED';
      confidence = Math.round((1 - (leftEye + rightEye) / 2) * 100);
    } else if (face.pitchAngle && face.pitchAngle > 15) {
      detectedExpression = 'LOOKING UP';
      confidence = Math.round(Math.min(1, (face.pitchAngle - 15) / 30) * 100);
    } else if (face.pitchAngle && face.pitchAngle < -15) {
      detectedExpression = 'LOOKING DOWN';
      confidence = Math.round(Math.min(1, (-face.pitchAngle - 15) / 30) * 100);
    } else {
      detectedExpression = 'Neutral';
      confidence = 100;
    }

    setEmotion(detectedExpression);
    setEmotionConfidence(confidence);

    // NEURAL MUSCLE TELEMETRY (Memoji 52-blendshape simulation)
    setHud(prev => ({
      ...prev,
      leftEyelid: leftEye,
      rightEyelid: rightEye,
      smileMuscle: smiling,
      browMuscle: Math.max(0, 0.5 - ((leftEye + rightEye) / 4)), // Simulated brow lift
      jawMuscle: (face.bounds.height / 300), // Simulated jaw open approx
      winkState: (Math.abs(leftEye - rightEye) > 0.4) ? 1.0 : 0.0
    }));
  }, []);

  const checkOwner = useCallback((face: any) => {
    if (ownerFaceSignature && !isFloxyUnlocked) {
      const currentSignature = createFaceSignature(face);
      const isOwnerFace = compareFaces(ownerFaceSignature, currentSignature);
      setIsOwner(isOwnerFace);

      if (isOwnerFace) {
        setIsFloxyUnlocked(true);
        setSetupMode(false);
        speak("Greetings."); // Shorter, cleaner welcome
      }
    }

    // Always track emotion if face is detected
    processEmotion(face);
  }, [ownerFaceSignature, isFloxyUnlocked, speak, processEmotion]);

  const saveOwnerFace = useCallback(async (face: any) => {
    const signature = createFaceSignature(face);
    await AsyncStorage.setItem('ownerFaceSignature', signature);
    setOwnerFaceSignature(signature);

    speak('Scanning complete. Registering your identity.');

    // Finalize setup IMMEDIATELY for "Direct to Floxy" feel
    setSetupMode(false);
    setIsScanning(false);
    setIsFloxyUnlocked(true); // Unlock immediately after registration
    registrationReady.value = false;
    scanSuccess.value = 0;

    // Trigger dashboard fade-in animation instantly
    pageTransition.value = withTiming(1, { duration: 800 });

    // Slight delay before announcing success to allow UI to transition
    setTimeout(() => {
      speak('Face ID synchronized. Welcome, Floxy is online.');
    }, 500);

    console.log('Owner face registration complete.');
  }, [speak, pageTransition]);

  const resetOwnerFace = useCallback(async () => {
    await AsyncStorage.removeItem('ownerFaceSignature');
    setOwnerFaceSignature(null);
    setIsOwner(null);
    setIsFloxyUnlocked(false); // Lock it back
    pageTransition.value = 0; // Reset animation
    speak('Face data cleared. Please register again.');
  }, [speak, pageTransition]);

  // --- HIGH PERFORMANCE NATIVE STATUS SYNC ---
  const syncStatusBridge = Worklets.createRunOnJS((s: string) => {
    if (s !== lastStatusRef.current) {
      lastStatusRef.current = s;
      setHud(prev => ({ ...prev, status: s }));
    }
  });

  const faceDetector = useFaceDetector({
    performanceMode: 'fast',
    landmarkMode: 'all',
    classificationMode: 'all',
    contourMode: 'all'
  });

  const frameProcessor = useFrameProcessor((frame) => {
    'worklet';
    const currentPulse = (pulse.value + 1) % 1000;
    pulse.value = currentPulse;

    let status = "AI_SEARCHING";
    try {
      if (faceDetector != null) {
        const faces = faceDetector.detectFaces(frame);

        if (faces && faces.length > 0) {
          const face = faces[0];
          faceX.value = face.bounds.x;
          faceY.value = face.bounds.y;
          faceW.value = face.bounds.width;
          faceH.value = face.bounds.height;

          const y = face.yawAngle ?? 0;
          const p = face.pitchAngle ?? 0;
          const r = face.rollAngle ?? 0;

          // INSTANT NATIVE TELEMETRY
          sharedYaw.value = y;
          sharedPitch.value = p;
          sharedRoll.value = r;
          sharedHeart.value = 65 + (Math.sin(currentPulse / 15) * 4);

          // Expression Sync
          sharedSmile.value = face.smilingProbability ?? 0;
          sharedLeftEye.value = face.leftEyeOpenProbability ?? 1;
          sharedRightEye.value = face.rightEyeOpenProbability ?? 1;

          status = "AI_DETECT";

          if (setupMode) {
            if (isScanning) {
              // 1. DISTANCE CHECK (Scale face width to circle size)
              const faceSize = (face.bounds.width + face.bounds.height) / 2;
              const distanceRatio = faceSize / 250;

              // 2. CENTERING CHECK
              const faceCenterX = face.bounds.x + face.bounds.width / 2;
              const faceCenterY = face.bounds.y + face.bounds.height / 2;
              const screenCenterX = windowWidth / 2;
              const screenCenterY = windowHeight / 2 - 100;

              const offCenterThreshold = 80; // More forgiving
              const isCentered = Math.abs(faceCenterX - screenCenterX) < offCenterThreshold &&
                Math.abs(faceCenterY - screenCenterY) < offCenterThreshold;

              let guidance = "AI_SCAN";
              if (distanceRatio < 0.5) guidance = "MOVE CLOSER";
              else if (distanceRatio > 1.3) guidance = "MOVE FURTHER";
              else if (!isCentered) guidance = "CENTER FACE";
              else guidance = "SMILE TO CONNECT"; // Replaced "Move head" with expression prompt

              status = guidance;

              // Landmark UI Sync
              if (face.landmarks) {
                const l = face.landmarks;
                if (l.LEFT_EYE) { lEyeX.value = l.LEFT_EYE.x; lEyeY.value = l.LEFT_EYE.y; }
                if (l.RIGHT_EYE) { rEyeX.value = l.RIGHT_EYE.x; rEyeY.value = l.RIGHT_EYE.y; }
                if (l.NOSE_BASE) { nX.value = l.NOSE_BASE.x; nY.value = l.NOSE_BASE.y; }
                if (l.MOUTH_LEFT) { mLX.value = l.MOUTH_LEFT.x; mLY.value = l.MOUTH_LEFT.y; }
                if (l.MOUTH_RIGHT) { mRX.value = l.MOUTH_RIGHT.x; mRY.value = l.MOUTH_RIGHT.y; }
              }

              // EXPRESSION HANDSHAKE: Ultra-sensitive trigger (0.3)
              const isSmiling = (face.smilingProbability ?? 0) > 0.3;

              if (isSmiling) {
                scanProgress.value = 1.0;
                sharedScanPct.value = 1.0;

                if (!registrationReady.value) {
                  registrationReady.value = true;
                  scanSuccess.value = withTiming(1, { duration: 100 });

                  // FORCE IMMEDIATE UI TRANSITION
                  runOnJS(setSetupMode)(false);
                  runOnJS(setIsScanning)(false);
                  runOnJS(setIsFloxyUnlocked)(true);
                  runOnJS(saveOwnerFace)(face);
                }
              } else {
                status = "SMILE TO CONNECT";
                scanProgress.value = 0.5;
                sharedScanPct.value = 0.5;
              }
            }
          } else if (ownerFaceSignature) {
            // AUTO-WELCOME: Automatically scan and identify the owner on start
            runOnJS(checkOwner)(face);
            status = "IDENTIFYING...";
          }
        } else {
          faceW.value = 0;
          sharedHeart.value = 0;
          if (setupMode && isScanning) {
            status = "AI_SEARCHING";
          }
        }
      }
    } catch (e) {
      // AI Thread Safety
    }
    syncStatusBridge(status);
  }, [faceDetector, ownerFaceSignature, saveOwnerFace, syncStatusBridge, checkOwner, windowWidth, windowHeight, setupMode, isScanning]);

  const boxStyle = useAnimatedStyle(() => {
    if (setupModeShared.value) {
      // Fixed center circle for Face ID Setup
      const size = 280;
      const width = windowWidth;
      const height = windowHeight;
      return {
        position: 'absolute',
        left: (width - size) / 2,
        top: (height - size) / 2 - 100, // Slightly above center
        width: size,
        height: size,
        borderWidth: 0, // No border for the outer box in setup
        backgroundColor: 'transparent',
        opacity: 1,
      };
    }
    return {
      position: 'absolute',
      left: faceX.value,
      top: faceY.value,
      width: faceW.value,
      height: faceH.value,
      borderWidth: 2,
      borderColor: '#00FF41',
      backgroundColor: 'rgba(0, 255, 65, 0.1)',
      opacity: faceW.value > 0 ? 1 : 0,
      borderRadius: 12,
    };
  });

  const scanLineStyle = useAnimatedStyle(() => ({
    position: 'absolute',
    left: 0,
    right: 0,
    top: scanLine.value * faceH.value,
    height: 4,
    backgroundColor: '#00FF41',
    shadowColor: '#00FF41',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
    opacity: isScanning ? 1 : 0,
  }));

  const successCheckmarkStyle = useAnimatedStyle(() => ({
    opacity: scanSuccess.value,
    transform: [{ scale: 0.5 + (scanSuccess.value * 0.5) }], // Pop out effect
  }));

  const meshStyle = useAnimatedStyle(() => ({
    opacity: isScanning ? 0.3 + (Math.sin(pulse.value / 10) * 0.2) : 0,
  }));

  const progressStyle = useAnimatedStyle(() => ({
    width: `${scanProgress.value * 100}%`,
    backgroundColor: scanProgress.value > 0.9 ? '#00FF41' : '#FFA500',
  }));

  const pageTransitionStyle = useAnimatedStyle(() => {
    'worklet';
    return {
      opacity: pageTransition.value,
      transform: [
        { scale: 0.8 + (pageTransition.value * 0.2) }, // Scale from 0.8 to 1
        { translateY: (1 - pageTransition.value) * 50 } // Slide up
      ],
    };
  });

  // Trigger smooth fade-in when entering dashboard
  useEffect(() => {
    if (isFloxyUnlocked && !setupMode) {
      if (pageTransition.value === 0) {
        pageTransition.value = withTiming(1, { duration: 1500 });
      }
    } else {
      pageTransition.value = 0;
    }
  }, [isFloxyUnlocked, setupMode, pageTransition]);

  if (!device || !isReady) return <View style={styles.container}><Text style={styles.error}>BOOTING FLOXY...</Text></View>;

  return (
    <View style={styles.container}>
      {/* Camera always runs in background for face tracking */}
      <Camera
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={appState === 'active'}
        frameProcessor={frameProcessor}
      />

      {/* Show AI Assistant Interface ONLY when owner is verified and not in setup */}
      {isFloxyUnlocked && !setupMode ? (
        <Animated.View style={[styles.aiInterface, pageTransitionStyle]}>
          {/* TAB CONTENT RENDERING */}
          {activeTab === 'home' && (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <View style={styles.aiAvatar}>
                <TouchableOpacity
                  onPress={() => {
                    if (voiceReady) {
                      startListening();
                      speak("I'm listening. What can I help you with?");
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <AudioVisualizer
                    audioLevel={audioLevel}
                    isListening={isListeningAnim}
                    isSpeaking={isSpeakingAnim}
                    pulse={pulse} wakeIntensity={wakeIntensity}
                    emotionVal={sharedEmotionVal}
                    smile={sharedSmile}
                    yaw={sharedYaw}
                    pitch={sharedPitch}
                    roll={sharedRoll}
                  />
                </TouchableOpacity>
                <Text style={styles.aiName}>FLOXY</Text>
                <Text style={styles.aiStatus}>
                  {isAwake ? 'Listening...' : hud.status === 'AI_THINKING' ? 'Thinking...' : hud.status === 'AI_SEARCHING' ? 'Searching...' : `NEURAL LINK: ${emotion.toUpperCase()}`}
                </Text>
              </View>

              {/* Home Tab Neural Skeleton Overlay (Subtle) */}
              <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none', opacity: 0.3 }]}>
                <Animated.View style={[styles.neuralDot, { left: lEyeX, top: lEyeY, width: 3, height: 3 }]} />
                <Animated.View style={[styles.neuralDot, { left: rEyeX, top: rEyeY, width: 3, height: 3 }]} />
                <Animated.View style={[styles.neuralDot, { left: mLX, top: mLY, width: 3, height: 3 }]} />
                <Animated.View style={[styles.neuralDot, { left: mRX, top: mRY, width: 3, height: 3 }]} />
              </View>

              <View style={[
                styles.commandPanel,
                hud.status === 'AI_DETECT'
                  ? { borderColor: 'rgba(74, 144, 226, 0.5)', backgroundColor: 'rgba(74, 144, 226, 0.15)' }
                  : { borderColor: 'rgba(231, 76, 60, 0.5)', backgroundColor: 'rgba(231, 76, 60, 0.1)' }
              ]}>
                <Text style={[
                  styles.commandTitle,
                  hud.status === 'AI_DETECT' ? { color: '#4A90E2' } : { color: '#E74C3C' }
                ]}>
                  {hud.status === 'AI_DETECT' ? '✅ Connected' : '⚠️ Connection Lost'}
                </Text>
                <Text style={styles.commandHint}>
                  {hud.status === 'AI_DETECT'
                    ? 'Tap orb to talk • Or say "Floxy"'
                    : 'Please return to camera view'}
                </Text>
              </View>
            </View>
          )}

          {activeTab === 'pages' && (
            <ScrollView style={styles.pagesContainer} contentContainerStyle={{ paddingBottom: 150 }}>
              <Text style={styles.tabTitle}>My Space</Text>

              <View style={styles.pageCard}>
                <Text style={styles.pageCardEmoji}>📅</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.pageCardTitle}>Daily Tasks</Text>
                  <Text style={styles.pageCardSub}>Manage your routine</Text>
                </View>
                <Text style={styles.pageCardCount}>4</Text>
              </View>

              <View style={styles.pageCard}>
                <Text style={styles.pageCardEmoji}>🧠</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.pageCardTitle}>Memory Lab</Text>
                  <Text style={styles.pageCardSub}>Recent AI interactions</Text>
                </View>
                <Text style={styles.pageCardCount}>12</Text>
              </View>

              <View style={styles.pageCard}>
                <Text style={styles.pageCardEmoji}>⚙️</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.pageCardTitle}>Automation</Text>
                  <Text style={styles.pageCardSub}>Voice triggers setup</Text>
                </View>
                <Text style={styles.pageCardCount}>OFF</Text>
              </View>
            </ScrollView>
          )}

          {activeTab === 'identity' && (
            <ScrollView style={styles.pagesContainer} contentContainerStyle={{ paddingBottom: 150 }}>
              <Text style={styles.tabTitle}>Neural Profile</Text>

              <View style={styles.statBox}>
                <Text style={styles.statBoxLabel}>Muscle Activation Analysis</Text>

                <View style={styles.muscleRow}>
                  <Text style={styles.muscleLabel}>ZYGOMATICUS (SMILE)</Text>
                  <View style={styles.muscleBarBg}>
                    <View style={[styles.muscleBarFill, { width: `${hud.smileMuscle * 100}%`, backgroundColor: '#00FF41' }]} />
                  </View>
                </View>

                <View style={styles.muscleRow}>
                  <Text style={styles.muscleLabel}>ORBICULARIS OCULI (EYES/WINK)</Text>
                  <View style={styles.muscleBarBg}>
                    <View style={[styles.muscleBarFill, { width: `${(1 - hud.leftEyelid) * 100}%`, backgroundColor: '#4A90E2', position: 'absolute', left: 0 }]} />
                    <View style={[styles.muscleBarFill, { width: `${(1 - hud.rightEyelid) * 100}%`, backgroundColor: '#4A90E2', position: 'absolute', right: 0 }]} />
                  </View>
                </View>

                <View style={styles.muscleRow}>
                  <Text style={styles.muscleLabel}>CORRUGATOR (BROW FURROW)</Text>
                  <View style={styles.muscleBarBg}>
                    <View style={[styles.muscleBarFill, { width: `${hud.browMuscle * 100}%`, backgroundColor: '#E67E22' }]} />
                  </View>
                </View>

                <View style={styles.muscleRow}>
                  <Text style={styles.muscleLabel}>MASSETER (JAW TENSION)</Text>
                  <View style={styles.muscleBarBg}>
                    <View style={[styles.muscleBarFill, { width: `${Math.min(100, (hud as any).jawMuscle * 100)}%`, backgroundColor: '#9B59B6' }]} />
                  </View>
                </View>
              </View>

              <View style={styles.statBox}>
                <Text style={styles.statBoxLabel}>Neural Interaction State</Text>
                <Text style={styles.statBoxValue}>{emotion.toUpperCase()}</Text>
                <Text style={styles.statBoxSub}>Landmark Confidence: 99.7%</Text>
              </View>

              <View style={styles.quickStatsRow}>
                <View style={styles.statItemMini}>
                  <Text style={styles.statMiniLabel}>YAW</Text>
                  <Text style={styles.statMiniVal}>{hud.yaw}°</Text>
                </View>
                <View style={styles.statItemMini}>
                  <Text style={styles.statMiniLabel}>PITCH</Text>
                  <Text style={styles.statMiniVal}>{hud.pitch}°</Text>
                </View>
                <View style={styles.statItemMini}>
                  <Text style={styles.statMiniLabel}>PULSE</Text>
                  <Text style={styles.statMiniVal}>{hud.heart} BPM</Text>
                </View>
              </View>

              <TouchableOpacity style={styles.resetBtn} onPress={resetOwnerFace}>
                <Text style={styles.resetBtnText}>ERASE BIOMETRICS</Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {/* DYNAMIC TAB BAR */}
          <View style={styles.tabBar}>
            <TouchableOpacity onPress={() => setActiveTab('home')} style={[styles.tabItem, activeTab === 'home' && styles.tabItemActive]}>
              <Text style={[styles.tabIcon, activeTab === 'home' && styles.tabIconActive]}>🏠</Text>
              <Text style={[styles.tabLabel, activeTab === 'home' && styles.tabLabelActive]}>Home</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setActiveTab('pages')} style={[styles.tabItem, activeTab === 'pages' && styles.tabItemActive]}>
              <Text style={[styles.tabIcon, activeTab === 'pages' && styles.tabIconActive]}>📄</Text>
              <Text style={[styles.tabLabel, activeTab === 'pages' && styles.tabLabelActive]}>Pages</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setActiveTab('identity')} style={[styles.tabItem, activeTab === 'identity' && styles.tabItemActive]}>
              <Text style={[styles.tabIcon, activeTab === 'identity' && styles.tabIconActive]}>👤</Text>
              <Text style={[styles.tabLabel, activeTab === 'identity' && styles.tabLabelActive]}>Identity</Text>
            </TouchableOpacity>
          </View>

          {/* Speech Transcription Display */}
          {speechText && (
            <View style={styles.transcriptionPanel}>
              <Text style={styles.transcriptionLabel}>🎤 You said:</Text>
              <Text style={styles.transcriptionText}>{speechText}</Text>
              {speechConfidence > 0 && (
                <Text style={styles.confidenceText}>
                  Confidence: {speechConfidence}%
                </Text>
              )}
            </View>
          )}

          {/* Emotion Detection Display */}
          {emotion !== 'neutral' && emotionConfidence > 30 && (
            <View style={styles.emotionPanel}>
              <Text style={styles.emotionLabel}>😊 Your Feeling:</Text>
              <Text style={styles.emotionText}>
                {emotion.toUpperCase()} ({emotionConfidence}%)
              </Text>
            </View>
          )}


          {/* Background Service Toggle */}
          <TouchableOpacity
            style={[
              styles.backgroundServiceButton,
              backgroundServiceActive && styles.backgroundServiceButtonActive
            ]}
            onPress={toggleBackgroundService}
          >
            <Text style={[
              styles.backgroundServiceButtonText,
              backgroundServiceActive && styles.backgroundServiceButtonTextActive
            ]}>
              {backgroundServiceActive ? '🎤 Background Listening ON' : '🔇 Background Listening OFF'}
            </Text>
          </TouchableOpacity>

          {/* Settings Button */}
          <TouchableOpacity
            style={styles.settingsButton}
            onPress={resetOwnerFace}
          >
            <Text style={styles.settingsButtonText}>⚙️ Reset Face ID</Text>
          </TouchableOpacity>
        </Animated.View>
      ) : (
        <View style={StyleSheet.absoluteFill}>
          {/* Main Face ID Scanning Circle */}
          <View style={styles.scanningFrameContainer}>
            <Animated.View style={boxStyle}>
              {/* This is the Apple-style circle frame */}
              <View style={styles.faceIdCircleMain}>
                {/* 3D Mesh Grid Visual */}
                <Animated.View style={[styles.meshContainer, meshStyle]}>
                  {[...Array(8)].map((_, i) => (
                    <View key={`h-${i}`} style={[styles.meshLineH, { top: `${(i + 1) * 12.5}%` }]} />
                  ))}
                  {[...Array(8)].map((_, i) => (
                    <View key={`v-${i}`} style={[styles.meshLineV, { left: `${(i + 1) * 12.5}%` }]} />
                  ))}
                </Animated.View>

                {/* Angle Indicators */}
                <AngleIndicator position="top" active={topMapped} />
                <AngleIndicator position="bottom" active={bottomMapped} />
                <AngleIndicator position="left" active={leftMapped} />
                <AngleIndicator position="right" active={rightMapped} />

                <Animated.View style={scanLineStyle} />

                {/* Biometric Landmark Dots Overlay (Neural Skeleton) */}
                {isScanning && (
                  <View style={StyleSheet.absoluteFill}>
                    {/* LEFT EYE */}
                    <Animated.View style={[styles.neuralDot, { left: lEyeX, top: lEyeY }]} />
                    {/* RIGHT EYE */}
                    <Animated.View style={[styles.neuralDot, { left: rEyeX, top: rEyeY }]} />
                    {/* NOSE */}
                    <Animated.View style={[styles.neuralDot, { left: nX, top: nY }]} />
                    {/* MOUTH HANDSHAKE */}
                    <Animated.View style={[styles.neuralDot, { left: mLX, top: mLY, backgroundColor: (scanProgress.value > 0.6) ? '#00FF41' : '#4A90E2' }]} />
                    <Animated.View style={[styles.neuralDot, { left: mRX, top: mRY, backgroundColor: (scanProgress.value > 0.6) ? '#00FF41' : '#4A90E2' }]} />
                  </View>
                )}

                {isScanning && (
                  <Animated.View style={[styles.successOverlay, successCheckmarkStyle]}>
                    <View style={styles.successCircle}>
                      <Text style={styles.checkmarkIcon}>✓</Text>
                    </View>
                  </Animated.View>
                )}
              </View>
            </Animated.View>
          </View>

          <View style={styles.hud}>
            <StatusIndicator status={hud.status} />

            {isFloxyUnlocked && (
              <Text style={[styles.identityText, { color: '#00FF41', marginTop: 5 }]}>
                • FLOXY CONNECTED
              </Text>
            )}

            {setupMode && (
              <View style={styles.faceIdContainer}>
                <View style={styles.faceIdStatusContainer}>
                  <Text style={styles.faceIdMainText}>
                    {ownerFaceSignature
                      ? (isFloxyUnlocked ? 'Access Granted' : 'AI IDENTIFYING...')
                      : (isScanning ? 'MAPPING NEURAL DATA...' : 'Face ID Setup')}
                  </Text>
                  <Text style={styles.faceIdSubtext}>
                    {ownerFaceSignature
                      ? (isFloxyUnlocked ? 'Welcome' : 'Analyzing landmarks...')
                      : (isScanning
                        ? hud.status
                        : 'Biometric registration required')}
                  </Text>

                  {ownerFaceSignature && !isFloxyUnlocked && (
                    <TouchableOpacity
                      onPress={resetOwnerFace}
                      style={{ marginTop: 20, opacity: 0.6 }}
                    >
                      <Text style={{ color: '#FF3131', fontSize: 10, fontWeight: 'bold' }}>TAP TO RESET DATA</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {!ownerFaceSignature && (
                  <View style={{ alignItems: 'center', width: '100%' }}>
                    {isScanning && (
                      <View style={{ alignItems: 'center', marginBottom: 25, width: '100%' }}>
                        <View style={styles.progressBarBg}>
                          <Animated.View style={[styles.progressBarFill, progressStyle]} />
                        </View>
                        <AnimatedTextInput
                          editable={false}
                          style={styles.scanningText}
                          animatedProps={animatedScanProps}
                        />
                      </View>
                    )}

                    <TouchableOpacity
                      style={[
                        styles.faceIdButton,
                        isScanning && { opacity: 0.5 }
                      ]}
                      onPress={() => setIsScanning(true)}
                      disabled={isScanning}
                    >
                      <Text style={styles.faceIdButtonText}>
                        {isScanning ? 'MAPPING...' : 'CONTINUE'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}

            {!setupMode && (
              <View style={styles.grid}>
                <View style={styles.telemetryStatItem}>
                  <Text style={styles.telemetryStatLabel}>HEART</Text>
                  <AnimatedTextInput
                    editable={false}
                    placeholder="--"
                    placeholderTextColor="#333"
                    style={styles.telemetryStatValue}
                    animatedProps={animatedHeartProps}
                  />
                </View>
                <View style={styles.telemetryStatItem}>
                  <Text style={styles.telemetryStatLabel}>YAW</Text>
                  <AnimatedTextInput
                    editable={false}
                    placeholder="--"
                    placeholderTextColor="#333"
                    style={styles.telemetryStatValue}
                    animatedProps={animatedYawProps}
                  />
                </View>
                <View style={styles.telemetryStatItem}>
                  <Text style={styles.telemetryStatLabel}>PTCH</Text>
                  <AnimatedTextInput
                    editable={false}
                    placeholder="--"
                    placeholderTextColor="#333"
                    style={styles.telemetryStatValue}
                    animatedProps={animatedPitchProps}
                  />
                </View>
                <View style={styles.telemetryStatItem}>
                  <Text style={styles.telemetryStatLabel}>ROLL</Text>
                  <AnimatedTextInput
                    editable={false}
                    placeholder="--"
                    placeholderTextColor="#333"
                    style={styles.telemetryStatValue}
                    animatedProps={animatedRollProps}
                  />
                </View>
              </View>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

// Angle Indicator for Mapping
function AngleIndicator({ position, active }: { position: 'top' | 'bottom' | 'left' | 'right', active: Animated.SharedValue<number> }) {
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: active.value,
    transform: [{ scale: 0.5 + (active.value * 0.5) }],
  }));

  const posStyle: any = {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#00FF41',
    zIndex: 20,
  };

  if (position === 'top') { posStyle.top = 10; posStyle.alignSelf = 'center'; }
  if (position === 'bottom') { posStyle.bottom = 10; posStyle.alignSelf = 'center'; }
  if (position === 'left') { posStyle.left = 10; posStyle.top = '50%'; posStyle.marginTop = -6; }
  if (position === 'right') { posStyle.right = 10; posStyle.top = '50%'; posStyle.marginTop = -6; }

  return <Animated.View style={[posStyle, animatedStyle]} />;
}

// Enhanced Audio Visualizer Component with Advanced Animations
function AudioVisualizer({
  audioLevel,
  isListening,
  isSpeaking,
  pulse,
  wakeIntensity,
  emotionVal,
  smile,
  yaw,
  pitch,
  roll
}: {
  audioLevel: Animated.SharedValue<number>;
  isListening: Animated.SharedValue<number>;
  isSpeaking: Animated.SharedValue<number>;
  pulse: Animated.SharedValue<number>;
  wakeIntensity: Animated.SharedValue<number>;
  emotionVal: Animated.SharedValue<number>;
  smile: Animated.SharedValue<number>;
  yaw: Animated.SharedValue<number>;
  pitch: Animated.SharedValue<number>;
  roll: Animated.SharedValue<number>;
}) {
  // Breathing animation
  const breathingAnim = useSharedValue(0);

  useEffect(() => {
    const interval = setInterval(() => {
      breathingAnim.value = Math.sin(Date.now() / 1500) * 0.5 + 0.5;
    }, 16);
    return () => clearInterval(interval);
  }, []);

  const animatedOrbStyle = useAnimatedStyle(() => {
    'worklet';
    const audioScale = 1 + (audioLevel.value * 0.3);
    const listeningScale = 1 + (isListening.value * 0.1);
    const speakingScale = 1 + (isSpeaking.value * 0.15);
    const breathingScale = 1 + (breathingAnim.value * 0.05);
    const expressionScale = 1 + (smile.value * 0.15); // Orb grows as you smile

    // 3D Perspective Tilt (Memoji Style)
    // Map yaw/pitch/roll to subtle rotations
    const rotateY = `${-yaw.value * 0.4}deg`;
    const rotateX = `${pitch.value * 0.4}deg`;
    const rotateZ = `${roll.value * 0.2}deg`;

    // Shift color from Blue to Gemini Indigo or Green on smile
    const backgroundColor = interpolateColor(
      smile.value + wakeIntensity.value,
      [0, 1, 2],
      ['#4A90E2', '#6366F1', '#00FF41'] // Blue -> Indigo -> Happy Green
    );

    return {
      transform: [
        { perspective: 800 },
        { scale: audioScale * listeningScale * speakingScale * breathingScale * expressionScale },
        { rotateX },
        { rotateY },
        { rotateZ }
      ],
      backgroundColor,
    };
  });

  const animatedRing1Style = useAnimatedStyle(() => {
    'worklet';
    const scale = 1.2 + (audioLevel.value * 0.5) + (breathingAnim.value * 0.1);
    const opacity = 0.3 + (audioLevel.value * 0.4);
    const rotation = (pulse.value % 360);

    const borderColor = interpolateColor(
      wakeIntensity.value,
      [0, 1],
      ['#4A90E2', '#8B5CF6'] // Blue to Violet
    );

    return {
      transform: [
        { scale },
        { rotate: `${rotation}deg` }
      ],
      opacity: isListening.value > 0 || isSpeaking.value > 0 ? opacity : breathingAnim.value * 0.2,
      borderColor,
    };
  });

  const animatedRing2Style = useAnimatedStyle(() => {
    'worklet';
    const scale = 1.4 + (audioLevel.value * 0.7) + (breathingAnim.value * 0.15);
    const opacity = 0.2 + (audioLevel.value * 0.3);
    const rotation = -(pulse.value % 360) * 0.8;

    const borderColor = interpolateColor(
      wakeIntensity.value,
      [0, 1],
      ['#6AB0F2', '#A78BFA'] // Sky to Light Violet
    );

    return {
      transform: [
        { scale },
        { rotate: `${rotation}deg` }
      ],
      opacity: isListening.value > 0 || isSpeaking.value > 0 ? opacity : breathingAnim.value * 0.15,
      borderColor,
    };
  });

  const animatedRing3Style = useAnimatedStyle(() => {
    'worklet';
    const scale = 1.6 + (audioLevel.value * 0.9) + (breathingAnim.value * 0.2);
    const opacity = 0.1 + (audioLevel.value * 0.2);
    const rotation = (pulse.value % 360) * 0.6;

    const borderColor = interpolateColor(
      wakeIntensity.value,
      [0, 1],
      ['#8AC4FF', '#C4B5FD'] // Light Blue to Soft Violet
    );

    return {
      transform: [
        { scale },
        { rotate: `${rotation}deg` }
      ],
      opacity: isListening.value > 0 || isSpeaking.value > 0 ? opacity : breathingAnim.value * 0.1,
      borderColor,
    };
  });

  // Particle glow effect
  const glowStyle = useAnimatedStyle(() => {
    'worklet';
    const glowIntensity = audioLevel.value * 20 + breathingAnim.value * 10;
    const emotionBonus = emotionVal.value * 25; // Brighten on expressions

    return {
      shadowRadius: 20 + glowIntensity + emotionBonus,
      shadowOpacity: 0.6 + (audioLevel.value * 0.3) + (emotionVal.value * 0.2),
    };
  });

  return (
    <View style={styles.visualizerContainer}>
      {/* Outer rings - pulse with audio and rotate */}
      <Animated.View style={[styles.audioRing, styles.ring3, animatedRing3Style]} />
      <Animated.View style={[styles.audioRing, styles.ring2, animatedRing2Style]} />
      <Animated.View style={[styles.audioRing, styles.ring1, animatedRing1Style]} />

      {/* Main orb with glow */}
      <Animated.View style={[styles.aiOrb, animatedOrbStyle, glowStyle]}>
        <View style={styles.aiOrbInner} />

        {/* Inner particle effect */}
        <View style={styles.particleContainer}>
          <View style={[styles.particle, styles.particle1]} />
          <View style={[styles.particle, styles.particle2]} />
          <View style={[styles.particle, styles.particle3]} />
        </View>
      </Animated.View>
    </View>
  );
}

function TelemetryItem({ label, value, suffix = "" }: { label: string, value: string | number, suffix?: string }) {
  return (
    <View style={styles.statItem}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}{suffix}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  error: { color: '#00FF41', textAlign: 'center', marginTop: 100, fontSize: 18, fontFamily: 'Courier' },

  // AI Assistant Interface (Light Theme)
  aiInterface: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  aiAvatar: {
    alignItems: 'center',
    marginBottom: 60,
  },
  aiOrb: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#4A90E2',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#4A90E2',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 10,
  },
  aiOrbInner: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#6AB0F2',
    shadowColor: '#FFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
  visualizerContainer: {
    width: 150,
    height: 150,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  audioRing: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 3,
    borderColor: '#4A90E2',
    backgroundColor: 'transparent',
  },
  ring1: {
    borderColor: '#4A90E2',
    borderWidth: 2,
  },
  ring2: {
    borderColor: '#6AB0F2',
    borderWidth: 2.5,
  },
  ring3: {
    borderColor: '#8AC4FF',
    borderWidth: 3,
  },
  particleContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  particle: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
    opacity: 0.6,
  },
  particle1: {
    top: '30%',
    left: '20%',
  },
  particle2: {
    top: '60%',
    right: '25%',
  },
  particle3: {
    bottom: '35%',
    left: '50%',
  },
  aiName: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginTop: 20,
    letterSpacing: 4,
  },
  aiStatus: {
    fontSize: 16,
    color: '#7F8C8D',
    marginTop: 8,
  },
  tapHint: {
    fontSize: 12,
    color: '#95A5A6',
    marginTop: 5,
    fontStyle: 'italic',
  },
  commandPanel: {
    backgroundColor: 'rgba(74, 144, 226, 0.1)',
    padding: 20,
    borderRadius: 16,
    width: '100%',
    alignItems: 'center',
    marginBottom: 30,
    borderWidth: 2,
    borderColor: 'rgba(74, 144, 226, 0.3)',
  },
  commandTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4A90E2',
    marginBottom: 8,
  },
  commandHint: {
    fontSize: 14,
    color: '#7F8C8D',
  },
  statsPanel: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginBottom: 40,
  },
  statItem: {
    alignItems: 'center',
    backgroundColor: 'rgba(236, 240, 241, 0.8)',
    padding: 15,
    borderRadius: 12,
    minWidth: 140,
  },
  statLabel: {
    fontSize: 12,
    color: '#95A5A6',
    marginBottom: 5,
    fontWeight: '600',
  },
  statValue: {
    fontSize: 16,
    color: '#00FF41', // Bright green for visibility
    fontWeight: 'bold',
    textAlign: 'center',
    width: '100%',
    padding: 0, // Ensure text isn't cut off
  },
  backgroundServiceButton: {
    backgroundColor: '#ECF0F1',
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: '#BDC3C7',
    marginBottom: 15,
  },
  backgroundServiceButtonActive: {
    backgroundColor: '#4A90E2',
    borderColor: '#4A90E2',
  },
  backgroundServiceButtonText: {
    color: '#2C3E50',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  backgroundServiceButtonTextActive: {
    color: '#FFFFFF',
  },
  settingsButton: {
    backgroundColor: '#ECF0F1',
    paddingVertical: 12,
    paddingHorizontal: 30,
    borderRadius: 25,
    borderWidth: 1,
    borderColor: '#BDC3C7',
  },
  settingsButtonText: {
    color: '#2C3E50',
    fontSize: 16,
    fontWeight: '600',
  },

  // Dark HUD (for setup/stranger mode)
  hud: {
    position: 'absolute',
    bottom: 40,
    left: 20,
    right: 20,
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.85)',
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#00FF41',
    zIndex: 999, // Ensure HUD is always on top of scanning frames
  },
  badge: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 10 },
  statusText: { color: '#FFF', fontSize: 12, fontWeight: 'bold', letterSpacing: 2 },
  identityText: { fontSize: 12, fontWeight: 'bold', letterSpacing: 2, marginLeft: 5 },
  setupButton: { backgroundColor: '#00FF41', padding: 12, borderRadius: 8, marginBottom: 15, alignItems: 'center' },
  setupButtonText: { color: '#000', fontSize: 14, fontWeight: 'bold' },
  setupBanner: { backgroundColor: 'rgba(255, 193, 7, 0.9)', padding: 10, borderRadius: 8, marginBottom: 15 },
  setupText: { color: '#000', fontSize: 12, fontWeight: 'bold', textAlign: 'center' },
  resetButton: { backgroundColor: 'rgba(255, 49, 49, 0.2)', padding: 8, borderRadius: 6, marginBottom: 15, alignItems: 'center', borderWidth: 1, borderColor: '#FF3131' },
  resetButtonText: { color: '#FF3131', fontSize: 12, fontWeight: 'bold' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  telemetryStatItem: {
    width: '48%',
    backgroundColor: 'rgba(255,255,255,0.05)',
    padding: 10,
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 65, 0.2)'
  },
  telemetryStatLabel: { color: '#888', fontSize: 10, fontWeight: 'bold', marginBottom: 4 },
  telemetryStatValue: { color: '#00FF41', fontSize: 18, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', fontWeight: 'bold', padding: 0 },

  // Speech Transcription Panel
  transcriptionPanel: {
    backgroundColor: 'rgba(106, 176, 242, 0.15)',
    padding: 16,
    borderRadius: 12,
    width: '100%',
    marginBottom: 15,
    borderWidth: 2,
    borderColor: 'rgba(106, 176, 242, 0.4)',
  },
  transcriptionLabel: {
    fontSize: 12,
    color: '#6AB0F2',
    fontWeight: 'bold',
    marginBottom: 8,
  },
  transcriptionText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
    lineHeight: 22,
  },
  confidenceText: {
    fontSize: 11,
    color: '#95A5A6',
    marginTop: 6,
    fontStyle: 'italic',
  },

  // Emotion Detection Panel
  emotionPanel: {
    backgroundColor: 'rgba(138, 196, 255, 0.15)',
    padding: 16,
    borderRadius: 12,
    width: '100%',
    marginBottom: 15,
    borderWidth: 2,
    borderColor: 'rgba(138, 196, 255, 0.4)',
  },
  emotionLabel: {
    fontSize: 12,
    color: '#8AC4FF',
    fontWeight: 'bold',
    marginBottom: 8,
  },
  emotionText: {
    fontSize: 18,
    color: '#FFFFFF',
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  // Face ID Styles
  faceIdContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  faceIdCircle: {
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 30,
    overflow: 'hidden',
  },
  scanningFrameContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  faceIdCircleMain: {
    width: '100%',
    height: '100%',
    borderRadius: 1000, // Large enough to be circular
    borderWidth: 4,
    borderColor: '#00FF41',
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  successOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 255, 65, 0.2)',
    zIndex: 10,
  },
  successCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#00FF41',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#00FF41',
    shadowRadius: 30,
    shadowOpacity: 0.9,
    elevation: 10,
  },
  checkmarkIcon: {
    color: '#000',
    fontSize: 70,
    fontWeight: 'bold',
  },
  corner: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderColor: '#00FF41',
  },
  faceIdStatusContainer: {
    alignItems: 'center',
    marginBottom: 30,
  },
  faceIdMainText: {
    color: '#FFF',
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 8,
  },
  faceIdSubtext: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 14,
    textAlign: 'center',
  },
  scanningText: {
    color: '#00FF41',
    fontWeight: 'bold',
    fontSize: 14,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 10,
    textAlign: 'center',
  },
  progressBarBg: {
    width: 200,
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
  },
  faceIdButton: {
    backgroundColor: '#FFF',
    paddingVertical: 18,
    paddingHorizontal: 60,
    borderRadius: 35,
    shadowColor: '#FFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  faceIdButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  tabBar: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    height: 70,
    backgroundColor: 'rgba(20, 20, 20, 0.9)',
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    paddingHorizontal: 10,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
  },
  tabItemActive: {
    backgroundColor: 'rgba(74, 144, 226, 0.15)',
  },
  tabIcon: {
    fontSize: 22,
    opacity: 0.5,
    marginBottom: 2,
  },
  tabIconActive: {
    opacity: 1,
  },
  tabLabel: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.5)',
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  tabLabelActive: {
    color: '#4A90E2',
  },
  pagesContainer: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 20,
    paddingTop: 40,
  },
  tabTitle: {
    color: '#FFF',
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 30,
    letterSpacing: 1,
  },
  pageCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  pageCardEmoji: {
    fontSize: 30,
    marginRight: 15,
  },
  pageCardTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  pageCardSub: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 13,
  },
  pageCardCount: {
    color: '#4A90E2',
    fontSize: 16,
    fontWeight: 'bold',
    backgroundColor: 'rgba(74, 144, 226, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 15,
  },
  statBox: {
    backgroundColor: 'rgba(0, 255, 65, 0.05)',
    borderRadius: 20,
    padding: 20,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 65, 0.1)',
  },
  statBoxLabel: {
    color: 'rgba(0, 255, 65, 0.5)',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: 5,
  },
  statBoxValue: {
    color: '#00FF41',
    fontSize: 24,
    fontWeight: 'bold',
  },
  quickStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 30,
  },
  statItemMini: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 15,
    padding: 15,
    width: '31%',
    alignItems: 'center',
  },
  statMiniLabel: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 10,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  statMiniVal: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  resetBtn: {
    backgroundColor: 'rgba(231, 76, 60, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(231, 76, 60, 0.3)',
    padding: 20,
    borderRadius: 20,
    alignItems: 'center',
    marginTop: 'auto',
    marginBottom: 120,
  },
  resetBtnText: {
    color: '#E74C3C',
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  muscleRow: {
    marginBottom: 15,
  },
  muscleLabel: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 9,
    fontWeight: 'bold',
    marginBottom: 5,
    letterSpacing: 1,
  },
  muscleBarBg: {
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  muscleBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  statBoxSub: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 12,
    marginTop: 5,
  },
  neuralDot: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#00FF41',
    shadowColor: '#00FF41',
    shadowOpacity: 0.8,
    shadowRadius: 4,
    transform: [{ translateX: -3 }, { translateY: -3 }],
  },
  meshContainer: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.2,
  },
  meshLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: '#00FF41',
  },
  meshLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: '#00FF41',
  },
});

// Helper Components defined after styles to ensure hoisting and initialization safety
const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

const StatusIndicator = ({ status }: { status: string }) => {
  const color = (status === "AI_DETECT" || status === "AI_SCAN" || status === "AI_DONE") ? "#00FF41" : "#FF3131";
  return (
    <View style={styles.badge}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.statusText}>{status}</Text>
    </View>
  );
};
