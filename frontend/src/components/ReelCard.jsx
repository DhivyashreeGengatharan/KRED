import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, TrendingUp, HelpCircle } from 'lucide-react';
import GlassCard from './GlassCard';

const ReelCard = ({ reels = [] }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [swipeDirection, setSwipeDirection] = useState(''); // 'left', 'right', or ''

  if (reels.length === 0) {
    return (
      <GlassCard className="flex flex-col items-center justify-center p-8 text-center min-h-[300px]">
        <HelpCircle className="w-12 h-12 text-slate-500 mb-3" />
        <h3 className="text-lg font-semibold text-white">No Reels Available</h3>
        <p className="text-slate-400 text-sm mt-1">Add some expenses to generate personalized AI Reels.</p>
      </GlassCard>
    );
  }

  const handleNext = () => {
    setSwipeDirection('left');
    setTimeout(() => {
      setCurrentIndex((prev) => (prev === reels.length - 1 ? 0 : prev + 1));
      setSwipeDirection('');
    }, 250);
  };

  const handlePrev = () => {
    setSwipeDirection('right');
    setTimeout(() => {
      setCurrentIndex((prev) => (prev === 0 ? reels.length - 1 : prev - 1));
      setSwipeDirection('');
    }, 250);
  };

  const currentReel = reels[currentIndex];

  // Helper to resolve BG color
  const bgGradient = currentReel.bgColor || 'from-navy-800 to-navy-900';

  return (
    <div className="relative w-full max-w-md mx-auto">
      {/* Reel Card Container */}
      <div 
        className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${bgGradient} border border-white/10 shadow-glass p-6 md:p-8 min-h-[360px] flex flex-col justify-between transition-all duration-300 ${
          swipeDirection === 'left' 
            ? 'reel-swipe-left' 
            : swipeDirection === 'right' 
            ? 'reel-swipe-right' 
            : 'transform scale-100 opacity-100'
        }`}
      >
        
        {/* Card Header */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-gold-400 bg-black/30 px-2.5 py-1 rounded-full flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 fill-gold-400/20" /> KRED REELS
            </span>
            <span className="text-xs text-slate-400 font-medium">
              {currentIndex + 1} / {reels.length}
            </span>
          </div>

          <h2 className="text-2xl font-extrabold text-white leading-tight mb-2">
            {currentReel.title}
          </h2>
          
          <div className="text-3xl font-black text-gold-400 my-4 tracking-tight drop-shadow-md">
            {currentReel.metric}
          </div>

          <p className="text-slate-200 text-sm md:text-base leading-relaxed mb-4">
            {currentReel.description}
          </p>
        </div>

        {/* Compound Opportunity Cost / Suggestion section */}
        <div className="mt-auto border-t border-white/10 pt-4">
          <div className="flex items-start gap-2.5 bg-black/25 rounded-2xl p-3 border border-white/5 mb-3">
            <TrendingUp className="w-5 h-5 text-gold-500 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-bold text-gold-400 uppercase tracking-wider">Opportunity Cost</h4>
              <p className="text-xs text-slate-300 leading-normal mt-0.5">
                {currentReel.opportunityCost}
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-400 italic">
            💡 <span className="font-semibold text-slate-300">Suggestion:</span> {currentReel.suggestion}
          </p>
        </div>

      </div>

      {/* Navigation Buttons */}
      <div className="flex justify-between items-center mt-4 px-2">
        <button
          onClick={handlePrev}
          className="p-2.5 rounded-full bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:bg-white/10 hover:border-gold-500/30 transition-all active:scale-95"
          aria-label="Previous Reel"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        {/* Carousel indicators */}
        <div className="flex space-x-1.5">
          {reels.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentIndex(idx)}
              className={`h-1.5 rounded-full transition-all duration-200 ${
                idx === currentIndex ? 'w-5 bg-gold-500' : 'w-1.5 bg-white/20 hover:bg-white/40'
              }`}
            />
          ))}
        </div>

        <button
          onClick={handleNext}
          className="p-2.5 rounded-full bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:bg-white/10 hover:border-gold-500/30 transition-all active:scale-95"
          aria-label="Next Reel"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

    </div>
  );
};

export default ReelCard;
