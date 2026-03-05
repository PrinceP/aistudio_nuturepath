import React from 'react';

const ParentChildGraphic: React.FC<{ className?: string }> = ({ className }) => {
  return (
    <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <circle cx="100" cy="100" r="98" fill="#FDF4E8" stroke="#FDEED8" strokeWidth="2"/>
      
      {/* Abstract Parent Figure */}
      <path 
        d="M60 180 C60 130 80 100 100 80 C120 60 140 70 140 90 C140 110 120 120 110 130" 
        stroke="#2D4F44" 
        strokeWidth="6" 
        strokeLinecap="round"
      />
      <circle cx="130" cy="70" r="15" fill="#C8553D" />
      
      {/* Abstract Child/Baby Figure nested */}
      <path 
        d="M100 180 C90 150 90 140 100 130 C110 120 120 130 120 140" 
        stroke="#E69F54" 
        strokeWidth="5" 
        strokeLinecap="round"
      />
      <circle cx="105" cy="125" r="10" fill="#E69F54" />

      {/* Heart / Love Element */}
      <path 
        d="M150 50 C150 50 160 40 170 50 C180 60 170 70 160 80 C150 70 140 60 150 50 Z" 
        fill="#C8553D" 
        opacity="0.8"
      />
      
      {/* Decorative Leaves */}
      <path d="M40 150 Q20 120 45 100" stroke="#8DA399" strokeWidth="3" strokeLinecap="round"/>
      <path d="M45 100 Q60 90 50 80" stroke="#8DA399" strokeWidth="3" strokeLinecap="round"/>
      <circle cx="40" cy="90" r="3" fill="#C8553D" />

    </svg>
  );
};

export default ParentChildGraphic;