
import React, { useState } from 'react';
import { UserProfile, ChildAgeGroup, ParentRole, ChildProfile, ParentProfile } from '../types';
import { ChevronLeft, Activity, HeartPulse, MapPin, Heart, Shield, Users, User, Plus } from 'lucide-react';

interface OnboardingProps {
  onComplete: (profile: UserProfile) => void;
}

const steps = [
  'Welcome',
  'Your Role',
  'Your Stats',
  'Partner Stats',
  'Child Age',
  'Child Details',
  'Location'
];

// --- SUB-COMPONENTS ---

const Landing = ({ onNext }: { onNext: () => void }) => (
  <div className="flex flex-col h-full bg-[#FFD68A] p-8 overflow-y-auto hide-scrollbar animate-fade-in">
    <div className="flex-1 flex flex-col justify-center items-center text-center">
      <h1 className="text-5xl font-black text-black leading-tight mb-4">Nurture Path</h1>
      <p className="text-xl font-bold text-black/80 mb-2 italic">Having a child is not a decision taken once. It's a decision taken every day.</p>
      <p className="text-black/60 font-medium mb-8">Personalized AI guidance for your family journey.</p>
      <div className="w-full max-w-sm aspect-square relative mb-8">
         <img src="https://images.unsplash.com/photo-1596464716127-f2a82984de30?q=80&w=2070&auto=format&fit=crop" className="rounded-3xl object-cover w-full h-full border-2 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]" />
      </div>
    </div>
    <button onClick={onNext} className="bg-[#008080] text-white py-5 rounded-2xl text-xl font-bold shadow-[0_4px_0px_0px_rgba(0,0,0,0.2)] border-2 border-black hover:translate-y-1 transition-all">
      Start Journey
    </button>
  </div>
);

const AgeSelection = ({ 
  selectedGroup, 
  onSelect 
}: { 
  selectedGroup: ChildAgeGroup, 
  onSelect: (g: ChildAgeGroup) => void 
}) => (
  <div className="p-6 bg-white h-full flex flex-col animate-fade-in">
    <h2 className="text-4xl font-black text-black mb-1">Child's Age?</h2>
    <p className="text-gray-500 font-bold mb-6">Select the stage that fits best.</p>
    
    <div className="space-y-4 flex-1 overflow-y-auto pb-4 hide-scrollbar">
      {[
        { label: 'Expecting', group: ChildAgeGroup.PREGNANCY, color: 'bg-green-100', desc: 'Pregnancy period' },
        { label: 'Newborn (0-3m)', group: ChildAgeGroup.NEWBORN, color: 'bg-pink-100', desc: 'Sleep, feed, repeat' },
        { label: 'Infant (3-12m)', group: ChildAgeGroup.INFANT, color: 'bg-blue-100', desc: 'Exploration begins' },
        { label: 'Toddler (1-3y)', group: ChildAgeGroup.TODDLER, color: 'bg-orange-100', desc: 'Running around' },
        { label: 'Preschool (3-5y)', group: ChildAgeGroup.PRESCHOOL, color: 'bg-yellow-100', desc: 'Playful & Learning' },
      ].map((age) => (
        <button
          key={age.group}
          onClick={() => onSelect(age.group)}
          className={`w-full p-6 rounded-3xl border-2 border-black flex items-center justify-between text-left transition-all ${selectedGroup === age.group ? 'ring-4 ring-black scale-95' : age.color} hover:shadow-lg`}
        >
          <div>
            <h3 className="text-2xl font-black text-black">{age.label}</h3>
            <p className="text-black/60 font-bold">{age.desc}</p>
          </div>
          <div className="w-10 h-10 bg-black rounded-full flex items-center justify-center">
               <Activity className="text-white" size={20} />
          </div>
        </button>
      ))}
    </div>
  </div>
);

const RoleSelection = ({ 
  onSelect 
}: { 
  onSelect: (role: ParentRole) => void 
}) => {
  const roles = [
    { 
      role: ParentRole.MOTHER, 
      Icon: Heart,
      color: 'bg-pink-100',
      iconColor: 'text-pink-500',
      desc: "Providing care & love"
    },
    { 
      role: ParentRole.FATHER, 
      Icon: Shield,
      color: 'bg-blue-100',
      iconColor: 'text-blue-500',
      desc: "Guiding strength"
    },
    { 
      role: ParentRole.GUARDIAN, 
      Icon: Users,
      color: 'bg-purple-100',
      iconColor: 'text-purple-500',
      desc: "Support system"
    }
  ];

  return (
    <div className="p-6 bg-white h-full flex flex-col animate-fade-in">
      <h2 className="text-4xl font-black text-black mb-1">Who are you?</h2>
      <p className="text-gray-500 font-bold mb-8">We'll tailor advice to your role.</p>
      
      <div className="grid grid-cols-1 gap-4">
        {roles.map((item) => (
             <button
               key={item.role}
               onClick={() => onSelect(item.role)}
               className="p-6 rounded-3xl border-2 border-black bg-white hover:bg-gray-50 text-left flex items-center gap-6 transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none"
             >
               <div className={`w-16 h-16 rounded-2xl border-2 border-black flex items-center justify-center ${item.color}`}>
                 <item.Icon size={32} className={item.iconColor} fill="currentColor" fillOpacity={0.2} />
               </div>
               <div>
                 <span className="text-2xl font-black text-black block">{item.role}</span>
                 <span className="text-xs font-bold text-gray-500">{item.desc}</span>
               </div>
             </button>
        ))}
      </div>
    </div>
  );
};

const StatsForm = ({ 
  title, 
  data, 
  setData, 
  onNext, 
  isPartner = false, 
  onSkip 
}: { 
  title: string, 
  data: any, 
  setData: (d: any) => void, 
  onNext: () => void, 
  isPartner?: boolean,
  onSkip?: () => void
}) => (
  <div className="p-6 bg-white h-full flex flex-col animate-fade-in">
    <div className="flex-1 overflow-y-auto hide-scrollbar pb-4">
        <h2 className="text-3xl font-black text-black mb-2">{title}</h2>
        <p className="text-gray-500 font-bold mb-6">{isPartner ? "Details help with couple bonding tips." : "Helps us suggest exercises & health tips."}</p>
        
        <div className="space-y-4">
            <div className="bg-gray-50 p-4 rounded-2xl border-2 border-black">
               <label className="text-xs font-black uppercase text-gray-500 mb-1 block">Name</label>
               <input 
                 type="text" 
                 value={data.name} 
                 onChange={e => setData({...data, name: e.target.value})} 
                 className="w-full bg-transparent text-xl font-black text-black outline-none placeholder:text-gray-300" 
                 placeholder={isPartner ? "Partner Name" : "Your Name"} 
               />
            </div>
            
            <div className="grid grid-cols-3 gap-3">
               <div className="bg-gray-50 p-3 rounded-2xl border-2 border-black">
                   <label className="text-[10px] font-black uppercase text-gray-500 mb-1 block">Age</label>
                   <input type="number" value={data.age} onChange={e => setData({...data, age: Number(e.target.value)})} className="w-full bg-transparent text-lg font-black text-black outline-none" />
               </div>
               <div className="bg-gray-50 p-3 rounded-2xl border-2 border-black">
                   <label className="text-[10px] font-black uppercase text-gray-500 mb-1 block">Kg</label>
                   <input type="number" value={data.weight} onChange={e => setData({...data, weight: Number(e.target.value)})} className="w-full bg-transparent text-lg font-black text-black outline-none" />
               </div>
               <div className="bg-gray-50 p-3 rounded-2xl border-2 border-black">
                   <label className="text-[10px] font-black uppercase text-gray-500 mb-1 block">Cm</label>
                   <input type="number" value={data.height} onChange={e => setData({...data, height: Number(e.target.value)})} className="w-full bg-transparent text-lg font-black text-black outline-none" />
               </div>
            </div>

            <div>
              <label className="text-xs font-black uppercase text-gray-500 mb-2 block">Activity Level</label>
              <div className="flex gap-2">
                  {['Sedentary', 'Active', 'Athletic'].map(l => (
                      <button key={l} onClick={() => setData({...data, activity: l})} className={`flex-1 py-3 rounded-xl text-xs font-bold border-2 border-black transition-all ${data.activity === l ? 'bg-black text-white' : 'bg-white text-black'}`}>
                          {l}
                      </button>
                  ))}
              </div>
           </div>

           <div className="bg-gray-50 p-4 rounded-2xl border-2 border-black">
               <label className="text-xs font-black uppercase text-gray-500 mb-1 block">Health Conditions / Notes</label>
               <textarea value={data.conditions} onChange={e => setData({...data, conditions: e.target.value})} className="w-full bg-transparent text-sm font-bold text-black outline-none placeholder:text-gray-300 min-h-[60px]" placeholder="e.g. Back pain, Diabetes, None" />
           </div>
        </div>
    </div>
    
    <div className="mt-4 flex flex-col gap-3">
       <button onClick={onNext} className="w-full bg-[#5D5FEF] text-white py-4 rounded-2xl text-xl font-bold border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none transition-all">
          {isPartner ? 'Save Partner' : 'Next Step'}
       </button>
       {isPartner && onSkip && (
           <button onClick={onSkip} className="w-full bg-transparent text-gray-400 py-2 font-bold text-sm hover:text-black">
              Skip / Single Parent
           </button>
       )}
    </div>
  </div>
);

const ChildStatsForm = ({
  data,
  setData,
  onNext,
  onAddAnother
}: {
  data: any,
  setData: (d: any) => void,
  onNext: () => void,
  onAddAnother: () => void
}) => (
  <div className="p-6 bg-white h-full flex flex-col animate-fade-in">
    <div className="flex-1 overflow-y-auto hide-scrollbar pb-4">
        <h2 className="text-3xl font-black text-black mb-2">Child Stats</h2>
        <p className="text-gray-500 font-bold mb-6">Details for accurate nutrition & safety advice.</p>
        
        <div className="space-y-4">
            <div className="bg-pink-50 p-4 rounded-2xl border-2 border-black">
               <label className="text-xs font-black uppercase text-pink-400 mb-1 block">Child Name</label>
               <input type="text" value={data.name} onChange={e => setData({...data, name: e.target.value})} className="w-full bg-transparent text-xl font-black text-black outline-none placeholder:text-gray-300" placeholder="Little One" />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
               <div className="bg-pink-50 p-4 rounded-2xl border-2 border-black">
                   <label className="text-[10px] font-black uppercase text-pink-400 mb-1 block">Weight (kg)</label>
                   <input type="number" value={data.weight} onChange={e => setData({...data, weight: Number(e.target.value)})} className="w-full bg-transparent text-xl font-black text-black outline-none" />
               </div>
               <div className="bg-pink-50 p-4 rounded-2xl border-2 border-black">
                   <label className="text-[10px] font-black uppercase text-pink-400 mb-1 block">Height (cm)</label>
                   <input type="number" value={data.height} onChange={e => setData({...data, height: Number(e.target.value)})} className="w-full bg-transparent text-xl font-black text-black outline-none" />
               </div>
            </div>

            <div className="bg-red-50 p-4 rounded-2xl border-2 border-black">
               <div className="flex items-center gap-2 mb-1">
                  <HeartPulse size={16} className="text-red-500"/>
                  <label className="text-xs font-black uppercase text-red-500">Allergies (Crucial)</label>
               </div>
               <input type="text" value={data.allergies} onChange={e => setData({...data, allergies: e.target.value})} className="w-full bg-transparent text-lg font-bold text-black outline-none placeholder:text-gray-300" placeholder="Peanuts, Dairy, None..." />
            </div>

             <div className="bg-gray-50 p-4 rounded-2xl border-2 border-black">
               <label className="text-xs font-black uppercase text-gray-500 mb-1 block">Other Conditions</label>
               <input type="text" value={data.conditions} onChange={e => setData({...data, conditions: e.target.value})} className="w-full bg-transparent text-lg font-bold text-black outline-none placeholder:text-gray-300" placeholder="Asthma, etc." />
            </div>
        </div>
    </div>
    
    <div className="flex flex-col gap-3 mt-4">
        <button onClick={onAddAnother} className="w-full bg-white text-black py-4 rounded-2xl text-xl font-bold border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none transition-all flex items-center justify-center gap-2">
           <Plus size={20} /> Add Another Child
        </button>
        <button onClick={onNext} className="w-full bg-[#008080] text-white py-4 rounded-2xl text-xl font-bold border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none transition-all">
          Finish & Continue
        </button>
    </div>
  </div>
);

const LocationStep = ({ 
  onRequest, 
  onSkip 
}: { 
  onRequest: () => void, 
  onSkip: () => void 
}) => (
    <div className="p-6 bg-white h-full flex flex-col items-center justify-center text-center animate-fade-in">
       <div className="w-32 h-32 bg-green-100 rounded-full flex items-center justify-center border-4 border-black mb-8">
           <MapPin size={64} className="text-black" />
       </div>
       <h2 className="text-3xl font-black text-black mb-4">Local Events?</h2>
       <p className="text-gray-500 font-bold mb-12">Enable location to find parenting workshops, parks, and doctors near you.</p>
       
       <button onClick={onRequest} className="w-full bg-[#008080] text-white py-5 rounded-2xl text-xl font-bold border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:translate-y-1 hover:shadow-none transition-all mb-4">
          Enable Location
       </button>
       <button onClick={onSkip} className="text-gray-400 font-bold">Skip for now</button>
    </div>
);

const Onboarding: React.FC<OnboardingProps> = ({ onComplete }) => {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  // State
  const [addedChildren, setAddedChildren] = useState<ChildProfile[]>([]);

  // Current child being edited
  const [childAgeGroup, setChildAgeGroup] = useState<ChildAgeGroup>(ChildAgeGroup.TODDLER);
  const [childData, setChildData] = useState({
    name: '',
    weight: 12,
    height: 85,
    activity: 'High',
    allergies: '',
    conditions: ''
  });
  
  const [parentData, setParentData] = useState({
    name: '',
    role: ParentRole.MOTHER,
    age: 30,
    weight: 65,
    height: 165,
    activity: 'Moderate',
    conditions: '',
  });

  const [hasPartner, setHasPartner] = useState(false);
  const [partnerData, setPartnerData] = useState({
    name: '',
    role: ParentRole.FATHER,
    age: 32,
    weight: 80,
    height: 180,
    activity: 'Moderate',
    conditions: '',
  });

  const next = () => setCurrentStepIndex(p => p + 1);
  const back = () => setCurrentStepIndex(p => p - 1);

  const skipPartner = () => {
    setHasPartner(false);
    next();
  };

  const createChildObject = (): ChildProfile => ({
    id: Date.now().toString(),
    name: childData.name || 'Little One',
    ageGroup: childAgeGroup,
    ageYears: 2, // approximation
    weightKg: childData.weight,
    heightCm: childData.height,
    activityLevel: childData.activity as any,
    allergies: childData.allergies,
    conditions: childData.conditions,
    gender: 'Neutral',
    needs: []
  });

  const handleAddAnotherChild = () => {
      // Save current child
      const newChild = createChildObject();
      setAddedChildren(prev => [...prev, newChild]);
      
      // Reset form
      setChildData({
          name: '',
          weight: 12,
          height: 85,
          activity: 'High',
          allergies: '',
          conditions: ''
      });
      // Go back to age selection (Step 4)
      setCurrentStepIndex(4);
  };

  const finish = (loc?: { lat: number, lng: number }) => {
    // Save the last child currently in form
    const currentChild = createChildObject();
    const allChildren = [...addedChildren, currentChild];

    const primaryParent: ParentProfile = {
      name: parentData.name || 'You',
      role: parentData.role,
      age: parentData.age,
      weightKg: parentData.weight,
      heightCm: parentData.height,
      activityLevel: parentData.activity as any,
      conditions: parentData.conditions,
      concerns: []
    };

    const secondaryParent: ParentProfile | undefined = hasPartner ? {
      name: partnerData.name || 'Partner',
      role: partnerData.role,
      age: parentData.age, // Fallback for secondary partner age if logic requires it
      weightKg: partnerData.weight,
      heightCm: partnerData.height,
      activityLevel: partnerData.activity as any,
      conditions: partnerData.conditions,
      concerns: []
    } : undefined;

    onComplete({
      children: allChildren,
      parent: primaryParent,
      secondaryParent: secondaryParent,
      isFirstTimeParent: true,
      streak: 0,
      lastActiveDate: new Date().toISOString(),
      location: loc,
      memories: [],
      voiceLogs: []
    });
  };

  const requestLocation = () => {
     if (navigator.geolocation) {
         navigator.geolocation.getCurrentPosition(
             (position) => {
                 finish({ lat: position.coords.latitude, lng: position.coords.longitude });
             },
             (error) => {
                 console.log("Loc error", error);
                 finish(); 
             }
         );
     } else {
         finish();
     }
  }

  const renderStep = () => {
    switch(currentStepIndex) {
        case 0: return <Landing onNext={next} />;
        case 1: return <RoleSelection onSelect={(r) => {
            setParentData({...parentData, role: r});
            if(r === ParentRole.MOTHER) setPartnerData({...partnerData, role: ParentRole.FATHER});
            else if (r === ParentRole.FATHER) setParentData({...parentData, role: ParentRole.MOTHER});
            next();
        }} />;
        case 2: return <StatsForm title="Your Stats" data={parentData} setData={setParentData} onNext={next} />;
        case 3: return <StatsForm title="Partner Stats" data={partnerData} setData={setPartnerData} onNext={() => { setHasPartner(true); next(); }} isPartner onSkip={skipPartner} />;
        case 4: return <AgeSelection selectedGroup={childAgeGroup} onSelect={(g) => { setChildAgeGroup(g); next(); }} />;
        case 5: return <ChildStatsForm data={childData} setData={setChildData} onNext={next} onAddAnother={handleAddAnotherChild} />;
        case 6: return <LocationStep onRequest={requestLocation} onSkip={() => finish()} />;
        default: return <Landing onNext={next} />;
    }
  };

  return (
    <div className="h-screen w-full max-w-md mx-auto shadow-2xl relative bg-white overflow-hidden">
      {/* Header with back button */}
      {currentStepIndex > 0 && (
          <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center z-10 bg-white/80 backdrop-blur-sm">
             <button onClick={back} className="w-10 h-10 flex items-center justify-center rounded-full border-2 border-black hover:bg-gray-100 transition-colors">
                 <ChevronLeft size={24} className="text-black" />
             </button>
             <div className="flex gap-1">
                 {steps.map((_, i) => (
                     <div key={i} className={`h-2 rounded-full transition-all duration-300 ${i === currentStepIndex ? 'w-8 bg-black' : 'w-2 bg-gray-200'}`} />
                 ))}
             </div>
          </div>
      )}
      
      <div className={`h-full pt-${currentStepIndex > 0 ? '20' : '0'}`}>
          {renderStep()}
      </div>
    </div>
  );
};

export default Onboarding;
