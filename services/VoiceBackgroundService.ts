import BackgroundService from 'react-native-background-actions';
import Voice from '@react-native-community/voice';
import Tts from 'react-native-tts';
import { geminiAI } from './GeminiAIService';
import notifee, { AndroidImportance } from '@notifee/react-native';

const sleep = (time: number) => new Promise<void>((resolve) => setTimeout(() => resolve(), time));

interface BackgroundTaskOptions {
    taskName: string;
    taskTitle: string;
    taskDesc: string;
    taskIcon: {
        name: string;
        type: string;
    };
    color: string;
    linkingURI?: string;
    progressBar?: {
        max: number;
        value: number;
        indeterminate?: boolean;
    };
}

class VoiceBackgroundService {
    private isListening: boolean = false;
    private isProcessing: boolean = false;
    private channelId: string = '';

    /**
     * Initialize the background service
     */
    async initialize(): Promise<void> {
        try {
            // Create notification channel
            this.channelId = await notifee.createChannel({
                id: 'floxy-voice-service',
                name: 'Floxy Voice Service',
                importance: AndroidImportance.LOW,
                sound: undefined,
            });

            // Setup Voice event handlers
            Voice.onSpeechStart = this.onSpeechStart.bind(this);
            Voice.onSpeechEnd = this.onSpeechEnd.bind(this);
            Voice.onSpeechResults = this.onSpeechResults.bind(this);
            Voice.onSpeechError = this.onSpeechError.bind(this);

            console.log('✅ Voice Background Service initialized');
        } catch (error) {
            console.error('❌ Failed to initialize voice service:', error);
        }
    }

    /**
     * Start the background service
     */
    async start(): Promise<void> {
        const options: BackgroundTaskOptions = {
            taskName: 'Floxy Voice Listener',
            taskTitle: '🤖 Floxy AI Active',
            taskDesc: 'Listening for voice commands...',
            taskIcon: {
                name: 'ic_launcher',
                type: 'mipmap',
            },
            color: '#4A90E2',
            linkingURI: 'robottracker://home',
            progressBar: {
                max: 100,
                value: 0,
                indeterminate: true,
            },
        };

        await BackgroundService.start(this.backgroundTask.bind(this), options);
        console.log('🚀 Background service started');
    }

    /**
     * Stop the background service
     */
    async stop(): Promise<void> {
        try {
            if (this.isListening) {
                await Voice.stop();
                this.isListening = false;
            }
            await BackgroundService.stop();
            console.log('🛑 Background service stopped');
        } catch (error) {
            console.error('Error stopping service:', error);
        }
    }

    /**
     * Background task that runs continuously
     */
    private async backgroundTask(taskData: any): Promise<void> {
        await new Promise(async () => {
            while (BackgroundService.isRunning()) {
                try {
                    // Start listening if not already
                    if (!this.isListening && !this.isProcessing) {
                        await this.startListening();
                    }

                    // Update notification
                    await BackgroundService.updateNotification({
                        taskDesc: this.isListening
                            ? '🎤 Listening...'
                            : this.isProcessing
                                ? '🧠 Processing...'
                                : '⏸️ Standby',
                    });

                    // Wait before next cycle
                    await sleep(1000);
                } catch (error) {
                    console.error('Background task error:', error);
                    await sleep(5000); // Wait longer on error
                }
            }
        });
    }

    /**
     * Start voice recognition
     */
    private async startListening(): Promise<void> {
        try {
            console.log('🎤 Starting to listen...');
            this.isListening = true;
            await Voice.start('en-US');
        } catch (error) {
            console.error('Failed to start listening:', error);
            this.isListening = false;
            await sleep(3000); // Wait before retry
        }
    }

    /**
     * Voice event handlers
     */
    private onSpeechStart(e: any): void {
        console.log('🗣️ Speech started');
        this.isListening = true;
    }

    private onSpeechEnd(e: any): void {
        console.log('🤐 Speech ended');
        this.isListening = false;
    }

    private async onSpeechResults(e: any): Promise<void> {
        try {
            const spokenText = e.value?.[0] || '';
            console.log('👂 Heard:', spokenText);

            if (!spokenText) return;

            this.isProcessing = true;
            this.isListening = false;

            // Stop current listening
            await Voice.stop();

            // Check for wake words
            const lowerText = spokenText.toLowerCase();
            if (
                lowerText.includes('floxy') ||
                lowerText.includes('hey floxy') ||
                lowerText.includes('ok floxy') ||
                lowerText.includes('hello floxy')
            ) {
                // Process command with Gemini AI
                const command = spokenText.replace(/hey floxy|ok floxy|hello floxy|floxy/gi, '').trim();

                if (command.length > 0) {
                    const response = await geminiAI.processCommand(command);
                    await this.speak(response);

                    // Show notification
                    await this.showNotification('Command Processed', `You: ${command}\nFloxy: ${response}`);
                } else {
                    await this.speak("Yes? How can I help you?");
                }
            } else if (
                lowerText.includes('search') ||
                lowerText.includes('find') ||
                lowerText.includes('what is') ||
                lowerText.includes('who is') ||
                lowerText.includes('tell me about')
            ) {
                // Search query
                const response = await geminiAI.search(spokenText);
                await this.speak(response);
                await this.showNotification('Search Result', response);
            }

            this.isProcessing = false;

            // Resume listening after a short delay
            await sleep(2000);
            if (BackgroundService.isRunning()) {
                await this.startListening();
            }

        } catch (error) {
            console.error('Error processing speech:', error);
            this.isProcessing = false;
            this.isListening = false;
        }
    }

    private onSpeechError(e: any): void {
        console.error('🔴 Speech error:', e);
        this.isListening = false;
        this.isProcessing = false;
    }

    /**
     * Speak text using TTS
     */
    private async speak(text: string): Promise<void> {
        try {
            await Tts.stop();
            await Tts.speak(text);
            console.log('🔊 Speaking:', text);
        } catch (error) {
            console.error('TTS error:', error);
        }
    }

    /**
     * Show notification
     */
    private async showNotification(title: string, body: string): Promise<void> {
        try {
            await notifee.displayNotification({
                title,
                body,
                android: {
                    channelId: this.channelId,
                    smallIcon: 'ic_launcher',
                    color: '#4A90E2',
                    pressAction: {
                        id: 'default',
                    },
                },
            });
        } catch (error) {
            console.error('Notification error:', error);
        }
    }

    /**
     * Check if service is running
     */
    isRunning(): boolean {
        return BackgroundService.isRunning();
    }
}

// Export singleton instance
export const voiceBackgroundService = new VoiceBackgroundService();
