import React from 'react';

const GlassCard = ({ children, className = '', glow = false, onClick }) => {
  return (
    <div 
      onClick={onClick}
      className={`glass-panel ${glow ? 'glass-panel-glow border-gradient-gold border-gradient-gold-hover' : 'border border-white/10'} p-6 transition-all duration-300 ${onClick ? 'cursor-pointer hover:translate-y-[-2px]' : ''} ${className}`}
    >
      {children}
    </div>
  );
};

export default GlassCard;
