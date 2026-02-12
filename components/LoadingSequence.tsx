import React, { useState, useEffect } from 'react';
import { Loader2, Sparkles, CheckCircle2, Wand2 } from 'lucide-react';

interface LoadingSequenceProps {
  onComplete: () => void;
}

const STEPS = [
  { text: "Reading product details...", icon: Loader2 },
  { text: "Dreaming up concepts...", icon: Wand2 },
  { text: "Applying brand aesthetics...", icon: Sparkles },
  { text: "Final polish...", icon: CheckCircle2 },
];

const LoadingSequence: React.FC<LoadingSequenceProps> = ({ onComplete }) => {
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentStep((prev) => {
        if (prev >= STEPS.length - 1) {
          clearInterval(interval);
          setTimeout(onComplete, 800); 
          return prev;
        }
        return prev + 1;
      });
    }, 1200); 

    return () => clearInterval(interval);
  }, [onComplete]);

  const CurrentIcon = STEPS[currentStep]?.icon || CheckCircle2;

  return (
    <div className="flex flex-col items-center justify-center h-80 w-full bg-white rounded-2xl border border-gray-100 shadow-sm p-10 relative overflow-hidden">
      
      <div className="relative mb-8">
        <div className="bg-gray-50 p-4 rounded-xl relative z-10 border border-gray-100">
            <CurrentIcon className="w-8 h-8 text-emerald-600 animate-spin-slow" />
        </div>
      </div>
      
      <h3 className="text-lg font-medium text-gray-900 animate-fade-in tracking-tight">
        {STEPS[currentStep]?.text || "Ready!"}
      </h3>
      
      <div className="mt-8 w-48 h-1 bg-gray-100 rounded-full overflow-hidden">
        <div 
          className="h-full bg-emerald-500 transition-all duration-1000 ease-in-out"
          style={{ width: `${((currentStep + 1) / STEPS.length) * 100}%` }}
        />
      </div>
      
      <p className="mt-6 text-xs text-gray-400 font-medium font-mono">
        PROCESSING
      </p>
    </div>
  );
};

export default LoadingSequence;