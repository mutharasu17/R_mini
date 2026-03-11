import { GoogleGenerativeAI } from '@google/generative-ai';

// Safe import of API key
let GOOGLE_AI_API_KEY = '';
try {
    const envModule = require('@env');
    GOOGLE_AI_API_KEY = envModule.GOOGLE_AI_API_KEY || '';
} catch (e) {
    console.log('⚠️ .env file not found, AI features will use fallback mode');
}

class GeminiAIService {
    private genAI: any;
    private model: any;
    private conversationHistory: any[] = [];
    private isAvailable: boolean = false;

    constructor() {
        if (!GOOGLE_AI_API_KEY) {
            console.log('⚠️ Google AI API key not configured. Using fallback responses.');
            this.isAvailable = false;
            return;
        }

        try {
            this.genAI = new GoogleGenerativeAI(GOOGLE_AI_API_KEY);

            // Use latest Gemini model for best performance
            this.model = this.genAI.getGenerativeModel({
                model: 'gemini-1.5-flash',  // Fast and capable
                generationConfig: {
                    temperature: 0.8,
                    topK: 40,
                    topP: 0.95,
                    maxOutputTokens: 100,  // Quick responses
                },
            });
            this.isAvailable = true;
            console.log('✅ Gemini 1.5 Flash AI initialized - Ultra-fast mode!');
        } catch (error) {
            console.log('⚠️ Failed to initialize Gemini AI:', error);
            this.isAvailable = false;
        }
    }

    /**
     * Process voice command and get AI response
     */
    async processCommand(userInput: string): Promise<string> {
        // Use fallback if AI not available
        if (!this.isAvailable) {
            return this.getFallbackResponse(userInput);
        }

        try {
            console.log('🤖 Processing command:', userInput);

            // Build context-aware prompt
            const prompt = this.buildPrompt(userInput);

            // Get AI response
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const text = response.text();

            console.log('✅ AI Response:', text);
            return text;

        } catch (error) {
            console.error('❌ Gemini API Error:', error);
            return this.getFallbackResponse(userInput);
        }
    }

    /**
     * Search the web using Gemini's knowledge
     */
    async search(query: string): Promise<string> {
        if (!this.isAvailable) {
            return "I'm not configured for search right now.";
        }

        try {
            const searchPrompt = `Answer this briefly in 1-2 sentences: "${query}"`;

            const result = await this.model.generateContent(searchPrompt);
            const response = await result.response;
            return response.text();

        } catch (error) {
            console.error('Search error:', error);
            return "I'm having trouble searching right now.";
        }
    }

    /**
     * Build context-aware prompt with personality
     */
    private buildPrompt(userInput: string): string {
        const systemContext = `You are Floxy, a friendly AI assistant. Answer in 1-2 short sentences for voice.

User: "${userInput}"

Reply:`;

        return systemContext;
    }

    /**
     * Fallback responses when API fails
     */
    private getFallbackResponse(input: string): string {
        const lowerInput = input.toLowerCase();

        if (lowerInput.includes('hello') || lowerInput.includes('hi')) {
            return "Hello! I'm Floxy, your AI assistant. How can I help you?";
        }
        if (lowerInput.includes('time')) {
            return `The current time is ${new Date().toLocaleTimeString()}.`;
        }
        if (lowerInput.includes('date')) {
            return `Today is ${new Date().toLocaleDateString()}.`;
        }
        if (lowerInput.includes('weather')) {
            return "I don't have access to weather data right now, but you can check your weather app.";
        }
        if (lowerInput.includes('who are you')) {
            return "I'm Floxy, your personal AI assistant with face recognition and voice capabilities.";
        }
        if (lowerInput.includes('joke')) {
            return "Why did the robot go to school? To improve its AI-Q!";
        }
        if (lowerInput.includes('thank')) {
            return "You're welcome! I'm always here to help.";
        }

        return "I heard you, but I'm having trouble processing that right now. Could you try again?";
    }

    /**
     * Clear conversation history
     */
    clearHistory(): void {
        this.conversationHistory = [];
        console.log('🗑️ Conversation history cleared');
    }

    /**
     * Get conversation history
     */
    getHistory(): any[] {
        return this.conversationHistory;
    }

    /**
     * Check if AI is available
     */
    checkAvailability(): boolean {
        return this.isAvailable;
    }
}

// Export singleton instance
export const geminiAI = new GeminiAIService();
