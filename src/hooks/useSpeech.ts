import { useState, useRef, useCallback } from 'react';
import { ALL_LANGUAGES } from '../translations';

export function useSpeech(languageCode: string) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  const bcp47 = ALL_LANGUAGES.find((l) => l.code === languageCode)?.bcp47 || 'en-IN';

  const startListening = useCallback(
    (onResult: (transcript: string) => void) => {
      setSpeechError(null);
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (!SpeechRecognition) {
        setSpeechError('Voice recognition is not supported in this browser. Please type your query or try Chrome/Edge.');
        return;
      }

      try {
        const recognition = new SpeechRecognition();
        recognition.lang = bcp47;
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => setIsListening(true);
        recognition.onend = () => setIsListening(false);
        recognition.onerror = (event: any) => {
          setIsListening(false);
          if (event.error !== 'no-speech') {
            setSpeechError(`Microphone status: ${event.error}`);
          }
        };
        recognition.onresult = (event: any) => {
          const text = event.results?.[0]?.[0]?.transcript;
          if (text) onResult(text);
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        setIsListening(false);
        setSpeechError('Unable to access microphone.');
      }
    },
    [bcp47]
  );

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!('speechSynthesis' in window)) {
        setSpeechError('Text-to-speech is not supported in this browser.');
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text.replace(/[*•#]/g, ''));
      utterance.lang = bcp47;
      utterance.rate = 0.96;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    },
    [bcp47]
  );

  const stopSpeaking = useCallback(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  }, []);

  return {
    isListening,
    isSpeaking,
    speechError,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    bcp47,
  };
}
