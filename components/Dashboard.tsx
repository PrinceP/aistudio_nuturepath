
import React, { useState, useEffect, useRef } from 'react';
import { UserProfile, ActionPlan, VoiceLog, AdviceItem, Memory } from '../types';
import { Home, Mic, Image as ImageIcon, CheckCircle, Clock, Flame, Play, ShieldAlert, Film, MapPin, StopCircle, Volume2, X, Plus, Camera, ExternalLink, MessageSquare, Heart, User, ChevronLeft, ChevronRight } from 'lucide-react';
import { analyzeMedia, animatePhotoWithVeo, decodeAudioData, base64ToArrayBuffer, createMemoryFromPhotos, generateConversationSummary } from '../services/geminiService';
import { GoogleGenAI, LiveServerMessage, Modality, Blob as GenAIBlob } from '@google/genai';

// Manual encode/decode implementation as per @google/genai guidelines
function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

interface DashboardProps {
  user: UserProfile;
  plan: ActionPlan;
  onUpdateUser: (u: UserProfile) => void;
  completedTaskIds: string[];
  onTaskComplete: (id: string) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ user, plan, onUpdateUser, completedTaskIds, onTaskComplete }) => {
  const [activeTab, setActiveTab] = useState(0);
  const [selectedTask, setSelectedTask] = useState<{ item: AdviceItem, id: string, type: 'babyProofing' | 'roadmap' | 'childFocus' | 'parentFocus' | 'partnerFocus' } | null>(null);
  const [selectedMemory, setSelectedMemory] = useState<Memory | null>(null);
  const [selectedVoiceLog, setSelectedVoiceLog] = useState<VoiceLog | null>(null);
  const [showCalendar, setShowCalendar] = useState(false);

  // Voice/Live API State
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [liveVolume, setLiveVolume] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [processingSummary, setProcessingSummary] = useState(false);

  const audioContextRef = useRef<AudioContext | null>(null);
  const liveSessionRef = useRef<any>(null); // To store session object
  const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const transcriptBufferRef = useRef<string>("");

  // Media State
  const [selectedImages, setSelectedImages] = useState<string[]>([]); // Base64 strings
  const [analyzing, setAnalyzing] = useState(false);

  // Calendar State
  const [calendarDate, setCalendarDate] = useState(new Date());

  // Check if any modal is open to hide navigation
  const isModalOpen = !!selectedTask || !!selectedMemory || !!selectedVoiceLog || showCalendar;

  // --- LIVE API HANDLERS ---
  const startLiveSession = async () => {
    try {
      setIsLiveActive(true);
      transcriptBufferRef.current = "";
      setTranscript("");
      
      // Init Audio Contexts
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      nextStartTimeRef.current = 0;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Initialize ai instance right before connect as per guidelines
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
            onopen: () => {
                console.log("Live Session Opened");
                setIsLiveConnected(true);
                
                // Setup Input Stream
                if (!audioContextRef.current) return;
                const source = audioContextRef.current.createMediaStreamSource(stream);
                inputSourceRef.current = source;
                
                const processor = audioContextRef.current.createScriptProcessor(4096, 1, 1);
                processorRef.current = processor;
                
                processor.onaudioprocess = (e) => {
                    const inputData = e.inputBuffer.getChannelData(0);
                    const l = inputData.length;
                    const int16 = new Int16Array(l);
                    for (let i = 0; i < l; i++) {
                        int16[i] = inputData[i] * 32768;
                    }
                    
                    const pcmBlob: GenAIBlob = {
                        mimeType: 'audio/pcm;rate=16000',
                        data: encode(new Uint8Array(int16.buffer))
                    };

                    sessionPromise.then((session: any) => {
                        session.sendRealtimeInput({
                            media: pcmBlob
                        });
                    });
                    
                    let sum = 0;
                    for(let i=0; i<inputData.length; i++) sum += inputData[i] * inputData[i];
                    setLiveVolume(Math.sqrt(sum/inputData.length) * 5);
                };
                
                source.connect(processor);
                processor.connect(audioContextRef.current.destination);
            },
            onmessage: async (msg: LiveServerMessage) => {
                if (msg.serverContent?.modelTurn?.parts) {
                    for(const part of msg.serverContent.modelTurn.parts) {
                        if (part.text) {
                            transcriptBufferRef.current += "AI: " + part.text + "\n";
                        }
                    }
                }
                
                const base64Audio = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                if (base64Audio && outputAudioContextRef.current) {
                   const audioData = decode(base64Audio);
                   const audioBuffer = await decodeAudioData(audioData, outputAudioContextRef.current, 24000, 1);
                   
                   const source = outputAudioContextRef.current.createBufferSource();
                   source.buffer = audioBuffer;
                   source.connect(outputAudioContextRef.current.destination);
                   
                   const ctxTime = outputAudioContextRef.current.currentTime;
                   const startTime = Math.max(nextStartTimeRef.current, ctxTime);
                   source.start(startTime);
                   nextStartTimeRef.current = startTime + audioBuffer.duration;
                }
            },
            onclose: () => {
                console.log("Live Session Closed");
                setIsLiveConnected(false);
                setIsLiveActive(false);
            },
            onerror: (err) => {
                console.error("Live Error", err);
                stopLiveSession();
            }
        },
        config: {
            responseModalities: [Modality.AUDIO],
            systemInstruction: `You are "NurtureBot", a supportive, warm, and highly knowledgeable parenting assistant. 
            Speak briefly and encouragingly. Use the user's name: ${user.parent.name}. 
            Ask how they are feeling or if they need advice on ${user.children.map(c => c.name).join(' or ')}.`,
            speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
            }
        }
      });
      
      liveSessionRef.current = sessionPromise;

    } catch (e) {
      console.error("Failed to start live session", e);
      setIsLiveActive(false);
    }
  };

  const stopLiveSession = async () => {
    if (processorRef.current) {
        processorRef.current.disconnect();
        processorRef.current = null;
    }
    if (inputSourceRef.current) {
        inputSourceRef.current.disconnect();
        inputSourceRef.current = null;
    }
    if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
    }

    setProcessingSummary(true);
    try {
        const summary = await generateConversationSummary(transcriptBufferRef.current || "The user had a voice session.");
        const updatedLogs = [summary, ...(user.voiceLogs || [])];
        onUpdateUser({ ...user, voiceLogs: updatedLogs });
        alert("Conversation summarized to 'State of Mind' on Home Screen!");
    } catch(e) {
        console.error("Failed to summarize", e);
    } finally {
        setProcessingSummary(false);
        setIsLiveActive(false);
        setIsLiveConnected(false);
        setActiveTab(0); // Go to Home
    }
  };

  // --- MEDIA HANDLERS ---
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
        const files = Array.from(e.target.files);
        const promises = files.map(file => {
            return new Promise<string>((resolve) => {
                const reader = new FileReader();
                reader.onload = (evt) => resolve((evt.target?.result as string).split(',')[1]);
                reader.readAsDataURL(file);
            });
        });
        
        const base64s = await Promise.all(promises);
        setSelectedImages(prev => [...prev, ...base64s]);
    }
  };

  const handleCreateMemory = async () => {
      if (selectedImages.length === 0) return;
      setAnalyzing(true);
      
      try {
          const result = await createMemoryFromPhotos(selectedImages);
          const newMemory: Memory = {
              id: Date.now().toString(),
              date: new Date().toISOString(),
              title: result.title,
              description: result.description,
              thumbnail: selectedImages[0], 
              photos: selectedImages,
              safetyNote: result.safetyNote
          };
          
          const updatedMemories = [newMemory, ...(user.memories || [])];
          onUpdateUser({ ...user, memories: updatedMemories });
          
          setSelectedImages([]);
          alert("Memory Saved to your Journal!");
          setActiveTab(0); 
      } catch (e) {
          alert("Failed to create memory. Please try again.");
      } finally {
          setAnalyzing(false);
      }
  };

  // --- CALENDAR LOGIC ---
  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return { firstDay, daysInMonth };
  };

  const { firstDay, daysInMonth } = getDaysInMonth(calendarDate);
  const monthName = calendarDate.toLocaleString('default', { month: 'long' });
  const yearName = calendarDate.getFullYear();

  const activityHistory = user.activityHistory || [];

  const changeMonth = (offset: number) => {
    setCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() + offset, 1));
  };

  // --- RENDERERS ---

  const CalendarModal = () => {
      if (!showCalendar) return null;
      return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
              <div className="bg-white rounded-[40px] w-full max-w-sm border-4 border-black shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
                  <div className="p-6 bg-orange-100 border-b-2 border-black flex justify-between items-center">
                      <div>
                          <h3 className="text-2xl font-black text-black leading-tight">Streak Journey</h3>
                          <p className="text-xs font-black text-orange-600 uppercase tracking-widest">{monthName} {yearName}</p>
                      </div>
                      <div className="flex gap-2">
                          <button onClick={() => changeMonth(-1)} className="p-2 bg-white border-2 border-black rounded-xl hover:bg-gray-100 transition-colors text-black">
                              <ChevronLeft size={20} />
                          </button>
                          <button onClick={() => changeMonth(1)} className="p-2 bg-white border-2 border-black rounded-xl hover:bg-gray-100 transition-colors text-black">
                              <ChevronRight size={20} />
                          </button>
                      </div>
                  </div>
                  <div className="p-6">
                      <div className="grid grid-cols-7 gap-2 mb-4">
                          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => (
                              <div key={d} className="text-center text-[10px] font-black text-gray-400">{d}</div>
                          ))}
                          {Array.from({ length: firstDay }).map((_, i) => (
                              <div key={`empty-${i}`} />
                          ))}
                          {Array.from({ length: daysInMonth }).map((_, i) => {
                              const day = i + 1;
                              const dateStr = `${yearName}-${String(calendarDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                              const isActive = activityHistory.includes(dateStr);
                              return (
                                  <div 
                                      key={day} 
                                      className={`aspect-square flex items-center justify-center rounded-full border-2 text-sm font-black transition-all ${isActive ? 'bg-orange-500 border-black text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]' : 'border-transparent text-gray-400'}`}
                                  >
                                      {day}
                                  </div>
                              );
                          })}
                      </div>
                      
                      <div className="bg-orange-50 rounded-2xl p-4 border-2 border-black flex items-center gap-4 mb-6">
                          <div className="w-12 h-12 bg-white rounded-xl border-2 border-black flex items-center justify-center shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
                              <Flame size={24} className="text-orange-500 fill-orange-500" />
                          </div>
                          <div>
                              <p className="text-sm font-black text-black">{user.streak} Day Best</p>
                              <p className="text-[10px] font-bold text-gray-500">Your parenting consistency is growing!</p>
                          </div>
                      </div>

                      <button onClick={() => setShowCalendar(false)} className="w-full py-4 font-bold border-2 border-black rounded-xl bg-gray-100 text-black hover:bg-gray-200">
                          Close
                      </button>
                  </div>
              </div>
          </div>
      );
  };

  const TaskModal = () => {
      if (!selectedTask) return null;
      const { item, id, type } = selectedTask;
      const isDone = completedTaskIds.includes(id);

      let headerColor = 'bg-yellow-100';
      if (isDone) headerColor = 'bg-green-100';
      else if (type === 'childFocus') headerColor = 'bg-pink-100';
      else if (type === 'parentFocus') headerColor = 'bg-blue-100';
      else if (type === 'partnerFocus') headerColor = 'bg-purple-100';

      return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
              <div className="bg-white rounded-[32px] w-full max-w-sm border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
                  <div className={`p-6 ${headerColor} border-b-2 border-black`}>
                      <h3 className="text-2xl font-black text-black leading-tight">{item.title}</h3>
                      <span className="inline-block mt-2 px-3 py-1 bg-white border-2 border-black rounded-full text-xs font-black uppercase tracking-wider">{item.category}</span>
                  </div>
                  <div className="p-6">
                      <p className="font-bold text-gray-700 text-lg mb-6">{item.description}</p>
                      
                      {item.checklist && item.checklist.length > 0 && (
                          <div className="bg-gray-50 rounded-2xl p-4 border-2 border-black mb-6">
                              <h4 className="font-black text-sm uppercase text-gray-400 mb-2">Details</h4>
                              <ul className="list-disc ml-4 space-y-1">
                                  {item.checklist.map((c, i) => (
                                      <li key={i} className="text-sm font-bold text-black">{c}</li>
                                  ))}
                              </ul>
                          </div>
                      )}

                      <div className="flex gap-3">
                          <button onClick={() => setSelectedTask(null)} className="flex-1 py-4 font-bold border-2 border-black rounded-xl text-black hover:bg-gray-100">
                              Close
                          </button>
                          {!isDone ? (
                              <button 
                                onClick={() => {
                                    onTaskComplete(id);
                                    setSelectedTask(null);
                                }}
                                className="flex-1 py-4 font-bold border-2 border-black rounded-xl bg-green-500 text-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none transition-all flex items-center justify-center gap-2"
                              >
                                <CheckCircle size={20} /> Mark Done
                              </button>
                          ) : (
                              <button disabled className="flex-1 py-4 font-bold border-2 border-black rounded-xl bg-gray-100 text-gray-400 cursor-not-allowed">
                                  Completed!
                              </button>
                          )}
                      </div>
                  </div>
              </div>
          </div>
      );
  }
  
  const MemoryModal = () => {
      if (!selectedMemory) return null;
      return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
              <div className="bg-white rounded-[32px] w-full max-w-sm border-4 border-black shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] overflow-hidden flex flex-col max-h-[85vh]">
                  <div className="relative bg-black w-full flex justify-center items-center bg-gray-900 h-[40vh] flex-shrink-0">
                      <img 
                        src={`data:image/jpeg;base64,${selectedMemory.thumbnail}`} 
                        className="h-full w-full object-contain" 
                      />
                      <button onClick={() => setSelectedMemory(null)} className="absolute top-4 right-4 bg-black/50 p-2 rounded-full text-white hover:bg-black/70 border-2 border-white/20">
                          <X size={20} />
                      </button>
                  </div>
                  <div className="p-6 overflow-y-auto">
                      <div className="flex justify-between items-start mb-4">
                        <h3 className="text-2xl font-black text-black leading-tight pr-4">{selectedMemory.title}</h3>
                        <span className="text-[10px] font-black uppercase text-gray-400 whitespace-nowrap bg-gray-50 px-2 py-1 border border-gray-200 rounded-md">
                          {new Date(selectedMemory.date).toLocaleDateString()}
                        </span>
                      </div>
                      
                      <p className="font-bold text-gray-700 text-lg mb-6 leading-relaxed italic">"{selectedMemory.description}"</p>
                      
                      {selectedMemory.safetyNote && (
                          <div className="bg-amber-50 p-4 rounded-2xl border-2 border-black flex gap-3 items-start">
                              <ShieldAlert className="text-amber-600 flex-shrink-0" size={20} />
                              <div>
                                  <h4 className="font-black text-amber-800 text-sm mb-1 uppercase tracking-tight">Safety Insight</h4>
                                  <p className="text-xs font-bold text-amber-900/70">{selectedMemory.safetyNote}</p>
                              </div>
                          </div>
                      )}
                  </div>
              </div>
          </div>
      );
  };

  const VoiceLogModal = () => {
      if (!selectedVoiceLog) return null;
      return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
              <div className="bg-white rounded-[32px] w-full max-w-sm border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
                  <div className="p-6 bg-blue-100 border-b-2 border-black">
                      <h3 className="text-2xl font-black text-black leading-tight">State of Mind</h3>
                      <span className="inline-block mt-2 px-3 py-1 bg-white border-2 border-black rounded-full text-xs font-black uppercase tracking-wider">{new Date(selectedVoiceLog.date).toLocaleDateString()}</span>
                  </div>
                  <div className="p-6">
                      <div className="mb-6">
                        <h4 className="font-black text-sm uppercase text-gray-400 mb-2">Summary</h4>
                        <p className="font-bold text-black text-lg leading-relaxed">{selectedVoiceLog.summary}</p>
                      </div>

                      {selectedVoiceLog.mood && (
                          <div className="mb-6">
                              <h4 className="font-black text-sm uppercase text-gray-400 mb-2">Mood Detected</h4>
                              <div className="inline-block bg-purple-100 px-4 py-2 rounded-xl border-2 border-black font-black text-purple-700">
                                  {selectedVoiceLog.mood}
                              </div>
                          </div>
                      )}
                      
                      {selectedVoiceLog.wins && selectedVoiceLog.wins.length > 0 && (
                          <div className="bg-green-50 rounded-2xl p-4 border-2 border-black mb-6">
                              <h4 className="font-black text-sm uppercase text-green-700 mb-2">Wins</h4>
                              <ul className="list-disc ml-4 space-y-1">
                                  {selectedVoiceLog.wins.map((w, i) => (
                                      <li key={i} className="text-sm font-bold text-green-900">{w}</li>
                                  ))}
                              </ul>
                          </div>
                      )}

                      <button onClick={() => setSelectedVoiceLog(null)} className="w-full py-4 font-bold border-2 border-black rounded-xl bg-gray-100 text-black hover:bg-gray-200">
                          Close
                      </button>
                  </div>
              </div>
          </div>
      );
  }

  const HomeTab = () => (
    <div className="space-y-10 animate-fade-in pb-28 pt-6">
      <div className="flex justify-between items-center px-6">
        <div>
          <h2 className="text-4xl font-black text-black tracking-tight">Nurture Path</h2>
          <p className="text-[11px] font-black text-gray-500 uppercase tracking-[0.2em]">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </div>
        <button 
            onClick={() => setShowCalendar(true)}
            className="bg-orange-100 p-2 px-4 rounded-2xl border-2 border-black flex items-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none transition-all"
        >
          <Flame size={20} className="text-orange-600 fill-orange-600" />
          <span className="font-black text-black">{user.streak} Days</span>
        </button>
      </div>

      {user.voiceLogs && user.voiceLogs.length > 0 && (
          <section>
              <div className="flex items-center gap-2 mb-4 px-6">
                 <MessageSquare size={22} className="text-blue-500"/>
                 <h3 className="font-black text-2xl text-black">State of Mind</h3>
              </div>
              <div className="flex gap-4 overflow-x-auto pb-6 hide-scrollbar px-6 w-full flex-nowrap snap-x snap-mandatory">
                 {user.voiceLogs.map((log) => (
                     <button 
                        key={log.id}
                        onClick={() => setSelectedVoiceLog(log)}
                        className="w-[220px] aspect-[3/2] bg-blue-50 p-5 rounded-[28px] border-2 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none transition-all snap-start flex flex-col justify-between flex-shrink-0 text-left group"
                     >
                         <div>
                            <p className="text-blue-900 font-black text-lg leading-tight line-clamp-2 mb-2 group-hover:underline decoration-2 underline-offset-2">"{log.summary}"</p>
                            <p className="text-blue-400 text-[10px] font-black uppercase tracking-wider">{new Date(log.date).toLocaleDateString(undefined, { month:'short', day:'numeric' })}</p>
                         </div>
                         <div className="flex items-center gap-2">
                             <div className="w-8 h-8 rounded-full bg-white border-2 border-black flex items-center justify-center">
                                 <Mic size={14} className="text-blue-500" />
                             </div>
                             <span className="text-xs font-bold text-blue-800 bg-blue-100 px-2 py-1 rounded-lg border border-blue-200">{log.mood || 'Reflective'}</span>
                         </div>
                     </button>
                 ))}
              </div>
          </section>
      )}

      {user.memories && user.memories.length > 0 && (
          <section>
              <div className="flex items-center justify-between mb-4 px-6">
                 <div className="flex items-center gap-2">
                    <Camera size={22} className="text-pink-500"/>
                    <h3 className="font-black text-2xl text-black">Family Journal</h3>
                 </div>
              </div>
              <div className="flex gap-4 overflow-x-auto pb-6 hide-scrollbar px-6 w-full flex-nowrap snap-x snap-mandatory">
                 {user.memories.map((mem) => (
                     <button 
                        key={mem.id}
                        onClick={() => setSelectedMemory(mem)}
                        className="w-[200px] aspect-[3/2] rounded-[28px] border-2 border-black relative overflow-hidden flex-shrink-0 group shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none transition-all snap-start"
                     >
                         <img src={`data:image/jpeg;base64,${mem.thumbnail}`} className="absolute inset-0 w-full h-full object-cover transition-transform group-hover:scale-105" />
                         <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-4 text-left">
                             <p className="text-white font-black text-sm leading-tight line-clamp-2 mb-1">{mem.title}</p>
                             <p className="text-white/70 text-[10px] font-black uppercase tracking-wider">{new Date(mem.date).toLocaleDateString(undefined, { month:'short', day:'numeric' })}</p>
                         </div>
                     </button>
                 ))}
              </div>
          </section>
      )}

      <section>
          <div className="flex items-center gap-2 mb-4 px-6">
             <ShieldAlert size={22} className="text-red-500"/>
             <h3 className="font-black text-2xl text-black">Safety Wins</h3>
          </div>
          <div className="flex gap-5 overflow-x-auto pb-6 hide-scrollbar px-6 w-full flex-nowrap snap-x snap-mandatory">
             {plan.babyProofing && plan.babyProofing.length > 0 ? plan.babyProofing.map((item, i) => {
                 const id = `bp-${i}`;
                 const isDone = completedTaskIds.includes(id);
                 return (
                    <button 
                        key={id} 
                        onClick={() => setSelectedTask({ item, id, type: 'babyProofing' })}
                        className={`w-[260px] aspect-[3/2] p-6 rounded-[32px] border-2 border-black text-left transition-all flex-shrink-0 snap-start flex flex-col justify-between ${isDone ? 'bg-green-100 ring-4 ring-green-500/30' : 'bg-white shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none'}`}
                    >
                        <div>
                          <h4 className="font-black text-black text-xl mb-1 leading-tight">{item.title}</h4>
                          <p className="text-xs text-gray-500 font-bold line-clamp-3 leading-relaxed">{item.description}</p>
                        </div>
                        <div className="flex items-center justify-between mt-4 pt-4 border-t border-black/5">
                            {isDone ? (
                                <span className="text-[10px] font-black text-green-700 bg-green-200 px-3 py-1 rounded-full border border-green-300">COMPLETED</span>
                            ) : (
                                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Tap to view</span>
                            )}
                            <Plus size={16} className="text-black/20" />
                        </div>
                    </button>
                 )
             }) : (
                 <p className="text-sm font-bold text-gray-500 px-6">Personalizing safety tips...</p>
             )}
          </div>
      </section>

      <section>
        <div className="flex items-center gap-2 mb-4 px-6">
             <Clock size={22} className="text-indigo-500"/>
             <h3 className="text-2xl font-black text-black">Daily Roadmap</h3>
        </div>
        <div className="flex gap-5 overflow-x-auto pb-6 hide-scrollbar px-6 w-full flex-nowrap snap-x snap-mandatory">
          {plan.parentActions.map((item, idx) => {
             const id = `rm-${idx}`;
             const isDone = completedTaskIds.includes(id);
             return (
                <button 
                    key={id} 
                    onClick={() => setSelectedTask({ item, id, type: 'roadmap' })}
                    className={`w-[280px] aspect-[3/2] p-6 rounded-[32px] border-2 border-black text-left transition-all flex-shrink-0 snap-start flex flex-col justify-between ${isDone ? 'bg-green-100 ring-4 ring-green-500/30' : 'bg-white shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none'}`}
                >
                    <div className="flex items-start gap-4">
                        <div className={`w-12 h-12 rounded-2xl border-2 border-black flex items-center justify-center flex-shrink-0 ${isDone ? 'bg-green-300 shadow-sm' : 'bg-indigo-100 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'}`}>
                            {isDone ? <CheckCircle size={24} className="text-black"/> : <Play size={24} className="text-indigo-600" fill="currentColor"/>}
                        </div>
                        <div>
                            <h4 className="font-black text-black text-xl leading-tight mb-1">{item.title}</h4>
                            <p className="text-[10px] font-black uppercase text-indigo-400 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100 inline-block">{item.duration}</p>
                        </div>
                    </div>
                    <p className="text-xs text-gray-500 font-bold line-clamp-2 leading-relaxed mt-2">{item.description}</p>
                </button>
             )
          })}
        </div>
      </section>

      <section>
        <h3 className="text-2xl font-black mb-4 flex items-center gap-2 text-black px-6">
           <span className="w-9 h-9 rounded-xl bg-pink-100 border-2 border-black flex items-center justify-center shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] text-lg">👶</span>
           Focus for {user.children.length > 1 ? 'Kids' : user.children[0].name}
        </h3>
        <div className="flex gap-5 overflow-x-auto pb-6 hide-scrollbar px-6 w-full flex-nowrap snap-x snap-mandatory">
            {plan.childActions.map((action, i) => {
             const id = `child-focus-${i}`;
             const isDone = completedTaskIds.includes(id);
             return (
              <button 
                  key={id} 
                  onClick={() => setSelectedTask({ item: action, id, type: 'childFocus' })}
                  className="w-[240px] aspect-[3/2] bg-white p-6 rounded-[32px] border-2 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none transition-all flex-shrink-0 snap-start flex flex-col justify-between text-left"
              >
                  <div>
                    <h4 className="font-black text-lg mb-1 text-black leading-tight">{action.title}</h4>
                    <p className="text-xs text-gray-600 font-bold line-clamp-2 leading-relaxed">{action.description}</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-black/5 flex justify-between items-center">
                    <span className="bg-gray-100 px-3 py-1 rounded-full text-[10px] font-black uppercase text-gray-800 border border-gray-200">{action.category}</span>
                    {isDone && <CheckCircle size={16} className="text-green-500" />}
                  </div>
              </button>
             )
            })}
        </div>
      </section>

      <section>
        <h3 className="text-2xl font-black mb-4 flex items-center gap-2 text-black px-6">
           <span className="w-9 h-9 rounded-xl bg-blue-100 border-2 border-black flex items-center justify-center shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] text-lg"><User size={20} className="text-blue-600"/></span>
           Focus for You
        </h3>
        <div className="flex gap-5 overflow-x-auto pb-6 hide-scrollbar px-6 w-full flex-nowrap snap-x snap-mandatory">
            {plan.parentActions.map((action, i) => {
             const id = `parent-focus-${i}`;
             const isDone = completedTaskIds.includes(id);
             return (
              <button 
                  key={id} 
                  onClick={() => setSelectedTask({ item: action, id, type: 'parentFocus' })}
                  className="w-[240px] aspect-[3/2] bg-white p-6 rounded-[32px] border-2 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none transition-all flex-shrink-0 snap-start flex flex-col justify-between text-left"
              >
                  <div>
                    <h4 className="font-black text-lg mb-1 text-black leading-tight">{action.title}</h4>
                    <p className="text-xs text-gray-600 font-bold line-clamp-2 leading-relaxed">{action.description}</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-black/5 flex justify-between items-center">
                    <span className="bg-blue-50 px-3 py-1 rounded-full text-[10px] font-black uppercase text-blue-800 border border-blue-200">{action.category}</span>
                    {isDone && <CheckCircle size={16} className="text-green-500" />}
                  </div>
              </button>
             )
            })}
        </div>
      </section>

      {user.secondaryParent && plan.partnerActions && plan.partnerActions.length > 0 && (
        <section>
          <h3 className="text-2xl font-black mb-4 flex items-center gap-2 text-black px-6">
            <span className="w-9 h-9 rounded-xl bg-purple-100 border-2 border-black flex items-center justify-center shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] text-lg"><Heart size={20} className="text-purple-600"/></span>
            Focus for {user.secondaryParent.name}
          </h3>
          <div className="flex gap-5 overflow-x-auto pb-6 hide-scrollbar px-6 w-full flex-nowrap snap-x snap-mandatory">
              {plan.partnerActions.map((action, i) => {
              const id = `partner-focus-${i}`;
              const isDone = completedTaskIds.includes(id);
              return (
                <button 
                    key={id} 
                    onClick={() => setSelectedTask({ item: action, id, type: 'partnerFocus' })}
                    className="w-[240px] aspect-[3/2] bg-white p-6 rounded-[32px] border-2 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none transition-all flex-shrink-0 snap-start flex flex-col justify-between text-left"
                >
                    <div>
                      <h4 className="font-black text-lg mb-1 text-black leading-tight">{action.title}</h4>
                      <p className="text-xs text-gray-600 font-bold line-clamp-2 leading-relaxed">{action.description}</p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-black/5 flex justify-between items-center">
                      <span className="bg-purple-50 px-3 py-1 rounded-full text-[10px] font-black uppercase text-purple-800 border border-purple-200">{action.category}</span>
                      {isDone && <CheckCircle size={16} className="text-green-500" />}
                    </div>
                </button>
              )
              })}
          </div>
        </section>
      )}
      
      <section className="px-6">
          <h3 className="text-2xl font-black mb-5 flex items-center gap-2 text-black">
           <span className="w-9 h-9 rounded-xl bg-green-100 border-2 border-black flex items-center justify-center shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]"><MapPin size={20}/></span>
           Nearby Discoveries
          </h3>
          <div className="grid grid-cols-1 gap-5">
              {plan.communityEvents.map((evt, i) => (
                  <a 
                    key={i} 
                    href={evt.locationUrl || '#'} 
                    target="_blank" 
                    rel="noreferrer" 
                    className="group bg-white p-6 rounded-[32px] border-2 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none transition-all flex items-center gap-5"
                  >
                      <div className="w-16 h-16 bg-green-50 rounded-2xl border-2 border-black flex items-center justify-center group-hover:bg-green-100 transition-colors flex-shrink-0">
                          <MapPin size={32} className="text-green-600" />
                      </div>
                      <div className="flex-1">
                          <h4 className="font-black text-xl text-black leading-tight group-hover:text-green-700 transition-colors">{evt.title}</h4>
                          <p className="text-xs text-gray-600 font-bold leading-relaxed">{evt.description}</p>
                      </div>
                      <div className="bg-black text-white p-2.5 rounded-2xl border-2 border-black">
                          <ExternalLink size={18} />
                      </div>
                  </a>
              ))}
              {plan.communityEvents.length === 0 && (
                <div className="p-8 border-2 border-black border-dashed rounded-[32px] text-center bg-white/50">
                  <p className="text-gray-400 font-black uppercase tracking-widest text-xs">Scanning neighborhood...</p>
                </div>
              )}
          </div>
      </section>
    </div>
  );

  const VoiceTab = () => (
    <div className="flex flex-col h-full justify-between pb-8 px-6">
      <div className="pt-2">
         <h2 className="text-4xl font-black mb-2 text-black tracking-tight">Speak to NurtureBot</h2>
         <p className="text-gray-500 font-bold text-lg">Your support system is listening.</p>
      </div>
      
      <div className="flex-1 flex flex-col items-center justify-center relative my-12">
          {isLiveActive ? (
              <div className="relative">
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 bg-blue-100 rounded-full opacity-50 transition-all duration-75 border-4 border-blue-200" style={{ transform: `translate(-50%, -50%) scale(${1 + liveVolume})` }}></div>
                  <div className="relative z-10 w-44 h-44 bg-blue-600 rounded-full border-4 border-black flex items-center justify-center shadow-[12px_12px_0px_0px_rgba(0,0,0,1)]">
                      <Mic size={72} className="text-white" />
                  </div>
                  <div className="absolute -bottom-16 left-1/2 -translate-x-1/2 w-max">
                    <p className="text-center font-black text-xl animate-pulse text-black flex items-center gap-2">
                      <span className="w-2 h-2 bg-red-500 rounded-full"></span>
                      {isLiveConnected ? "Listening..." : "Syncing..."}
                    </p>
                  </div>
              </div>
          ) : (
              <div className="text-center space-y-8">
                 <div className="w-48 h-48 bg-white rounded-full border-4 border-black border-dashed flex items-center justify-center mx-auto shadow-inner">
                     <Volume2 size={80} className="text-gray-300" />
                 </div>
                 <div className="space-y-3">
                   <p className="font-black text-2xl text-black">Start a Reflection</p>
                   <p className="font-bold text-gray-500 max-w-xs mx-auto text-base">Vent, share wins, or get quick parenting hacks in a real-time conversation.</p>
                 </div>
              </div>
          )}
      </div>

      <button 
        onClick={isLiveActive ? stopLiveSession : startLiveSession}
        disabled={processingSummary}
        className={`w-full py-6 rounded-3xl border-2 border-black font-black text-2xl flex items-center justify-center gap-4 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] active:translate-y-2 active:shadow-none transition-all ${isLiveActive ? 'bg-red-500 text-white' : 'bg-[#5D5FEF] text-white'}`}
      >
        {processingSummary ? (
            <div className="flex items-center gap-2"><div className="w-6 h-6 border-4 border-white border-t-transparent rounded-full animate-spin"></div> Summarizing...</div>
        ) : (
            isLiveActive ? <><StopCircle size={32} /> End Session</> : <><Mic size={32} /> Start Talking</>
        )}
      </button>
    </div>
  );

  const MediaTab = () => (
    <div className="space-y-6 h-full flex flex-col px-6 pb-28">
       <div className="pt-2">
          <h2 className="text-4xl font-black mb-2 text-black tracking-tight">Memory Lab</h2>
          <p className="text-gray-500 font-bold text-lg">Turn everyday photos into a safe journal.</p>
       </div>

       <div className="flex-1 bg-white rounded-[40px] border-2 border-black p-6 overflow-y-auto shadow-inner">
           {selectedImages.length > 0 ? (
               <div className="grid grid-cols-2 gap-4">
                   {selectedImages.map((img, i) => (
                       <div key={i} className="aspect-[3/2] rounded-[24px] border-2 border-black overflow-hidden relative shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                           <img src={`data:image/jpeg;base64,${img}`} className="w-full h-full object-cover" />
                           <button 
                                onClick={() => setSelectedImages(prev => prev.filter((_, idx) => idx !== i))}
                                className="absolute top-2 right-2 bg-red-500 text-white p-1.5 rounded-full border-2 border-black shadow-sm"
                           >
                               <X size={14} />
                           </button>
                       </div>
                   ))}
                   <label className="aspect-[3/2] rounded-[24px] border-2 border-black border-dashed flex flex-col items-center justify-center bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors group">
                       <Plus size={40} className="text-gray-400 group-hover:scale-110 transition-transform" />
                       <span className="text-xs font-black text-gray-400 mt-2 uppercase tracking-widest">Add More</span>
                       <input type="file" multiple className="hidden" accept="image/*" onChange={handleImageUpload} />
                   </label>
               </div>
           ) : (
               <label className="h-full flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50 rounded-[32px] transition-colors border-2 border-dashed border-gray-200">
                    <div className="w-24 h-24 bg-pink-50 rounded-full border-2 border-black flex items-center justify-center mb-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                      <ImageIcon size={48} className="text-pink-500" />
                    </div>
                    <span className="font-black text-2xl text-black mb-3">Select Moments</span>
                    <p className="text-sm font-bold text-gray-400 text-center max-w-[200px] Birding-relaxed">AI will summarize the day, check safety, and save it to your Home wall.</p>
                    <input type="file" multiple className="hidden" accept="image/*" onChange={handleImageUpload} />
               </label>
           )}
       </div>

       {selectedImages.length > 0 && (
           <div className="pt-2">
               <button 
                onClick={handleCreateMemory}
                disabled={analyzing}
                className="w-full bg-[#5D5FEF] text-white py-6 rounded-[32px] text-2xl font-black border-2 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] active:translate-y-2 active:shadow-none transition-all flex items-center justify-center gap-4"
               >
                  {analyzing ? <div className="animate-spin w-8 h-8 border-4 border-white border-t-transparent rounded-full" /> : <Camera size={32} />}
                  {analyzing ? "Synthesizing..." : "Save to Journal"}
               </button>
           </div>
       )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FFF8F0] h-full flex flex-col max-w-md mx-auto relative overflow-hidden">
      {selectedTask && <TaskModal />}
      {selectedMemory && <MemoryModal />}
      {selectedVoiceLog && <VoiceLogModal />}
      {showCalendar && <CalendarModal />}
      
      <div className="flex-1 overflow-y-auto pb-32 hide-scrollbar">
        {activeTab === 0 && <HomeTab />}
        {activeTab === 1 && <VoiceTab />}
        {activeTab === 2 && <MediaTab />}
      </div>

      <nav 
        className={`fixed bottom-0 left-0 right-0 bg-white border-t-4 border-black px-10 py-6 rounded-t-[50px] flex justify-between items-center shadow-[0_-12px_30px_rgba(0,0,0,0.1)] max-w-md mx-auto z-40 transform transition-transform duration-500 ease-in-out ${isModalOpen ? 'translate-y-[150%]' : 'translate-y-0'}`}
      >
        <button onClick={() => setActiveTab(0)} className={`flex flex-col items-center gap-1 transition-all ${activeTab === 0 ? 'text-black scale-110' : 'text-gray-300 hover:text-gray-400'}`}>
          <Home size={30} strokeWidth={3} fill={activeTab === 0 ? "currentColor" : "none"} fillOpacity={0.1} />
          <span className="text-[10px] font-black uppercase tracking-tighter">Home</span>
        </button>
        <button onClick={() => setActiveTab(1)} className={`flex flex-col items-center gap-1 transition-all ${activeTab === 1 ? 'text-black scale-110' : 'text-gray-300 hover:text-gray-400'}`}>
          <Mic size={30} strokeWidth={3} fill={activeTab === 1 ? "currentColor" : "none"} fillOpacity={0.1} />
          <span className="text-[10px] font-black uppercase tracking-tighter">Talk</span>
        </button>
        <button onClick={() => setActiveTab(2)} className={`flex flex-col items-center gap-1 transition-all ${activeTab === 2 ? 'text-black scale-110' : 'text-gray-300 hover:text-gray-400'}`}>
          <Film size={30} strokeWidth={3} fill={activeTab === 2 ? "currentColor" : "none"} fillOpacity={0.1} />
          <span className="text-[10px] font-black uppercase tracking-tighter">Journal</span>
        </button>
      </nav>
    </div>
  );
};

export default Dashboard;
