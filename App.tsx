import React, { useState, useEffect } from 'react';
import Onboarding from './components/Onboarding';
import Dashboard from './components/Dashboard';
import { UserProfile, ActionPlan } from './types';
import { generateParentingPlan } from './services/geminiService';

const App: React.FC = () => {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [actionPlan, setActionPlan] = useState<ActionPlan | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedTaskIds, setCompletedTaskIds] = useState<string[]>([]);

  useEffect(() => {
    const init = async () => {
        const savedProfile = localStorage.getItem('nurture_user_profile');
        const savedPlan = localStorage.getItem('nurture_action_plan');
        const savedCompleted = localStorage.getItem('nurture_completed_items');
        
        if (savedProfile) {
            const parsedProfile: UserProfile = JSON.parse(savedProfile);
            // Initialize missing fields for legacy users
            if (!parsedProfile.memories) parsedProfile.memories = [];
            if (!parsedProfile.activityHistory) parsedProfile.activityHistory = [];
            setUserProfile(parsedProfile);

            if (savedPlan) {
                const parsedPlan: ActionPlan = JSON.parse(savedPlan);
                const planDate = new Date(parsedPlan.createdAt || 0);
                const today = new Date();
                
                const isSameDay = planDate.getDate() === today.getDate() && 
                                  planDate.getMonth() === today.getMonth() && 
                                  planDate.getFullYear() === today.getFullYear();

                if (isSameDay) {
                    setActionPlan(parsedPlan);
                    if (savedCompleted) setCompletedTaskIds(JSON.parse(savedCompleted));
                } else {
                    console.log("New day detected, regenerating plan...");
                    await generateAndSavePlan(parsedProfile);
                    setCompletedTaskIds([]);
                    localStorage.setItem('nurture_completed_items', JSON.stringify([]));
                }
            } else {
                await generateAndSavePlan(parsedProfile);
            }
        }
    };
    init();
  }, []);

  const generateAndSavePlan = async (profile: UserProfile) => {
    setIsLoading(true);
    setError(null);
    try {
      const plan = await generateParentingPlan(profile);
      setActionPlan(plan);
      localStorage.setItem('nurture_action_plan', JSON.stringify(plan));
    } catch (err) {
      console.error(err);
      setError("Failed to refresh daily plan.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleOnboardingComplete = async (profile: UserProfile) => {
    profile.memories = [];
    profile.activityHistory = [];
    setUserProfile(profile);
    localStorage.setItem('nurture_user_profile', JSON.stringify(profile));
    await generateAndSavePlan(profile);
  };

  const handleTaskComplete = (taskId: string) => {
      if (!userProfile) return;
      if (completedTaskIds.includes(taskId)) return;

      const newCompleted = [...completedTaskIds, taskId];
      setCompletedTaskIds(newCompleted);
      localStorage.setItem('nurture_completed_items', JSON.stringify(newCompleted));

      const today = new Date();
      const todayString = today.toISOString().split('T')[0];
      const lastActive = new Date(userProfile.lastActiveDate);
      
      const isSameDay = lastActive.getDate() === today.getDate() && 
                        lastActive.getMonth() === today.getMonth() && 
                        lastActive.getFullYear() === today.getFullYear();
      
      let updatedProfile = { ...userProfile };
      let changed = false;

      // Update Streak if it's the first activity of a new day
      if (!isSameDay) {
          updatedProfile.streak = userProfile.streak + 1;
          updatedProfile.lastActiveDate = today.toISOString();
          changed = true;
      }

      // Record in activity history if not already there
      const history = userProfile.activityHistory || [];
      if (!history.includes(todayString)) {
          updatedProfile.activityHistory = [...history, todayString];
          changed = true;
      }

      if (changed) {
          setUserProfile(updatedProfile);
          localStorage.setItem('nurture_user_profile', JSON.stringify(updatedProfile));
      }
  };

  const updateUser = (u: UserProfile) => {
    setUserProfile(u);
    localStorage.setItem('nurture_user_profile', JSON.stringify(u));
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FFD68A] p-6 text-center">
        <div className="w-24 h-24 border-4 border-black border-t-transparent rounded-full animate-spin mb-6"></div>
        <h2 className="text-3xl font-black text-black">Creating today's plan...</h2>
        <p className="text-black/60 mt-2 font-bold italic">Consulting the parenting experts</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-red-50 p-6 text-center">
        <h2 className="text-xl font-bold text-red-600 mb-2">Connection Error</h2>
        <p className="text-gray-600 mb-6">{error}</p>
        <button onClick={() => window.location.reload()} className="bg-black text-white px-8 py-4 rounded-2xl">Retry</button>
      </div>
    );
  }

  if (!userProfile || !actionPlan) {
    return <Onboarding onComplete={handleOnboardingComplete} />;
  }

  return (
    <Dashboard 
        user={userProfile} 
        plan={actionPlan} 
        onUpdateUser={updateUser}
        completedTaskIds={completedTaskIds}
        onTaskComplete={handleTaskComplete}
    />
  );
};

export default App;